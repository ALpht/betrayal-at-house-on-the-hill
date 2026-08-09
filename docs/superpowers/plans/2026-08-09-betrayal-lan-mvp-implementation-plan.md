# Betrayal at House on the Hill LAN MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-room, 3–6 player browser LAN prototype that can complete the first-edition Haunt #1 “The Mummy Walks” with server-authoritative state.

**Architecture:** Use one modular Node.js process to serve static pages, Socket.IO, the Host control surface, and the in-memory game engine. Client messages express intent only; the server validates every command, commits state transitions, and emits permission-filtered public/private snapshots.

**Tech Stack:** Node.js, HTML, CSS, browser JavaScript, Socket.IO, JSON or JavaScript rule data, local script-based tests. Runtime targets: Windows/macOS server and Android/iOS browsers on the same LAN.

## Global Constraints

- One LAN room only; 3–6 players.
- Server is the only trusted source of game state.
- No database; state is memory-only and is lost on server restart.
- Use first-edition rules with official errata; MVP implements only Haunt #1 “The Mummy Walks”.
- UI, logs, documentation, and comments use `zh-TW`.
- Player mobile UI shows text location, private state, and current-turn actions; Host shows the full public map and latest public log entry.
- QR Code uses the detected LAN IPv4; ports are tried in order `3000`, `3001`, `3002`, `3003`.
- Do not modify the Windows/macOS firewall.
- No accounts, passwords, chat, multi-room support, cross-subnet support, CI, cloud deployment, or stress testing.
- Client submits intent only; client cannot choose dice, cards, damage, legal movement, or victory results.
- Do not add official artwork or reproduce complete official card/scenario text in project files.

---

## Development Phases

Each phase must leave the repository in a runnable, testable state and should be committed separately after its tests pass.

### Phase 0: Repository and developer tooling

**Deliverable:** A clean Node.js project that starts with `node server.js` and `npm run dev`, runs local tests, and documents the commands.

**Files:**
- Create: `package.json`
- Create: `server.js`
- Create: `README.md`
- Create: `src/` and `tests/` module directories as needed by later phases
- Test: `tests/smoke.test.js`

Steps:

- [ ] Add the minimal package metadata, scripts, and Socket.IO dependency without adding a database or frontend framework.
- [ ] Add a smoke test that imports the server bootstrap without starting an irreversible process.
- [ ] Implement a minimal HTTP response for the root page and a clean startup/shutdown boundary.
- [ ] Run `node server.js` and verify the process binds to an available port in the fixed list.
- [ ] Run the local test command and verify the smoke test passes.
- [ ] Commit with `chore: bootstrap LAN server project`.

### Phase 1: Static pages and Socket.IO transport

**Deliverable:** Host page and player page load from the same server, and a connected client receives a server heartbeat/state envelope.

**Files:**
- Create: `public/player/index.html`, `public/player/app.js`, `public/player/styles.css`
- Create: `public/host/index.html`, `public/host/app.js`, `public/host/styles.css`
- Create: `src/transport/socketServer.js`
- Create: `src/transport/messageTypes.js`
- Test: `tests/transport/socketServer.test.js`

Steps:

- [ ] Serve both page entry points from the single Node.js process.
- [ ] Define versioned message envelopes with `type`, `requestId`, and payload fields.
- [ ] Add Socket.IO connect/disconnect handling and a harmless `room:state` response.
- [ ] Test that a client can connect, receive the initial envelope, and receive a targeted error for an unknown command.
- [ ] Verify the pages load from both `localhost` and the detected LAN IPv4.
- [ ] Commit with `feat: add shared browser and socket transport`.

### Phase 2: Room, QR join, roles, and reconnect

**Deliverable:** The server can create one room, select 3–6 seats, show a QR join URL, assign a randomized role queue in join order, start automatically, and handle lobby replacement after five minutes.

**Files:**
- Create: `src/room/roomState.js`
- Create: `src/room/roomCommands.js`
- Create: `src/room/reconnectTokens.js`
- Create: `src/network/lanAddress.js`
- Create: `src/network/qrJoinUrl.js`
- Create: `src/data/characters.js`
- Modify: `src/transport/socketServer.js`
- Test: `tests/room/roomCommands.test.js`, `tests/room/reconnectTokens.test.js`, `tests/network/qrJoinUrl.test.js`

Steps:

- [ ] Test target player count validation for 3–6 and rejection of a second room.
- [ ] Test that character IDs are shuffled once, then assigned by join order without replacement.
- [ ] Test that lobby disconnection reserves the player number and role for five minutes, then invalidates the old token and permits replacement.
- [ ] Implement LAN IPv4 detection and fixed port selection for `3000`–`3003`.
- [ ] Generate a QR URL from the selected LAN IPv4 and actual selected port; never generate a `localhost` join URL.
- [ ] Emit lobby state to Host and players with only the agreed public fields.
- [ ] Test automatic start exactly when the target number of connected players is reached.
- [ ] Commit with `feat: add single-room lobby and reconnect slots`.

### Phase 3: Core state machine, commands, and permission-filtered snapshots

**Deliverable:** A server-side command pipeline rejects illegal actions without mutation and emits separate public/private state views.

**Files:**
- Create: `src/game/gameState.js`
- Create: `src/game/gamePhase.js`
- Create: `src/game/commandRouter.js`
- Create: `src/game/commandValidation.js`
- Create: `src/game/publicSnapshot.js`
- Create: `src/game/privateSnapshot.js`
- Create: `src/game/publicLog.js`
- Test: `tests/game/commandValidation.test.js`, `tests/game/snapshots.test.js`

Steps:

- [ ] Define the state shape for room, players, turn state, map, decks, haunt, pause, and latest public log.
- [ ] Test rejection for wrong player, wrong phase, stale request, invalid target, paused game, and unauthorized Host command.
- [ ] Test that private haunt objectives, private cards, and reconnect tokens never appear in another player’s snapshot.
- [ ] Implement command routing as `authenticate → validate → resolve → commit → emit`.
- [ ] Add a monotonic state revision or request guard so stale client commands cannot overwrite newer state.
- [ ] Test that rejected commands leave the exact previous state unchanged.
- [ ] Commit with `feat: add authoritative game command pipeline`.

### Phase 4: Map, rooms, movement, and pending-move confirmation

**Deliverable:** Players can explore a server-generated room graph using first-edition room placement rules, with Host map display and mobile text location.

**Files:**
- Create: `src/data/rooms.js`
- Create: `src/game/mapState.js`
- Create: `src/game/roomPlacement.js`
- Create: `src/game/movement.js`
- Create: `src/game/pendingMove.js`
- Modify: `public/host/app.js`, `public/player/app.js`
- Test: `tests/game/roomPlacement.test.js`, `tests/game/movement.test.js`, `tests/game/pendingMove.test.js`

Steps:

- [ ] Add version-tagged room data for the initial room set, floors, doors, icons, and special connections required by the selected Haunt.
- [ ] Test draw-order behavior: inspect the deck in order, hide invalid tiles, and expose only the first legal tile.
- [ ] Test all legal rotations and reject a client-selected illegal rotation.
- [ ] Test movement reachability and movement-counter limits.
- [ ] Implement `committedState` plus `pendingMove`, including confirm and regret-to-start behavior when the counter reaches zero.
- [ ] Implement immediate movement stop when a rule causes a card draw or other stop event; do not offer regret for that branch.
- [ ] Render the full public map only on Host and text location/action state on player devices.
- [ ] Commit with `feat: add authoritative room exploration and pending movement`.

### Phase 5: Traits, dice, decks, cards, and basic conflict

**Deliverable:** The MVP can resolve the required initial traits, 0/1/2 dice, minimum card subset, card interactions, and basic player conflict through server commands.

**Files:**
- Create: `src/data/cards/omen.js`, `src/data/cards/item.js`, `src/data/cards/event.js`
- Create: `src/game/dice.js`
- Create: `src/game/traits.js`
- Create: `src/game/decks.js`
- Create: `src/game/cardResolution.js`
- Create: `src/game/combat.js`
- Test: `tests/game/dice.test.js`, `tests/game/traits.test.js`, `tests/game/decks.test.js`, `tests/game/combat.test.js`

Steps:

- [ ] Add version-tagged character traits and only the card data required for exploration and The Mummy Walks.
- [ ] Test server-only dice generation and trait-roll totals; never accept a client-provided result.
- [ ] Test Event resolution, Item/Omen ownership, public/private card visibility, and deck return behavior.
- [ ] Test movement stop and Haunt Roll after Omen draw.
- [ ] Test attack target filtering, target confirmation, combat totals, damage, and invalid target rejection.
- [ ] Expose only server-calculated legal card and conflict actions to the active player.
- [ ] Commit with `feat: add traits cards dice and basic conflict`.

### Phase 6: Haunt #1 and victory resolution

**Deliverable:** A full playable The Mummy Walks game with private objectives, Mummy actions, and server-authoritative victory checks.

**Files:**
- Create: `src/data/haunts/haunt-1-mummy-walks.js`
- Create: `src/game/haunt/hauntState.js`
- Create: `src/game/haunt/traitorAssignment.js`
- Create: `src/game/haunt/mummyActions.js`
- Create: `src/game/victory.js`
- Modify: `src/game/gamePhase.js`, `src/game/publicSnapshot.js`, `src/game/privateSnapshot.js`
- Test: `tests/game/haunt/mummyWalks.test.js`, `tests/game/victory.test.js`

Steps:

- [ ] Add a compact, version-tagged data definition for the selected Haunt’s trigger, setup, required entities, private objectives, actions, and victory predicates.
- [ ] Test the dedicated Haunt trigger without implementing the complete Haunt Table.
- [ ] Test exact private distribution: traitor-only data versus non-traitor survivor data.
- [ ] Test Mummy movement, attack, custody, and special rules through validated player commands.
- [ ] Test both victory paths and the maximum-three-line public summary.
- [ ] Test that a revealed traitor becomes public only when the rule state says so.
- [ ] Commit with `feat: add The Mummy Walks haunt`.

### Phase 7: Pause, reconnect, Host controls, restart, and observability

**Deliverable:** A disconnected or manually paused game is safe to resume, and Host can observe/control the single room without seeing hidden information prematurely.

**Files:**
- Create: `src/game/pauseState.js`
- Create: `src/host/hostCommands.js`
- Create: `src/host/hostSnapshot.js`
- Modify: `src/transport/socketServer.js`, `public/host/app.js`, `public/player/app.js`
- Test: `tests/game/pauseReconnect.test.js`, `tests/host/hostCommands.test.js`

Steps:

- [ ] Test immediate pause on any in-game disconnect, including a player who is not active.
- [ ] Test automatic resume only after all players reconnect; manual Host pause requires Host resume and all-player connectivity.
- [ ] Test reconnect snapshots restore committed state and pending interaction without leaking another player’s secrets.
- [ ] Add Host map, turn-order highlight, connection status, latest public notice, QR display, pause, resume, and confirmed restart controls.
- [ ] Test restart from any game phase after confirmation, preserving connections but clearing all game state.
- [ ] Commit with `feat: add host controls and safe pause recovery`.

### Phase 8: LAN acceptance, documentation, and release check

**Deliverable:** A repeatable local acceptance workflow proves the complete MVP on Windows/macOS with Android/iOS browsers.

**Files:**
- Create: `tests/scripts/run-unit-tests.js`
- Create: `tests/scripts/run-multiplayer-smoke.js`
- Modify: `README.md`
- Modify: `docs/superpowers/specs/2026-08-09-betrayal-lan-mvp-design.md` only if implementation decisions are intentionally revised
- Test: all existing unit/state tests plus manual LAN checklist

Steps:

- [ ] Add one fixed command that runs the unit and state test scripts locally.
- [ ] Add a multiplayer smoke script or documented browser procedure for 3–6 simulated clients.
- [ ] Verify QR joining, fixed port fallback, same-LAN access, mobile text UI, Host map, full Mummy Walks completion, disconnect recovery, and restart.
- [ ] Verify no official art, no database, no chat, no multi-room behavior, and no firewall mutation were introduced.
- [ ] Update README with Windows/macOS startup, Android/iOS join, fixed port fallback, firewall note, test command, and known limitations.
- [ ] Commit with `docs: document LAN MVP acceptance workflow`.

## Phase Gates

- Phase 0 gate: server starts and local tests run.
- Phase 1 gate: Host and player pages communicate over Socket.IO.
- Phase 2 gate: 3–6 players can join and receive stable roles.
- Phase 3 gate: illegal commands cannot mutate state or leak private data.
- Phase 4 gate: exploration and pending movement are playable.
- Phase 5 gate: cards, dice, traits, and conflict are server-authoritative.
- Phase 6 gate: The Mummy Walks can end in either valid victory path.
- Phase 7 gate: disconnect, reconnect, pause, and restart are safe.
- Phase 8 gate: full same-LAN acceptance passes.

## Plan Self-Review

- Spec coverage: architecture, room flow, state model, Socket.IO, data boundaries, movement, Haunt, errors, disconnects, testing, and acceptance criteria are mapped to phases.
- Placeholder scan: no `TODO`, `TBD`, or unspecified implementation step is required for a phase to start.
- Scope check: one coherent MVP with sequenced phases; no multi-room, database, or cloud subsystem was added.
- Type/interface consistency: shared concepts are `GameState`, `pendingMove`, `pendingInteraction`, `turnOrder`, permission-filtered snapshots, and command validation; later phases consume only state and command boundaries established earlier.
