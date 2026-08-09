const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const HOST_APP_PATH = path.join(__dirname, '../../public/host/app.js');

function loadHostApp() {
  const elements = {
    '[data-join-url]': { textContent: '' },
    '[data-state]': { textContent: '' },
    '[data-status]': { textContent: '' },
  };
  const handlers = {};
  const socket = {
    nsp: '/',
    on(event, handler) {
      handlers[event] = handler;
    },
  };

  vm.runInNewContext(fs.readFileSync(HOST_APP_PATH, 'utf8'), {
    document: {
      body: { dataset: { role: 'host' } },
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

test('Host UI 以 zh-TW 顯示公開 lobby state 的 joinUrl', () => {
  const { elements, handlers } = loadHostApp();

  handlers.message({
    type: 'room:state',
    payload: { joinUrl: 'http://192.168.50.24:3002/player' },
  });

  assert.equal(
    elements['[data-join-url]'].textContent,
    '玩家加入網址：http://192.168.50.24:3002/player',
  );
});
