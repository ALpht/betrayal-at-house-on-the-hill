const assert = require('node:assert/strict');

const server = require('../server');

assert.equal(typeof server.createServer, 'function');
assert.equal(typeof server.startServer, 'function');

console.log('smoke test passed');
