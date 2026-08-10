const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const PLAYER_APP_PATH = path.join(__dirname, '../../public/player/app.js');

function loadPlayerApp() {
  const listeners = {};
  const elements = {
    '[data-actions]': {
      textContent: '',
      innerHTML: '',
      addEventListener(event, handler) {
        listeners[event] = handler;
      },
    },
    '[data-location]': { textContent: '' },
    '[data-movement]': { textContent: '' },
    '[data-state]': { textContent: '' },
    '[data-status]': { textContent: '' },
  };
  const handlers = {};
  const emitted = [];
  const socket = {
    nsp: '/',
    on(event, handler) {
      handlers[event] = handler;
    },
    emit(...args) {
      emitted.push(args);
    },
  };

  vm.runInNewContext(fs.readFileSync(PLAYER_APP_PATH, 'utf8'), {
    document: {
      body: { dataset: { role: 'player' } },
      querySelector(selector) {
        return elements[selector];
      },
    },
    io() {
      return socket;
    },
  });

  return { elements, emitted, handlers, listeners };
}

test('Player UI renders its location and movement actions from private snapshot', () => {
  const { elements, emitted, handlers, listeners } = loadPlayerApp();

  handlers.message({
    type: 'game:state:private',
    payload: {
      revision: 4,
      private: {
        playerNumber: 1,
        movement: {
          location: 'entrance',
          reachableMoves: [{ tileId: 'hallway', cost: 1, stopReason: null }],
          canConfirm: true,
          canRegret: true,
          explorationPlacements: [{ position: { x: 0, y: -1 }, rotation: 0 }],
        },
      },
    },
  });

  assert.equal(elements['[data-location]'].textContent, '目前位置：entrance');
  assert.match(elements['[data-movement]'].textContent, /hallway/);
  assert.match(elements['[data-actions]'].innerHTML, /確認移動/);
  assert.match(elements['[data-actions]'].innerHTML, /退回起點/);
  assert.match(elements['[data-actions]'].innerHTML, /探索/);

  listeners.click({ target: { dataset: { command: 'move:step', tileId: 'hallway' } } });
  assert.deepEqual(JSON.parse(JSON.stringify(emitted[0])), ['message', {
    type: 'game:command',
    requestId: 'move-step-hallway',
    payload: {
      type: 'move:step',
      baseRevision: 4,
      payload: { tileId: 'hallway' },
    },
  }]);
  listeners.click({ target: {
    dataset: { command: 'move:explore', x: '0', y: '-1', rotation: '0' },
  } });
  assert.deepEqual(JSON.parse(JSON.stringify(emitted[1])), ['message', {
    type: 'game:command',
    requestId: 'move-explore-0--1-0',
    payload: {
      type: 'move:explore',
      baseRevision: 4,
      payload: { position: { x: 0, y: -1 }, rotation: 0 },
    },
  }]);
});
