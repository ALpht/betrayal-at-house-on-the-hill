const http = require('node:http');

const PORT_CANDIDATES = [3000, 3001, 3002, 3003];
const HOST = '0.0.0.0';

function createRequestListener() {
  return (req, res) => {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Betrayal LAN MVP bootstrap is running.\n');
  };
}

function createServer() {
  return http.createServer(createRequestListener());
}

function listenOnPort(server, port, host = HOST) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.removeListener('listening', onListening);
      reject(error);
    };

    const onListening = () => {
      server.removeListener('error', onError);
      resolve(server.address().port);
    };

    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

async function startServer(options = {}) {
  const { portCandidates = PORT_CANDIDATES, host = HOST } = options;

  for (const port of portCandidates) {
    const server = createServer();

    try {
      const address = await listenOnPort(server, port, host);

      return {
        server,
        port: address,
        stop: () => closeServer(server),
      };
    } catch (error) {
      await closeServer(server).catch(() => {});

      if (!isAddressInUseError(error)) {
        throw error;
      }
    }
  }

  throw new Error(`Unable to bind to any fixed port: ${portCandidates.join(', ')}`);
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    if (!server.listening) {
      resolve();
      return;
    }

    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function isAddressInUseError(error) {
  return Boolean(error && (error.code === 'EADDRINUSE' || error.code === 'EACCES'));
}

async function main() {
  const started = await startServer();
  console.log(`Listening on http://${HOST}:${started.port}`);

  const shutdown = async (signal) => {
    try {
      await started.stop();
      console.log(`Stopped on ${signal}`);
    } catch (error) {
      console.error(error);
      process.exitCode = 1;
    }
  };

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });

  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  PORT_CANDIDATES,
  closeServer,
  createServer,
  listenOnPort,
  startServer,
};
