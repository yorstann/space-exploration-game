# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/yorstann/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/yorstann/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

ASTRA SURVEY III — pilot the survey ship Kestrel across the Vela Reach, scan nine worlds, a derelict and a crystal anomaly, and bank 1,800 credits before the six-minute survey window closes. Every world you survey pays a bonus that changes the next leg of the route — and the Shard hides a ninth world no chart has ever shown. v3 frames every shot close on the action (a ship you can actually see, a world filling the frame), ends on the win in the world instead of behind a panel, and never lets a label run off the screen.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests — every file the game loads lives under `game/`.

## How to play

- **WASD / Arrow keys** — thrust and steer (the ship drifts, so fly ahead of your turns)
- **E** — scan a nearby site and bank its credits
- **Click** — set a nav beacon; **hold SPACE** to autopilot toward it
- **P** — pause, **ENTER** — launch / fly again

Fuel burns on thrust — crack drifting fuel pods for tanks, or dock slow at Haven Station to refuel. Cinder's heat and the Shard's radiation eat your hull, and the asteroid belt between the orbits hits hard. Every discovery is written to the on-screen log, and the system chart in the corner shows the whole Reach: what is surveyed, what is left, and where the pods drift.

---

<sub>Entered on [make.fun](https://make.fun/?ref=2qd39n6s&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
