// shots.js — staged screenshot scenes (?shot=cover|range|combat|victory).
// Each builds a real battle through the engine, then arranges a peak
// moment: cover over the skyport boss map, a Skybow's move+attack ranges
// with forecast, a Stormcaller chain-lightning strike, and victory with
// campaign stars. All pixels are the game's own renderer.
import { createBattle, reachable, attackTiles, forecast, log } from './engine.js';
import { boardGeom, tileCenter } from './render.js';

function place(state, name, x, y, hpFrac = 1) {
  const u = state.units.find((v) => v.name === name);
  if (u) { u.x = x; u.y = y; u.hp = Math.max(1, Math.round(u.maxhp * hpFrac)); }
  return u;
}
function makeCurrent(state, name) {
  const u = state.units.find((v) => v.name === name);
  state.queue = [u.id, ...state.queue.filter((id) => id !== u.id)];
  state.turnIdx = 0;
  state.units.forEach((v) => { v.acted = v.id !== u.id && Math.random() < 0.4; });
  u.acted = false;
  return u;
}

export function setupShot(name, ui, api) {
  if (name === 'cover') {
    // Skyport boss map, mid-battle, behind the title veil.
    const state = createBattle(5, 777);
    ui.state = state; ui.screen = 'title'; ui.mode = 'move';
    state.round = 3;
    place(state, 'Kael', 7, 5, 0.86); place(state, 'Sora', 6, 7, 1);
    place(state, 'Mira', 8, 7, 0.92); place(state, 'Bram', 8, 5, 0.74);
    place(state, 'Yuna', 9, 6, 0.88); place(state, 'Fenn', 10, 4, 0.95);
    place(state, 'Vex', 9, 3, 0.8);
    state.units.filter((u) => u.side === 'enemy').forEach((u, i) => { u.hp = Math.round(u.maxhp * (0.55 + (i % 4) * 0.13)); });
    const boss = state.units.find((u) => u.boss);
    if (boss) boss.hp = 34;
    makeCurrent(state, 'Kael');
    ui.cursor = { x: 6, y: 1 };
    ui.prompt = '';
    state.log = [];
    log(state, 'Kael charges the skyport causeway!', 'hit');
    log(state, 'Morvain: "The aurora belongs to the Corsairs now."', 'hurt');
  } else if (name === 'range') {
    // Pinewood: Sora the Skybow selected — blue move range, red attack
    // range, forecast card, turn order strip all on screen.
    const state = createBattle(1, 4242);
    ui.state = state; ui.screen = 'battle';
    state.round = 2;
    place(state, 'Kael', 4, 5, 0.9); place(state, 'Bram', 5, 6, 1);
    place(state, 'Mira', 3, 6, 0.95); place(state, 'Yuna', 4, 7, 0.85);
    const sora = place(state, 'Sora', 5, 4, 1);
    const foes = state.units.filter((u) => u.side === 'enemy');
    const target = foes[0];
    target.x = 8; target.y = 3; target.hp = Math.round(target.maxhp * 0.72);
    foes[1].x = 9; foes[1].y = 5; foes[2].x = 7; foes[2].y = 6;
    foes[2].hp = Math.round(foes[2].maxhp * 0.6);
    makeCurrent(state, 'Sora');
    ui.mode = 'move';
    ui.reach = reachable(state, sora);
    ui.actionKind = 'attack';
    ui.targetTiles = attackTiles(state, sora);
    ui.cursor = { x: target.x, y: target.y };
    ui.hoverUnit = target;
    ui.forecast = { attacker: sora, target, ability: false, f: forecast(state, sora, target) };
    ui.prompt = "Sora's turn — blue: move · red: bow range 2–3";
    ui.buttons = [
      { label: '⚔ Attack (A)', action: 'kind', data: 'attack', col: 0, row: 0, active: true },
      { label: '✦ Rain of Arrows (Q)', action: 'kind', data: 'ability', col: 1, row: 0 },
      { label: '⏭ Wait (E)', action: 'wait', col: 0, row: 1 },
      { label: '? Help (H)', action: 'help', col: 1, row: 1 },
    ];
    log(state, 'Sora draws on the pinewood ambushers.', 'hit');
    log(state, 'Bram holds the mossy hollow. +3 HP.', 'heal');
  } else if (name === 'combat') {
    // Aurora Hollow: Yuna's Chain Lightning arcs between clustered foes.
    const state = createBattle(3, 9001);
    ui.state = state; ui.screen = 'battle';
    state.round = 4;
    place(state, 'Kael', 4, 4, 0.78); place(state, 'Bram', 5, 5, 0.66);
    place(state, 'Mira', 6, 5, 0.9); place(state, 'Sora', 3, 5, 0.84);
    place(state, 'Fenn', 7, 2, 0.92); place(state, 'Vex', 8, 4, 0.7);
    const yuna = place(state, 'Yuna', 5, 3, 0.88);
    const foes = state.units.filter((u) => u.side === 'enemy');
    foes[0].x = 7; foes[0].y = 3; foes[0].hp = 9;
    foes[1].x = 8; foes[1].y = 2; foes[1].hp = Math.round(foes[1].maxhp * 0.55);
    foes[2].x = 2; foes[2].y = 2; foes[3].x = 9; foes[3].y = 5;
    foes[4].x = 6; foes[4].y = 7; foes[5].x = 5; foes[5].y = 0;
    foes[5].hp = Math.round(foes[5].maxhp * 0.8);
    makeCurrent(state, 'Yuna');
    ui.mode = 'action'; ui.actionKind = 'ability';
    ui.targetTiles = foes.filter((f) => Math.abs(f.x - yuna.x) + Math.abs(f.y - yuna.y) <= 2)
      .map((f) => ({ x: f.x, y: f.y }));
    ui.cursor = { x: foes[0].x, y: foes[0].y };
    ui.hoverUnit = foes[0];
    ui.forecast = {
      attacker: yuna, target: foes[0], ability: true,
      f: forecast(state, yuna, foes[0], { bonus: 2 }),
    };
    const g = boardGeom(state);
    const c1 = tileCenter(g, foes[0].x, foes[0].y);
    const c2 = tileCenter(g, foes[1].x, foes[1].y);
    ui.beams = [
      { from: yuna, to: foes[0], color: '#c39bff', jagged: true, life: 99 },
      { from: foes[0], to: foes[1], color: '#e0c8ff', jagged: true, life: 99 },
    ];
    ui.floaters = [
      { x: c1.x, y: c1.y - 46, text: '-14 CRIT!', color: '#ffd166', life: 99, size: 30 },
      { x: c2.x, y: c2.y - 46, text: '-8 ⚡', color: '#c39bff', life: 99, size: 25 },
    ];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      ui.particles.push({
        x: c1.x + Math.cos(a) * (14 + (i % 5) * 7), y: c1.y - 12 + Math.sin(a) * 16,
        vx: 0, vy: 0, r: 2.6, color: i % 2 ? '#c39bff' : '#ffffff', life: 99,
      });
    }
    ui.prompt = 'Yuna: Chain Lightning — arcs to a second foe!';
    ui.buttons = [
      { label: '⚔ Attack (A)', action: 'kind', data: 'attack', col: 0, row: 0 },
      { label: '✦ Chain Lightning (Q)', action: 'kind', data: 'ability', col: 1, row: 0, active: true },
      { label: '⏭ Wait (E)', action: 'wait', col: 0, row: 1 },
      { label: '↩ Undo move (U)', action: 'undo', col: 1, row: 1 },
    ];
    log(state, 'Yuna calls the aurora down — CRITICAL!', 'hit');
    log(state, 'Lightning arcs to the next Corsair.', 'hit');
  } else if (name === 'victory') {
    // Final isle won: victory panel, stars and battle ledger over the grid.
    const state = createBattle(6, 31337);
    ui.state = state; ui.screen = 'end'; ui.mode = 'over';
    state.round = 9;
    state.over = 'win';
    state.stats = { dealt: 214, taken: 96, kills: 9, losses: 1, heals: 47 };
    place(state, 'Kael', 5, 3, 0.62); place(state, 'Sora', 4, 4, 0.8);
    place(state, 'Mira', 6, 4, 0.9); place(state, 'Bram', 5, 2, 0.55);
    place(state, 'Yuna', 7, 3, 0.74); place(state, 'Fenn', 8, 2, 0.88);
    place(state, 'Vex', 6, 1, 0.7);
    state.units.filter((u) => u.side === 'enemy').forEach((u) => { u.hp = 0; });
    ui.stars = [3, 3, 2, 3, 2, 3, 3];
    ui.unlocked = 6;
    ui.cursor = { x: 6, y: 0 };
    ui.prompt = '';
    state.log = [];
    log(state, 'The Umbral Regent falls. The aurora is safe!', 'win');
  }
}
