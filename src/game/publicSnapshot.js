const { cloneGameState } = require('./gameState');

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

function createDeckSummary(deck) {
  return { remaining: Array.isArray(deck) ? deck.length : 0 };
}

function createPublicSnapshot(state) {
  const source = cloneGameState(state);
  const snapshot = {
    room: stripSecrets(source.room),
    players: source.players.map((player) => ({
      seat: player.seat,
      playerNumber: player.playerNumber,
      characterId: player.characterId,
      connected: player.connected,
      controlState: player.controlState,
    })),
    turn: stripSecrets(source.turn),
    map: stripSecrets(source.map),
    decks: {
      room: createDeckSummary(source.decks.room),
      event: createDeckSummary(source.decks.event),
      item: createDeckSummary(source.decks.item),
      omen: createDeckSummary(source.decks.omen),
    },
    haunt: {
      triggered: Boolean(source.haunt.triggered),
      scenarioId: source.haunt.scenarioId || null,
      traitorRevealed: Boolean(source.haunt.traitorRevealed),
      publicReveal: stripSecrets(source.haunt.publicReveal || null),
    },
    pause: stripSecrets(source.pause),
    latestPublicLog: stripSecrets(source.latestPublicLog),
    revision: source.revision,
  };

  if (source.haunt.traitorRevealed === true) {
    snapshot.haunt.traitorPlayerNumber = source.haunt.traitorPlayerNumber;
  }

  return snapshot;
}

module.exports = {
  createPublicSnapshot,
};
