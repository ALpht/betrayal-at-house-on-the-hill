(function bootstrapPlayerPage() {
  const status = document.querySelector('[data-status]');
  const state = document.querySelector('[data-state]');
  const location = document.querySelector('[data-location]');
  const movement = document.querySelector('[data-movement]');
  const actions = document.querySelector('[data-actions]');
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
      actions.textContent = [
        data.canConfirm ? '確認移動' : '',
        data.canRegret ? '退回起點' : '',
      ].filter(Boolean).join('／');
    }
  }

  updateStatus(`正在將${roleLabel}連線到房間傳輸層…`);

  const socket = io();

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
