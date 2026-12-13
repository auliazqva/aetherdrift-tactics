// render.js — draws the battle: aurora sky, floating-isle grid with move /
// attack range highlights and path preview, units, the initiative turn
// order strip, objective + unit cards, damage forecast, combat log and
// action buttons. Returns clickable regions for input.js / main.js.
import { CLASSES, TERRAIN, OBJECTIVE_TEXT } from './config.js';
import { terrainAt, unitAt, alive, current, key } from './engine.js';
import { drawSky, drawTile, drawIsleBase, drawUnit, panel, roundRect, text } from './art.js';

export const VIEW = { w: 1280, h: 720 };
export function boardGeom(state) {
  const tile = Math.floor(Math.min(888 / state.W, 592 / state.H));
  const w = tile * state.W, h = tile * state.H;
  return { x: Math.round(16 + (888 - w) / 2), y: Math.round(62 + (592 - h) / 2), tile, w, h };
}
export const tileCenter = (g, x, y) => ({ x: g.x + (x + 0.5) * g.tile, y: g.y + (y + 0.5) * g.tile });

function drawTurnStrip(ctx, state, t) {
  panel(ctx, 12, 8, 1256, 46, 'rgba(10,17,34,0.94)');
  text(ctx, `ROUND ${state.round}`, 26, 31, 15, '#ffd166', 'left', 800);
  text(ctx, 'TURN ORDER →', 118, 31, 12, '#8fd8ff', 'left', 800);
  const units = state.queue.map((id) => state.units.find((u) => u.id === id)).filter(Boolean);
  const chipW = Math.min(88, (1256 - 230) / Math.max(1, units.length));
  units.forEach((u, i) => {
    const x = 222 + i * chipW, isCur = i === state.turnIdx && !state.over;
    const dead = u.hp <= 0;
    roundRect(ctx, x + 2, 13, chipW - 5, 36, 8);
    ctx.fillStyle = isCur ? (u.side === 'player' ? '#155e75' : '#6d1230')
      : dead ? 'rgba(40,44,58,0.7)' : u.side === 'player' ? 'rgba(20,70,92,0.85)' : 'rgba(84,24,52,0.85)';
    ctx.fill();
    ctx.strokeStyle = isCur ? '#ffd166' : u.side === 'player' ? 'rgba(64,224,255,0.55)' : 'rgba(255,84,112,0.55)';
    ctx.lineWidth = isCur ? 2.4 : 1.2; ctx.stroke();
    const c = CLASSES[u.cls];
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(x + 15, 27, 8.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, c.glyph, x + 15, 27.5, 11, '#12202e', 'center', 900);
    const label = u.name.length > 8 ? u.name.slice(0, 8) : u.name;
    text(ctx, label, x + 27, 23, 10.5, dead ? '#7d8798' : '#eaf6ff', 'left', 700);
    // Mini HP bar.
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 27, 33, chipW - 36, 4.5);
    ctx.fillStyle = u.hp / u.maxhp > 0.4 ? '#4ade80' : '#f87171';
    ctx.fillRect(x + 27, 33, Math.max(0, (chipW - 36) * (u.hp / u.maxhp)), 4.5);
    if (dead) { ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 5, 16); ctx.lineTo(x + chipW - 8, 46); ctx.stroke(); }
    else if (u.acted && !isCur) text(ctx, '✓', x + chipW - 13, 20, 11, '#9be15d', 'center', 900);
    if (isCur) text(ctx, '▼', x + chipW / 2, 10, 10, '#ffd166', 'center', 900);
  });
}

function statLine(ctx, x, y, label, value, color = '#eaf6ff') {
  text(ctx, label, x, y, 12, '#93b8d8', 'left', 700);
  text(ctx, String(value), x + 118, y, 12.5, color, 'left', 800);
}

export function drawBattle(ctx, ui, t) {
  const { state } = ui;
  const regions = [];
  drawSky(ctx, VIEW.w, VIEW.h, t);
  drawTurnStrip(ctx, state, t);
  const g = boardGeom(state);
  ui.geom = g;
  drawIsleBase(ctx, g.x, g.y, g.w, g.h, t);
  // Tiles.
  for (let y = 0; y < state.H; y++) for (let x = 0; x < state.W; x++) {
    drawTile(ctx, state.rows[y][x], g.x + x * g.tile, g.y + y * g.tile, g.tile, x, y, t);
  }
  // Move range (blue) then attack/ability targets (red / violet / green).
  if (ui.reach && ui.mode === 'move') {
    for (const tile of ui.reach.values()) {
      if (tile.cost === 0) continue;
      ctx.fillStyle = 'rgba(56,160,255,0.42)';
      ctx.fillRect(g.x + tile.x * g.tile + 2, g.y + tile.y * g.tile + 2, g.tile - 4, g.tile - 4);
      ctx.strokeStyle = 'rgba(140,220,255,0.8)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(g.x + tile.x * g.tile + 2.5, g.y + tile.y * g.tile + 2.5, g.tile - 5, g.tile - 5);
    }
  }
  if (ui.targetTiles) {
    const col = ui.actionKind === 'ability' ? '190,120,255' : ui.actionKind === 'heal' ? '90,230,140' : '255,70,90';
    for (const tile of ui.targetTiles) {
      ctx.fillStyle = `rgba(${col},0.34)`;
      ctx.fillRect(g.x + tile.x * g.tile + 2, g.y + tile.y * g.tile + 2, g.tile - 4, g.tile - 4);
      ctx.strokeStyle = `rgba(${col},0.95)`; ctx.lineWidth = 2;
      const px = g.x + tile.x * g.tile, py = g.y + tile.y * g.tile;
      // Corner brackets read as "target" even at small size.
      for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + g.tile - 3, py + 3, -1, 1], [px + 3, py + g.tile - 3, 1, -1], [px + g.tile - 3, py + g.tile - 3, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * 11, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 11); ctx.stroke();
      }
    }
  }
  // Path preview dots.
  if (ui.path && ui.path.length > 1) {
    ctx.fillStyle = '#fff7d6';
    for (const p of ui.path.slice(1)) {
      const c = tileCenter(g, p.x, p.y);
      ctx.beginPath(); ctx.arc(c.x, c.y, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(120,80,0,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  // Cursor.
  if (ui.cursor && ui.screen === 'battle') {
    const px = g.x + ui.cursor.x * g.tile, py = g.y + ui.cursor.y * g.tile;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.strokeRect(px + 1.5, py + 1.5, g.tile - 3, g.tile - 3);
  }
  // Units, back row first.
  const cur = current(state);
  const sorted = alive(state).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const pos = ui.animPos?.get(u.id) || { x: u.x, y: u.y };
    const cx = g.x + (pos.x + 0.5) * g.tile, cy = g.y + (pos.y + 0.5) * g.tile + 4;
    if (cur && u.id === cur.id && !state.over) {
      const pulse = 0.6 + 0.4 * Math.sin(t / 220);
      ctx.strokeStyle = `rgba(255,209,102,${pulse})`; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + g.tile * 0.36, g.tile * 0.42, g.tile * 0.15, 0, 0, Math.PI * 2); ctx.stroke();
      text(ctx, '▼', cx, cy - g.tile * 0.72 + Math.sin(t / 260) * 3, 17, '#ffd166', 'center', 900);
    }
    drawUnit(ctx, u, cx, cy, g.tile, t, { acted: u.acted && u.id !== cur?.id });
    // Name plate for bosses and the current unit.
    if (u.boss || (cur && u.id === cur.id)) {
      text(ctx, u.name, cx, cy + g.tile * 0.52, 11.5, u.boss ? '#ffb3c2' : '#fff7d6', 'center', 800);
    }
  }
  // Beams (lightning / arrows / heal sparkles).
  for (const b of ui.beams || []) {
    const a = tileCenter(g, b.from.x, b.from.y), c = tileCenter(g, b.to.x, b.to.y);
    ctx.strokeStyle = b.color; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.shadowColor = b.color; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 14);
    const mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2 - 26;
    if (b.jagged) {
      ctx.lineTo(mx + 12, my); ctx.lineTo(mx - 10, my + 16); ctx.lineTo(c.x, c.y - 14);
    } else ctx.quadraticCurveTo(mx, my, c.x, c.y - 14);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(c.x, c.y - 14, 7, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of ui.particles || []) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Damage / heal floaters.
  for (const f of ui.floaters || []) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `900 ${f.size || 24}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(8,12,24,0.9)';
    ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // ---- Right panel -------------------------------------------------------
  const px = 916, pw = 352;
  panel(ctx, px, 62, pw, 592);
  const m = state.mission;
  text(ctx, m.name.toUpperCase(), px + 16, 84, 15, '#ffd166', 'left', 900);
  const obj = m.objective === 'survive'
    ? `Survive ${m.survive} rounds (now round ${state.round})`
    : OBJECTIVE_TEXT[m.objective];
  text(ctx, `Objective: ${obj}`, px + 16, 106, 12.5, '#bfe9ff', 'left', 700);
  const party = alive(state, 'player').length, foes = alive(state, 'enemy').length;
  text(ctx, `Dawnwardens ${party}`, px + 16, 128, 13, '#6ee7ff', 'left', 800);
  text(ctx, `Corsairs ${foes}`, px + 170, 128, 13, '#ff8fab', 'left', 800);
  const boss = alive(state, 'enemy').find((u) => u.boss);
  if (boss) {
    text(ctx, `${boss.name}  ${boss.hp}/${boss.maxhp} HP`, px + 16, 148, 12, '#ffb3c2', 'left', 800);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(px + 16, 158, pw - 32, 8);
    ctx.fillStyle = '#ff5470'; ctx.fillRect(px + 16, 158, (pw - 32) * (boss.hp / boss.maxhp), 8);
  }
  // Focus card: hovered unit, else the unit whose turn it is.
  const focus = ui.hoverUnit || cur;
  let fy = boss ? 182 : 152;
  if (focus) {
    const c = CLASSES[focus.cls];
    roundRect(ctx, px + 12, fy, pw - 24, 148, 10);
    ctx.fillStyle = focus.side === 'player' ? 'rgba(18,74,96,0.9)' : 'rgba(90,22,54,0.9)'; ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 1.6; ctx.stroke();
    drawUnit(ctx, focus, px + 52, fy + 66, 78, t, { noHp: true });
    text(ctx, `${focus.name} — ${c.name}${focus.boss ? ' ★ BOSS' : ''}`, px + 96, fy + 24, 15.5, '#ffffff', 'left', 900);
    text(ctx, focus.side === 'player' ? 'Dawnwarden' : 'Umbral Corsair', px + 96, fy + 44, 11.5,
      focus.side === 'player' ? '#6ee7ff' : '#ff8fab', 'left', 700);
    const range = c.range[0] === c.range[1] ? `${c.range[0]}` : `${c.range[0]}–${c.range[1]}`;
    statLine(ctx, px + 96, fy + 66, 'HP', `${focus.hp} / ${focus.maxhp}`, focus.hp / focus.maxhp > 0.4 ? '#4ade80' : '#f87171');
    statLine(ctx, px + 96, fy + 86, 'ATK / DEF', `${focus.atk} / ${focus.def}${focus.guard ? ' +3⛨' : ''}`);
    statLine(ctx, px + 96, fy + 106, 'MOVE / RANGE', `${focus.move} / ${range}${c.fly ? ' · flies' : ''}`);
    statLine(ctx, px + 96, fy + 126, 'SPEED', `${focus.spd}${focus.poison ? ' · ☠ poisoned' : ''}${focus.cooldown ? ` · ability ${focus.cooldown}` : ''}`);
    fy += 158;
    text(ctx, c.blurb, px + 16, fy + 4, 11.5, '#cfe9ff', 'left', 600);
    fy += 22;
  }
  // Terrain under cursor.
  if (ui.cursor) {
    const terr = terrainAt(state, ui.cursor.x, ui.cursor.y);
    text(ctx, `Terrain: ${terr.name}`, px + 16, fy + 4, 12.5, '#ffe9a8', 'left', 800);
    text(ctx, terr.hint, px + 16, fy + 23, 11.5, '#cfe9ff', 'left', 600);
    fy += 40;
  }
  // Damage forecast card.
  if (ui.forecast) {
    const { attacker, target, f, ability } = ui.forecast;
    roundRect(ctx, px + 12, fy, pw - 24, 86, 10);
    ctx.fillStyle = 'rgba(70,18,34,0.94)'; ctx.fill();
    ctx.strokeStyle = '#ff5470'; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, `⚔ FORECAST${ability ? ' · ' + CLASSES[attacker.cls].ability : ''}`, px + 24, fy + 17, 12.5, '#ffb3c2', 'left', 900);
    text(ctx, `${attacker.name} → ${target.name}:  ${f.dmg} damage${f.kill ? '  — LETHAL!' : ''}`,
      px + 24, fy + 39, 14, '#ffffff', 'left', 800);
    text(ctx, `Crit ${f.crit}%${f.flank ? ' · flanked +2' : ''} · Counter ${f.counter > 0 ? f.counter + ' dmg' : 'none'} · ${target.name} HP ${target.hp} → ${Math.max(0, target.hp - f.dmg)}`,
      px + 24, fy + 60, 11.5, '#ffd6de', 'left', 600);
    fy += 96;
  } else if (ui.healForecast) {
    const { healer, target, amount } = ui.healForecast;
    roundRect(ctx, px + 12, fy, pw - 24, 62, 10);
    ctx.fillStyle = 'rgba(14,64,40,0.94)'; ctx.fill();
    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, `✚ ${healer.name} mends ${target.name}: +${amount} HP (→ ${Math.min(target.maxhp, target.hp + amount)})`,
      px + 24, fy + 20, 13, '#d9ffe6', 'left', 800);
    text(ctx, 'Also cleanses poison.', px + 24, fy + 42, 11.5, '#b7f0cc', 'left', 600);
    fy += 72;
  }
  // Action buttons (player turn only).
  const buttons = ui.buttons || [];
  let by = Math.max(fy + 6, 470);
  for (const b of buttons) {
    const bw = (pw - 36) / 2;
    const bx = px + 12 + (b.col || 0) * (bw + 12);
    const yy = by + (b.row || 0) * 46;
    roundRect(ctx, bx, yy, bw, 40, 9);
    ctx.fillStyle = b.active ? '#b97e1e' : b.disabled ? 'rgba(52,60,76,0.8)' : 'rgba(28,66,96,0.95)';
    ctx.fill();
    ctx.strokeStyle = b.active ? '#ffd166' : 'rgba(140,220,255,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, b.label, bx + bw / 2, yy + 20, 13.5, b.disabled ? '#8b96a8' : '#ffffff', 'center', 800);
    if (!b.disabled) regions.push({ action: b.action, data: b.data, x: bx, y: yy, w: bw, h: 40 });
  }
  // Prompt line.
  if (ui.prompt) text(ctx, ui.prompt, px + pw / 2, 638, 13, '#fff7d6', 'center', 800);
  // Bottom log + hints.
  panel(ctx, 12, 662, 1256, 50, 'rgba(10,17,34,0.92)');
  const last = state.log.slice(-2);
  last.forEach((entry, i) => {
    const col = entry.kind === 'kill' || entry.kind === 'win' ? '#9be15d'
      : entry.kind === 'hurt' ? '#ff8fab' : entry.kind === 'heal' ? '#7bf0b2'
      : entry.kind === 'round' ? '#ffd166' : '#d7ecff';
    text(ctx, entry.text, 26, 678 + i * 19, 12.5, col, 'left', entry.kind === 'round' ? 900 : 600);
  });
  text(ctx, 'Mouse / WASD+Enter · A attack · Q ability · E wait · U undo · H help · M mute · P pause',
    1254, 687, 11.5, '#93b8d8', 'right', 600);
  if (ui.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, ui.banner.life);
    panel(ctx, 290, 300, 700, 84, 'rgba(10,17,34,0.88)', '#ffd166');
    text(ctx, ui.banner.text, 640, 342, 34, '#fff7d6', 'center', 900);
    ctx.restore();
  }
  return regions;
}
