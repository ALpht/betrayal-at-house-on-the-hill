const { cloneGameState } = require('./gameState');
const { createPublicSnapshot } = require('./publicSnapshot');

function stripSecrets(value) {
  if (Array.isArray(value)) {
    return value.map(stripSecrets);
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== 'token' && key !== 'reconnectToken')
      .map(([key, entry]) => [key, stripSecrets(entry)]),
  );
}

function createPrivateSnapshot(state, viewer = {}) {
  const source = cloneGameState(state);

  if (viewer.role !== 'host' && viewer.role !== 'player') {
    throw new Error('無效的檢視者');
  }

  const snapshot = createPublicSnapshot(source);
  if (viewer.role === 'host') {
    return snapshot;
  }

  const player = source.players.find(
    (entry) => entry.playerNumber === viewer.playerNumber,
  );
  if (!player) {
    throw new Error('不存在的玩家');
  }

  snapshot.private = {
    playerNumber: player.playerNumber,
    data: stripSecrets(player.private || {}),
    haunt: stripSecrets(source.haunt.privateByPlayerNumber?.[player.playerNumber] || null),
  };
  return snapshot;
}

module.exports = {
  createPrivateSnapshot,
};
