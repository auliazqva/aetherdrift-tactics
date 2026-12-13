// engine.js — the pure tactics engine for AETHERDRIFT: initiative order,
// Dijkstra movement over terrain costs, line-of-sight ranged combat with
// counterattacks, flanking crits, class abilities, poison/guard status,
// four objective types, and a scoring AI that plays either side (the same
// AI drives the Corsairs and the headless AI-vs-AI sim-tests). No DOM here.
import { TERRAIN, CLASSES, ROSTER, MISSIONS, ENEMY_NAMES } from './config.js';
import { makeRng } from './random.js';

export const key = (x, y) => `${x},${y}`;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
function makeUnit(side, name, cls, x, y, level = 0, boss = null) {
  const c = CLASSES[cls];
  const maxhp = boss?.hp ?? c.hp + level * 2;
  return {
    id: nextId++, side, name, cls, x, y, level,
    hp: maxhp, maxhp, atk: boss?.atk ?? c.atk + Math.floor(level / 2),
    def: c.def, move: c.move, spd: c.spd + (boss ? 2 : 0),
    boss: !!boss, cooldown: 0, poison: 0, guard: 0, acted: false, moved: 0,
  };
}

export function createBattle(mapIdx, seed = 1, levels = null) {
  const m = MISSIONS[mapIdx];
  const rows = m.rows;
  const state = {
    mapIdx, mission: m, rows, W: rows[0].length, H: rows.length,
    units: [], round: 1, queue: [], turnIdx: 0, over: null,
    log: [], stats: { dealt: 0, taken: 0, kills: 0, losses: 0, heals: 0 },
    rng: makeRng(seed), seed,
  };
  ROSTER.forEach((r, i) => {
    if (r.joins > mapIdx) return;
    const [x, y] = m.party[i];
    state.units.push(makeUnit('player', r.name, r.cls, x, y, levels?.[i] ?? mapIdx + 1));
  });
  m.foes.forEach(([cls, x, y], i) => {
    state.units.push(makeUnit('enemy', ENEMY_NAMES[(mapIdx * 3 + i) % ENEMY_NAMES.length], cls, x, y, Math.max(0, mapIdx - 2)));
  });
  if (m.boss) state.units.push(makeUnit('enemy', m.boss.name, m.boss.cls, m.boss.x, m.boss.y, mapIdx, m.boss));
  log(state, `${m.name} — ${m.brief}`);
  startRound(state);
  return state;
}

export function log(state, text, kind = 'info') {
  state.log.push({ text, kind, round: state.round });
  if (state.log.length > 60) state.log.shift();
}
export const terrainAt = (state, x, y) => TERRAIN[state.rows[y]?.[x]] ?? TERRAIN['.'];
export const inBounds = (state, x, y) => x >= 0 && y >= 0 && x < state.W && y < state.H;
export const unitAt = (state, x, y) => state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
export const alive = (state, side) => state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
export const current = (state) => state.units.find((u) => u.id === state.queue[state.turnIdx]) || null;

// Initiative: fastest first; ties broken by side then id, stable per round.
export function startRound(state) {
  for (const u of alive(state)) {
    u.acted = false; u.moved = 0;
    if (u.cooldown > 0) u.cooldown--;
    if (u.guard > 0) u.guard--;
  }
  state.queue = alive(state)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
  state.turnIdx = 0;
  log(state, `— Round ${state.round} —`, 'round');
  beginTurn(state);
}

// Start-of-turn upkeep: poison ticks, terrain healing. Returns events.
export function beginTurn(state) {
  const events = [];
  let u = current(state);
  while (u && u.hp <= 0) { state.turnIdx++; u = current(state); }
  if (!u) return events;
  if (u.poison > 0) {
    u.poison--; u.hp -= 4;
    events.push({ type: 'poison', unit: u, amount: 4 });
    log(state, `${u.name} suffers 4 poison damage.`, 'hurt');
    if (u.hp <= 0) { kill(state, u, null); return events.concat(advance(state)); }
  }
  const t = terrainAt(state, u.x, u.y);
  if (t.heal > 0 && u.hp < u.maxhp) {
    const amt = Math.min(t.heal, u.maxhp - u.hp);
    u.hp += amt;
    events.push({ type: 'terrainHeal', unit: u, amount: amt });
    log(state, `${u.name} recovers ${amt} HP on ${t.name}.`, 'heal');
  }
  return events;
}

// Dijkstra over terrain costs. Enemies block passage; allies can be passed
// but not stopped on. Flyers pay 1 everywhere and may end over cloudsea.
export function reachable(state, unit) {
  const fly = !!CLASSES[unit.cls].fly;
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(state, x, y)) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.side !== unit.side) continue;
      const t = terrainAt(state, x, y);
      const step = fly ? 1 : t.cost;
      if (step >= 99) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const prev = best.get(key(x, y));
      if (!prev || cost < prev.cost) {
        best.set(key(x, y), { x, y, cost, from: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  // Cannot stop on an occupied tile (except own start).
  for (const [k, v] of best) {
    const occ = unitAt(state, v.x, v.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}
export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) { const n = reach.get(k); if (!n) break; path.unshift({ x: n.x, y: n.y }); k = n.from; }
  return path;
}

// Bresenham line of sight: crystal walls and pinewood block ranged fire
// (the target's own tile never blocks — standing in woods is cover, +2 DEF).
export function hasLOS(state, a, b) {
  let [x0, y0] = [a.x, a.y];
  const [x1, y1] = [b.x, b.y];
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, guard = 0;
  while (!(x0 === x1 && y0 === y1) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === x1 && y0 === y1) break;
    if (terrainAt(state, x0, y0).blocks) return false;
  }
  return true;
}
export function rangeOf(state, unit, at = unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = state.rows[at.y]?.[at.x] === 'h' && hi > 1 ? 1 : 0;
  return [lo, hi + bonus];
}
export function canHit(state, unit, target, at = unit) {
  const [lo, hi] = rangeOf(state, unit, at);
  const d = Math.abs(at.x - target.x) + Math.abs(at.y - target.y);
  if (d < lo || d > hi) return false;
  if (hi > 1 && !hasLOS(state, at, target)) return false;
  return true;
}
// Tiles a unit could strike from a given tile (for range highlighting).
export function attackTiles(state, unit, at = unit) {
  const [lo, hi] = rangeOf(state, unit, at);
  const out = [];
  for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
    const d = Math.abs(at.x - x) + Math.abs(at.y - y);
    if (d >= lo && d <= hi && (hi === 1 || hasLOS(state, at, { x, y }))) out.push({ x, y });
  }
  return out;
}

// Damage forecast: deterministic base, crit chance, counterattack preview.
export function forecast(state, attacker, target, opts = {}) {
  const aT = terrainAt(state, attacker.x, attacker.y);
  const dT = terrainAt(state, target.x, target.y);
  const flank = alive(state, attacker.side).some((u) => u.id !== attacker.id && dist(u, target) === 1);
  let dmg = attacker.atk + aT.atk + (opts.bonus || 0);
  if (attacker.cls === 'lancer' && attacker.moved >= 3 && !opts.ability) dmg += 3;
  const def = opts.ignoreDef ? 0 : target.def + dT.def + (target.guard > 0 ? 3 : 0);
  dmg = Math.max(1, dmg - def);
  if (flank) dmg += 2;
  const crit = Math.min(60, (attacker.cls === 'shade' ? 30 : 10) + (flank ? 20 : 0));
  const counter = !opts.noCounter && target.hp - dmg > 0 && canHit(state, target, attacker)
    ? Math.max(1, Math.floor((target.atk + dT.atk - attacker.def - aT.def) / 2)) : 0;
  return { dmg, crit, flank, counter, kill: dmg >= target.hp };
}

function kill(state, unit, by) {
  unit.hp = 0;
  if (unit.side === 'enemy') state.stats.kills++; else state.stats.losses++;
  log(state, `${unit.name} (${CLASSES[unit.cls].name}) falls${by ? ` to ${by.name}` : ''}!`, unit.side === 'enemy' ? 'kill' : 'hurt');
  checkOver(state);
}
export function checkOver(state) {
  if (state.over) return state.over;
  const players = alive(state, 'player'), foes = alive(state, 'enemy');
  if (players.length === 0) state.over = 'lose';
  else if (state.mission.objective === 'boss' && !foes.some((u) => u.boss)) state.over = 'win';
  else if (foes.length === 0) state.over = 'win';
  else if (state.mission.objective === 'survive' && state.round > state.mission.survive) state.over = 'win';
  if (state.over) log(state, state.over === 'win' ? 'Victory! The isle is safe.' : 'The Dawnwardens have fallen…', state.over);
  return state.over;
}

// Apply one strike (attack or damaging ability). Returns event list for FX.
export function strike(state, attacker, target, opts = {}) {
  const events = [];
  const f = forecast(state, attacker, target, opts);
  const crit = state.rng.chance(f.crit / 100);
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  target.hp -= dmg;
  if (attacker.side === 'player') state.stats.dealt += dmg; else state.stats.taken += dmg;
  events.push({ type: 'hit', from: attacker, to: target, amount: dmg, crit, ability: !!opts.ability });
  log(state, `${attacker.name} hits ${target.name} for ${dmg}${crit ? ' — CRITICAL!' : ''}${f.flank ? ' (flanked)' : ''}.`, attacker.side === 'player' ? 'hit' : 'hurt');
  if (opts.poison && target.hp > 0) { target.poison = 2; log(state, `${target.name} is poisoned!`, 'hurt'); }
  if (target.hp <= 0) { kill(state, target, attacker); return events; }
  if (f.counter > 0 && attacker.hp > 0) {
    attacker.hp -= f.counter;
    if (target.side === 'player') state.stats.dealt += f.counter; else state.stats.taken += f.counter;
    events.push({ type: 'counter', from: target, to: attacker, amount: f.counter });
    log(state, `${target.name} counters for ${f.counter}.`, 'info');
    if (attacker.hp <= 0) kill(state, attacker, target);
  }
  return events;
}

export function healUnit(state, healer, target, amount) {
  const amt = Math.min(amount, target.maxhp - target.hp);
  target.hp += amt; target.poison = 0;
  if (healer.side === 'player') state.stats.heals += amt;
  log(state, `${healer.name} mends ${target.name} for ${amt} HP.`, 'heal');
  return [{ type: 'heal', from: healer, to: target, amount: amt }];
}

// Execute a full activation: optional move, then one action.
// action = {kind:'attack'|'ability'|'heal'|'guard'|'wait'|'volley', targetId?, x?, y?}
export function activate(state, unit, moveTo, action) {
  const events = [];
  if (moveTo && (moveTo.x !== unit.x || moveTo.y !== unit.y)) {
    const reach = reachable(state, unit);
    const node = reach.get(key(moveTo.x, moveTo.y));
    if (node) {
      events.push({ type: 'move', unit, path: pathTo(reach, moveTo.x, moveTo.y) });
      unit.moved = node.cost;
      unit.x = moveTo.x; unit.y = moveTo.y;
    }
  }
  const target = action.targetId ? state.units.find((u) => u.id === action.targetId) : null;
  if (action.kind === 'attack' && target) events.push(...strike(state, unit, target));
  else if (action.kind === 'heal' && target) events.push(...healUnit(state, unit, target, 12));
  else if (action.kind === 'ability') {
    unit.cooldown = 3;
    if (unit.cls === 'lancer' && target) events.push(...strike(state, unit, target, { bonus: 4, ignoreDef: true, ability: true }));
    else if (unit.cls === 'shade' && target) events.push(...strike(state, unit, target, { bonus: 2, poison: true, ability: true }));
    else if (unit.cls === 'windrider' && target) {
      events.push(...strike(state, unit, target, { bonus: 5, ability: true }));
      // Slip away: retreat to the reachable tile farthest from foes.
      if (unit.hp > 0) {
        const saved = unit.move; unit.move = 2;
        const reach = reachable(state, unit); unit.move = saved;
        let bestTile = null, bestScore = -1;
        for (const t of reach.values()) {
          const d = Math.min(...alive(state, unit.side === 'player' ? 'enemy' : 'player').map((e) => Math.abs(e.x - t.x) + Math.abs(e.y - t.y)), 9);
          if (d > bestScore) { bestScore = d; bestTile = t; }
        }
        if (bestTile && (bestTile.x !== unit.x || bestTile.y !== unit.y)) {
          events.push({ type: 'move', unit, path: pathTo(reach, bestTile.x, bestTile.y) });
          unit.x = bestTile.x; unit.y = bestTile.y;
        }
      }
    } else if (unit.cls === 'storm' && target) {
      events.push(...strike(state, unit, target, { bonus: 2, ability: true, noCounter: true }));
      const jump = alive(state, target.side).filter((u) => u.id !== target.id && dist(u, target) <= 2)
        .sort((a, b) => dist(a, target) - dist(b, target))[0];
      if (jump) {
        const dmg = Math.max(1, Math.round(unit.atk * 0.6) - jump.def);
        jump.hp -= dmg;
        events.push({ type: 'chain', from: target, to: jump, amount: dmg });
        log(state, `Lightning arcs to ${jump.name} for ${dmg}.`, 'hit');
        if (jump.hp <= 0) kill(state, jump, unit);
      }
    } else if (unit.cls === 'skybow' && action.x !== undefined) {
      events.push({ type: 'volley', unit, x: action.x, y: action.y });
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const victim = unitAt(state, action.x + dx, action.y + dy);
        if (victim && victim.side !== unit.side) {
          const dmg = Math.max(1, Math.round(unit.atk * 0.7) - victim.def);
          victim.hp -= dmg;
          events.push({ type: 'hit', from: unit, to: victim, amount: dmg, ability: true });
          log(state, `Arrows rain on ${victim.name} for ${dmg}.`, 'hit');
          if (victim.hp <= 0) kill(state, victim, unit);
        }
      }
    } else if (unit.cls === 'mender' && target) events.push(...healUnit(state, unit, target, 18));
    else if (unit.cls === 'bulwark') {
      unit.guard = 2;
      for (const ally of alive(state, unit.side)) if (dist(ally, unit) === 1) ally.guard = 2;
      events.push({ type: 'guard', unit });
      log(state, `${unit.name} raises the Aegis — nearby allies +3 DEF.`, 'heal');
    }
  }
  unit.acted = true;
  // Seize check: ending an activation on the shrine wins the mission.
  if (!state.over && state.mission.objective === 'seize' && unit.side === 'player'
      && state.rows[unit.y][unit.x] === 's') {
    state.over = 'win';
    log(state, `${unit.name} seizes the Dawn Shrine!`, 'win');
  }
  checkOver(state);
  return events;
}

// Move to the next living unit in the queue; wrap into a new round.
export function advance(state) {
  if (state.over) return [];
  state.turnIdx++;
  while (state.turnIdx < state.queue.length) {
    const u = current(state);
    if (u && u.hp > 0) return beginTurn(state);
    state.turnIdx++;
  }
  state.round++;
  if (checkOver(state)) return [];
  if (state.round > 40) { state.over = alive(state, 'player').length >= alive(state, 'enemy').length ? 'win' : 'lose'; return []; }
  startRound(state);
  return [];
}

// ---- AI -----------------------------------------------------------------
// Scores every (reachable tile × action) pair: damage, kills, healing,
// terrain, focus fire on the wounded, boss protection, objective pull,
// and not ending a fragile unit inside enemy range for nothing.
export function aiChoose(state, unit) {
  const foes = alive(state, unit.side === 'player' ? 'enemy' : 'player');
  const allies = alive(state, unit.side);
  const reach = reachable(state, unit);
  let best = null;
  const consider = (score, moveTo, action) => {
    score += state.rng.range(0, 0.6); // tie-break jitter
    if (!best || score > best.score) best = { score, moveTo, action };
  };
  const shrine = [];
  state.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 's') shrine.push({ x, y }); }));
  for (const tile of reach.values()) {
    const at = { x: tile.x, y: tile.y };
    const t = terrainAt(state, tile.x, tile.y);
    let base = t.def * 1.6 + t.atk * 1.2 + t.heal * 0.8 - tile.cost * 0.05;
    const nearestFoe = Math.min(...foes.map((f) => Math.abs(f.x - tile.x) + Math.abs(f.y - tile.y)), 20);
    // Approach pressure, stronger for melee; shooters keep their distance.
    const ranged = CLASSES[unit.cls].range[1] > 1;
    base += ranged ? -Math.abs(nearestFoe - 3) * 0.55 : -nearestFoe * 1.15;
    if (state.mission.objective === 'seize' && unit.side === 'player' && shrine.length) {
      base += -Math.min(...shrine.map((s) => Math.abs(s.x - tile.x) + Math.abs(s.y - tile.y))) * 1.4;
      if (state.rows[tile.y][tile.x] === 's') base += 500;
    }
    if (state.mission.objective === 'survive' && unit.side === 'player') base -= nearestFoe * -0.3;
    // Fragile units dislike ending next to several foes.
    const threat = foes.filter((f) => Math.abs(f.x - tile.x) + Math.abs(f.y - tile.y) <= CLASSES[f.cls].range[1] + 2).length;
    if (unit.hp < unit.maxhp * 0.45) base -= threat * 2.2;
    const movedSave = unit.moved; unit.moved = tile.cost;
    const posSave = { x: unit.x, y: unit.y }; unit.x = tile.x; unit.y = tile.y;
    for (const foe of foes) {
      if (!canHit(state, unit, foe, at)) continue;
      const f = forecast(state, unit, foe);
      let s = base + f.dmg * 2.1 + f.crit * 0.05 - f.counter * 1.5;
      if (f.kill) s += 26;
      if (foe.boss) s += 7;
      if (foe.cls === 'mender') s += 5;
      s += (1 - foe.hp / foe.maxhp) * 6; // focus the wounded
      consider(s, at, { kind: 'attack', targetId: foe.id });
      if (unit.cooldown === 0 && ['lancer', 'shade', 'windrider', 'storm'].includes(unit.cls)) {
        const bonus = unit.cls === 'windrider' ? 5 : unit.cls === 'lancer' ? 4 : 2;
        const fa = forecast(state, unit, foe, { bonus, ignoreDef: unit.cls === 'lancer' });
        let sa = base + fa.dmg * 2.1 - fa.counter * 1.2 + 4;
        if (fa.kill) sa += 26;
        if (unit.cls === 'shade') sa += 6; // poison value
        if (unit.cls === 'storm') sa += 5; // chain value
        consider(sa, at, { kind: 'ability', targetId: foe.id });
      }
    }
    if (unit.cls === 'skybow' && unit.cooldown === 0) {
      for (const foe of foes) {
        const d = Math.abs(foe.x - tile.x) + Math.abs(foe.y - tile.y);
        if (d < 2 || d > 4) continue;
        const splash = foes.filter((f2) => Math.abs(f2.x - foe.x) + Math.abs(f2.y - foe.y) <= 1).length;
        consider(base + splash * 11 + 3, at, { kind: 'ability', x: foe.x, y: foe.y });
      }
    }
    if (unit.cls === 'mender') {
      for (const ally of allies) {
        const d = Math.abs(ally.x - tile.x) + Math.abs(ally.y - tile.y);
        const missing = ally.maxhp - ally.hp;
        if (d <= 2 && missing >= 5) {
          consider(base + Math.min(12, missing) * 2.4 + (ally.poison ? 6 : 0), at, { kind: 'heal', targetId: ally.id });
          if (unit.cooldown === 0 && missing >= 13) {
            consider(base + Math.min(18, missing) * 2.4 + 4, at, { kind: 'ability', targetId: ally.id });
          }
        }
      }
    }
    if (unit.cls === 'bulwark' && unit.cooldown === 0) {
      const near = allies.filter((a) => Math.abs(a.x - tile.x) + Math.abs(a.y - tile.y) <= 1).length;
      const nearFoes = foes.filter((f) => Math.abs(f.x - tile.x) + Math.abs(f.y - tile.y) <= 3).length;
      if (nearFoes > 0) consider(base + near * 4 + nearFoes * 2, at, { kind: 'ability' });
    }
    consider(base, at, { kind: 'wait' });
    unit.x = posSave.x; unit.y = posSave.y; unit.moved = movedSave;
  }
  return best || { moveTo: { x: unit.x, y: unit.y }, action: { kind: 'wait' } };
}

export function aiTakeTurn(state, unit) {
  const choice = aiChoose(state, unit);
  const events = activate(state, unit, choice.moveTo, choice.action);
  return events;
}

// Headless full battle, AI vs AI. Returns outcome + rounds; used by tests.
export function simBattle(mapIdx, seed) {
  const state = createBattle(mapIdx, seed);
  let guard = 0;
  while (!state.over && guard++ < 3000) {
    const u = current(state);
    if (!u) { advance(state); continue; }
    aiTakeTurn(state, u);
    if (!state.over) advance(state);
  }
  return { result: state.over || 'timeout', rounds: state.round, stats: state.stats, state };
}
