# neon-forge

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hasannulhuda8/neon-forge/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hasannulhuda8/neon-forge/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**NEON FORGE — Siege of the Last Reactor.** A turn-based tactics defence on an
11×8 foundry grid: four cyan mecha — Volt Hound (Dash), Aegis Walker
(Overcharge), Pulse Mantis (EMP Lance) and Forge Beetle (Repair Pulse) — hold
the violet Last Reactor against Ravager Crabs, Pyro Drones and the Obsidian
Titan. Cyan tiles are movement, red is attack range, violet is skill range,
and every shot previews its damage, hit chance and kill before you commit.
Cover crates soak shots, high platforms extend range, molten conduits burn
whoever ends a turn in them, and the enemy AI takes kill shots first, hunts
your weakest mecha second, and shells the reactor when it can. Win the siege
and the next one comes back stronger.

Keyboard + mouse: click a mecha, `1` move, `2` attack, `3` skill, `4` wait,
`Tab` next unit, arrows + `Enter`, `E` end turn, `R` restart.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Static files only, no build step, no network requests. `main.ts` (Node 22)
packages `game/` and `screenshots/` into `/output` with a `dossier.json`.
The seven mecha, the reactor and the foundry floor are hand-painted sprites
in `game/assets/`; screenshot scenes stage deterministically with
`?shot=hero|strike|overcharge|siege`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
