(function bootstrapPlayerPage() {
  const status = document.querySelector('[data-status]');
  const state = document.querySelector('[data-state]');
  const role = document.body.dataset.role || 'player';

  function updateStatus(message) {
    status.textContent = message;
  }

  function updateState(value) {
    state.textContent = JSON.stringify(value, null, 2);
  }

  updateStatus(`Connecting ${role} page to the room transport…`);

  const socket = io();

  socket.on('connect', () => {
    updateStatus(`${role} page connected to ${socket.nsp}.`);
  });

  socket.on('disconnect', () => {
    updateStatus(`${role} page disconnected from the room transport.`);
  });

  socket.on('message', (envelope) => {
    if (envelope.type === 'room:state') {
      updateStatus(`${role} page synced with the shared room state.`);
      updateState(envelope.payload);
      return;
    }

    updateStatus(`${role} page received ${envelope.type}.`);
    updateState(envelope);
  });
}());
