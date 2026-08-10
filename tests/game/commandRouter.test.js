const assert = require('node:assert/strict');
const test = require('node:test');

const { GAME_PHASES } = require('../../src/game/gamePhase');
const { createGameState } = require('../../src/game/gameState');
const { createCommandRouter } = require('../../src/game/commandRouter');
const { ROOM_DEFINITIONS } = require('../../src/data/rooms');
const { createMapState } = require('../../src/game/mapState');
const { placeRoom } = require('../../src/game/roomPlacement');

function makeState() {
  const state = createGameState({
    players: [
      { playerNumber: 1, connected: true },
      { playerNumber: 2, connected: true },
    ],
  });
  state.turn.order = [1, 2];
  state.turn.activePlayerNumber = 1;
  state.turn.phase = GAME_PHASES.EXPLORATION;
  return state;
}

function command(type, payload = {}, baseRevision = 0) {
  return { type, requestId: `${type}-request`, baseRevision, payload };
}

function createHarness(state = makeState()) {
  const events = [];
  let committedState = state;
  const router = createCommandRouter({
    getState: () => committedState,
    commit: (nextState) => {
      committedState = nextState;
    },
    emit: (event) => events.push(event),
  });
  return { events, getState: () => committedState, dispatch: router.dispatch };
}

test('dispatch commits and emits a successful turn pass after revision increment', () => {
  const harness = createHarness();
  const result = harness.dispatch(command('turn:pass'), { playerNumber: 1 });

  assert.equal(result.ok, true);
  assert.equal(result.state.revision, 1);
  assert.equal(result.state.turn.activePlayerNumber, 2);
  assert.equal(harness.getState().revision, 1);
  assert.equal(harness.events.length, 1);
  assert.equal(harness.events[0].type, 'turn:passed');
  assert.equal(harness.events[0].requestId, 'turn:pass-request');
});

test('dispatch selects a valid combat target without trusting client outcomes', () => {
  const state = makeState();
  state.turn.phase = GAME_PHASES.COMBAT;
  const harness = createHarness(state);
  const result = harness.dispatch(
    command('turn:select-target', { targetPlayerNumber: 2 }),
    { playerNumber: 1 },
  );

  assert.equal(result.ok, true);
  assert.deepEqual(result.state.turn.pendingInteraction, {
    type: 'combat-target',
    targetPlayerNumber: 2,
  });
  assert.equal(Object.hasOwn(result.state, 'dice'), false);
  assert.equal(Object.hasOwn(result.state, 'victory'), false);
});

test('dispatch pauses and resumes through authorized host commands', () => {
  const harness = createHarness();
  const pause = harness.dispatch(
    command('host:pause', { reason: '主持人暫停' }),
    { role: 'host' },
  );
  const resume = harness.dispatch(
    command('host:resume', {}, 1),
    { role: 'host' },
  );

  assert.equal(pause.ok, true);
  assert.equal(pause.state.turn.phase, GAME_PHASES.PAUSED);
  assert.equal(resume.ok, true);
  assert.equal(resume.state.turn.phase, GAME_PHASES.EXPLORATION);
  assert.equal(resume.state.revision, 2);
});

test('host pause preserves the current phase and accepts a missing payload', () => {
  const state = makeState();
  state.turn.phase = GAME_PHASES.HAUNT;
  const harness = createHarness(state);

  const pause = harness.dispatch({
    type: 'host:pause',
    requestId: 'pause-without-payload',
    baseRevision: 0,
  }, { role: 'host' });
  const resume = harness.dispatch(
    command('host:resume', {}, 1),
    { role: 'host' },
  );

  assert.equal(pause.ok, true);
  assert.equal(pause.state.pause.reason, 'host');
  assert.equal(pause.state.turn.previousPhase, GAME_PHASES.HAUNT);
  assert.equal(resume.ok, true);
  assert.equal(resume.state.turn.phase, GAME_PHASES.HAUNT);
});

test('host cannot pause an already paused game', () => {
  const state = makeState();
  state.turn.phase = GAME_PHASES.HAUNT;
  const harness = createHarness(state);
  const first = harness.dispatch({
    type: 'host:pause',
    requestId: 'pause-once',
    baseRevision: 0,
  }, { role: 'host' });

  const second = harness.dispatch({
    type: 'host:pause',
    requestId: 'pause-twice',
    baseRevision: 1,
  }, { role: 'host' });

  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(second.error.code, 'invalid-phase');
  assert.equal(harness.getState().turn.previousPhase, GAME_PHASES.HAUNT);
});

test('dispatch rejects stale requests without committing or emitting', () => {
  const harness = createHarness();
  const before = JSON.parse(JSON.stringify(harness.getState()));
  const result = harness.dispatch(command('turn:pass', {}, 4), { playerNumber: 1 });

  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'stale-revision');
  assert.deepEqual(harness.getState(), before);
  assert.equal(harness.events.length, 0);
});

test('dispatch rejects invalid commands without mutating the original state', () => {
  const state = makeState();
  state.turn.phase = GAME_PHASES.COMBAT;
  const before = JSON.parse(JSON.stringify(state));
  const harness = createHarness(state);
  const result = harness.dispatch(
    command('turn:select-target', { targetPlayerNumber: 1 }),
    { playerNumber: 1 },
  );

  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'invalid-target');
  assert.deepEqual(state, before);
  assert.equal(harness.events.length, 0);
});

test('dispatch rejects unknown actors and unauthorized host commands', () => {
  const harness = createHarness();
  const invalidActor = harness.dispatch(command('turn:pass'), { playerNumber: 9 });
  const unauthorizedHost = harness.dispatch(command('host:pause'), { playerNumber: 1 });

  assert.equal(invalidActor.error.code, 'invalid-actor');
  assert.equal(unauthorizedHost.error.code, 'unauthorized-host-command');
  assert.equal(harness.getState().revision, 0);
});

test('turn pass is rejected while the active player has an unconfirmed move', () => {
  const state = makeState();
  state.turn.pendingMove = {
    playerNumber: 1,
    startTileId: 'entrance',
    currentTileId: 'hallway',
    path: ['entrance', 'hallway'],
    movementSpent: 1,
    immediateStop: false,
  };
  const before = JSON.parse(JSON.stringify(state));
  const harness = createHarness(state);
  const result = harness.dispatch(command('turn:pass'), { playerNumber: 1 });

  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'pending-move');
  assert.deepEqual(harness.getState(), before);
  assert.equal(harness.events.length, 0);
});

test('move explore draws the first legal room and creates a pending move', () => {
  const state = makeState();
  const entrance = ROOM_DEFINITIONS.find((room) => room.id === 'entrance');
  const map = createMapState(['gallery', 'hallway']);
  state.map = placeRoom(map, entrance, { position: { x: 0, y: 0 }, rotation: 0 });
  state.map.playerPositions = { 1: 'entrance' };
  state.turn.movementRemaining = 2;
  const harness = createHarness(state);
  const result = harness.dispatch({
    type: 'move:explore',
    requestId: 'explore-request',
    baseRevision: 0,
    payload: { position: { x: 0, y: -1 }, rotation: 0 },
  }, { playerNumber: 1 });

  assert.equal(result.ok, true);
  assert.equal(result.state.map.tiles.at(-1).id, 'hallway');
  assert.equal(result.state.map.roomDeck.length, 0);
  assert.equal(result.state.turn.pendingMove.currentTileId, 'hallway');
  assert.equal(result.event.type, 'move:explored');
});

test('move explore rejects a placement that is not adjacent to the active player', () => {
  const state = makeState();
  const entrance = ROOM_DEFINITIONS.find((room) => room.id === 'entrance');
  state.map = placeRoom(
    createMapState(['hallway']),
    entrance,
    { position: { x: 0, y: 0 }, rotation: 0 },
  );
  state.map.playerPositions = { 1: 'entrance' };
  state.turn.movementRemaining = 2;
  const before = JSON.parse(JSON.stringify(state));
  const harness = createHarness(state);
  const result = harness.dispatch({
    type: 'move:explore',
    requestId: 'explore-far-request',
    baseRevision: 0,
    payload: { position: { x: 5, y: 5 }, rotation: 0 },
  }, { playerNumber: 1 });

  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'illegal-placement');
  assert.deepEqual(harness.getState(), before);
  assert.equal(harness.events.length, 0);
});
