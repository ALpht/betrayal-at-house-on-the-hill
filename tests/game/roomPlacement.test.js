const assert = require('node:assert/strict');
const test = require('node:test');

const {
  ROOM_DEFINITIONS,
  createRoomDeck,
} = require('../../src/data/rooms');

test('room definitions expose the required versioned room data contract', () => {
  assert.ok(Array.isArray(ROOM_DEFINITIONS));
  assert.ok(ROOM_DEFINITIONS.length >= 5);

  for (const room of ROOM_DEFINITIONS) {
    assert.equal(typeof room.id, 'string');
    assert.equal(typeof room.floor, 'string');
    assert.ok(Array.isArray(room.doors));
    assert.ok(Array.isArray(room.icons));
    assert.ok(Array.isArray(room.specialConnections));
  }
});

test('createRoomDeck returns a fresh deterministic deck from requested room IDs', () => {
  const deck = createRoomDeck(['entrance', 'hallway']);

  assert.deepEqual(deck, ['entrance', 'hallway']);
  assert.notEqual(deck, createRoomDeck(['entrance', 'hallway']));
});
