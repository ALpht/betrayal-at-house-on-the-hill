# Playwright LAN Smoke Test

- Base URL: http://127.0.0.1:14206
- Session: betrayal-lan-smoke
- Coverage: ui-and-protocol
- Final revision: 5
- Final phase: EXPLORATION
- Active player: 1

## UI checks

- Host create-room control: True
- Player join control: True
- Player reconnect control: True

## Steps

- create-room: {"name":"create-room","visibleOutcome":"玩家加入網址：http://192.168.0.182:14206/player"}
- join-player-1: {"name":"join-player-1","visibleOutcome":"正在等待遊戲狀態。"}
- join-player-2: {"name":"join-player-2","visibleOutcome":"正在等待遊戲狀態。"}
- join-player-3: {"name":"join-player-3","visibleOutcome":"探索階段 · 等待玩家 1 的回合"}
- explore-room: {"name":"explore-room","revision":1,"visibleOutcome":"探索階段 · 你的回合"}
- confirm-move: {"name":"confirm-move","revision":2,"visibleOutcome":"探索階段 · 你的回合"}
- pass-player-1: {"name":"pass-player-1","revision":3,"visibleOutcome":"探索階段 · 等待玩家 2 的回合"}
- pass-player-2: {"name":"pass-player-2","revision":4,"visibleOutcome":"探索階段 · 等待玩家 3 的回合"}
- pass-player-3: {"name":"pass-player-3","revision":5,"visibleOutcome":"探索階段 · 等待玩家 1 的回合"}
- privacy-check: {"name":"privacy-check","publicTokenLeak":false}

## Rejected commands

- None

## Known issues recorded by this run

- The flow reports protocol-only coverage only when visible room creation or player join controls are missing.
- The reconnect-token input is visible and checked for each Player; physical two-device reconnect acceptance remains deferred.
- Console output is preserved in lan-script-console-errors.txt; classify missing static assets separately from gameplay failures.
