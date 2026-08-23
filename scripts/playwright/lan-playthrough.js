async () => {
  const ui = {
    hostCreateControl: Boolean(await page.locator('[data-host-actions] button[data-command="room:create"]').count()),
  };
  const playerPage = await page.context().newPage();
  const origin = await page.evaluate(() => location.origin);
  await playerPage.goto(`${origin}/player`);
  ui.playerJoinControl = Boolean(await playerPage.locator('[data-actions] button[data-command="room:join"]').count());
  ui.playerReconnectControl = Boolean(await playerPage.locator('[data-actions] button[data-command="room:reconnect"]').count());
  await playerPage.close();

  return page.evaluate(async (initialUi) => {
    const sockets = [
      io('/', { autoConnect: false }),
      io('/', { autoConnect: false }),
      io('/', { autoConnect: false }),
      io('/', { autoConnect: false }),
    ];
    const messages = [];
    const steps = [];
    const rejected = [];

    sockets.forEach((socket, index) => {
      socket.on('message', (message) => messages.push({ index, message }));
    });

    const waitFor = (socket, predicate, timeoutMs = 8000) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        socket.off('message', onMessage);
        reject(new Error(`Timed out waiting for browser protocol message; received: ${JSON.stringify(messages.map((entry) => ({ index: entry.index, type: entry.message.type, requestId: entry.message.requestId })))}`));
      }, timeoutMs);

      function onMessage(message) {
        if (!predicate(message)) return;
        clearTimeout(timer);
        socket.off('message', onMessage);
        resolve(message);
      }

      socket.on('message', onMessage);
    });

    const latestPrivate = (playerIndex) => {
      const entries = messages.filter((entry) => (
        entry.index === playerIndex && entry.message.type === 'game:state:private'
      ));
      return entries.at(-1)?.message?.payload || null;
    };

    const latestPublic = () => {
      const entries = messages.filter((entry) => (
        entry.index === 0 && entry.message.type === 'game:state:public'
      ));
      return entries.at(-1)?.message?.payload || null;
    };

    const sendCommand = async (playerIndex, type, baseRevision, payload, requestId) => {
      const socket = sockets[playerIndex];
      const response = waitFor(
        socket,
        (message) => (
          (message.type === 'game:state:private' || message.type === 'error:rejected')
          && message.requestId === requestId
        ),
      );
      socket.emit('message', {
        type: 'game:command',
        requestId,
        payload: { type, baseRevision, payload },
      });
      const result = await response;
      if (result.type === 'error:rejected') {
        rejected.push({ requestId, code: result.payload?.code, message: result.payload?.message });
        return { ok: false, error: result.payload };
      }
      return { ok: true, payload: result.payload };
    };

    try {
      const initialRoomResponses = sockets.map((socket) => (
        waitFor(socket, (message) => message.type === 'room:state')
      ));
      const connectionResponses = sockets.map((socket) => (
        socket.connected
          ? Promise.resolve()
          : new Promise((resolve) => socket.once('connect', resolve))
      ));
      sockets.forEach((socket) => socket.connect());
      await Promise.all([...initialRoomResponses, ...connectionResponses]);

      const createResponse = waitFor(
        sockets[0],
        (message) => message.type === 'room:state' && message.requestId === 'pw-script-create',
      );
      sockets[0].emit('message', {
        type: 'room:create',
        requestId: 'pw-script-create',
        payload: { targetPlayerCount: 3 },
      });
      const created = await createResponse;
      steps.push({ name: 'create-room', roomCode: created.payload.roomCode, targetPlayerCount: created.payload.targetPlayerCount });

      const identities = [];
      let startedResponse;
      let initialPrivateResponses;
      for (let index = 1; index <= 3; index += 1) {
        const identityResponse = waitFor(
          sockets[index],
          (message) => message.type === 'player:identity' && message.requestId === `pw-script-join-${index}`,
        );
        if (index === 3) {
          startedResponse = waitFor(
            sockets[0],
            (message) => message.type === 'game:state:public' && message.payload?.turn?.phase === 'EXPLORATION',
          );
          initialPrivateResponses = [1, 2, 3].map((playerIndex) => waitFor(
            sockets[playerIndex],
            (message) => message.type === 'game:state:private' && message.requestId === 'pw-script-join-3',
          ));
        }
        sockets[index].emit('message', {
          type: 'room:join',
          requestId: `pw-script-join-${index}`,
          payload: {},
        });
        identities.push(await identityResponse);
      }
      const started = await startedResponse;
      await Promise.all(initialPrivateResponses);
      steps.push({
        name: 'join-and-start',
        players: started.payload.players.map((player) => player.playerNumber),
        phase: started.payload.turn.phase,
        revision: started.payload.revision,
      });

      const publicText = JSON.stringify(started.payload);
      const tokensVisible = identities.some((identity) => publicText.includes(identity.payload.token));
      steps.push({ name: 'privacy-check', tokensVisible });
      if (tokensVisible) {
        throw new Error('A reconnect token appeared in a public snapshot.');
      }

      let revision = started.payload.revision;
      for (let turn = 1; turn <= 3; turn += 1) {
        const activePlayerNumber = latestPublic().turn.activePlayerNumber;
        const playerIndex = activePlayerNumber;
        const privateState = latestPrivate(playerIndex);
        if (!privateState) {
          throw new Error(`Missing private snapshot for player ${activePlayerNumber}.`);
        }

        const target = privateState.private.legalActions?.find(
          (action) => action.type === 'game:combat:select-target',
        );
        if (target) {
          const selected = await sendCommand(
            playerIndex,
            'game:combat:select-target',
            revision,
            { targetPlayerNumber: target.targetPlayerNumber },
            `pw-script-combat-select-${turn}`,
          );
          if (selected.ok) {
            revision = selected.payload.revision;
            const resolved = await sendCommand(
              playerIndex,
              'game:combat:resolve',
              revision,
              {},
              `pw-script-combat-resolve-${turn}`,
            );
            if (resolved.ok) revision = resolved.payload.revision;
          }
        } else {
          const placement = privateState.private.movement?.explorationPlacements?.[0];
          if (placement) {
            const explored = await sendCommand(
              playerIndex,
              'move:explore',
              revision,
              placement,
              `pw-script-explore-${turn}`,
            );
            if (explored.ok) {
              revision = explored.payload.revision;
              const confirmed = await sendCommand(
                playerIndex,
                'move:confirm',
                revision,
                {},
                `pw-script-confirm-${turn}`,
              );
              if (confirmed.ok) revision = confirmed.payload.revision;
            }
          }
        }

        const passed = await sendCommand(
          playerIndex,
          'turn:pass',
          revision,
          {},
          `pw-script-pass-${turn}`,
        );
        if (!passed.ok) {
          throw new Error(`Turn ${turn} could not pass: ${passed.error?.code || 'unknown'}`);
        }
        revision = passed.payload.revision;
        steps.push({ name: `turn-${turn}`, player: activePlayerNumber, revision });
      }

      return {
        coverage: initialUi.hostCreateControl && initialUi.playerJoinControl ? 'ui-and-protocol' : 'protocol-only',
        ui: initialUi,
        steps,
        rejected,
        final: {
          revision,
          phase: latestPublic().turn.phase,
          activePlayerNumber: latestPublic().turn.activePlayerNumber,
        },
      };
    } finally {
      sockets.forEach((socket) => socket.disconnect());
    }
  }, ui).then(async (result) => {
    await page.screenshot({ path: 'output/playwright/lan-script-end.png', scale: 'css', type: 'png' });
    return result;
  });
}
