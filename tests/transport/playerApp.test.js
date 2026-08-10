const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const PLAYER_APP_PATH = path.join(__dirname, '../../public/player/app.js');

function loadPlayerApp() {
  const elements = {
    '[data-actions]': { textContent: '', innerHTML: '' },
    '[data-location]': { textContent: '' },
    '[data-movement]': { textContent: '' },
    '[data-state]': { textContent: '' },
    '[data-status]': { textContent: '' },
  };
  const handlers = {};
  const socket = {
    nsp: '/',
    on(event, handler) {
      handlers[event] = handler;
    },
    emit() {},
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

  return { elements, handlers };
}

test('Player UI renders its location and movement actions from private snapshot', () => {
  const { elements, handlers } = loadPlayerApp();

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
        },
      },
    },
  });

  assert.equal(elements['[data-location]'].textContent, '目前位置：entrance');
  assert.match(elements['[data-movement]'].textContent, /hallway/);
  assert.match(elements['[data-actions]'].textContent, /確認移動/);
  assert.match(elements['[data-actions]'].textContent, /退回起點/);
});
