# Playwright LAN Smoke Test

- Base URL: http://127.0.0.1:10828
- Session: betrayal-lan-final-2
- Coverage: protocol-only
- Final revision: 5
- Final phase: EXPLORATION
- Active player: 1

## UI checks

- Host create-room control: False
- Player join control: False
- Player reconnect control: False

## Steps

- create-room: {"name":"create-room","roomCode":"LAN","targetPlayerCount":3}
- join-and-start: {"name":"join-and-start","players":[1,2,3],"phase":"EXPLORATION","revision":0}
- privacy-check: {"name":"privacy-check","tokensVisible":false}
- turn-1: {"name":"turn-1","player":1,"revision":3}
- turn-2: {"name":"turn-2","player":2,"revision":4}
- turn-3: {"name":"turn-3","player":3,"revision":5}

## Rejected commands

- None

## Known issues recorded by this run

- The flow is protocol-only when the current UI does not expose room creation or player join controls.
- The Player page does not expose a reconnect-token input; physical reconnect acceptance remains deferred.
- Console output is preserved in lan-script-console-errors.txt; classify missing static assets separately from gameplay failures.
