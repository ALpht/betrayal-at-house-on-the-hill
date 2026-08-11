const { cloneGameState } = require('./gameState');
const { createPublicSnapshot } = require('./publicSnapshot');
const { getPlayerPosition, getReachableMoves } = require('./movement');
const { ROOM_DEFINITIONS } = require('../data/rooms');
const { getFirstLegalRoomPlacements } = require('./roomPlacement');
const { getLegalCardActions } = require('./cardResolution');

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
    legalActions: getLegalCardActions(source, player.playerNumber),
    movement: {
      location: source.turn.pendingMove?.playerNumber === player.playerNumber
        ? source.turn.pendingMove.currentTileId
        : getPlayerPosition(source, player.playerNumber),
      reachableMoves: getReachableMoves(source, player.playerNumber),
      canConfirm: source.turn.pendingMove?.playerNumber === player.playerNumber,
      canRegret: source.turn.pendingMove?.playerNumber === player.playerNumber
        && source.turn.pendingMove.immediateStop !== true,
      explorationPlacements: source.turn.activePlayerNumber !== player.playerNumber
        || source.turn.pendingMove?.playerNumber === player.playerNumber
        || source.turn.pendingInteraction?.playerNumber === player.playerNumber
        || source.turn.movementRemaining <= 0
        ? []
        : getFirstLegalRoomPlacements(source.map, ROOM_DEFINITIONS),
    },
  };
  return snapshot;
}

module.exports = {
  createPrivateSnapshot,
};
