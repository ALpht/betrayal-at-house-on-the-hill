(function bootstrapHostPage() {
  const status = document.querySelector('[data-status]');
  const state = document.querySelector('[data-state]');
  const map = document.querySelector('[data-map]');
  const joinUrl = document.querySelector('[data-join-url]');
  const decks = document.querySelector('[data-decks]');
  const pending = document.querySelector('[data-pending]');
  const publicLog = document.querySelector('[data-public-log]');
  const combat = document.querySelector('[data-combat]');
  const haunt = document.querySelector('[data-haunt]');
  const controls = document.querySelector('[data-host-actions]');
  const createRoomButton = document.querySelector('[data-create-room]');
  const roomTargetCount = document.querySelector('[data-room-target-count]');
  let currentRevision = 0;
  const roleLabel = document.body.dataset.role === 'host' ? '主持人' : '使用者';

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>'"]/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;',
    }[character]));
  }

  function updateStatus(message) {
    status.textContent = message;
  }

  function updateState(value) {
    state.textContent = JSON.stringify(value, null, 2);
    if (joinUrl && value && Object.prototype.hasOwnProperty.call(value, 'joinUrl')) {
      joinUrl.textContent = value.joinUrl
        ? `玩家加入網址：${value.joinUrl}`
        : '玩家加入網址：等待偵測可用的 LAN IPv4 位址。';
    }
  }

  function renderMap(value) {
    if (!map) {
      return;
    }
    const tiles = Array.isArray(value?.map?.tiles) ? value.map.tiles : [];
    const players = Array.isArray(value?.players) ? value.players : [];
    if (tiles.length === 0) {
      map.textContent = '尚未探索房間。';
      return;
    }
    map.innerHTML = tiles.map((tile) => {
      const occupants = players
        .filter((player) => player.location === tile.id)
        .map((player) => `玩家 ${player.playerNumber}`)
        .join('、');
      const position = tile.position ? `（${tile.position.x}, ${tile.position.y}）` : '';
      return `<article class="room-tile"><strong>房間 ${escapeHtml(tile.id)}</strong><span>${escapeHtml(tile.floor || '未知樓層')} ${position}</span>${occupants ? `<span>在場：${escapeHtml(occupants)}</span>` : ''}</article>`;
    }).join('');
  }

  function renderDecks(value) {
    if (!decks) {
      return;
    }
    const summary = value?.decks;
    if (!summary) {
      decks.textContent = '牌堆資料尚未同步。';
      return;
    }
    decks.textContent = [
      `房間牌堆：${summary.room?.remaining ?? 0}`,
      `事件牌：抽牌 ${summary.event?.draw ?? 0}、棄牌 ${summary.event?.discard ?? 0}`,
      `物品牌：抽牌 ${summary.item?.draw ?? 0}、棄牌 ${summary.item?.discard ?? 0}`,
      `預兆牌：抽牌 ${summary.omen?.draw ?? 0}、棄牌 ${summary.omen?.discard ?? 0}`,
    ].join('；');
  }

  function renderPending(value) {
    if (!pending) {
      return;
    }
    const interaction = value?.turn?.pendingInteraction;
    if (!interaction) {
      pending.textContent = '目前沒有待處理互動。';
      return;
    }
    if (interaction.type === 'haunt-roll') {
      pending.textContent = '待處理互動：作祟檢定（Haunt Roll）。';
      return;
    }
    if (interaction.type === 'combat-target') {
      pending.textContent = `待處理互動：選擇玩家 ${interaction.targetPlayerNumber}。`;
      return;
    }
    pending.textContent = '待處理互動：抽牌。';
  }

  function renderPublicLog(value) {
    if (!publicLog) {
      return;
    }
    publicLog.textContent = value?.latestPublicLog?.summary || '尚無公開事件。';
  }

  function renderCombat(value) {
    if (!combat) {
      return;
    }
    const result = value?.combat?.latestResult;
    combat.textContent = result
      ? `戰鬥結果：玩家 ${result.attackerPlayerNumber} 對玩家 ${result.targetPlayerNumber}；攻擊 ${result.attackerTotal}、防禦 ${result.defenderTotal}、傷害 ${result.damage}。`
      : '尚無戰鬥結果。';
  }

  function renderHaunt(value) {
    if (!haunt) return;
    const data = value?.haunt;
    if (!data?.triggered) {
      haunt.textContent = '尚未觸發作祟。';
      return;
    }
    const mummy = data.mummy?.tileId || '未知';
    const outcome = data.outcome ? `；結果：${data.outcome.winner}` : '';
    haunt.textContent = `作祟劇本：${data.scenarioId}；木乃伊位置：${mummy}${outcome}`;
  }

  function renderControls(value) {
    if (!controls) return;
    const hostControls = value?.hostControls || {};
    const buttons = [];
    if (hostControls.canPause) {
      buttons.push('<button type="button" data-command="host:pause">暫停遊戲</button>');
    }
    if (hostControls.canResume) {
      buttons.push('<button type="button" data-command="host:resume">恢復遊戲</button>');
    }
    if (hostControls.canRestart) {
      buttons.push('<button type="button" data-command="host:restart">確認重新開始</button>');
    }
    controls.innerHTML = buttons.join('');
  }

  updateStatus(`正在將${roleLabel}連線到房間傳輸層…`);

  const socket = io();

  if (createRoomButton) {
    createRoomButton.addEventListener('click', () => {
      socket.emit('message', {
        type: 'room:create',
        requestId: 'create-room',
        payload: { targetPlayerCount: Number(roomTargetCount?.value || 3) },
      });
    });
  }

  socket.on('connect', () => {
    updateStatus(`${roleLabel}已連線到 ${socket.nsp}。`);
  });

  socket.on('disconnect', () => {
    updateStatus(`${roleLabel}已中斷與房間傳輸層的連線。`);
  });

  socket.on('message', (envelope) => {
    if (envelope.type === 'room:state') {
      updateStatus(`${roleLabel}已同步共享房間狀態。`);
      updateState(envelope.payload);
      return;
    }

    if (envelope.type === 'game:state:public') {
      currentRevision = envelope.payload?.revision ?? currentRevision;
      renderMap(envelope.payload);
      renderDecks(envelope.payload);
      renderPending(envelope.payload);
      renderPublicLog(envelope.payload);
      renderCombat(envelope.payload);
      renderHaunt(envelope.payload);
      renderControls(envelope.payload);
    }

    updateStatus(`${roleLabel}收到 ${envelope.type} 訊息。`);
    updateState(envelope);
  });

  if (controls) {
    controls.addEventListener('click', (event) => {
      const commandType = event.target?.dataset?.command;
      if (!commandType) return;
      socket.emit('message', {
        type: 'game:command',
        requestId: commandType.replaceAll(':', '-'),
        payload: {
          type: commandType,
          baseRevision: currentRevision,
          payload: commandType === 'host:restart' ? { confirm: true } : {},
        },
      });
    });
  }
}());
