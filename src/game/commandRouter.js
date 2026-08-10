const { GAME_PHASES } = require('./gamePhase');
const { cloneGameState } = require('./gameState');
const { validateCommand } = require('./commandValidation');

function nextPlayerNumber(state) {
  const order = state.turn.order;
  const index = order.indexOf(state.turn.activePlayerNumber);
  return order[(index + 1) % order.length] ?? null;
}

function resolveCommand(state, command) {
  const next = cloneGameState(state);
  let event;

  if (command.type === 'turn:pass') {
    next.turn.activePlayerNumber = nextPlayerNumber(next);
    next.turn.movementRemaining = 0;
    event = { type: 'turn:passed', requestId: command.requestId };
  } else if (command.type === 'turn:select-target') {
    next.turn.pendingInteraction = {
      type: 'combat-target',
      targetPlayerNumber: command.payload.targetPlayerNumber,
    };
    event = { type: 'combat-target-selected', requestId: command.requestId };
  } else if (command.type === 'host:pause') {
    next.turn.previousPhase = next.turn.phase;
    next.pause = { active: true, reason: command.payload?.reason || 'host' };
    next.turn.phase = GAME_PHASES.PAUSED;
    event = { type: 'game:paused', requestId: command.requestId };
  } else if (command.type === 'host:resume') {
    next.pause = { active: false, reason: null };
    next.turn.phase = next.turn.previousPhase || GAME_PHASES.EXPLORATION;
    delete next.turn.previousPhase;
    event = { type: 'game:resumed', requestId: command.requestId };
  }

  return { state: next, event };
}

function createCommandRouter({ getState, commit, emit }) {
  if (typeof getState !== 'function' || typeof commit !== 'function' || typeof emit !== 'function') {
    throw new TypeError('命令路由器需要 getState、commit 與 emit。');
  }

  function dispatch(command, actor) {
    const current = getState();
    const validation = validateCommand(current, command, actor);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const resolved = resolveCommand(current, validation.command);
    resolved.state.revision = current.revision + 1;
    commit(resolved.state);
    emit(resolved.event);
    return { ok: true, state: resolved.state, event: resolved.event };
  }

  return { dispatch };
}

module.exports = {
  createCommandRouter,
};
