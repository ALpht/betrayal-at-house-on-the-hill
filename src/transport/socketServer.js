const { Server } = require('socket.io');

const {
  ERROR_REJECTED,
  MESSAGE_EVENT,
  ROOM_STATE,
  createEnvelope,
} = require('./messageTypes');
const { RoomCommandError, createRoomCommands } = require('../room/roomCommands');
const { findLanIPv4 } = require('../network/lanAddress');
const { createPlayerJoinUrl } = require('../network/qrJoinUrl');

function createInitialRoomState() {
  return {
    roomCode: null,
    players: [],
    started: false,
  };
}

function createSocketServer(httpServer, options = {}) {
  const io = new Server(httpServer, {
    serveClient: true,
  });
  const roomCommands = createRoomCommands();

  function getJoinUrl() {
    const address = options.lanAddress || findLanIPv4(options.networkInterfaces);
    const boundAddress = httpServer.address();
    const port = boundAddress && typeof boundAddress === 'object' ? boundAddress.port : null;

    if (!address || !port) {
      return null;
    }

    return createPlayerJoinUrl({ address, port });
  }

  function emitPublicRoomState(requestId = null) {
    const payload = roomCommands.getState ? roomCommands.getPublicState() : createInitialRoomState();
    if (payload.roomCode) {
      payload.joinUrl = getJoinUrl();
    }
    io.emit(MESSAGE_EVENT, createEnvelope(ROOM_STATE, requestId, payload));
  }

  function emitRejected(socket, requestId, type, error) {
    const payload = error instanceof RoomCommandError
      ? { code: error.code, message: error.message }
      : { code: 'invalid-command', message: '無法處理此操作。' };
    if (!(error instanceof RoomCommandError)) {
      payload.rejectedType = type;
    }
    socket.emit(MESSAGE_EVENT, createEnvelope(ERROR_REJECTED, requestId, payload));
  }

  function handleCommand(socket, envelope) {
    const requestId = envelope && Object.prototype.hasOwnProperty.call(envelope, 'requestId')
      ? envelope.requestId
      : null;
    const payload = envelope && envelope.payload && typeof envelope.payload === 'object'
      ? envelope.payload
      : {};

    try {
      if (envelope && envelope.type === 'room:create') {
        const state = roomCommands.createRoom(payload.targetPlayerCount);
        state.joinUrl = getJoinUrl();
        io.emit(MESSAGE_EVENT, createEnvelope(ROOM_STATE, requestId, state));
        return;
      }

      if (envelope && envelope.type === 'room:join') {
        const identity = roomCommands.join(socket.id);
        socket.emit(MESSAGE_EVENT, createEnvelope('player:identity', requestId, identity));
        emitPublicRoomState();
        return;
      }

      if (envelope && envelope.type === 'room:reconnect') {
        const identity = roomCommands.reconnect(payload.token, socket.id);
        if (!identity) {
          throw new RoomCommandError('invalid-reconnect-token', '重連資訊無效或已逾時。');
        }
        socket.emit(MESSAGE_EVENT, createEnvelope('player:identity', requestId, identity));
        emitPublicRoomState();
        return;
      }

      const rejectedType = envelope && Object.prototype.hasOwnProperty.call(envelope, 'type')
        ? envelope.type
        : null;
      socket.emit(MESSAGE_EVENT, createEnvelope(ERROR_REJECTED, requestId, {
        code: 'unknown-command',
        rejectedType,
      }));
    } catch (error) {
      emitRejected(socket, requestId, envelope && envelope.type, error);
    }
  }

  io.on('connection', (socket) => {
    const state = roomCommands.getState ? (() => {
      try {
        return roomCommands.getPublicState();
      } catch (error) {
        return createInitialRoomState();
      }
    })() : createInitialRoomState();
    socket.emit(MESSAGE_EVENT, createEnvelope(ROOM_STATE, null, state));

    socket.on(MESSAGE_EVENT, (envelope) => handleCommand(socket, envelope));
    socket.on('disconnect', () => {
      try {
        if (roomCommands.disconnect(socket.id)) {
          emitPublicRoomState();
        }
      } catch (error) {
        // 未建立房間時，斷線不需要額外處理。
      }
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
