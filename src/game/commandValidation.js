const { GAME_PHASES } = require('./gamePhase');

const TURN_PHASES = new Set([
  GAME_PHASES.EXPLORATION,
  GAME_PHASES.HAUNT,
  GAME_PHASES.COMBAT,
]);

function error(code, message) {
  return { valid: false, error: { code, message } };
}

function isKnownActor(state, actor = {}) {
  if (actor.role === 'host') {
    return true;
  }

  return Number.isInteger(actor.playerNumber)
    && state.players.some((player) => player.playerNumber === actor.playerNumber);
}

function validateCommand(state, command, actor = {}) {
  if (!isKnownActor(state, actor)) {
    return error('invalid-actor', '無效的操作來源。');
  }

  if (!command || typeof command !== 'object' || typeof command.type !== 'string') {
    return error('invalid-command', '命令格式無效。');
  }

  if (command.baseRevision !== state.revision) {
    return error('stale-revision', '遊戲狀態已更新，請重新取得狀態。');
  }

  const isHostCommand = command.type.startsWith('host:');
  if (isHostCommand && actor.role !== 'host') {
    return error('unauthorized-host-command', '只有 Host 可以執行此命令。');
  }

  if (!isHostCommand && state.pause.active) {
    return error('paused-game', '遊戲目前已暫停。');
  }

  if (command.type === 'turn:pass') {
    if (!TURN_PHASES.has(state.turn.phase)) {
      return error('invalid-phase', '目前階段不可結束回合。');
    }
    if (actor.playerNumber !== state.turn.activePlayerNumber) {
      return error('not-active-player', '目前不是你的回合。');
    }
    return { valid: true, command };
  }

  if (command.type === 'turn:select-target') {
    if (state.turn.phase !== GAME_PHASES.COMBAT) {
      return error('invalid-phase', '目前階段不可選擇衝突目標。');
    }
    if (actor.playerNumber !== state.turn.activePlayerNumber) {
      return error('not-active-player', '目前不是你的回合。');
    }
    const target = command.payload && command.payload.targetPlayerNumber;
    if (!state.players.some((player) => player.playerNumber === target)
      || target === actor.playerNumber) {
      return error('invalid-target', '目標玩家無效。');
    }
    return { valid: true, command };
  }

  if (command.type === 'host:pause') {
    if (state.turn.phase === GAME_PHASES.ENDED || state.turn.phase === GAME_PHASES.PAUSED || state.pause.active) {
      return error('invalid-phase', '目前階段不可暫停。');
    }
    return { valid: true, command };
  }

  if (command.type === 'host:resume') {
    if (state.turn.phase !== GAME_PHASES.PAUSED || !state.pause.active) {
      return error('invalid-phase', '目前沒有可解除的暫停。');
    }
    return { valid: true, command };
  }

  return error('unknown-command', '未知的遊戲命令。');
}

module.exports = {
  validateCommand,
};
