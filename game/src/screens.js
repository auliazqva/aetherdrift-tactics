// screens.js — title, campaign map (seven isles), victory/defeat,
// help and pause overlays for AETHERDRIFT. Drawn over the live battle
// so the grid, both forces and the turn order stay visible on the cover.
import { MISSIONS, CLASSES, CLASS_ORDER } from './config.js';
import { panel, roundRect, text, drawUnit } from './art.js';

function bigButton(ctx, regions, action, x, y, w, h, label, sub = null, accent = '#ffd166') {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(18,52,80,0.96)'; ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (sub ? 11 : 0), 19, '#ffffff', 'center', 900);
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 15, 12, '#bfe9ff', 'center', 600);
  regions.push({ action, x, y, w, h });
}

export function drawTitle(ctx, ui, t) {
  const regions = [];
  // Translucent veil on the left third; the battle glows through.
  const veil = ctx.createLinearGradient(0, 0, 640, 0);
  veil.addColorStop(0, 'rgba(6,12,28,0.94)');
  veil.addColorStop(0.78, 'rgba(6,12,28,0.82)');
  veil.addColorStop(1, 'rgba(6,12,28,0)');
  ctx.fillStyle = veil; ctx.fillRect(0, 56, 640, 664);
  text(ctx, '✦ AURORA SKY-ISLAND TACTICS ✦', 52, 128, 14, '#6ee7ff', 'left', 900);
  ctx.font = '900 76px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const titleGrad = ctx.createLinearGradient(48, 150, 48, 240);
  titleGrad.addColorStop(0, '#ffffff'); titleGrad.addColorStop(0.55, '#a8ecff'); titleGrad.addColorStop(1, '#4ade80');
  ctx.fillStyle = titleGrad;
  ctx.shadowColor = 'rgba(64,224,255,0.65)'; ctx.shadowBlur = 22;
  ctx.fillText('AETHERDRIFT', 48, 196);
  ctx.shadowBlur = 0;
  text(ctx, 'Lead the Dawnwardens across seven floating isles.', 52, 252, 17, '#eaf6ff', 'left', 700);
  text(ctx, 'Out-position the Umbral Corsairs on a living grid —', 52, 278, 15, '#bfe9ff', 'left', 600);
  text(ctx, 'pinewood cover, highrock shots, aurora moss, cloudbridges.', 52, 300, 15, '#bfe9ff', 'left', 600);
  const feats = [
    '7 classes · Lancer, Bulwark, Skybow, Stormcaller, Mender, Windrider, Shade',
    'Initiative turn order · move + attack range highlights · damage forecast',
    'Flanking crits · counterattacks · poison, guard & chain lightning',
    '7-mission campaign · rout, seize, survive & boss objectives',
  ];
  feats.forEach((f, i) => text(ctx, `◆ ${f}`, 52, 344 + i * 27, 13.5, '#d7ecff', 'left', 600));
  bigButton(ctx, regions, 'start', 52, 472, 330, 62, '▶  BEGIN THE CAMPAIGN', 'Isle 1 · First Light Meadow');
  bigButton(ctx, regions, 'campaign', 52, 548, 330, 52, 'CAMPAIGN MAP', null, '#6ee7ff');
  text(ctx, 'Mouse + keyboard · H help · M mute · fully offline', 52, 636, 12.5, '#93b8d8', 'left', 600);
  // Class parade along the bottom of the veil.
  CLASS_ORDER.forEach((cls, i) => {
    const fake = { id: 900 + i, side: 'player', cls, name: '', hp: 10, maxhp: 10, poison: 0, guard: 0, boss: false };
    drawUnit(ctx, fake, 86 + i * 62, 684, 54, t + i * 90, { noHp: true });
  });
  return regions;
}

// Campaign map: seven isles on an aurora path, stars for par rounds.
export function drawCampaign(ctx, ui, t) {
  const regions = [];
  ctx.fillStyle = 'rgba(6,12,28,0.88)'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'THE SEVEN ISLES', 640, 64, 40, '#ffffff', 'center', 900);
  text(ctx, 'Win an isle to unlock the next. Finish at or under par rounds for three stars.',
    640, 100, 15, '#bfe9ff', 'center', 600);
  const pos = [[150, 470], [310, 350], [465, 460], [620, 330], [775, 450], [930, 320], [1105, 430]];
  ctx.strokeStyle = 'rgba(110,231,255,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
  ctx.beginPath();
  pos.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke(); ctx.setLineDash([]);
  MISSIONS.forEach((m, i) => {
    const [x, y] = pos[i];
    const unlocked = i <= ui.unlocked;
    const done = ui.stars[i] > 0;
    const bob = Math.sin(t / 1600 + i * 1.4) * 4;
    ctx.save(); ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(20,44,66,0.95)';
    ctx.beginPath(); ctx.moveTo(-72, 6); ctx.lineTo(72, 6); ctx.lineTo(26, 52); ctx.lineTo(-6, 66); ctx.lineTo(-42, 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = unlocked ? (i === 6 ? '#7a3b5e' : '#2e8a64') : '#3c4658';
    ctx.beginPath(); ctx.ellipse(0, 4, 74, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = unlocked ? '#175c36' : '#2c3444';
    for (const tx of [-44, -14, 30]) {
      ctx.beginPath(); ctx.moveTo(tx - 9, 0); ctx.lineTo(tx, -34); ctx.lineTo(tx + 9, 0); ctx.closePath(); ctx.fill();
    }
    if (i === 6) { // throne crystal
      ctx.fillStyle = '#a98bf5';
      ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(4, -52); ctx.lineTo(14, 2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    text(ctx, `${i + 1}`, x, y - 46 + bob, 26, unlocked ? '#ffd166' : '#7d8798', 'center', 900);
    const short = m.name.split('· ')[1] || m.name;
    text(ctx, short, x, y + 86, 14.5, unlocked ? '#ffffff' : '#7d8798', 'center', 800);
    text(ctx, unlocked ? `${m.objective.toUpperCase()} · par ${m.par}` : 'LOCKED', x, y + 108, 11.5,
      unlocked ? '#bfe9ff' : '#5d6878', 'center', 700);
    if (done) text(ctx, '★'.repeat(ui.stars[i]) + '☆'.repeat(3 - ui.stars[i]), x, y + 128, 16, '#ffd166', 'center', 900);
    if (unlocked) regions.push({ action: 'mission', data: i, x: x - 78, y: y - 70, w: 156, h: 150 });
  });
  bigButton(ctx, regions, 'back', 490, 622, 300, 54, '← BACK', null, '#6ee7ff');
  return regions;
}

export function drawEnd(ctx, ui, t) {
  const regions = [];
  const win = ui.state.over === 'win';
  ctx.fillStyle = win ? 'rgba(6,26,22,0.72)' : 'rgba(28,6,16,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 138, 600, 452, 'rgba(10,17,34,0.96)', win ? '#4ade80' : '#ff5470');
  text(ctx, win ? '✦ VICTORY ✦' : 'THE ISLE FALLS', 640, 198, 46, win ? '#9be15d' : '#ff8fab', 'center', 900);
  text(ctx, ui.state.mission.name, 640, 240, 16, '#ffd166', 'center', 800);
  const s = ui.state.stats;
  const stars = win ? (ui.state.round <= ui.state.mission.par ? 3 : ui.state.round <= ui.state.mission.par + 3 ? 2 : 1) : 0;
  if (win) text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), 640, 278, 34, '#ffd166', 'center', 900);
  const rows = [
    ['Rounds', ui.state.round], ['Par', ui.state.mission.par],
    ['Damage dealt', s.dealt], ['Damage taken', s.taken],
    ['Corsairs felled', s.kills], ['Dawnwardens lost', s.losses],
    ['Healing done', s.heals],
  ];
  rows.forEach(([label, value], i) => {
    const y = 318 + i * 26;
    text(ctx, label, 480, y, 14, '#93b8d8', 'left', 700);
    text(ctx, String(value), 800, y, 14.5, '#ffffff', 'right', 800);
  });
  if (win && ui.state.mapIdx < MISSIONS.length - 1) {
    bigButton(ctx, regions, 'next', 440, 500, 400, 56, `▶  NEXT: ${MISSIONS[ui.state.mapIdx + 1].name.split('· ')[1].toUpperCase()}`);
  } else if (win) {
    text(ctx, 'The Umbral Regent is defeated. The aurora is safe — campaign complete!', 640, 512, 15, '#9be15d', 'center', 800);
    bigButton(ctx, regions, 'campaign', 440, 526, 400, 50, 'CAMPAIGN MAP');
  } else {
    bigButton(ctx, regions, 'retry', 440, 500, 400, 56, '↻  TRY THE ISLE AGAIN');
  }
  if (win && ui.state.mapIdx < MISSIONS.length - 1) {
    regions.push({ action: 'campaign', x: 540, y: 562, w: 200, h: 26 });
    text(ctx, 'Campaign map', 640, 575, 13, '#6ee7ff', 'center', 700);
  }
  return regions;
}

export function drawHelp(ctx) {
  const regions = [];
  ctx.fillStyle = 'rgba(6,12,28,0.86)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 250, 70, 780, 580);
  text(ctx, 'HOW TO PLAY — AETHERDRIFT', 640, 112, 28, '#ffffff', 'center', 900);
  const lines = [
    ['Turn order', 'Units act in SPEED order each round — watch the strip at the top.'],
    ['Your turn', 'Blue tiles = where you can move. Click one (or WASD + Enter), then'],
    ['', 'click a red target to attack, or use Ability / Heal / Wait. U undoes a move.'],
    ['Forecast', 'Hover a target: damage, crit %, flank bonus and counterattack shown.'],
    ['Flanking', 'Attack a foe an ally also stands beside: +2 damage, +20% crit.'],
    ['Counter', 'A surviving defender in range strikes back for half damage.'],
    ['Terrain', 'Pinewood +2 DEF & blocks shots · Highrock +2 ATK, +1 range'],
    ['', 'Aurora Moss heals · Shrine heals & seizes · Cloudsea: Windriders only'],
    ['Classes', CLASS_ORDER.map((c) => CLASSES[c].name).join(' · ')],
    ['', 'Each has a signature ability (Q) on a 3-round cooldown.'],
    ['Objectives', 'Rout all foes · Seize the shrine · Survive · Defeat the boss.'],
    ['Keys', 'Arrows/WASD cursor · Enter confirm · A attack · Q ability · E wait'],
    ['', 'Tab next target · H help · M mute · P pause · R restart isle'],
  ];
  lines.forEach(([a, b], i) => {
    const y = 162 + i * 34;
    if (a) text(ctx, a, 300, y, 14.5, '#ffd166', 'left', 900);
    text(ctx, b, 440, y, 14, '#eaf6ff', 'left', 600);
  });
  bigButton(ctx, regions, 'closeHelp', 490, 578, 300, 50, 'CLOSE  (H)', null, '#6ee7ff');
  return regions;
}

export function drawPause(ctx) {
  const regions = [];
  ctx.fillStyle = 'rgba(6,12,28,0.78)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 440, 230, 400, 260);
  text(ctx, 'PAUSED', 640, 292, 38, '#ffffff', 'center', 900);
  bigButton(ctx, regions, 'resume', 510, 340, 260, 52, '▶  RESUME');
  bigButton(ctx, regions, 'campaign', 510, 406, 260, 48, 'CAMPAIGN MAP', null, '#6ee7ff');
  return regions;
}
