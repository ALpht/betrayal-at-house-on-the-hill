(function bootstrapPlayerPage() {
  const status = document.querySelector('[data-status]');
  const state = document.querySelector('[data-state]');
  const location = document.querySelector('[data-location]');
  const movement = document.querySelector('[data-movement]');
  const actions = document.querySelector('[data-actions]');
  let currentRevision = 0;
  const roleLabel = document.body.dataset.role === 'player' ? '玩家頁面' : '頁面';

  function updateStatus(message) {
    status.textContent = message;
  }

  function updateState(value) {
    state.textContent = JSON.stringify(value, null, 2);
  }

  function renderMovement(value) {
    const data = value?.private?.movement;
    if (!data) {
      return;
    }
    if (location) {
      location.textContent = `目前位置：${data.location || '未知'}`;
    }
    if (movement) {
      movement.textContent = (data.reachableMoves || [])
        .map((move) => `可前往：${move.tileId}`)
        .join('、');
    }
    if (actions) {
      currentRevision = value.revision ?? currentRevision;
      const moveButtons = (data.reachableMoves || []).map((move) => (
        `<button type="button" data-command="move:step" data-tile-id="${move.tileId}">前往 ${move.tileId}</button>`
      ));
      if (data.canConfirm) {
        moveButtons.push('<button type="button" data-command="move:confirm">確認移動</button>');
      }
      if (data.canRegret) {
        moveButtons.push('<button type="button" data-command="move:regret">退回起點</button>');
      }
      (data.explorationPlacements || []).forEach((placement) => {
        moveButtons.push(
          `<button type="button" data-command="move:explore" data-x="${placement.position.x}" data-y="${placement.position.y}" data-rotation="${placement.rotation}">探索（${placement.position.x}, ${placement.position.y}）</button>`,
        );
      });
      actions.innerHTML = moveButtons.join('');
    }
  }

  updateStatus(`正在將${roleLabel}連線到房間傳輸層…`);

  const socket = io();

  if (actions) {
    actions.addEventListener('click', (event) => {
      const target = event.target;
      const commandType = target?.dataset?.command;
      if (!commandType) {
        return;
      }
      const payload = commandType === 'move:step'
        ? { tileId: target.dataset.tileId }
        : commandType === 'move:explore'
          ? {
            position: { x: Number(target.dataset.x), y: Number(target.dataset.y) },
            rotation: Number(target.dataset.rotation),
          }
          : {};
      const requestId = commandType === 'move:step'
        ? `move-step-${target.dataset.tileId}`
        : commandType === 'move:explore'
          ? `move-explore-${target.dataset.x}-${target.dataset.y}-${target.dataset.rotation}`
          : commandType.replace(':', '-');
      socket.emit('message', {
        type: 'game:command',
        requestId,
        payload: {
          type: commandType,
          baseRevision: currentRevision,
          payload,
        },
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

    if (envelope.type === 'game:state:private') {
      renderMovement(envelope.payload);
    }

    updateStatus(`${roleLabel}收到 ${envelope.type} 訊息。`);
    updateState(envelope);
  });
}());
