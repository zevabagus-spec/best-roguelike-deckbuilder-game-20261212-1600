# best-roguelike-deckbuilder-game-20261212-1600

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/zevabagus-spec/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/zevabagus-spec/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**EMBERFALL — The Ashen Spire.** A complete roguelike deckbuilder in the browser: climb a
branching map of eight floors — battles, elites, rest sites, a merchant, strange events —
drafting a deck of ember arts as you go, then face The Ashen Sovereign at the summit.

## How it plays

- **Combat** is intent-driven: every enemy telegraphs exactly what it will do next
  (attack for X, defend, buff, curse), and the badge is rolled by the same code that
  resolves it, so the promise always lands. You have 3 energy, a 5-card hand, and a
  draw/discard/exhaust cycle with reshuffles.
- **Cards combine into plans**: 30+ cards across attack/skill/power and three rarities —
  Burn stacks that tick and feed Flash Point, Vulnerable/Weak timing, Strength scaling,
  Thorns, kill triggers, curses (Slag) clogging your deck, and upgrades at rest sites.
- **The run differs every time**: a seeded branching spire (every path reaches the boss,
  a rest is guaranteed before the summit), 11 enemy kinds plus 3 elites and a boss,
  14 relics, a merchant (cards, relics, removal, feasts), and 5 story events with real
  trade-offs. The same seed always deals the same spire.
- **Feel**: cards lift and snap, damage numbers float, big hits shake the stage, embers
  drift over a painted backdrop, and every sound is synthesised live with WebAudio —
  no audio files, no network, no libraries.

## Approach

The game is split into files with one job each: `cards.js` / `enemies.js` / `relics.js`
are pure data, `combat.js` is the rules engine (state transitions returning FX events),
`map.js` generates the spire, `run.js` holds rewards/shop/events, `render.js` turns
state into DOM (cards and intent badges stay crisp at any size) over a canvas-painted
backdrop, `audio.js` synthesises sound, and `shots.js` stages screenshot scenes by
playing the real rules forward with an autopilot. Balance was checked by simulating
hundreds of autopilot runs headlessly.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` from any static server. Click a card to play it (click an
enemy to target), `1`–`9` select a card, `E` ends the turn, `D` views your deck.
`?seed=N` pins a run; `?shot=cover|map|reward|boss&seed=N` stages the screenshots.

---

<sub>Entered on [make.fun](https://make.fun/?ref=pkrtjm47&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
