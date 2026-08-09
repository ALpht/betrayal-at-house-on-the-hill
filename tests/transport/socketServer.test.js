const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');

const { io: createClient } = require('socket.io-client');

const serverModule = require('../../server');

function createStartedRuntime() {
  const runtime = serverModule.composeServer();

  return serverModule.listenOnPort(runtime.server, 0)
    .then((port) => ({
      ...runtime,
      port,
      origin: `http://127.0.0.1:${port}`,
    }))
    .catch(async (error) => {
      await runtime.stop().catch(() => {});
      throw error;
    });
}

function request(pathname, port) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      path: pathname,
      method: 'GET',
    }, (res) => {
      const chunks = [];

      res.on('data', (chunk) => {
        chunks.push(chunk);
      });

      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });

    req.once('error', reject);
    req.end();
  });
}

function connectClient(origin) {
  return createClient(origin, {
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
  });
}

function waitForEnvelope(socket, predicate, timeoutMs = 1500) {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      socket.off('message', onMessage);
      reject(new Error('Timed out waiting for message envelope.'));
    }, timeoutMs);

    const onMessage = (envelope) => {
      if (!predicate(envelope)) {
        return;
      }

      clearTimeout(timeoutId);
      socket.off('message', onMessage);
      resolve(envelope);
    };

    socket.on('message', onMessage);
  });
}

function waitForNoEnvelope(socket, predicate, durationMs = 200) {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      socket.off('message', onMessage);
      resolve();
    }, durationMs);

    const onMessage = (envelope) => {
      if (!predicate(envelope)) {
        return;
      }

      clearTimeout(timeoutId);
      socket.off('message', onMessage);
      reject(new Error(`Unexpected envelope received: ${JSON.stringify(envelope)}`));
    };

    socket.on('message', onMessage);
  });
}

async function closeClient(socket) {
  if (!socket) {
    return;
  }

  socket.disconnect();
  await new Promise((resolve) => {
    if (!socket.connected) {
      resolve();
      return;
    }

    socket.once('disconnect', resolve);
  });
}

test('host and player page routes return HTML', async () => {
  const runtime = await createStartedRuntime();

  try {
    const [hostResponse, playerResponse] = await Promise.all([
      request('/host', runtime.port),
      request('/player', runtime.port),
    ]);

    assert.equal(hostResponse.statusCode, 200);
    assert.match(hostResponse.headers['content-type'], /^text\/html/);
    assert.match(hostResponse.body, /<html/i);
    assert.match(hostResponse.body, /<html lang="zh-TW">/i);
    assert.match(hostResponse.body, /主機控制台/);

    assert.equal(playerResponse.statusCode, 200);
    assert.match(playerResponse.headers['content-type'], /^text\/html/);
    assert.match(playerResponse.body, /<html/i);
    assert.match(playerResponse.body, /<html lang="zh-TW">/i);
    assert.match(playerResponse.body, /玩家大廳/);
  } finally {
    await runtime.stop();
  }
});

test('socket client receives initial room state envelope on connect', async () => {
  const runtime = await createStartedRuntime();
  let socket;

  try {
    socket = connectClient(runtime.origin);
    const envelope = await waitForEnvelope(socket, (message) => message.type === 'room:state');

    assert.equal(envelope.requestId, null);
    assert.deepEqual(envelope.payload, {
      roomCode: null,
      players: [],
      started: false,
    });
  } finally {
    await closeClient(socket);
    await runtime.stop();
  }
});

test('unknown commands receive a targeted rejection envelope', async () => {
  const runtime = await createStartedRuntime();
  let alpha;
  let beta;

  try {
    alpha = connectClient(runtime.origin);
    beta = connectClient(runtime.origin);

    await Promise.all([
      waitForEnvelope(alpha, (message) => message.type === 'room:state'),
      waitForEnvelope(beta, (message) => message.type === 'room:state'),
    ]);

    const rejectionPromise = waitForEnvelope(alpha, (message) => message.type === 'error:rejected');
    const otherClientPromise = waitForNoEnvelope(beta, (message) => message.type === 'error:rejected');

    alpha.emit('message', {
      type: 'room:unknown',
      requestId: 'req-123',
      payload: { any: true },
    });

    const rejection = await rejectionPromise;
    await otherClientPromise;

    assert.equal(rejection.requestId, 'req-123');
    assert.deepEqual(rejection.payload, {
      code: 'unknown-command',
      rejectedType: 'room:unknown',
    });
  } finally {
    await Promise.all([
      closeClient(alpha),
      closeClient(beta),
    ]);
    await runtime.stop();
  }
});
