(function bootstrapHostPage() {
  const status = document.querySelector('[data-status]');
  const state = document.querySelector('[data-state]');
  const joinUrl = document.querySelector('[data-join-url]');
  const roleLabel = document.body.dataset.role === 'host' ? '主機頁面' : '頁面';

  function updateStatus(message) {
    status.textContent = message;
  }

  function updateState(value) {
    state.textContent = JSON.stringify(value, null, 2);
    if (joinUrl && value && Object.prototype.hasOwnProperty.call(value, 'joinUrl')) {
      joinUrl.textContent = value.joinUrl
        ? `玩家加入網址：${value.joinUrl}`
        : '玩家加入網址：找不到區域網路 IPv4 位址';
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

    updateStatus(`${roleLabel}收到 ${envelope.type} 訊息。`);
    updateState(envelope);
  });
}());
