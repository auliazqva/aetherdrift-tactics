// art.js — procedural canvas painting for AETHERDRIFT: aurora sky over a
// cloudsea, a floating-isle board with cliff edges, textured terrain
// (pinewood, highrock, aurora moss, crystal walls, cloudbridges, shrines)
// and seven hand-drawn unit silhouettes per side. No image assets.
import { CLASSES } from './config.js';
import { tileHash } from './random.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function panel(ctx, x, y, w, h, fill = 'rgba(13,20,38,0.92)', stroke = 'rgba(140,220,255,0.35)') {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
export function text(ctx, str, x, y, size = 14, color = '#eaf6ff', align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Aurora sky, stars, distant floating isles and the cloudsea below.
export function drawSky(ctx, W, H, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1230'); g.addColorStop(0.45, '#14315e');
  g.addColorStop(0.78, '#1d5a6e'); g.addColorStop(1, '#2a7d8c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 130; i++) {
    const x = tileHash(i, 7) * W, y = tileHash(i, 13) * H * 0.55;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t / 900 + i));
    ctx.fillStyle = `rgba(220,240,255,${0.5 * tw})`;
    ctx.fillRect(x, y, i % 9 === 0 ? 2.4 : 1.4, i % 9 === 0 ? 2.4 : 1.4);
  }
  // Aurora ribbons.
  const ribbons = [
    ['rgba(64,255,190,', 46, 0.0], ['rgba(90,180,255,', 78, 1.7], ['rgba(200,120,255,', 112, 3.4],
  ];
  for (const [col, baseY, phase] of ribbons) {
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = baseY + band * 13 + Math.sin(x / 190 + phase + t / 2600) * 20 + Math.sin(x / 61 + phase * 2) * 6;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `${col}${0.16 - band * 0.04})`;
      ctx.lineWidth = 15 - band * 4; ctx.lineCap = 'round'; ctx.stroke();
    }
  }
  // Distant isles.
  for (const [ix, iy, s] of [[90, 120, 1], [1150, 96, 1.3], [1020, 210, 0.7], [180, 250, 0.6]]) {
    ctx.save(); ctx.translate(ix, iy + Math.sin(t / 1800 + ix) * 4); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(20,44,66,0.85)';
    ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(52, 0); ctx.lineTo(16, 34); ctx.lineTo(-8, 44); ctx.lineTo(-30, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(46,120,96,0.9)';
    ctx.beginPath(); ctx.ellipse(0, 0, 54, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(24,80,60,0.95)';
    for (const tx of [-30, -6, 22]) {
      ctx.beginPath(); ctx.moveTo(tx - 7, -2); ctx.lineTo(tx, -26); ctx.lineTo(tx + 7, -2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Cloudsea floor.
  for (let i = 0; i < 46; i++) {
    const x = tileHash(i, 31) * W, y = H - 66 + tileHash(i, 37) * 62;
    const r = 42 + tileHash(i, 41) * 90;
    const cg = ctx.createRadialGradient(x, y, 0, x, y, r);
    cg.addColorStop(0, 'rgba(235,248,255,0.20)'); cg.addColorStop(1, 'rgba(235,248,255,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  }
}

const TILE_BASE = {
  '.': ['#3f9e63', '#35875a'], 'r': ['#8a7f63', '#776c54'], 'f': ['#2c7a4b', '#256b40'],
  'h': ['#7d8a96', '#6b7885'], 'm': ['#3aa98a', '#2f9478'], 's': ['#c9a94e', '#b3923c'],
  'b': ['#9a6b45', '#855c3a'], 'w': ['#bfe6f2', '#a5d8ec'], '#': ['#5a4a8a', '#4a3c75'],
};
export function drawTile(ctx, ch, x, y, s, gx, gy, t) {
  const [c1, c2] = TILE_BASE[ch] || TILE_BASE['.'];
  const checker = (gx + gy) % 2 === 0;
  ctx.fillStyle = checker ? c1 : c2;
  ctx.fillRect(x, y, s, s);
  // Speckle texture, deterministic per tile.
  for (let i = 0; i < 7; i++) {
    const px = x + tileHash(gx, gy, i) * s, py = y + tileHash(gy, gx, i + 9) * s;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(px, py, 3, 2);
  }
  ctx.strokeStyle = 'rgba(10,24,40,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  const cx = x + s / 2, cy = y + s / 2;
  if (ch === 'f') {
    for (const [ox, oy, sc] of [[-0.22, 0.08, 0.85], [0.2, 0.14, 0.7], [0, -0.16, 1]]) {
      const tx = cx + ox * s, ty = cy + oy * s, th = s * 0.68 * sc;
      ctx.fillStyle = '#5a3d24'; ctx.fillRect(tx - 2, ty + th * 0.28, 4, s * 0.12);
      for (let layer = 0; layer < 3; layer++) {
        const w = s * (0.44 - layer * 0.1) * sc, ly = ty + th * 0.34 - layer * th * 0.3;
        ctx.fillStyle = ['#175c36', '#1e7043', '#27945a'][layer];
        ctx.beginPath(); ctx.moveTo(tx - w / 2, ly); ctx.lineTo(tx, ly - th * 0.42); ctx.lineTo(tx + w / 2, ly); ctx.closePath(); ctx.fill();
      }
    }
  } else if (ch === 'h') {
    ctx.fillStyle = '#95a5b3';
    ctx.beginPath(); ctx.moveTo(x + s * 0.14, y + s * 0.82); ctx.lineTo(cx, y + s * 0.18);
    ctx.lineTo(x + s * 0.86, y + s * 0.82); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c7d5df';
    ctx.beginPath(); ctx.moveTo(cx - s * 0.13, y + s * 0.42); ctx.lineTo(cx, y + s * 0.18);
    ctx.lineTo(cx + s * 0.13, y + s * 0.42); ctx.lineTo(cx, y + s * 0.52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(cx - s * 0.07, y + s * 0.31); ctx.lineTo(cx, y + s * 0.18);
    ctx.lineTo(cx + s * 0.07, y + s * 0.31); ctx.closePath(); ctx.fill();
  } else if (ch === 'm') {
    for (let i = 0; i < 5; i++) {
      const px = x + (0.18 + tileHash(gx, gy, 20 + i) * 0.64) * s;
      const py = y + (0.2 + tileHash(gy, gx, 20 + i) * 0.6) * s;
      const glow = 0.55 + 0.45 * Math.sin(t / 500 + i * 1.7 + gx);
      ctx.fillStyle = `rgba(120,255,210,${0.5 * glow})`;
      ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(220,255,240,${0.8 * glow})`;
      ctx.beginPath(); ctx.arc(px, py, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === 's') {
    ctx.fillStyle = '#e8cf7e';
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.22, 0, Math.PI * 2); ctx.stroke();
    // Dawn sun emblem.
    ctx.fillStyle = '#fff7d6';
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t / 4000;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * s * 0.14, cy + Math.sin(a) * s * 0.14);
      ctx.lineTo(cx + Math.cos(a) * s * 0.2, cy + Math.sin(a) * s * 0.2);
      ctx.stroke();
    }
  } else if (ch === 'b') {
    ctx.strokeStyle = 'rgba(60,36,18,0.65)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(x + (s / 4) * i, y + 3); ctx.lineTo(x + (s / 4) * i, y + s - 3); ctx.stroke();
    }
    ctx.strokeStyle = '#c89a68'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + s, y + 4);
    ctx.moveTo(x, y + s - 4); ctx.lineTo(x + s, y + s - 4); ctx.stroke();
  } else if (ch === 'w') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 3; i++) {
      const px = x + tileHash(gx, gy, 40 + i) * s * 0.7 + s * 0.15;
      const py = y + (0.25 + i * 0.26) * s + Math.sin(t / 700 + gx + i) * 1.6;
      ctx.beginPath(); ctx.ellipse(px, py, s * 0.2, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === '#') {
    for (const [ox, hh, col] of [[-0.2, 0.62, '#8a6fe0'], [0.05, 0.85, '#a98bf5'], [0.26, 0.5, '#7558c9']]) {
      const bx = cx + ox * s;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(bx - s * 0.13, y + s * 0.9); ctx.lineTo(bx, y + s * (0.9 - hh));
      ctx.lineTo(bx + s * 0.13, y + s * 0.9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(bx, y + s * (0.9 - hh)); ctx.lineTo(bx + s * 0.05, y + s * 0.9);
      ctx.lineTo(bx - s * 0.02, y + s * 0.9); ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'r') {
    ctx.strokeStyle = 'rgba(40,32,20,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + s, cy);
    ctx.moveTo(cx, y); ctx.lineTo(cx, y + s); ctx.stroke();
  } else if (tileHash(gx, gy, 77) > 0.72) {
    // Meadow flowers.
    for (let i = 0; i < 3; i++) {
      const px = x + tileHash(gx, gy, 80 + i) * s, py = y + tileHash(gy, gx, 80 + i) * s;
      ctx.fillStyle = ['#ffd6ec', '#fff3a6', '#c4b5fd'][i % 3];
      ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// Cliff skirt under the board so the map reads as a floating isle.
export function drawIsleBase(ctx, x, y, w, h, t) {
  const bob = Math.sin(t / 2200) * 2;
  ctx.save(); ctx.translate(0, bob);
  ctx.fillStyle = 'rgba(24,38,58,0.55)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h + 26, w * 0.42, 20, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(0, y + h, 0, y + h + 54);
  g.addColorStop(0, '#5b4632'); g.addColorStop(1, '#2e2233');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 4, y + h); ctx.lineTo(x + w + 4, y + h);
  ctx.lineTo(x + w * 0.78, y + h + 34); ctx.lineTo(x + w * 0.52, y + h + 56);
  ctx.lineTo(x + w * 0.3, y + h + 38); ctx.lineTo(x + w * 0.12, y + h + 22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 9; i++) {
    const px = x + tileHash(i, 3) * w, py = y + h + 6 + tileHash(i, 5) * 26;
    ctx.fillRect(px, py, 14 + tileHash(i, 9) * 22, 3);
  }
  ctx.restore();
}

// One unit: cloak in side colours, class-coloured trim and weapon,
// boss crown/horns, HP bar, status pips. s = tile size.
export function drawUnit(ctx, unit, cx, cy, s, t, opts = {}) {
  const c = CLASSES[unit.cls];
  const player = unit.side === 'player';
  const bob = Math.sin(t / 420 + unit.id * 1.3) * (unit.cls === 'windrider' ? 3.4 : 1.4);
  const scale = (unit.boss ? 1.28 : 1) * (opts.scale || 1);
  ctx.save(); ctx.translate(cx, cy + bob); ctx.scale(scale, scale);
  const u = s / 64; // unit-space scale
  // Shadow + side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 24 * u - bob, 17 * u, 5.5 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = player ? 'rgba(64,224,255,0.95)' : 'rgba(255,84,112,0.95)';
  ctx.lineWidth = 2.6 * u;
  ctx.beginPath(); ctx.ellipse(0, 23 * u - bob, 18 * u, 6 * u, 0, 0, Math.PI * 2); ctx.stroke();
  if (opts.acted) ctx.globalAlpha = 0.55;
  const cloak = player ? '#14586e' : '#4a1638';
  const cloakDark = player ? '#0d3d4e' : '#33102a';
  // Windrider wings behind the body.
  if (unit.cls === 'windrider') {
    ctx.fillStyle = player ? 'rgba(190,245,255,0.92)' : 'rgba(255,190,220,0.9)';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 6 * u, -6 * u);
      ctx.quadraticCurveTo(dir * 30 * u, -22 * u, dir * 34 * u, -4 * u);
      ctx.quadraticCurveTo(dir * 20 * u, -2 * u, dir * 8 * u, 6 * u);
      ctx.closePath(); ctx.fill();
    }
  }
  // Cloak body.
  const bg = ctx.createLinearGradient(0, -16 * u, 0, 24 * u);
  bg.addColorStop(0, cloak); bg.addColorStop(1, cloakDark);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-17 * u, 23 * u);
  ctx.quadraticCurveTo(-19 * u, -2 * u, -10 * u, -13 * u);
  ctx.lineTo(10 * u, -13 * u);
  ctx.quadraticCurveTo(19 * u, -2 * u, 17 * u, 23 * u);
  ctx.quadraticCurveTo(0, 27 * u, -17 * u, 23 * u);
  ctx.closePath(); ctx.fill();
  // Class trim sash + belt.
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(-11 * u, -10 * u); ctx.lineTo(11 * u, 8 * u); ctx.lineTo(11 * u, 13 * u); ctx.lineTo(-11 * u, -5 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-14 * u, 13 * u, 28 * u, 3.4 * u);
  // Head.
  ctx.fillStyle = player ? '#f2c79b' : '#d9a0b8';
  ctx.beginPath(); ctx.arc(0, -20 * u, 11 * u, 0, Math.PI * 2); ctx.fill();
  // Hair / hood by class.
  ctx.fillStyle = unit.cls === 'shade' ? cloakDark : c.dark;
  ctx.beginPath(); ctx.arc(0, -22.5 * u, 11.3 * u, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  if (unit.cls === 'shade') {
    ctx.beginPath(); ctx.moveTo(-10 * u, -24 * u); ctx.lineTo(0, -36 * u); ctx.lineTo(10 * u, -24 * u);
    ctx.quadraticCurveTo(0, -29 * u, -10 * u, -24 * u); ctx.fill();
  }
  // Eyes.
  ctx.fillStyle = '#1c2430';
  ctx.beginPath(); ctx.arc(-3.8 * u, -19.5 * u, 1.7 * u, 0, Math.PI * 2);
  ctx.arc(3.8 * u, -19.5 * u, 1.7 * u, 0, Math.PI * 2); ctx.fill();
  if (unit.boss) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-10 * u, -27 * u); ctx.lineTo(-10 * u, -38 * u); ctx.lineTo(-4 * u, -31 * u);
    ctx.lineTo(0, -40 * u); ctx.lineTo(4 * u, -31 * u); ctx.lineTo(10 * u, -38 * u); ctx.lineTo(10 * u, -27 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5470';
    ctx.beginPath(); ctx.arc(0, -31 * u, 2.6 * u, 0, Math.PI * 2); ctx.fill();
  }
  // Weapons / class props.
  ctx.lineCap = 'round';
  if (unit.cls === 'lancer' || unit.cls === 'windrider') {
    ctx.strokeStyle = '#d8c9a3'; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(10 * u, 16 * u); ctx.lineTo(24 * u, -26 * u); ctx.stroke();
    ctx.fillStyle = '#e8f2f8';
    ctx.beginPath(); ctx.moveTo(24 * u, -34 * u); ctx.lineTo(19 * u, -24 * u); ctx.lineTo(28 * u, -22 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.moveTo(21 * u, -20 * u); ctx.lineTo(30 * u, -15 * u); ctx.lineTo(20 * u, -12 * u); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'skybow') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.2 * u;
    ctx.beginPath(); ctx.arc(16 * u, -4 * u, 17 * u, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    ctx.moveTo(16 * u + Math.cos(-1.25) * 17 * u, -4 * u + Math.sin(-1.25) * 17 * u);
    ctx.lineTo(16 * u + Math.cos(1.25) * 17 * u, -4 * u + Math.sin(1.25) * 17 * u); ctx.stroke();
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(8 * u, -4 * u); ctx.lineTo(30 * u, -4 * u); ctx.stroke();
  } else if (unit.cls === 'storm' || unit.cls === 'mender') {
    ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(13 * u, 18 * u); ctx.lineTo(17 * u, -24 * u); ctx.stroke();
    const orb = unit.cls === 'storm' ? '#c39bff' : '#ffe9a8';
    const pulse = 0.7 + 0.3 * Math.sin(t / 300 + unit.id);
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(17.5 * u, -28 * u, 5.6 * u * pulse + 1.4 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(15.8 * u, -30 * u, 1.8 * u, 0, Math.PI * 2); ctx.fill();
    if (unit.cls === 'mender') {
      ctx.strokeStyle = 'rgba(255,233,168,0.95)'; ctx.lineWidth = 2.2 * u;
      ctx.beginPath(); ctx.ellipse(0, -33 * u, 8 * u, 2.8 * u, 0, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (unit.cls === 'bulwark') {
    const sg = ctx.createLinearGradient(8 * u, -14 * u, 26 * u, 20 * u);
    sg.addColorStop(0, '#bfe3f5'); sg.addColorStop(1, '#5b93b8');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(9 * u, -14 * u); ctx.lineTo(25 * u, -14 * u); ctx.lineTo(25 * u, 8 * u);
    ctx.quadraticCurveTo(17 * u, 20 * u, 9 * u, 8 * u); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 2 * u; ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(17 * u, -2 * u, 4.6 * u, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'shade') {
    ctx.strokeStyle = '#e8f2f8'; ctx.lineWidth = 2.6 * u;
    ctx.beginPath(); ctx.moveTo(11 * u, 4 * u); ctx.lineTo(22 * u, -6 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11 * u, 6 * u); ctx.lineTo(-20 * u, -3 * u); ctx.stroke();
    ctx.fillStyle = '#9be15d';
    ctx.beginPath(); ctx.arc(22 * u, -6 * u, 2 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (opts.noHp) return;
  // HP bar + status (not bobbing, always readable).
  const bw = s * 0.78, bx = cx - bw / 2, by = cy - s * 0.52;
  ctx.fillStyle = 'rgba(8,14,26,0.82)';
  roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 9, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxhp);
  ctx.fillStyle = frac > 0.55 ? '#4ade80' : frac > 0.28 ? '#fbbf24' : '#f87171';
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 6, 3); ctx.fill(); }
  if (unit.poison > 0) text(ctx, '☠', bx + bw + 8, by + 3, 11, '#9be15d', 'left', 800);
  if (unit.guard > 0) text(ctx, '⛨', bx - 8, by + 3, 11, '#7bd3f7', 'right', 800);
}
