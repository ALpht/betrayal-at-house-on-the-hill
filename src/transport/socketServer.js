const { Server } = require('socket.io');

const {
  ERROR_REJECTED,
  MESSAGE_EVENT,
  ROOM_STATE,
  createEnvelope,
} = require('./messageTypes');

function createInitialRoomState() {
  return {
    roomCode: null,
    players: [],
    started: false,
  };
}

function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    serveClient: true,
  });

  io.on('connection', (socket) => {
    socket.emit(MESSAGE_EVENT, createEnvelope(ROOM_STATE, null, createInitialRoomState()));

    socket.on(MESSAGE_EVENT, (envelope) => {
      const requestId = envelope && Object.prototype.hasOwnProperty.call(envelope, 'requestId')
        ? envelope.requestId
        : null;
      const rejectedType = envelope && Object.prototype.hasOwnProperty.call(envelope, 'type')
        ? envelope.type
        : null;

      socket.emit(MESSAGE_EVENT, createEnvelope(ERROR_REJECTED, requestId, {
        code: 'unknown-command',
        rejectedType,
      }));
    });
  });

  return io;
}

function closeSocketServer(io) {
  if (!io) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    io.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

module.exports = {
  closeSocketServer,
  createInitialRoomState,
  createSocketServer,
};
