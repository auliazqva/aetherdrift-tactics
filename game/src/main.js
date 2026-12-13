// main.js — glue for AETHERDRIFT: campaign state, turn flow (player
// move → action, Corsair AI activations), FX sequencing for engine
// events, input routing, and the render loop. Engine rules live in
// engine.js; this file only presents them.
import { CLASSES, MISSIONS } from './config.js';
import {
  createBattle, current, reachable, pathTo, canHit, forecast, activate,
  advance, aiChoose, alive, unitAt, key, dist,
} from './engine.js';
import { drawBattle, boardGeom, tileCenter } from './render.js';
import { drawTitle, drawCampaign, drawEnd, drawHelp, drawPause } from './screens.js';
import { attachInput, tileAt, hitRegion } from './input.js';
import { ensureAudio, sfx, toggleMute, isMuted } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;
const shot = params.get('shot');

const ui = {
  screen: 'title', state: null, mode: 'move', actionKind: 'attack',
  cursor: null, hoverUnit: null, forecast: null, healForecast: null,
  reach: null, targetTiles: null, path: null, buttons: [], prompt: '',
  floaters: [], beams: [], particles: [], banner: null, animPos: new Map(),
  geom: null, unlocked: 0, stars: Array(MISSIONS.length).fill(0),
  help: false, paused: false,
};
try {
  const saved = JSON.parse(localStorage.getItem('aetherdrift') || 'null');
  if (saved) { ui.unlocked = saved.unlocked || 0; ui.stars = saved.stars || ui.stars; }
} catch { /* file:// without storage is fine */ }
function persist() {
  try { localStorage.setItem('aetherdrift', JSON.stringify({ unlocked: ui.unlocked, stars: ui.stars })); } catch { /* ignore */ }
}

let regions = [];
let preMove = null;      // {x, y} before the current unit moved (undo)
let fxQueue = [];        // pending visual events
let fxBusyUntil = 0;
let enemyAt = 0;         // timestamp to run the next Corsair activation
let moveAnim = null;     // {unit, path, started, done}

function startMission(idx) {
  ui.state = createBattle(idx, seed + idx * 101);
  ui.screen = 'battle';
  ui.floaters = []; ui.beams = []; ui.particles = []; fxQueue = []; moveAnim = null;
  banner(ui.state.mission.name.split('· ')[1] || ui.state.mission.name);
  setupTurn();
}
function banner(text) { ui.banner = { text, life: 1.6 }; }

function setupTurn() {
  const state = ui.state;
  ui.forecast = null; ui.healForecast = null; ui.path = null;
  if (state.over) return finishBattle();
  const cur = current(state);
  if (!cur) { advance(state); return setupTurn(); }
  ui.cursor = { x: cur.x, y: cur.y };
  preMove = null;
  if (cur.side === 'player') {
    ui.mode = 'move';
    ui.reach = reachable(state, cur);
    ui.targetTiles = null;
    ui.prompt = `${cur.name}'s turn — blue tiles: move (click own tile to act here)`;
    if (!shot) sfx.turn();
  } else {
    ui.mode = 'enemy';
    ui.reach = null; ui.targetTiles = null;
    ui.prompt = `Corsairs moving — ${cur.name} (${CLASSES[cur.cls].name})…`;
    enemyAt = performance.now() + 650;
  }
  refreshTargets();
}

function finishBattle() {
  const state = ui.state;
  if (state.over === 'win') {
    const stars = state.round <= state.mission.par ? 3 : state.round <= state.mission.par + 3 ? 2 : 1;
    ui.stars[state.mapIdx] = Math.max(ui.stars[state.mapIdx], stars);
    ui.unlocked = Math.max(ui.unlocked, Math.min(MISSIONS.length - 1, state.mapIdx + 1));
    persist();
    sfx.win();
  } else sfx.lose();
  ui.screen = 'end';
  ui.mode = 'over'; ui.reach = null; ui.targetTiles = null; ui.prompt = '';
}

// Targets for the chosen action kind, from the current unit's tile.
function refreshTargets() {
  const state = ui.state, cur = current(state);
  ui.targetTiles = null;
  if (!cur || cur.side !== 'player' || ui.mode !== 'action') { buildButtons(); return; }
  const foes = alive(state, 'enemy'), allies = alive(state, 'player');
  if (ui.actionKind === 'attack') {
    ui.targetTiles = foes.filter((f) => canHit(state, cur, f)).map((f) => ({ x: f.x, y: f.y }));
  } else if (ui.actionKind === 'heal') {
    ui.targetTiles = allies.filter((a) => dist(a, cur) <= 2 && a.hp < a.maxhp).map((a) => ({ x: a.x, y: a.y }));
  } else if (ui.actionKind === 'ability') {
    if (cur.cls === 'bulwark') ui.targetTiles = [{ x: cur.x, y: cur.y }];
    else if (cur.cls === 'mender') ui.targetTiles = allies.filter((a) => dist(a, cur) <= 2).map((a) => ({ x: a.x, y: a.y }));
    else if (cur.cls === 'skybow') {
      ui.targetTiles = [];
      for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
        const d = Math.abs(x - cur.x) + Math.abs(y - cur.y);
        if (d >= 2 && d <= 4) ui.targetTiles.push({ x, y });
      }
    } else ui.targetTiles = foes.filter((f) => canHit(state, cur, f)).map((f) => ({ x: f.x, y: f.y }));
  }
  buildButtons();
}

function buildButtons() {
  const state = ui.state, cur = state && current(state);
  ui.buttons = [];
  if (ui.screen !== 'battle' || !cur || cur.side !== 'player' || state.over) return;
  if (ui.mode === 'move') {
    ui.buttons = [
      { label: '⚔ Act here', action: 'actHere', col: 0, row: 0 },
      { label: '⏭ Wait (E)', action: 'wait', col: 1, row: 0 },
      { label: '? Help (H)', action: 'help', col: 0, row: 1 },
      { label: isMuted() ? '🔇 Unmute (M)' : '🔊 Mute (M)', action: 'mute', col: 1, row: 1 },
    ];
  } else if (ui.mode === 'action') {
    const c = CLASSES[cur.cls];
    ui.buttons = [
      { label: '⚔ Attack (A)', action: 'kind', data: 'attack', col: 0, row: 0, active: ui.actionKind === 'attack' },
      {
        label: cur.cooldown > 0 ? `✦ ${c.ability} (${cur.cooldown})` : `✦ ${c.ability} (Q)`,
        action: 'kind', data: 'ability', col: 1, row: 0,
        active: ui.actionKind === 'ability', disabled: cur.cooldown > 0,
      },
    ];
    if (cur.cls === 'mender') {
      ui.buttons.push({ label: '✚ Heal (F)', action: 'kind', data: 'heal', col: 0, row: 1, active: ui.actionKind === 'heal' });
    }
    ui.buttons.push(
      { label: '⏭ Wait (E)', action: 'wait', col: cur.cls === 'mender' ? 1 : 0, row: 1 },
      { label: '↩ Undo move (U)', action: 'undo', col: cur.cls === 'mender' ? 0 : 1, row: cur.cls === 'mender' ? 2 : 1, disabled: !preMove },
    );
  }
}

function enterActionMode() {
  const cur = current(ui.state);
  ui.mode = 'action';
  ui.reach = null; ui.path = null;
  // Menders default to healing when a wounded ally is in reach.
  ui.actionKind = cur.cls === 'mender'
    && alive(ui.state, 'player').some((a) => dist(a, cur) <= 2 && a.hp <= a.maxhp - 5)
    ? 'heal' : 'attack';
  ui.prompt = `${cur.name}: choose a target, ability, or Wait`;
  refreshTargets();
}

// ---- FX sequencing -------------------------------------------------------
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
    ui.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, r: 2 + Math.random() * 3, color, life: 0.8 });
  }
}
function playEvents(events, done) {
  fxQueue = events.slice();
  fxQueue.push({ type: '__done', done });
  stepFx();
}
function stepFx() {
  const ev = fxQueue.shift();
  if (!ev) return;
  const g = ui.geom || boardGeom(ui.state);
  const at = (u) => tileCenter(g, u.x, u.y);
  if (ev.type === '__done') { ev.done?.(); return; }
  if (ev.type === 'move' && ev.path.length > 1) {
    moveAnim = { unit: ev.unit, path: ev.path, started: performance.now() };
    sfx.move();
    return; // loop advances it, then calls stepFx
  }
  let wait = 420;
  if (ev.type === 'hit' || ev.type === 'counter') {
    const c = at(ev.to);
    ui.beams.push({ from: ev.from, to: ev.to, color: ev.crit ? '#ffd166' : '#ff8fab', jagged: false, life: 0.55 });
    ui.floaters.push({ x: c.x, y: c.y - 34, text: `-${ev.amount}${ev.crit ? ' CRIT!' : ''}`, color: ev.crit ? '#ffd166' : '#ff8fab', life: 1.15, size: ev.crit ? 30 : 24 });
    burst(c.x, c.y - 10, ev.crit ? '#ffd166' : '#ff8fab');
    if (ev.from.cls === 'skybow') sfx.bow(); else if (ev.crit) sfx.crit(); else sfx.hit();
    if (ev.to.hp <= 0) sfx.fall();
  } else if (ev.type === 'chain') {
    const c = at(ev.to);
    ui.beams.push({ from: ev.from, to: ev.to, color: '#c39bff', jagged: true, life: 0.55 });
    ui.floaters.push({ x: c.x, y: c.y - 34, text: `-${ev.amount} ⚡`, color: '#c39bff', life: 1.15, size: 24 });
    burst(c.x, c.y - 10, '#c39bff');
    sfx.zap();
  } else if (ev.type === 'volley') {
    const c = tileCenter(g, ev.x, ev.y);
    ui.floaters.push({ x: c.x, y: c.y - 40, text: 'RAIN OF ARROWS', color: '#95e06c', life: 1.1, size: 20 });
    burst(c.x, c.y, '#95e06c', 26);
    sfx.bow(); wait = 520;
  } else if (ev.type === 'heal' || ev.type === 'terrainHeal') {
    const c = at(ev.to || ev.unit);
    ui.floaters.push({ x: c.x, y: c.y - 34, text: `+${ev.amount} ✚`, color: '#7bf0b2', life: 1.1, size: 23 });
    burst(c.x, c.y - 12, '#7bf0b2', 12);
    sfx.heal();
  } else if (ev.type === 'guard') {
    const c = at(ev.unit);
    ui.floaters.push({ x: c.x, y: c.y - 38, text: '⛨ AEGIS +3 DEF', color: '#7bd3f7', life: 1.1, size: 20 });
    burst(c.x, c.y - 8, '#7bd3f7', 14);
    sfx.guard();
  } else if (ev.type === 'poison') {
    const c = at(ev.unit);
    ui.floaters.push({ x: c.x, y: c.y - 34, text: `-${ev.amount} ☠`, color: '#9be15d', life: 1.1, size: 22 });
    wait = 380;
  } else wait = 60;
  fxBusyUntil = performance.now() + wait;
  setTimeout(stepFx, wait);
}
const fxBusy = () => fxQueue.length > 0 || moveAnim || performance.now() < fxBusyUntil;

function endActivation(events) {
  playEvents(events, () => {
    if (ui.state.over) return finishBattle();
    const upkeep = advance(ui.state);
    if (ui.state.over) return finishBattle();
    setupTurn();
    if (upkeep.length) playEvents(upkeep, () => { if (ui.state.over) finishBattle(); });
  });
}

function runEnemyTurn() {
  const state = ui.state, cur = current(state);
  if (!cur || cur.side !== 'enemy' || state.over) return;
  const choice = aiChoose(state, cur);
  const events = activate(state, cur, choice.moveTo, choice.action);
  endActivation(events);
}

// ---- Player actions ------------------------------------------------------
function playerMoveTo(tile) {
  const state = ui.state, cur = current(state);
  const node = ui.reach?.get(key(tile.x, tile.y));
  if (!node) { sfx.denied(); return; }
  if (tile.x === cur.x && tile.y === cur.y) return enterActionMode();
  preMove = { x: cur.x, y: cur.y };
  const path = pathTo(ui.reach, tile.x, tile.y);
  cur.moved = node.cost;
  cur.x = tile.x; cur.y = tile.y;
  ui.mode = 'anim';
  playEvents([{ type: 'move', unit: cur, path }], () => enterActionMode());
}
function playerAction(action) {
  const state = ui.state, cur = current(state);
  const events = activate(state, cur, null, action);
  ui.mode = 'anim'; ui.targetTiles = null; ui.forecast = null; ui.healForecast = null;
  buildButtons();
  endActivation(events);
}
function clickTile(tile) {
  const state = ui.state, cur = current(state);
  if (!cur || cur.side !== 'player' || fxBusy()) return;
  ui.cursor = tile;
  if (ui.mode === 'move') return playerMoveTo(tile);
  if (ui.mode !== 'action') return;
  const target = unitAt(state, tile.x, tile.y);
  const inTargets = ui.targetTiles?.some((t) => t.x === tile.x && t.y === tile.y);
  if (!inTargets) { sfx.denied(); return; }
  if (ui.actionKind === 'attack' && target) playerAction({ kind: 'attack', targetId: target.id });
  else if (ui.actionKind === 'heal' && target) playerAction({ kind: 'heal', targetId: target.id });
  else if (ui.actionKind === 'ability') {
    if (cur.cls === 'bulwark') playerAction({ kind: 'ability' });
    else if (cur.cls === 'skybow') playerAction({ kind: 'ability', x: tile.x, y: tile.y });
    else if (target) playerAction({ kind: 'ability', targetId: target.id });
  }
}

function doRegion(action, data) {
  ensureAudio();
  if (action === 'start') startMission(0);
  else if (action === 'campaign') { ui.screen = 'campaign'; ui.help = false; ui.paused = false; }
  else if (action === 'back') ui.screen = ui.state && !ui.state.over && ui.fromBattle ? 'battle' : 'title';
  else if (action === 'mission') startMission(data);
  else if (action === 'next') startMission(ui.state.mapIdx + 1);
  else if (action === 'retry') startMission(ui.state.mapIdx);
  else if (action === 'help') ui.help = true;
  else if (action === 'closeHelp') ui.help = false;
  else if (action === 'resume') ui.paused = false;
  else if (action === 'mute') { toggleMute(); buildButtons(); }
  else if (action === 'actHere') enterActionMode();
  else if (action === 'wait') playerAction({ kind: 'wait' });
  else if (action === 'kind') { ui.actionKind = data; sfx.select(); refreshTargets(); }
  else if (action === 'undo' && preMove) {
    const cur = current(ui.state);
    cur.x = preMove.x; cur.y = preMove.y; cur.moved = 0; preMove = null;
    ui.mode = 'move'; ui.reach = reachable(ui.state, cur); ui.targetTiles = null;
    ui.prompt = `${cur.name}'s turn — blue tiles: move`;
    buildButtons();
  }
}

function updateHover(p) {
  if (!ui.state || ui.screen !== 'battle') return;
  const tile = tileAt(ui.geom, ui.state, p);
  if (tile) ui.cursor = tile;
  refreshForecast();
}
function refreshForecast() {
  const state = ui.state;
  ui.forecast = null; ui.healForecast = null; ui.hoverUnit = null; ui.path = null;
  if (!state || !ui.cursor) return;
  const hovered = unitAt(state, ui.cursor.x, ui.cursor.y);
  ui.hoverUnit = hovered;
  const cur = current(state);
  if (!cur || cur.side !== 'player') return;
  if (ui.mode === 'move' && ui.reach?.has(key(ui.cursor.x, ui.cursor.y))) {
    ui.path = pathTo(ui.reach, ui.cursor.x, ui.cursor.y);
  }
  if (hovered && hovered.side === 'enemy' && canHit(state, cur, hovered)) {
    const ability = ui.mode === 'action' && ui.actionKind === 'ability';
    const bonus = ability ? (cur.cls === 'windrider' ? 5 : cur.cls === 'lancer' ? 4 : 2) : 0;
    ui.forecast = {
      attacker: cur, target: hovered, ability,
      f: forecast(state, cur, hovered, { bonus, ignoreDef: ability && cur.cls === 'lancer' }),
    };
  } else if (hovered && hovered.side === 'player' && cur.cls === 'mender' && dist(hovered, cur) <= 2) {
    const amount = ui.actionKind === 'ability' ? 18 : 12;
    ui.healForecast = { healer: cur, target: hovered, amount: Math.min(amount, hovered.maxhp - hovered.hp) };
  }
}

attachInput(canvas, {
  onMove: updateHover,
  onClick: (p, button) => {
    ensureAudio();
    const region = hitRegion(regions, p);
    if (region) return doRegion(region.action, region.data);
    if (ui.help || ui.paused) return;
    if (ui.screen === 'battle' && button === 0) {
      const tile = tileAt(ui.geom, ui.state, p);
      if (tile) { sfx.select(); clickTile(tile); refreshForecast(); }
    } else if (button === 2 && ui.screen === 'battle' && ui.mode === 'action') {
      doRegion('undo');
    }
  },
  onKey: (k) => {
    ensureAudio();
    if (k === 'h') { ui.help = !ui.help; return; }
    if (k === 'm') { toggleMute(); buildButtons(); return; }
    if (ui.help) return;
    if (k === 'p' && ui.screen === 'battle') { ui.paused = !ui.paused; return; }
    if (ui.paused) return;
    if (ui.screen === 'title' && (k === 'enter' || k === ' ')) return startMission(0);
    if (ui.screen === 'end' && k === 'enter') {
      return ui.state.over === 'win' && ui.state.mapIdx < MISSIONS.length - 1
        ? startMission(ui.state.mapIdx + 1) : startMission(ui.state.mapIdx);
    }
    if (ui.screen !== 'battle') return;
    const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    if (k === 'a' && ui.mode === 'action') { ui.actionKind = 'attack'; return refreshTargets(); }
    if (dirs[k]) {
      const [dx, dy] = dirs[k];
      ui.cursor = {
        x: Math.max(0, Math.min(ui.state.W - 1, (ui.cursor?.x || 0) + dx)),
        y: Math.max(0, Math.min(ui.state.H - 1, (ui.cursor?.y || 0) + dy)),
      };
      return refreshForecast();
    }
    if (k === 'enter' || k === ' ') return clickTile(ui.cursor);
    if (k === 'q' && ui.mode === 'action' && current(ui.state)?.cooldown === 0) { ui.actionKind = 'ability'; return refreshTargets(); }
    if (k === 'f' && ui.mode === 'action') { ui.actionKind = 'heal'; return refreshTargets(); }
    if (k === 'e' && current(ui.state)?.side === 'player' && !fxBusy()) return playerAction({ kind: 'wait' });
    if (k === 'u') return doRegion('undo');
    if (k === 'r') return startMission(ui.state.mapIdx);
    if (k === 'tab') {
      const targets = ui.targetTiles || [];
      if (targets.length) {
        const i = targets.findIndex((t) => t.x === ui.cursor?.x && t.y === ui.cursor?.y);
        ui.cursor = targets[(i + 1) % targets.length];
        refreshForecast();
      }
    }
  },
});

// ---- Boot + loop ---------------------------------------------------------
ui.state = createBattle(5, seed); // skyport backdrop behind the title
ui.cursor = { x: 6, y: 4 };
if (shot) setupShot(shot, ui, { startMission, setupTurn, enterActionMode, refreshTargets, refreshForecast, banner });
buildButtons();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Move animation along path.
  if (moveAnim) {
    const per = 110;
    const elapsed = Math.max(0, now - moveAnim.started);
    const seg = Math.max(0, Math.min(moveAnim.path.length - 2, Math.floor(elapsed / per)));
    const frac = Math.min(1, (elapsed - seg * per) / per);
    const a = moveAnim.path[seg], b = moveAnim.path[seg + 1];
    ui.animPos.set(moveAnim.unit.id, { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac });
    if (elapsed >= (moveAnim.path.length - 1) * per) {
      ui.animPos.delete(moveAnim.unit.id);
      moveAnim = null;
      stepFx();
    }
  }
  for (const f of ui.floaters) { f.y -= 34 * dt; f.life -= dt; }
  ui.floaters = ui.floaters.filter((f) => f.life > 0);
  for (const p of ui.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }
  ui.particles = ui.particles.filter((p) => p.life > 0);
  for (const b of ui.beams) b.life = (b.life ?? 0.55) - dt;
  ui.beams = ui.beams.filter((b) => b.life > 0).slice(-4);
  if (ui.banner) { ui.banner.life -= dt; if (ui.banner.life <= 0) ui.banner = null; }
  if (!shot && ui.screen === 'battle' && !ui.paused && !ui.help
      && ui.mode === 'enemy' && !fxBusy() && now >= enemyAt) runEnemyTurn();

  regions = drawBattle(ctx, ui, shot ? 4200 : now);
  if (ui.screen === 'title') regions = drawTitle(ctx, ui, shot ? 4200 : now);
  else if (ui.screen === 'campaign') regions = drawCampaign(ctx, ui, shot ? 4200 : now);
  else if (ui.screen === 'end') regions = regions.concat(drawEnd(ctx, ui, now));
  if (ui.help) regions = drawHelp(ctx);
  if (ui.paused) regions = drawPause(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks for the puppeteer play-test (read-only state + regions).
window.__aetherdrift = () => ({
  screen: ui.screen, mapIdx: ui.state?.mapIdx, round: ui.state?.round,
  over: ui.state?.over, mode: ui.mode, actionKind: ui.actionKind,
  current: (() => { const c = ui.state && current(ui.state); return c && { name: c.name, side: c.side, cls: c.cls, x: c.x, y: c.y, hp: c.hp }; })(),
  party: ui.state ? alive(ui.state, 'player').length : 0,
  foes: ui.state ? alive(ui.state, 'enemy').length : 0,
  targets: ui.targetTiles?.length || 0, targetTiles: ui.targetTiles || [], reachTiles: ui.reach ? [...ui.reach.values()] : [],
  reach: ui.reach?.size || 0,
  geom: ui.geom, cursor: ui.cursor,
  log: ui.state?.log.slice(-3).map((l) => l.text),
});
window.__aetherdriftRegions = () => regions;
