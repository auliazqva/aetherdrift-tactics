# AETHERDRIFT — aurora sky-island tactics

![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/auliazqva/aetherdrift-tactics/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/auliazqva/aetherdrift-tactics/reward.svg)

An original turn-based tactics game built for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

**AETHERDRIFT** leads the Dawnwardens across seven floating isles under
the aurora, out-positioning the Umbral Corsairs on a living grid. Every
unit acts in **initiative order** (the turn strip at the top shows who is
next), blue tiles mark your **move range**, red brackets mark **attack
range**, and hovering a target shows a full **damage forecast** — damage,
crit chance, flanking bonus, counterattack, and whether the hit is lethal.

## Play

Open `game/index.html` in a desktop browser (fully offline, no network),
or serve it:

```
node serve.ts   # then open http://localhost:8080
```

- **Mouse** — click a blue tile to move, click a red target to attack
- **WASD / arrows + Enter** — move the cursor and confirm
- **A** attack · **Q** ability · **F** heal · **E** wait · **U** undo move
- **Tab** next target · **H** help · **M** mute · **P** pause · **R** restart

## What's inside

- **7 unit classes**, each with its own move/range/role and a signature
  ability on a 3-round cooldown: Lancer (Piercing Charge), Bulwark (Aegis
  Guard), Skybow (Rain of Arrows), Stormcaller (Chain Lightning), Mender
  (Radiant Mend), Windrider (Gale Dive, flies over the cloudsea), Shade
  (Venom Fang poison).
- **Terrain that matters**: pinewood gives +2 DEF and blocks arrows and
  spells, highrock gives +2 ATK and +1 range to shooters, aurora moss and
  dawn shrines heal, crystal walls block line of sight, cloudbridges cross
  the cloudsea that only Windriders can fly.
- **Real tactics**: flanking crits, counterattacks, focus fire, poison and
  guard status, healers who cleanse, bosses with health bars, and a scoring
  enemy AI that seeks targets, uses range and terrain, heals its wounded
  and protects its boss.
- **7-mission campaign** with four objective types — rout, seize the
  shrine, survive, defeat the boss — recruits joining as you climb, levels
  between isles, par-round star ratings and a campaign map.
- Procedural canvas art (aurora sky, floating-isle boards, seven unit
  silhouettes per side) and synthesized Web Audio pad + tactical SFX.
  No assets, no network.

Source split (one job per file):

- `game/src/config.js` — classes, terrain, roster, seven missions (pure data)
- `game/src/engine.js` — the pure engine: initiative, Dijkstra movement,
  line of sight, forecasts, abilities, objectives, scoring AI
  (bot-tested headlessly: AI-vs-AI full battles on every mission)
- `game/src/art.js` — procedural painting: sky, tiles, units
- `game/src/render.js` — board, range highlights, turn order, forecast, HUD
- `game/src/screens.js` — title, campaign map, victory, help, pause
- `game/src/audio.js` / `input.js` / `random.js` / `shots.js` / `main.js`
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored library.
- `screenshots/` — four real renders: title over the skyport boss map,
  move+attack ranges with forecast, chain lightning, final victory.

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
