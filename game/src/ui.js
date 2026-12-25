// Interface: compass, quest tracker, minimap, full map, gear and endings.
// Everything is drawn on the canvas so a screenshot shows the whole game.

import { WORLD, LANDMARKS, ROADS, RIVER, LAKE, QUESTS, GEAR, biomeAt, BIOME_COLORS } from './world.js';
import { VIEW, roundRect } from './render.js';

const INK = '#f6e8c8';
const PANEL = 'rgba(14,18,30,.78)';
const GOLD = '#ffd873';

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(14,18,30,${alpha})`;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,115,.4)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(8,10,18,.72)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { roundRect(ctx, x + 2, y + 2, (w - 4) * Math.min(1, frac), h - 4, (h - 4) / 2); ctx.fill(); }
  ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillStyle = INK; ctx.fillText(label, x + 10, y + h - 4.5);
}

export function questTarget(state) {
  const q = QUESTS[state.quest];
  if (!q) return null;
  if (q.id === 'shards') {
    let best = null, bd = Infinity;
    for (const s of state.world.shards) {
      if (s.taken) continue;
      const d = Math.hypot(s.x - state.player.x, s.y - state.player.y);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  if (q.id === 'beacons') {
    const b = state.world.beacons.find((v) => !v.lit);
    return b || null;
  }
  return q.target;
}

export function drawHud(ctx, state, time) {
  const p = state.player;
  // Top-left: identity, bars, purse.
  panel(ctx, 18, 16, 332, 118);
  ctx.textAlign = 'left';
  ctx.font = '700 21px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText(`Lv ${p.level}  Wren of Emberfall`, 34, 44);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#cbbf9e';
  ctx.fillText(`${state.placeName} · ${state.clockLabel} · ${state.weather}`, 34, 66);
  bar(ctx, 34, 76, 220, 17, p.hp / p.maxHp, '#d84a42', `${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(ctx, 34, 99, 220, 14, p.stamina / 100, '#57b06a', 'stamina');
  ctx.font = '700 17px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText(`◆ ${p.shards}`, 268, 92);
  ctx.fillStyle = '#f0d48a';
  ctx.fillText(`● ${p.gold}`, 268, 116);
  ctx.fillStyle = '#bfe3c8'; ctx.font = '15px Georgia, serif';
  ctx.fillText(`🧪 ${p.potions}`, 268, 66);

  drawCompass(ctx, state);
  drawQuestTracker(ctx, state, time);
  drawMinimap(ctx, state);

  // Bottom-left: controls reminder.
  ctx.font = '14.5px Georgia, serif'; ctx.textAlign = 'left';
  panel(ctx, 18, VIEW.h - 52, 618, 36, 0.55);
  ctx.fillStyle = 'rgba(246,232,200,.95)';
  ctx.fillText('WASD move · mouse aim · click sword · right-click bow · Shift dash · E talk · F horse · M map · U gear · Q potion', 32, VIEW.h - 29);

  if (state.toast && state.toastT > 0) {
    ctx.font = '700 24px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(state.toast).width + 56;
    panel(ctx, VIEW.w / 2 - w / 2, 128, w, 48, 0.82);
    ctx.fillStyle = GOLD;
    ctx.fillText(state.toast, VIEW.w / 2, 161);
  }
  if (state.banner && state.bannerT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.bannerT);
    ctx.textAlign = 'center';
    ctx.font = '700 54px Georgia, serif';
    ctx.fillStyle = 'rgba(10,12,20,.55)';
    ctx.fillText(state.banner, VIEW.w / 2 + 3, 243);
    ctx.fillStyle = INK;
    ctx.fillText(state.banner, VIEW.w / 2, 240);
    ctx.font = 'italic 21px Georgia, serif'; ctx.fillStyle = '#e8d9ae';
    ctx.fillText(state.bannerSub || '', VIEW.w / 2, 276);
    ctx.restore();
  }
  if (p.hp < p.maxHp * 0.28 && state.mode === 'play') {
    const pulse = 0.16 + Math.sin(time * 6) * 0.08;
    const g = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
    g.addColorStop(0, 'rgba(200,30,20,0)'); g.addColorStop(1, `rgba(200,30,20,${pulse})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

function drawCompass(ctx, state) {
  const cx = VIEW.w / 2, w = 470;
  panel(ctx, cx - w / 2, 16, w, 44, 0.66);
  const heading = Math.atan2(Math.sin(state.player.facing), Math.cos(state.player.facing));
  const dirs = [['N', -Math.PI / 2], ['NE', -Math.PI / 4], ['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4], ['W', Math.PI], ['NW', -3 * Math.PI / 4]];
  ctx.textAlign = 'center';
  for (const [label, ang] of dirs) {
    let rel = ang - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) continue;
    const x = cx + rel / 1.25 * (w / 2 - 26);
    ctx.font = label.length === 1 ? '700 19px Georgia, serif' : '600 14px Georgia, serif';
    ctx.fillStyle = label === 'N' ? '#ff9a7a' : INK;
    ctx.fillText(label, x, 45);
  }
  const target = questTarget(state);
  if (target) {
    const ang = Math.atan2(target.y - state.player.y, target.x - state.player.x);
    let rel = ang - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const x = cx + Math.max(-1, Math.min(1, rel / 1.25)) * (w / 2 - 26);
    ctx.fillStyle = GOLD;
    ctx.save(); ctx.translate(x, 27); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.restore();
  }
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.moveTo(cx - 7, 16); ctx.lineTo(cx + 7, 16); ctx.lineTo(cx, 27); ctx.closePath(); ctx.fill();
}

function drawQuestTracker(ctx, state, time) {
  const q = QUESTS[state.quest];
  if (!q) return;
  const x = 18, y = 148, w = 352;
  panel(ctx, x, y, w, 104);
  ctx.textAlign = 'left';
  ctx.font = '700 15px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText(`MAIN QUEST ${Math.min(state.quest + 1, 5)} / 5`, x + 16, y + 26);
  ctx.font = '700 21px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText(q.title, x + 16, y + 54);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#d8cbab';
  wrapText(ctx, questProgress(state), x + 16, y + 78, w - 32, 19);
  const target = questTarget(state);
  if (target) {
    const d = Math.round(Math.hypot(target.x - state.player.x, target.y - state.player.y) / 10);
    ctx.font = '700 15px Georgia, serif'; ctx.fillStyle = GOLD; ctx.textAlign = 'right';
    ctx.fillText(`◆ ${d} m`, x + w - 14, y + 26);
    ctx.textAlign = 'left';
  }
}

export function questProgress(state) {
  const q = QUESTS[state.quest];
  if (!q) return '';
  switch (q.id) {
    case 'elder': return 'Elder Maren waits by the market stalls.';
    case 'shards': return `Sunshards gathered: ${Math.min(state.stats.shards, 5)} / 5 — ${q.hint}`;
    case 'wolves': return `Foes driven off: ${Math.min(state.stats.questKills, 6)} / 6 — ${q.hint}`;
    case 'beacons': return `Beacons lit: ${state.world.beacons.filter((b) => b.lit).length} / 3 — ${q.hint}`;
    case 'warden': return q.hint;
    default: return q.hint;
  }
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy); yy += lineH; line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawMinimap(ctx, state) {
  const size = 196, x = VIEW.w - size - 18, y = 16;
  panel(ctx, x - 8, y - 8, size + 16, size + 40, 0.8);
  ctx.save();
  roundRect(ctx, x, y, size, size, 9); ctx.clip();
  const scale = size / 1900;
  const cx = state.player.x, cy = state.player.y;
  const cell = 95;
  for (let wy = cy - 950; wy < cy + 950; wy += cell) {
    for (let wx = cx - 950; wx < cx + 950; wx += cell) {
      ctx.fillStyle = BIOME_COLORS[biomeAt(wx, wy)][1];
      ctx.fillRect(x + (wx - cx + 950) * scale, y + (wy - cy + 950) * scale, cell * scale + 1, cell * scale + 1);
    }
  }
  ctx.strokeStyle = 'rgba(230,210,170,.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => {
      const px = x + (rx - cx + 950) * scale, py = y + (ry - cy + 950) * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  for (const lm of LANDMARKS) {
    const px = x + (lm.x - cx + 950) * scale, py = y + (lm.y - cy + 950) * scale;
    if (px < x - 8 || py < y - 8 || px > x + size + 8 || py > y + size + 8) continue;
    ctx.fillStyle = state.visited.has(lm.id) ? GOLD : 'rgba(246,232,200,.75)';
    ctx.beginPath(); ctx.arc(px, py, 4.4, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of state.world.beacons) {
    const px = x + (b.x - cx + 950) * scale, py = y + (b.y - cy + 950) * scale;
    ctx.fillStyle = b.lit ? '#ff9a3a' : 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  const target = questTarget(state);
  if (target) {
    const px = Math.max(x + 9, Math.min(x + size - 9, x + (target.x - cx + 950) * scale));
    const py = Math.max(y + 9, Math.min(y + size - 9, y + (target.y - cy + 950) * scale));
    ctx.fillStyle = GOLD;
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.restore();
  }
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(state.player.facing);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
  ctx.fillText('M — VALE MAP', x + size / 2, y + size + 24);
}

export function drawFullMap(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,18,.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const mx = 120, my = 52, mw = VIEW.w - 240, mh = VIEW.h - 150;
  panel(ctx, mx - 18, my - 18, mw + 36, mh + 92, 0.94);
  ctx.save();
  roundRect(ctx, mx, my, mw, mh, 10); ctx.clip();
  const sx = mw / WORLD.w, sy = mh / WORLD.h;
  const cell = 130;
  for (let wy = 0; wy < WORLD.h; wy += cell) {
    for (let wx = 0; wx < WORLD.w; wx += cell) {
      ctx.fillStyle = BIOME_COLORS[biomeAt(wx + cell / 2, wy + cell / 2)][1];
      ctx.fillRect(mx + wx * sx, my + wy * sy, cell * sx + 1, cell * sy + 1);
    }
  }
  ctx.fillStyle = '#2e6f9e';
  ctx.beginPath(); ctx.ellipse(mx + LAKE.x * sx, my + LAKE.y * sy, LAKE.rx * sx, LAKE.ry * sy, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2c6f9e'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  RIVER.forEach(([rx, ry], i) => { if (i === 0) ctx.moveTo(mx + rx * sx, my + ry * sy); else ctx.lineTo(mx + rx * sx, my + ry * sy); });
  ctx.stroke();
  ctx.strokeStyle = '#e2cf9e'; ctx.lineWidth = 4.4;
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => { if (i === 0) ctx.moveTo(mx + rx * sx, my + ry * sy); else ctx.lineTo(mx + rx * sx, my + ry * sy); });
    ctx.stroke();
  }
  for (const s of state.world.shards) {
    if (s.taken) continue;
    ctx.fillStyle = GOLD;
    ctx.save(); ctx.translate(mx + s.x * sx, my + s.y * sy); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8); ctx.restore();
  }
  for (const b of state.world.beacons) {
    ctx.fillStyle = b.lit ? '#ff9a3a' : '#ffffff';
    ctx.beginPath(); ctx.arc(mx + b.x * sx, my + b.y * sy, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const px = mx + lm.x * sx, py = my + lm.y * sy;
    ctx.fillStyle = state.visited.has(lm.id) ? GOLD : 'rgba(20,24,36,.85)';
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(246,232,200,.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '15px Georgia, serif'; ctx.fillStyle = state.visited.has(lm.id) ? '#2a2118' : INK;
    ctx.fillText(lm.icon, px, py + 5);
    ctx.font = '700 15.5px Georgia, serif';
    ctx.fillStyle = 'rgba(10,12,20,.72)';
    const w = ctx.measureText(lm.name).width + 14;
    roundRect(ctx, px - w / 2, py + 16, w, 23, 6); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(lm.name, px, py + 32);
  }
  const target = questTarget(state);
  if (target) {
    const px = mx + target.x * sx, py = my + target.y * sy;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, 22 + Math.sin(state.time * 4) * 4, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save();
  ctx.translate(mx + state.player.x * sx, my + state.player.y * sy);
  ctx.rotate(state.player.facing);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -9); ctx.lineTo(-4, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.font = '700 27px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText('Emberfall Vale', mx, my + mh + 42);
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#d8cbab';
  ctx.fillText(`Discovered ${state.visited.size} / ${LANDMARKS.length} landmarks · ◆ sunshards · ● beacons · gold ring = quest · M or Esc to close`, mx + 218, my + mh + 42);
  ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'right'; ctx.fillStyle = GOLD;
  ctx.fillText('N ↑', mx + mw, my + mh + 44);
}

export function drawGear(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,18,.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 300, y = 74, w = 680, h = 560;
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'left';
  ctx.font = '700 30px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText('Gear & the Wayfarer Shrine', x + 34, y + 50);
  ctx.font = '16.5px Georgia, serif'; ctx.fillStyle = '#d8cbab';
  const near = Math.hypot(state.player.x - 2700, state.player.y - 2700) < 260;
  ctx.fillText(near ? 'The shrine hums. Click a blessing, or press 1–6.' : 'Visit the Wayfarer Shrine (south-east road) to buy. Browsing is free.', x + 34, y + 80);
  ctx.font = '700 19px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText(`◆ ${state.player.shards} sunshards    ● ${state.player.gold} gold    🧪 ${state.player.potions} potions (Q)`, x + 34, y + 112);
  GEAR.forEach((g, i) => {
    const gy = y + 138 + i * 62;
    const owned = state.player.gear.has(g.id);
    const afford = state.player.shards >= g.cost;
    ctx.fillStyle = owned ? 'rgba(87,176,106,.2)' : 'rgba(246,232,200,.07)';
    roundRect(ctx, x + 28, gy, w - 56, 52, 10); ctx.fill();
    ctx.strokeStyle = owned ? 'rgba(120,220,150,.55)' : 'rgba(255,216,115,.28)';
    roundRect(ctx, x + 28, gy, w - 56, 52, 10); ctx.stroke();
    ctx.font = '700 19px Georgia, serif'; ctx.fillStyle = INK;
    ctx.fillText(`${i + 1}. ${g.name}`, x + 48, gy + 24);
    ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#cbbf9e';
    ctx.fillText(`${g.slot} — ${g.desc}`, x + 48, gy + 44);
    ctx.textAlign = 'right';
    ctx.font = '700 18px Georgia, serif';
    ctx.fillStyle = owned ? '#8ce8a8' : afford && near ? GOLD : '#9a8f74';
    ctx.fillText(owned ? 'OWNED' : `◆ ${g.cost}`, x + w - 48, gy + 33);
    ctx.textAlign = 'left';
  });
  ctx.font = '15.5px Georgia, serif'; ctx.fillStyle = '#cbbf9e';
  ctx.fillText(`Sword ${state.player.swordDmg} · Bow ${state.player.bowDmg} · Armor ${state.player.armor ? 'Vale Mail' : 'Traveler garb'} · Level ${state.player.level} (XP ${state.player.xp}/${state.player.xpNext}) · U or Esc to close`, x + 34, y + h - 22);
}

export function drawDialogue(ctx, state) {
  const d = state.dialogue;
  if (!d) return;
  const x = 240, y = VIEW.h - 196, w = 800, h = 132;
  panel(ctx, x, y, w, h, 0.94);
  ctx.fillStyle = d.color;
  ctx.beginPath(); ctx.arc(x + 58, y + 58, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(x + 58, y + 48, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3421';
  ctx.beginPath(); ctx.arc(x + 58, y + 40, 19, Math.PI, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '700 22px Georgia, serif'; ctx.fillStyle = GOLD;
  ctx.fillText(d.name, x + 116, y + 42);
  ctx.font = '19.5px Georgia, serif'; ctx.fillStyle = INK;
  wrapText(ctx, d.lines[d.index], x + 116, y + 74, w - 150, 26);
  ctx.font = '14.5px Georgia, serif'; ctx.fillStyle = '#b8ab8a'; ctx.textAlign = 'right';
  ctx.fillText(`E / click — next  (${d.index + 1}/${d.lines.length})`, x + w - 24, y + h - 16);
}

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(8,12,24,.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.font = '700 88px Georgia, serif';
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  ctx.fillText('EMBERFALL VALE', VIEW.w / 2 + 4, 196);
  const grad = ctx.createLinearGradient(0, 120, 0, 200);
  grad.addColorStop(0, '#ffe9b0'); grad.addColorStop(1, '#e89a4a');
  ctx.fillStyle = grad;
  ctx.fillText('EMBERFALL VALE', VIEW.w / 2, 192);
  ctx.font = 'italic 25px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText('An open world of roads, beacons and one very angry warden.', VIEW.w / 2, 238);
  const bx = VIEW.w / 2 - 190, by = 292, bw = 380, bh = 66;
  const hover = state.mouse.x > bx && state.mouse.x < bx + bw && state.mouse.y > by && state.mouse.y < by + bh;
  ctx.fillStyle = hover ? '#c96a32' : '#a8542a';
  roundRect(ctx, bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
  roundRect(ctx, bx, by, bw, bh, 14); ctx.stroke();
  ctx.font = '700 29px Georgia, serif'; ctx.fillStyle = '#fff6e0';
  ctx.fillText('▶  Begin the journey', VIEW.w / 2, by + 43);
  panel(ctx, VIEW.w / 2 - 430, 392, 860, 196, 0.8);
  ctx.font = '18.5px Georgia, serif'; ctx.fillStyle = INK;
  const lines = [
    'Cross the whole vale on foot or horseback: town, harbor, chapel, crystal hollow, ashen keep.',
    'Follow the compass ◆, gather sunshards, light three beacons, then face the Ash Warden.',
    'WASD move · mouse aim · click sword · right-click bow · Shift dash · E talk / use · F horse',
    'M map · U gear · Q potion · H help · day, night and weather roll over the vale as you travel.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 436 + i * 36));
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#cbbf9e';
  ctx.fillText('Headphones on — every sound is synthesized live. No downloads, no network.', VIEW.w / 2, 640 + Math.sin(time * 2) * 2);
  return { bx, by, bw, bh };
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8,10,18,.7)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 330, y = 92, w = 620, h = 520;
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'left';
  ctx.font = '700 30px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText('How to roam the vale', x + 36, y + 54);
  const rows = [
    ['WASD / arrows', 'Move (touch: left-side joystick)'],
    ['Mouse + click', 'Aim and swing your sword'],
    ['Right-click', 'Loose an arrow at the cursor'],
    ['Shift / Space', 'Dash (uses stamina)'],
    ['E', 'Talk, open chests, light beacons, read stones'],
    ['F', 'Mount or leave your horse'],
    ['Q', 'Drink a potion (+45 health)'],
    ['M', 'Full vale map with landmarks and route'],
    ['U', 'Gear — buy blessings at the Wayfarer Shrine'],
    ['P / Esc', 'Pause · H closes this help'],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 104 + i * 40;
    ctx.font = '700 17.5px Georgia, serif'; ctx.fillStyle = GOLD;
    ctx.fillText(k, x + 36, ry);
    ctx.font = '17px Georgia, serif'; ctx.fillStyle = INK;
    ctx.fillText(v, x + 250, ry);
  });
}

export function scoreRun(state) {
  const s = state.stats;
  const parts = [
    ['Quests completed', state.quest * 220],
    ['Sunshards', s.shards * 45],
    ['Foes defeated', s.kills * 30],
    ['Chests opened', s.chests * 60],
    ['Landmarks found', state.visited.size * 55],
    ['Lore read', s.lore * 35],
    ['Level reached', state.player.level * 80],
    ['Beacons lit', state.world.beacons.filter((b) => b.lit).length * 160],
  ];
  const total = parts.reduce((sum, [, v]) => sum + v, 0);
  const grade = total >= 2600 ? 'S' : total >= 2000 ? 'A' : total >= 1450 ? 'B' : total >= 900 ? 'C' : 'D';
  return { parts, total, grade };
}

export function drawEnding(ctx, state) {
  const won = state.mode === 'won';
  ctx.fillStyle = won ? 'rgba(20,16,8,.62)' : 'rgba(24,8,10,.68)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const { parts, total, grade } = scoreRun(state);
  const x = 340, y = 66, w = 600, h = 588;
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'center';
  ctx.font = '700 46px Georgia, serif';
  ctx.fillStyle = won ? GOLD : '#ff9a8a';
  ctx.fillText(won ? '☀ THE VALE IS FREE' : 'The vale remembers you', VIEW.w / 2, y + 66);
  ctx.font = 'italic 19px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText(won ? 'The Ash Warden falls. Lanterns light every road home.' : 'You fell — but every road you walked stays walked.', VIEW.w / 2, y + 100);
  ctx.font = '700 104px Georgia, serif';
  ctx.fillStyle = grade === 'S' ? GOLD : INK;
  ctx.fillText(grade, x + 110, y + 248);
  ctx.font = '700 19px Georgia, serif'; ctx.fillStyle = '#cbbf9e';
  ctx.fillText('RANK', x + 110, y + 280);
  ctx.font = '700 34px Georgia, serif'; ctx.fillStyle = INK;
  ctx.fillText(`${total} pts`, x + 110, y + 330);
  const mins = Math.floor(state.stats.time / 60), secs = Math.floor(state.stats.time % 60);
  ctx.font = '16.5px Georgia, serif'; ctx.fillStyle = '#cbbf9e';
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')} · ${state.stats.deaths} falls`, x + 110, y + 362);
  ctx.textAlign = 'left';
  parts.forEach(([label, v], i) => {
    const ry = y + 156 + i * 37;
    ctx.font = '17.5px Georgia, serif'; ctx.fillStyle = INK;
    ctx.fillText(label, x + 226, ry);
    ctx.textAlign = 'right';
    ctx.font = '700 17.5px Georgia, serif'; ctx.fillStyle = GOLD;
    ctx.fillText(String(v), x + w - 40, ry);
    ctx.textAlign = 'left';
  });
  const bx = VIEW.w / 2 - 210, by = y + h - 92, bw = 420, bh = 58;
  const hover = state.mouse.x > bx && state.mouse.x < bx + bw && state.mouse.y > by && state.mouse.y < by + bh;
  ctx.fillStyle = hover ? '#c96a32' : '#a8542a';
  roundRect(ctx, bx, by, bw, bh, 13); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.2;
  roundRect(ctx, bx, by, bw, bh, 13); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '700 23px Georgia, serif'; ctx.fillStyle = '#fff6e0';
  ctx.fillText(won ? 'Keep exploring the vale' : 'Rise again in Emberfall Town', VIEW.w / 2, by + 38);
  return { bx, by, bw, bh };
}

export function drawTouchButtons(ctx, input) {
  if (!input.joy.active && !input.touchPoint) return;
  if (input.joy.active) {
    ctx.strokeStyle = 'rgba(246,232,200,.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(input.joy.ox, input.joy.oy, 70, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,216,115,.75)';
    ctx.beginPath(); ctx.arc(input.joy.ox + input.joy.dx * 70, input.joy.oy + input.joy.dy * 70, 28, 0, Math.PI * 2); ctx.fill();
  }
  const buttons = [['⚔', 1168, 560], ['💨', 1064, 612], ['E', 1176, 448]];
  ctx.textAlign = 'center';
  for (const [label, x, y] of buttons) {
    ctx.fillStyle = 'rgba(14,18,30,.6)';
    ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,216,115,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '700 26px Georgia, serif'; ctx.fillStyle = INK;
    ctx.fillText(label, x, y + 9);
  }
}

export const TOUCH_BUTTONS = [
  { id: 'attack', x: 1168, y: 560, r: 52 },
  { id: 'dash', x: 1064, y: 612, r: 52 },
  { id: 'use', x: 1176, y: 448, r: 52 },
];
