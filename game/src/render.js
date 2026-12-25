// Rendering: ground, roads, water, landmarks, creatures and weather.
// A soft top-down view with long shadows, so landmarks read from far away
// and the horizon of the vale is always pulling you somewhere new.

import { WORLD, LANDMARKS, ROADS, RIVER, LAKE, biomeAt, BIOME_COLORS } from './world.js';

export const VIEW = { w: 1280, h: 720 };

function tileShade(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) % 3;
}

export function drawGround(ctx, cam, time) {
  const tile = 64;
  const x0 = Math.floor(cam.x / tile) * tile, y0 = Math.floor(cam.y / tile) * tile;
  for (let y = y0; y < cam.y + VIEW.h + tile; y += tile) {
    for (let x = x0; x < cam.x + VIEW.w + tile; x += tile) {
      const b = biomeAt(x + tile / 2, y + tile / 2);
      ctx.fillStyle = BIOME_COLORS[b][tileShade(x / tile, y / tile)];
      ctx.fillRect(x - cam.x, y - cam.y, tile + 1, tile + 1);
    }
  }
  // Lake and river with moving highlights.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  const grad = ctx.createRadialGradient(LAKE.x, LAKE.y, 40, LAKE.x, LAKE.y, LAKE.rx);
  grad.addColorStop(0, '#3d8ab8'); grad.addColorStop(1, '#25648f');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(220,240,255,.35)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const yy = LAKE.y - 180 + i * 58, off = Math.sin(time * 0.9 + i * 1.7) * 26;
    ctx.beginPath(); ctx.moveTo(LAKE.x - 260 + off, yy); ctx.lineTo(LAKE.x - 60 + off, yy); ctx.stroke();
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2c6f9e'; ctx.lineWidth = 104;
  pathOf(ctx, RIVER); ctx.stroke();
  ctx.strokeStyle = '#3580b0'; ctx.lineWidth = 84;
  pathOf(ctx, RIVER); ctx.stroke();
  ctx.strokeStyle = 'rgba(200,235,255,.4)'; ctx.lineWidth = 4; ctx.setLineDash([26, 34]); ctx.lineDashOffset = -time * 40;
  pathOf(ctx, RIVER); ctx.stroke(); ctx.setLineDash([]);
  // Roads: pale dirt with a darker worn centre.
  for (const road of ROADS) {
    ctx.strokeStyle = '#b39a6b'; ctx.lineWidth = 44; pathOf(ctx, road); ctx.stroke();
    ctx.strokeStyle = '#c4ab7c'; ctx.lineWidth = 34; pathOf(ctx, road); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,95,55,.5)'; ctx.lineWidth = 3; ctx.setLineDash([4, 26]);
    pathOf(ctx, road); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

function pathOf(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i + 1 < pts.length; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,30,20,.28)';
  ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y + ry * 0.4, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawTree(ctx, t, cam, time) {
  const x = t.x - cam.x, y = t.y - cam.y;
  if (x < -90 || y < -120 || x > VIEW.w + 90 || y > VIEW.h + 90) return;
  const sway = Math.sin(time * 1.1 + t.x * 0.01) * 2.2;
  shadow(ctx, x, y + 16 * t.s, 30 * t.s, 11 * t.s);
  ctx.fillStyle = '#5d4230';
  ctx.fillRect(x - 4 * t.s, y - 6 * t.s, 8 * t.s, 24 * t.s);
  if (t.pine) {
    const greens = ['#2c5a3e', '#356b49', '#408055'];
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * t.s, top = y - (58 - i * 22) * t.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(x + sway * (i + 1) * 0.4, top);
      ctx.lineTo(x - w / 2, top + 40 * t.s); ctx.lineTo(x + w / 2, top + 40 * t.s);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const greens = t.hue < 0.18 ? ['#b5762f', '#c98a3a', '#dda24e'] : ['#3e7a3c', '#4c8c46', '#5da354'];
    for (const [dx, dy, r, c] of [[-16, -26, 24, 0], [16, -28, 25, 1], [0, -46, 28, 2], [-6, -34, 22, 1]]) {
      ctx.fillStyle = greens[c];
      ctx.beginPath(); ctx.arc(x + dx * t.s + sway, y + dy * t.s, r * t.s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,220,.16)';
    ctx.beginPath(); ctx.arc(x - 10 * t.s + sway, y - 52 * t.s, 13 * t.s, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawRock(ctx, r, cam) {
  const x = r.x - cam.x, y = r.y - cam.y;
  if (x < -70 || y < -70 || x > VIEW.w + 70 || y > VIEW.h + 70) return;
  shadow(ctx, x, y + 8 * r.s, 24 * r.s, 9 * r.s);
  ctx.save(); ctx.translate(x, y); ctx.rotate(r.rot);
  ctx.fillStyle = '#83878f';
  ctx.beginPath();
  ctx.moveTo(-22 * r.s, 10 * r.s); ctx.lineTo(-14 * r.s, -14 * r.s); ctx.lineTo(6 * r.s, -20 * r.s);
  ctx.lineTo(22 * r.s, -4 * r.s); ctx.lineTo(16 * r.s, 12 * r.s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9aa0a8';
  ctx.beginPath();
  ctx.moveTo(-14 * r.s, -14 * r.s); ctx.lineTo(6 * r.s, -20 * r.s); ctx.lineTo(10 * r.s, -2 * r.s); ctx.lineTo(-6 * r.s, 2 * r.s);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHouse(ctx, h, cam, night) {
  const x = h.x - cam.x, y = h.y - cam.y;
  if (x < -180 || y < -180 || x > VIEW.w + 180 || y > VIEW.h + 180) return;
  shadow(ctx, x, y + h.h / 2, h.w * 0.62, 18);
  ctx.fillStyle = '#e8dcc2';
  ctx.fillRect(x - h.w / 2, y - h.h / 2, h.w, h.h);
  ctx.fillStyle = '#d8c8a8';
  ctx.fillRect(x - h.w / 2, y + h.h / 2 - 12, h.w, 12);
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - h.w / 2 - 12, y - h.h / 2 + 6);
  ctx.lineTo(x, y - h.h / 2 - 42);
  ctx.lineTo(x + h.w / 2 + 12, y - h.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath();
  ctx.moveTo(x, y - h.h / 2 - 42); ctx.lineTo(x + h.w / 2 + 12, y - h.h / 2 + 6); ctx.lineTo(x + 10, y - h.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a30';
  ctx.fillRect(x - 11, y + h.h / 2 - 38, 22, 38);
  ctx.fillStyle = night ? '#ffd98a' : '#9fc4d8';
  ctx.fillRect(x - h.w / 2 + 14, y - 8, 18, 20);
  ctx.fillRect(x + h.w / 2 - 32, y - 8, 18, 20);
  if (night) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, 130);
    g.addColorStop(0, 'rgba(255,190,90,.34)'); g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 130, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawLandmark(ctx, lm, cam, time, state) {
  const x = lm.x - cam.x, y = lm.y - cam.y;
  if (x < -320 || y < -320 || x > VIEW.w + 320 || y > VIEW.h + 320) return;
  ctx.save(); ctx.translate(x, y);
  if (lm.kind === 'mill') {
    shadow(ctx, 0, 70, 60, 18);
    ctx.fillStyle = '#e2d4b4';
    ctx.beginPath(); ctx.moveTo(-34, 70); ctx.lineTo(-22, -70); ctx.lineTo(22, -70); ctx.lineTo(34, 70); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8c5a3a';
    ctx.beginPath(); ctx.moveTo(-30, -66); ctx.lineTo(0, -108); ctx.lineTo(30, -66); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(0, -62); ctx.rotate(time * 0.55);
    ctx.fillStyle = '#f0e6cc';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, -86); ctx.lineTo(30, -86); ctx.lineTo(9, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#5d4230'; ctx.beginPath(); ctx.arc(0, -62, 9, 0, Math.PI * 2); ctx.fill();
  } else if (lm.kind === 'keep') {
    shadow(ctx, 0, 92, 150, 30);
    ctx.fillStyle = '#3d3742'; ctx.fillRect(-120, -40, 240, 130);
    ctx.fillStyle = '#4a4352'; ctx.fillRect(-120, -40, 240, 22);
    for (const tx of [-120, 84]) {
      ctx.fillStyle = '#463f4e'; ctx.fillRect(tx, -130, 38, 220);
      ctx.fillStyle = '#2e2a33';
      ctx.beginPath(); ctx.moveTo(tx - 8, -126); ctx.lineTo(tx + 19, -186); ctx.lineTo(tx + 46, -126); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9a4a'; ctx.fillRect(tx + 13, -96, 12, 20);
    }
    ctx.fillStyle = '#241f28';
    ctx.beginPath(); ctx.moveTo(-34, 90); ctx.lineTo(-34, 6); ctx.quadraticCurveTo(0, -34, 34, 6); ctx.lineTo(34, 90); ctx.closePath(); ctx.fill();
    const flicker = 0.75 + Math.sin(time * 9) * 0.2;
    const g = ctx.createRadialGradient(0, 30, 6, 0, 30, 190);
    g.addColorStop(0, `rgba(255,110,40,${0.4 * flicker})`); g.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 30, 190, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c94f2e';
    ctx.beginPath(); ctx.moveTo(-19, -186); ctx.lineTo(38, -172); ctx.lineTo(-19, -158); ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'tree') {
    shadow(ctx, 0, 30, 130, 34);
    ctx.fillStyle = '#4f3826';
    ctx.beginPath(); ctx.moveTo(-22, 34); ctx.quadraticCurveTo(-12, -90, -34, -150); ctx.lineTo(-8, -150);
    ctx.quadraticCurveTo(0, -80, 10, -150); ctx.lineTo(36, -150); ctx.quadraticCurveTo(14, -80, 24, 34); ctx.closePath(); ctx.fill();
    const greens = ['#2f6b38', '#3c8147', '#4f9a55', '#67b364'];
    const blobs = [[-95, -165, 72], [95, -170, 76], [0, -230, 92], [-48, -205, 70], [55, -210, 72], [0, -165, 66]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = greens[i % greens.length];
      ctx.beginPath(); ctx.arc(dx + Math.sin(time + i) * 3, dy, r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,240,180,.85)';
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + time * 0.25, rr = 70 + (i % 4) * 26;
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, -195 + Math.sin(a * 1.3) * 46, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (lm.kind === 'chapel') {
    shadow(ctx, 0, 60, 90, 22);
    ctx.fillStyle = '#cfd4d2'; ctx.fillRect(-70, -30, 140, 92);
    ctx.fillStyle = '#5a7c8c';
    ctx.beginPath(); ctx.moveTo(-84, -26); ctx.lineTo(0, -92); ctx.lineTo(84, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bcc4c2'; ctx.fillRect(-20, -150, 40, 92);
    ctx.fillStyle = '#4a6c7c';
    ctx.beginPath(); ctx.moveTo(-28, -146); ctx.lineTo(0, -196); ctx.lineTo(28, -146); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f0e2b0'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -226); ctx.lineTo(0, -196); ctx.moveTo(-13, -216); ctx.lineTo(13, -216); ctx.stroke();
    ctx.fillStyle = '#7fb6cc';
    for (const wx of [-46, 30]) { ctx.beginPath(); ctx.ellipse(wx + 8, 4, 11, 24, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (lm.kind === 'circle') {
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, sx = Math.cos(a) * 120, sy = Math.sin(a) * 84;
      shadow(ctx, sx, sy + 26, 30, 10);
      ctx.fillStyle = i % 2 ? '#8b9096' : '#7c8188';
      ctx.fillRect(sx - 17, sy - 58 - (i % 3) * 12, 34, 86 + (i % 3) * 12);
      ctx.fillStyle = 'rgba(160,230,255,.75)';
      ctx.beginPath(); ctx.arc(sx, sy - 34, 4 + Math.sin(time * 2 + i) * 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(160,230,255,.3)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 120, 84, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (lm.kind === 'hollow') {
    const cols = ['#7fd4e8', '#a8a0f0', '#e8a0d8', '#8ce8c8'];
    for (let i = 0; i < 11; i++) {
      const cx = -130 + i * 26, hgt = 60 + ((i * 53) % 90);
      ctx.fillStyle = cols[i % 4];
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(cx - 17, 46); ctx.lineTo(cx, 46 - hgt); ctx.lineTo(cx + 17, 46);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.moveTo(cx, 46 - hgt); ctx.lineTo(cx + 8, 46); ctx.lineTo(cx, 46); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(0, -20, 8, 0, -20, 210);
    g.addColorStop(0, 'rgba(140,220,255,.3)'); g.addColorStop(1, 'rgba(140,220,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -20, 210, 0, Math.PI * 2); ctx.fill();
  } else if (lm.kind === 'harbor') {
    ctx.fillStyle = '#8a6a44';
    for (let i = 0; i < 5; i++) ctx.fillRect(-120 + i * 8, 30 + i * 16, 240 - i * 16, 12);
    for (const bx of [-86, 30, 104]) {
      ctx.save(); ctx.translate(bx, 96 + Math.sin(time * 1.4 + bx) * 4); ctx.rotate(Math.sin(time + bx) * 0.04);
      ctx.fillStyle = '#7c4a32';
      ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(44, 0); ctx.lineTo(30, 24); ctx.lineTo(-30, 24); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5d4230'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -78); ctx.stroke();
      ctx.fillStyle = '#f4ecd8';
      ctx.beginPath(); ctx.moveTo(3, -74); ctx.lineTo(3, -8); ctx.lineTo(38, -8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  } else if (lm.kind === 'oasis') {
    ctx.fillStyle = '#3d8ab8';
    ctx.beginPath(); ctx.ellipse(0, 26, 150, 62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#57a6cc';
    ctx.beginPath(); ctx.ellipse(-24, 14, 96, 38, 0, 0, Math.PI * 2); ctx.fill();
    for (const px of [-150, -104, 128, 168]) {
      ctx.strokeStyle = '#7a5c38'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, 34); ctx.quadraticCurveTo(px + 14, -40, px + 30, -86); ctx.stroke();
      ctx.strokeStyle = '#3e8c4c'; ctx.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        const a = -0.4 - i * 0.5;
        ctx.beginPath(); ctx.moveTo(px + 30, -86);
        ctx.quadraticCurveTo(px + 30 + Math.cos(a) * 44, -86 + Math.sin(a) * 44 - 14, px + 30 + Math.cos(a) * 74, -86 + Math.sin(a) * 74 + 16);
        ctx.stroke();
      }
    }
  } else if (lm.kind === 'shrine') {
    shadow(ctx, 0, 44, 76, 18);
    ctx.fillStyle = '#d8cdb2'; ctx.fillRect(-64, 22, 128, 22);
    for (const px of [-48, 34]) { ctx.fillStyle = '#e6dcc2'; ctx.fillRect(px, -66, 15, 92); }
    ctx.fillStyle = '#9c4a32';
    ctx.beginPath(); ctx.moveTo(-84, -62); ctx.lineTo(0, -112); ctx.lineTo(84, -62); ctx.closePath(); ctx.fill();
    const pulse = 0.7 + Math.sin(time * 2.6) * 0.3;
    const g = ctx.createRadialGradient(0, -18, 4, 0, -18, 120);
    g.addColorStop(0, `rgba(255,214,120,${0.55 * pulse})`); g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -18, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd873';
    ctx.save(); ctx.translate(0, -20 + Math.sin(time * 2) * 4); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-13, -13, 26, 26); ctx.restore();
  } else if (lm.kind === 'town') {
    // Market stalls and lanterns around the houses.
    for (const [sx, sy, c] of [[-130, 60, '#c94f5e'], [120, 84, '#3a7c9c'], [10, 128, '#e0a83a']]) {
      shadow(ctx, sx, sy + 26, 52, 14);
      ctx.fillStyle = '#a87c50'; ctx.fillRect(sx - 44, sy - 6, 88, 34);
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(sx - 54, sy - 4); ctx.lineTo(sx, sy - 46); ctx.lineTo(sx + 54, sy - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (let i = -2; i <= 2; i++) ctx.fillRect(sx + i * 20 - 5, sy - 30 + Math.abs(i) * 7, 10, 24 - Math.abs(i) * 6);
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, lx = Math.cos(a) * 210, ly = Math.sin(a) * 150;
      ctx.strokeStyle = '#5d4230'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(lx, ly + 30); ctx.lineTo(lx, ly - 34); ctx.stroke();
      const g = ctx.createRadialGradient(lx, ly - 42, 2, lx, ly - 42, 62);
      g.addColorStop(0, 'rgba(255,200,100,.8)'); g.addColorStop(1, 'rgba(255,200,100,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly - 42, 62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffdf9a'; ctx.beginPath(); ctx.arc(lx, ly - 42, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Name plate for nearby landmarks.
  const d = Math.hypot(lm.x - state.player.x, lm.y - state.player.y);
  if (d < 620) {
    ctx.font = '600 19px Georgia, serif';
    ctx.textAlign = 'center';
    const label = `${lm.icon} ${lm.name}`;
    const w = ctx.measureText(label).width + 26;
    ctx.fillStyle = 'rgba(16,20,32,.62)';
    roundRect(ctx, -w / 2, -196, w, 32, 9); ctx.fill();
    ctx.fillStyle = '#f6e8c8';
    ctx.fillText(label, 0, -174);
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCharacter(ctx, x, y, opts) {
  const { color, cloak, facing, walkPhase, moving, scale = 1, hurt = 0, weapon = null, swing = 0 } = opts;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 4 : Math.sin(walkPhase * 0.4) * 1.2;
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  shadow(ctx, 0, 20, 20, 8);
  const legSwing = moving ? Math.sin(walkPhase) * 9 : 0;
  ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, 6 - bob); ctx.lineTo(-5 + legSwing, 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 6 - bob); ctx.lineTo(5 - legSwing, 20); ctx.stroke();
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-15, 12 - bob); ctx.quadraticCurveTo(-17, -22 - bob, 0, -28 - bob);
  ctx.quadraticCurveTo(17, -22 - bob, 15, 12 - bob); ctx.quadraticCurveTo(0, 18 - bob, -15, 12 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(-13, -14 - bob, 26, 16);
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(0, -36 - bob, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = opts.hair || '#4a3421';
  ctx.beginPath(); ctx.arc(0, -40 - bob, 12.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-12.5, -42 - bob, 5, 16); ctx.fillRect(7.5, -42 - bob, 5, 16);
  const ex = Math.cos(facing) * 4, ey = Math.sin(facing) * 2.4;
  ctx.fillStyle = '#26221e';
  ctx.beginPath(); ctx.arc(-4.5 + ex, -35 - bob + ey, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4.5 + ex, -35 - bob + ey, 1.9, 0, Math.PI * 2); ctx.fill();
  if (weapon === 'sword') {
    const a = facing + (swing > 0 ? -1.5 + (1 - swing) * 2.6 : 0.55);
    const hx = Math.cos(facing) * 16, hy = -10 - bob + Math.sin(facing) * 8;
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a) * 40, hy + Math.sin(a) * 40); ctx.stroke();
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(hx - Math.cos(a) * 8, hy - Math.sin(a) * 8); ctx.lineTo(hx + Math.cos(a) * 6, hy + Math.sin(a) * 6); ctx.stroke();
    if (swing > 0.25) {
      ctx.strokeStyle = `rgba(255,240,190,${swing * 0.65})`; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.arc(0, -10 - bob, 52, facing - 1.35, facing + 1.05); ctx.stroke();
    }
  }
  if (weapon === 'bow') {
    const hx = Math.cos(facing) * 18, hy = -14 - bob + Math.sin(facing) * 8;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(facing);
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 24, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,240,.8)'; ctx.lineWidth = 1.6;
    const px = Math.cos(1.25) * 24, py = Math.sin(1.25) * 24;
    ctx.beginPath(); ctx.moveTo(px, -py); ctx.lineTo(-7, 0); ctx.lineTo(px, py); ctx.stroke();
    ctx.restore();
  }
  if (hurt > 0) {
    ctx.fillStyle = `rgba(255,70,60,${hurt * 0.45})`;
    ctx.beginPath(); ctx.arc(0, -16 - bob, 30, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawEnemy(ctx, e, cam, time) {
  const x = e.x - cam.x, y = e.y - cam.y;
  if (x < -130 || y < -160 || x > VIEW.w + 130 || y > VIEW.h + 130) return;
  const flash = e.flash > 0;
  ctx.save(); ctx.translate(x, y);
  if (e.kind === 'wolf') {
    shadow(ctx, 0, 18, 30, 10);
    const dir = Math.cos(e.facing) >= 0 ? 1 : -1;
    ctx.scale(dir, 1);
    const run = e.moving ? Math.sin(time * 13 + e.id) * 7 : 0;
    ctx.strokeStyle = flash ? '#ffb0a0' : '#4c5058'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const [lx, ph] of [[-16, 0], [-8, 3.1], [14, 3.1], [22, 0]]) {
      ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx + Math.sin(time * 13 + ph + e.id) * (e.moving ? 8 : 0), 22); ctx.stroke();
    }
    ctx.fillStyle = flash ? '#ffc4b4' : '#5d626c';
    ctx.beginPath(); ctx.ellipse(0, -4 + run * 0.14, 34, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#ffd0c2' : '#6d727c';
    ctx.beginPath(); ctx.arc(32, -14, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(40, -10); ctx.lineTo(58, -4); ctx.lineTo(40, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#454a52';
    ctx.beginPath(); ctx.moveTo(24, -26); ctx.lineTo(30, -40); ctx.lineTo(36, -25); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4c5058'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-32, -8); ctx.quadraticCurveTo(-52, -20, -56, -2 + run * 0.4); ctx.stroke();
    ctx.fillStyle = '#ffb84a';
    ctx.beginPath(); ctx.arc(38, -16, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(46 + i * 5, 0); ctx.lineTo(48 + i * 5, 6); ctx.lineTo(50 + i * 5, 0); ctx.fill(); }
  } else if (e.kind === 'boss') {
    const g = ctx.createRadialGradient(0, -30, 8, 0, -30, 190);
    g.addColorStop(0, 'rgba(255,90,30,.4)'); g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -30, 190, 0, Math.PI * 2); ctx.fill();
    drawCharacter(ctx, 0, 0, {
      color: flash ? '#ffb0a0' : '#2e2a33', cloak: '#1f1b24', hair: '#120f16',
      facing: e.facing, walkPhase: time * (e.moving ? 7 : 1.4), moving: e.moving,
      scale: 2.15, weapon: 'sword', swing: e.swing,
    });
    ctx.strokeStyle = '#ff7a30'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 18, -96);
      ctx.quadraticCurveTo(s * 52, -128, s * 40, -158); ctx.stroke();
    }
    ctx.fillStyle = '#ffb84a';
    ctx.beginPath(); ctx.arc(-9, -80, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(9, -80, 4.4, 0, Math.PI * 2); ctx.fill();
  } else {
    const palette = e.kind === 'sentinel'
      ? { color: flash ? '#ffc4b4' : '#5a6e8c', cloak: '#3d4f6e', hair: '#c8ccd4' }
      : { color: flash ? '#ffc4b4' : '#7c5a3a', cloak: '#54402c', hair: '#2e2118' };
    drawCharacter(ctx, 0, 0, {
      ...palette, facing: e.facing, walkPhase: time * (e.moving ? 9 : 1.6) + e.id,
      moving: e.moving, scale: e.kind === 'sentinel' ? 1.18 : 1.05,
      weapon: 'sword', swing: e.swing,
    });
    if (e.kind === 'sentinel') {
      ctx.fillStyle = '#aeb8c4';
      ctx.beginPath(); ctx.arc(0, -52, 14, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-14, -54, 28, 7);
      ctx.fillStyle = '#7fd4e8';
      ctx.beginPath(); ctx.arc(0, -66, 4.5 + Math.sin(time * 3 + e.id), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#3a2c1e';
      ctx.beginPath(); ctx.ellipse(0, -50, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  // Health bar when damaged and near.
  if (e.hp < e.maxHp && e.hp > 0) {
    const w = e.kind === 'boss' ? 150 : 56, yy = y - (e.kind === 'boss' ? 196 : 86);
    ctx.fillStyle = 'rgba(12,14,22,.68)';
    roundRect(ctx, x - w / 2, yy, w, 9, 4); ctx.fill();
    ctx.fillStyle = e.kind === 'boss' ? '#ff7a30' : '#e8544a';
    roundRect(ctx, x - w / 2 + 1.5, yy + 1.5, (w - 3) * Math.max(0, e.hp / e.maxHp), 6, 3); ctx.fill();
    if (e.kind === 'boss') {
      ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd9b0'; ctx.fillText('THE ASH WARDEN', x, yy - 9);
    }
  }
}

export function drawHorse(ctx, horse, cam, time, ridden) {
  const x = horse.x - cam.x, y = horse.y - cam.y;
  if (x < -120 || y < -120 || x > VIEW.w + 120 || y > VIEW.h + 120) return;
  ctx.save(); ctx.translate(x, y);
  const dir = Math.cos(horse.facing) >= 0 ? 1 : -1;
  ctx.scale(dir, 1);
  shadow(ctx, 0, 30, 46, 13);
  const gallop = horse.moving ? Math.sin(time * 11) : 0;
  ctx.strokeStyle = '#5d4030'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (const [lx, ph] of [[-30, 0], [-18, 3.1], [24, 3.1], [36, 0]]) {
    ctx.beginPath(); ctx.moveTo(lx, 12);
    ctx.lineTo(lx + (horse.moving ? Math.sin(time * 11 + ph) * 15 : 0), 38);
    ctx.stroke();
  }
  ctx.fillStyle = '#7c5638';
  ctx.beginPath(); ctx.ellipse(0, -4 + gallop * 2.4, 52, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(46, -22); ctx.rotate(-0.5);
  ctx.fillStyle = '#86603e';
  ctx.beginPath(); ctx.ellipse(12, 0, 27, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath(); ctx.ellipse(2, -12, 24, 8, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(-4, -28); ctx.lineTo(4, -13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1e160f';
  ctx.beginPath(); ctx.arc(20, -4, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(-50, -12); ctx.quadraticCurveTo(-72, 6, -64, 34 + gallop * 5); ctx.stroke();
  ctx.fillStyle = '#9c3f4e';
  roundRect(ctx, -22, -30 + gallop * 2.4, 42, 17, 6); ctx.fill();
  ctx.fillStyle = '#c9a44e'; ctx.fillRect(-22, -16 + gallop * 2.4, 42, 4);
  ctx.restore();
  if (!ridden) {
    ctx.font = '600 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,20,32,.6)';
    roundRect(ctx, x - 52, y - 92, 104, 26, 8); ctx.fill();
    ctx.fillStyle = '#f6e8c8'; ctx.fillText('F — ride horse', x, y - 74);
  }
}

export function drawPickups(ctx, state, cam, time) {
  for (const s of state.world.shards) {
    if (s.taken) continue;
    const x = s.x - cam.x, y = s.y - cam.y + Math.sin(time * 2.4 + s.bob) * 6;
    if (x < -60 || y < -60 || x > VIEW.w + 60 || y > VIEW.h + 60) continue;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 54);
    g.addColorStop(0, 'rgba(255,216,110,.75)'); g.addColorStop(1, 'rgba(255,216,110,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 54, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(time * 1.6 + s.bob);
    ctx.fillStyle = '#ffd873';
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(11, 0); ctx.lineTo(0, 19); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(11, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const h of state.world.herbs) {
    if (h.taken) continue;
    const x = h.x - cam.x, y = h.y - cam.y;
    if (x < -40 || y < -40 || x > VIEW.w + 40 || y > VIEW.h + 40) continue;
    ctx.strokeStyle = '#4c9a52'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(x, y + 8);
      ctx.quadraticCurveTo(x + i * 6, y - 8, x + i * 9, y - 18 - Math.abs(i) * -2);
      ctx.stroke();
    }
    ctx.fillStyle = '#e88bb0';
    ctx.beginPath(); ctx.arc(x, y - 17, 5, 0, Math.PI * 2); ctx.fill();
  }
  for (const c of state.world.chests) {
    const x = c.x - cam.x, y = c.y - cam.y;
    if (x < -70 || y < -70 || x > VIEW.w + 70 || y > VIEW.h + 70) continue;
    shadow(ctx, x, y + 20, 32, 10);
    ctx.fillStyle = c.opened ? '#6b4a30' : '#8a5c34';
    roundRect(ctx, x - 28, y - 8, 56, 30, 5); ctx.fill();
    ctx.fillStyle = c.opened ? '#7c5638' : '#a06c3e';
    ctx.save(); ctx.translate(x - 28, y - 8); ctx.rotate(c.opened ? -0.85 : 0);
    roundRect(ctx, 0, -19, 56, 21, 8); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#c9a44e'; ctx.fillRect(x - 5, y - 14, 10, 17);
    if (!c.opened) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, 66);
      g.addColorStop(0, `rgba(255,214,120,${0.3 + Math.sin(time * 3) * 0.12})`); g.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 66, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const b of state.world.beacons) {
    const x = b.x - cam.x, y = b.y - cam.y;
    if (x < -200 || y < -300 || x > VIEW.w + 200 || y > VIEW.h + 200) continue;
    shadow(ctx, x, y + 34, 44, 13);
    ctx.fillStyle = '#6e7278';
    ctx.beginPath(); ctx.moveTo(x - 26, y + 36); ctx.lineTo(x - 15, y - 52); ctx.lineTo(x + 15, y - 52); ctx.lineTo(x + 26, y + 36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3d3742';
    ctx.beginPath(); ctx.ellipse(x, y - 58, 34, 13, 0, 0, Math.PI * 2); ctx.fill();
    if (b.lit) {
      const flicker = 1 + Math.sin(time * 11 + b.id * 2) * 0.14;
      const g = ctx.createRadialGradient(x, y - 84, 6, x, y - 84, 230);
      g.addColorStop(0, 'rgba(255,170,70,.55)'); g.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 84, 230, 0, Math.PI * 2); ctx.fill();
      for (const [w, hgt, col] of [[30, 86, '#e86a2e'], [20, 64, '#f59a3a'], [11, 42, '#ffd873']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y - 56);
        ctx.quadraticCurveTo(x - w / 3, y - 56 - hgt * 0.62 * flicker, x + Math.sin(time * 7 + b.id) * 7, y - 56 - hgt * flicker);
        ctx.quadraticCurveTo(x + w / 3, y - 56 - hgt * 0.62 * flicker, x + w / 2, y - 56);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,190,90,.16)';
      ctx.beginPath(); ctx.moveTo(x - 16, y - 120); ctx.lineTo(x + 16, y - 120); ctx.lineTo(x + 90, y - 560); ctx.lineTo(x - 90, y - 560); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#2e2a30';
      ctx.beginPath(); ctx.ellipse(x, y - 60, 25, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = '600 15px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(16,20,32,.62)';
      roundRect(ctx, x - 84, y - 128, 168, 27, 8); ctx.fill();
      ctx.fillStyle = '#f6e8c8'; ctx.fillText(`${b.name} — E`, x, y - 110);
    }
  }
  for (const l of state.world.lore) {
    const x = l.x - cam.x, y = l.y - cam.y;
    if (x < -60 || y < -90 || x > VIEW.w + 60 || y > VIEW.h + 60) continue;
    ctx.fillStyle = l.read ? '#8b9096' : '#a8b0ba';
    roundRect(ctx, x - 15, y - 42, 30, 52, 7); ctx.fill();
    ctx.fillStyle = l.read ? '#6e7278' : '#7fd4e8';
    ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('?', x, y - 12);
  }
}

export function drawParticles(ctx, particles, cam) {
  for (const p of particles) {
    const x = p.x - cam.x, y = p.y - cam.y;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawArrows(ctx, arrows, cam) {
  ctx.strokeStyle = '#e8dcc2'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const a of arrows) {
    const x = a.x - cam.x, y = a.y - cam.y;
    ctx.beginPath(); ctx.moveTo(x - Math.cos(a.angle) * 17, y - Math.sin(a.angle) * 17);
    ctx.lineTo(x + Math.cos(a.angle) * 10, y + Math.sin(a.angle) * 10); ctx.stroke();
    ctx.fillStyle = '#c94f4e';
    ctx.beginPath(); ctx.arc(x - Math.cos(a.angle) * 18, y - Math.sin(a.angle) * 18, 4, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawWeather(ctx, state, time) {
  const { weather, dayT } = state;
  // Day / night tint. dayT: 0 dawn, 0.5 noon, 1 next dawn.
  const sun = Math.sin(dayT * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
  const night = 1 - sun;
  if (night > 0.04) {
    ctx.fillStyle = `rgba(10,16,44,${night * 0.52})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  const dusk = Math.max(0, 1 - Math.abs(sun - 0.32) * 4.4);
  if (dusk > 0.03) {
    ctx.fillStyle = `rgba(255,122,54,${dusk * 0.13})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  if (night > 0.45 && weather === 'clear') {
    ctx.fillStyle = 'rgba(255,255,240,.85)';
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173.3) % VIEW.w, sy = (i * 97.7) % (VIEW.h * 0.62);
      ctx.globalAlpha = (night - 0.4) * (0.5 + 0.5 * Math.sin(time * 2 + i * 1.9));
      ctx.fillRect(sx, sy, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f2ecd8';
    ctx.beginPath(); ctx.arc(1146, 84, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10,16,44,.88)';
    ctx.beginPath(); ctx.arc(1132, 76, 23, 0, Math.PI * 2); ctx.fill();
  }
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(170,205,240,.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const rx = (i * 137.5 + time * 260) % (VIEW.w + 80) - 40;
      const ry = (i * 211.3 + time * 780) % VIEW.h;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 24);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,60,90,.16)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 170; i++) {
      const sx = (i * 149.7 + Math.sin(time + i) * 22 + time * 26) % VIEW.w;
      const sy = (i * 187.1 + time * 92) % VIEW.h;
      ctx.beginPath(); ctx.arc(sx, sy, 1.8 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
  } else if (weather === 'fog') {
    for (let i = 0; i < 9; i++) {
      const fx = ((i * 331 + time * 18) % (VIEW.w + 520)) - 260;
      const fy = 70 + (i % 5) * 150;
      const g = ctx.createRadialGradient(fx, fy, 20, fx, fy, 330);
      g.addColorStop(0, 'rgba(226,234,240,.34)'); g.addColorStop(1, 'rgba(226,234,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(fx, fy, 330, 105, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Soft vignette for focus.
  const v = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.52, VIEW.w / 2, VIEW.h / 2, VIEW.h * 1.02);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(8,10,18,.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

export { WORLD, LANDMARKS };
