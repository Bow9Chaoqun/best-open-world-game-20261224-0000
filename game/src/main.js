// Emberfall Vale — main loop, quests, combat and the living world clock.
// You are Wren, a wayfarer crossing one big vale: follow the compass,
// gather sunshards, light the beacons and face the Ash Warden.

import { WORLD, LANDMARKS, QUESTS, GEAR, buildWorld, biomeAt, makeRng } from './world.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import {
  VIEW, drawGround, drawTree, drawRock, drawHouse, drawLandmark, drawCharacter,
  drawEnemy, drawHorse, drawPickups, drawParticles, drawArrows, drawWeather,
} from './render.js';
import {
  drawHud, drawFullMap, drawGear, drawDialogue, drawTitle, drawHelp,
  drawEnding, drawTouchButtons, TOUCH_BUTTONS,
} from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
if (!ctx) document.getElementById('fallback').style.display = 'flex';

const input = new Input(canvas);
const sound = new SoundBank();
const rng = makeRng(987654321);

const ENEMY_STATS = {
  wolf: { hp: 34, speed: 168, dmg: 9, xp: 22, gold: 4, aggro: 330, reach: 52 },
  bandit: { hp: 58, speed: 128, dmg: 13, xp: 36, gold: 16, aggro: 360, reach: 58 },
  sentinel: { hp: 92, speed: 104, dmg: 17, xp: 55, gold: 10, aggro: 390, reach: 64 },
  boss: { hp: 460, speed: 122, dmg: 26, xp: 400, gold: 300, aggro: 620, reach: 96 },
};

function freshPlayer() {
  return {
    x: 1500, y: 2620, vx: 0, vy: 0, facing: -Math.PI / 2, walkPhase: 0, moving: false,
    hp: 120, maxHp: 120, stamina: 100, level: 1, xp: 0, xpNext: 100,
    shards: 0, gold: 25, potions: 3, swordDmg: 16, bowDmg: 14, armor: false,
    speedMul: 1, gear: new Set(), swing: 0, swingCd: 0, bowCd: 0, dashCd: 0,
    dashT: 0, hurt: 0, invuln: 0, mounted: false, weapon: 'sword',
  };
}

const state = {
  mode: 'title', // title | play | map | gear | help | paused | won | dead
  world: buildWorld(),
  player: freshPlayer(),
  enemies: [],
  arrows: [],
  particles: [],
  floaters: [],
  horse: { x: 1585, y: 2560, facing: -0.6, moving: false },
  quest: 0,
  visited: new Set(['town']),
  stats: { shards: 0, kills: 0, questKills: 0, chests: 0, lore: 0, deaths: 0, time: 0 },
  time: 0,
  dayT: 0.34, // 0 dawn, 0.5 noon
  weather: 'clear',
  weatherT: 55,
  placeName: 'Emberfall Town',
  clockLabel: 'Morning',
  dialogue: null,
  toast: '', toastT: 0,
  banner: '', bannerSub: '', bannerT: 0,
  mouse: input.mouse,
  shake: 0,
  bossAwake: false,
  cam: { x: 860, y: 2260 },
};

function spawnEnemies() {
  state.enemies = state.world.spawns.map((s) => ({
    ...s, hp: ENEMY_STATS[s.kind].hp, maxHp: ENEMY_STATS[s.kind].hp,
    facing: rng() * Math.PI * 2, moving: false, flash: 0, swing: 0, atkCd: 0,
    homeX: s.x, homeY: s.y, wanderT: rng() * 3, vx: 0, vy: 0,
  }));
  state.enemies.push({
    id: 900, kind: 'boss', x: 4450, y: 800, hp: ENEMY_STATS.boss.hp, maxHp: ENEMY_STATS.boss.hp,
    facing: Math.PI / 2, moving: false, flash: 0, swing: 0, atkCd: 0,
    homeX: 4450, homeY: 800, wanderT: 0, vx: 0, vy: 0, phase: 1,
  });
}
spawnEnemies();

function toast(text) { state.toast = text; state.toastT = 3.2; }
function banner(title, sub) { state.banner = title; state.bannerSub = sub; state.bannerT = 3.6; }

function burst(x, y, color, n = 14, speed = 150, size = 4, life = 0.7) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.35 + rng() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      size: size * (0.6 + rng() * 0.8), color, life: life * (0.6 + rng() * 0.7), maxLife: life,
    });
  }
}

function floater(x, y, text, color = '#ffd873') {
  state.floaters.push({ x, y, text, color, life: 1.25 });
}

function gainXp(amount) {
  const p = state.player;
  p.xp += amount;
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level++;
    p.xpNext = Math.round(p.xpNext * 1.45);
    p.maxHp += 14;
    p.hp = Math.min(p.maxHp, p.hp + 55);
    p.swordDmg += 2;
    sound.levelUp();
    banner(`Level ${p.level}`, 'The road is making you stronger.');
    burst(p.x, p.y - 30, '#ffd873', 34, 190, 5, 1.1);
  }
}

function advanceQuest() {
  state.quest++;
  sound.quest();
  const q = QUESTS[state.quest];
  if (q) toast(`Quest updated: ${q.title}`);
}

function nearestLandmark() {
  let best = null, bd = Infinity;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(lm.x - state.player.x, lm.y - state.player.y);
    if (d < bd) { bd = d; best = lm; }
  }
  return { lm: best, d: bd };
}

function updatePlace() {
  const { lm, d } = nearestLandmark();
  const name = d < 430 ? lm.name : biomeLabel(state.player.x, state.player.y);
  if (name !== state.placeName) {
    state.placeName = name;
    if (d < 430 && !state.visited.has(lm.id)) {
      state.visited.add(lm.id);
      banner(lm.name, lm.blurb);
      gainXp(30);
      sound.quest();
    }
  }
}

function biomeLabel(x, y) {
  switch (biomeAt(x, y)) {
    case 'forest': return 'Alderwood';
    case 'sand': return 'The Sunspill Dunes';
    case 'snow': return 'Frostfall Heights';
    case 'rock': return 'Greywall Mountains';
    case 'ash': return 'The Ashen Marches';
    case 'water': return 'The Silver River';
    case 'meadow': return 'Sunmeadow';
    default: return 'Emberfall Vale';
  }
}

function clockLabel() {
  const t = state.dayT;
  if (t < 0.08 || t > 0.94) return 'Dawn';
  if (t < 0.3) return 'Morning';
  if (t < 0.45) return 'Midday';
  if (t < 0.62) return 'Afternoon';
  if (t < 0.74) return 'Dusk';
  return 'Night';
}

function isNight() {
  const sun = Math.sin(state.dayT * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
  return sun < 0.34;
}

function collide(x, y) {
  // Houses, big trees and landmark cores block movement; water slows you.
  for (const h of state.world.houses) {
    if (Math.abs(x - h.x) < h.w / 2 + 14 && Math.abs(y - h.y) < h.h / 2 + 12) return true;
  }
  return false;
}

function tryMove(entity, dx, dy, radius = 18) {
  const nx = Math.max(70, Math.min(WORLD.w - 70, entity.x + dx));
  const ny = Math.max(70, Math.min(WORLD.h - 70, entity.y + dy));
  if (!collide(nx, entity.y)) entity.x = nx;
  if (!collide(entity.x, ny)) entity.y = ny;
  void radius;
}

function damagePlayer(amount, fromX, fromY) {
  const p = state.player;
  if (p.invuln > 0 || state.mode !== 'play') return;
  const dealt = p.armor ? amount * 0.7 : amount;
  p.hp -= dealt;
  p.hurt = 1;
  p.invuln = 0.55;
  state.shake = Math.min(11, state.shake + 6);
  sound.hurt();
  floater(p.x, p.y - 66, `-${Math.round(dealt)}`, '#ff9a8a');
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  tryMove(p, Math.cos(a) * 34, Math.sin(a) * 34);
  if (p.hp <= 0) {
    p.hp = 0;
    state.stats.deaths++;
    state.mode = 'dead';
    sound.death();
  }
}

function damageEnemy(e, amount, angle) {
  e.hp -= amount;
  e.flash = 1;
  floater(e.x, e.y - 74, `${Math.round(amount)}`, '#ffe9b0');
  burst(e.x, e.y - 22, e.kind === 'boss' ? '#ff9a4a' : '#e86a5a', 10, 170, 4, 0.55);
  tryMove(e, Math.cos(angle) * (e.kind === 'boss' ? 5 : 26), Math.sin(angle) * (e.kind === 'boss' ? 5 : 26));
  if (e.hp <= 0) killEnemy(e);
}

function killEnemy(e) {
  const stats = ENEMY_STATS[e.kind];
  state.stats.kills++;
  if (QUESTS[state.quest] && QUESTS[state.quest].id === 'wolves' && e.kind !== 'boss') {
    state.stats.questKills++;
    if (state.stats.questKills >= 6) advanceQuest();
  }
  gainXp(stats.xp);
  state.player.gold += stats.gold;
  floater(e.x, e.y - 96, `+${stats.gold} gold`, '#f0d48a');
  burst(e.x, e.y - 20, '#ffd873', 22, 210, 5, 0.9);
  sound.hit();
  e.dead = true;
  e.respawnT = e.kind === 'boss' ? Infinity : 46;
  if (e.kind === 'boss') {
    state.quest = 5;
    state.mode = 'won';
    sound.victory();
    burst(e.x, e.y - 60, '#ffd873', 90, 320, 6, 1.6);
    burst(e.x, e.y - 60, '#ff9a4a', 60, 250, 5, 1.4);
  }
}

function attackSword() {
  const p = state.player;
  if (p.swingCd > 0 || p.mounted) return;
  p.swing = 1;
  p.swingCd = 0.34;
  p.weapon = 'sword';
  sound.swing();
  const reach = 96;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > reach + (e.kind === 'boss' ? 42 : 14)) continue;
    let rel = Math.atan2(e.y - p.y, e.x - p.x) - p.facing;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) < 1.25) damageEnemy(e, p.swordDmg * (0.9 + rng() * 0.25), p.facing);
  }
}

function shootBow() {
  const p = state.player;
  if (p.bowCd > 0 || p.mounted) return;
  p.bowCd = 0.42;
  p.weapon = 'bow';
  sound.bow();
  state.arrows.push({
    x: p.x + Math.cos(p.facing) * 26, y: p.y - 18 + Math.sin(p.facing) * 26,
    vx: Math.cos(p.facing) * 760, vy: Math.sin(p.facing) * 760,
    angle: p.facing, life: 0.85,
  });
}

function interact() {
  const p = state.player;
  if (state.dialogue) {
    state.dialogue.index++;
    sound.talk();
    if (state.dialogue.index >= state.dialogue.lines.length) {
      const role = state.dialogue.role;
      state.dialogue = null;
      if (role === 'elder' && state.quest === 0) advanceQuest();
    }
    return;
  }
  for (const npc of state.world.npcs) {
    if (Math.hypot(npc.x - p.x, npc.y - p.y) < 92) {
      state.dialogue = { name: npc.name, color: npc.color, role: npc.role, lines: npc.lines, index: 0 };
      sound.talk();
      return;
    }
  }
  for (const b of state.world.beacons) {
    if (!b.lit && Math.hypot(b.x - p.x, b.y - p.y) < 110) {
      b.lit = true;
      sound.beacon();
      banner(b.name, 'Its light answers across the vale.');
      burst(b.x, b.y - 80, '#ffb84a', 46, 240, 5, 1.2);
      gainXp(90);
      if (state.world.beacons.every((v) => v.lit) && QUESTS[state.quest].id === 'beacons') advanceQuest();
      return;
    }
  }
  for (const c of state.world.chests) {
    if (!c.opened && Math.hypot(c.x - p.x, c.y - p.y) < 86) {
      c.opened = true;
      state.stats.chests++;
      p.gold += c.gold;
      p.potions++;
      sound.chest();
      toast(`Chest opened: +${c.gold} gold, +1 potion`);
      burst(c.x, c.y - 24, '#ffd873', 26, 190, 5, 0.9);
      gainXp(35);
      return;
    }
  }
  for (const l of state.world.lore) {
    if (Math.hypot(l.x - p.x, l.y - p.y) < 82) {
      if (!l.read) { l.read = true; state.stats.lore++; gainXp(18); }
      toast(l.text);
      sound.talk();
      return;
    }
  }
  if (Math.hypot(p.x - 2700, p.y - 2700) < 240) state.mode = 'gear';
}

function buyGear(index) {
  const g = GEAR[index];
  const p = state.player;
  if (!g || p.gear.has(g.id)) return;
  if (Math.hypot(p.x - 2700, p.y - 2700) >= 260) { toast('Buy at the Wayfarer Shrine.'); return; }
  if (p.shards < g.cost) { toast(`Need ${g.cost} sunshards for ${g.name}.`); return; }
  p.shards -= g.cost;
  p.gear.add(g.id);
  if (g.id === 'sword2') p.swordDmg += 6;
  if (g.id === 'sword3') p.swordDmg += 14;
  if (g.id === 'bow2') p.bowDmg += 8;
  if (g.id === 'armor2') p.armor = true;
  if (g.id === 'boots2') p.speedMul += 0.18;
  if (g.id === 'heart2') { p.maxHp += 40; p.hp += 40; }
  sound.buy();
  toast(`${g.name} is yours.`);
  burst(p.x, p.y - 40, '#ffd873', 30, 200, 5, 1);
}

function updatePlayer(dt) {
  const p = state.player;
  const move = input.moveVector();
  const inWater = biomeAt(p.x, p.y) === 'water';
  let speed = (p.mounted ? 430 : 252) * p.speedMul;
  if (inWater && !p.mounted) speed *= 0.52;
  if (input.held('shift') && move.moving && !p.mounted && p.stamina > 1) {
    speed *= 1.45;
    p.stamina = Math.max(0, p.stamina - dt * 26);
  } else {
    p.stamina = Math.min(100, p.stamina + dt * 17);
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    speed = 760;
    burst(p.x, p.y - 8, 'rgba(200,230,255,.9)', 2, 40, 5, 0.4);
  }
  p.moving = move.moving;
  if (move.moving) {
    const targetFacing = p.mounted || !input.mouse.down
      ? Math.atan2(move.y, move.x)
      : p.facing;
    if (!aimingWithMouse()) p.facing = targetFacing;
    tryMove(p, move.x * speed * dt, move.y * speed * dt);
    p.walkPhase += dt * (p.mounted ? 11 : 10.5);
    if (inWater && rng() < 0.3) burst(p.x, p.y + 14, '#a8d8f0', 2, 60, 3.4, 0.5);
  } else {
    p.walkPhase += dt * 1.6;
  }
  if (aimingWithMouse() || input.mouse.down || input.mouse.rightDown) {
    const wx = state.cam.x + input.mouse.x, wy = state.cam.y + input.mouse.y;
    p.facing = Math.atan2(wy - p.y, wx - p.x);
  }
  if (p.mounted) {
    state.horse.x = p.x;
    state.horse.y = p.y + 16;
    state.horse.facing = p.facing;
    state.horse.moving = p.moving;
  }
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.bowCd = Math.max(0, p.bowCd - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurt = Math.max(0, p.hurt - dt * 2.4);
  p.swing = Math.max(0, p.swing - dt * 3.4);
  if (p.hp < p.maxHp && !state.enemies.some((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 300)) {
    p.hp = Math.min(p.maxHp, p.hp + dt * 1.15);
  }
}

function aimingWithMouse() {
  return input.mouse.down || input.mouse.rightDown || state.time - (state.lastMouseMove || -9) < 2.5;
}

function updateEnemies(dt) {
  const p = state.player;
  for (const e of state.enemies) {
    if (e.dead) {
      e.respawnT -= dt;
      if (e.respawnT <= 0) {
        e.dead = false;
        e.hp = e.maxHp;
        e.x = e.homeX; e.y = e.homeY;
      }
      continue;
    }
    const stats = ENEMY_STATS[e.kind];
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    const nightBoost = isNight() && e.kind === 'wolf' ? 1.22 : 1;
    e.flash = Math.max(0, e.flash - dt * 5);
    e.swing = Math.max(0, e.swing - dt * 3);
    e.atkCd = Math.max(0, e.atkCd - dt);
    e.moving = false;
    if (e.kind === 'boss' && d < 560 && !state.bossAwake) {
      state.bossAwake = true;
      sound.boss();
      banner('The Ash Warden', '“No beacon burns in my vale.”');
    }
    if (d < stats.aggro && state.mode === 'play') {
      e.facing = Math.atan2(p.y - e.y, p.x - e.x);
      if (d > stats.reach) {
        const sp = stats.speed * nightBoost * (e.kind === 'boss' && e.hp < e.maxHp * 0.4 ? 1.35 : 1);
        tryMove(e, Math.cos(e.facing) * sp * dt, Math.sin(e.facing) * sp * dt);
        e.moving = true;
        if (e.kind === 'wolf' && rng() < dt * 0.14) sound.wolf();
      } else if (e.atkCd <= 0) {
        e.atkCd = e.kind === 'boss' ? 1.05 : 0.92;
        e.swing = 1;
        damagePlayer(stats.dmg * (0.85 + rng() * 0.3), e.x, e.y);
        if (e.kind === 'boss') {
          state.shake = 10;
          burst(p.x, p.y - 20, '#ff9a4a', 18, 220, 5, 0.7);
        }
      }
      if (e.kind === 'boss' && e.hp < e.maxHp * 0.55 && rng() < dt * 0.5) {
        burst(e.x + (rng() - 0.5) * 90, e.y - 30, '#ff7a30', 3, 90, 5, 0.8);
      }
    } else {
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = 2 + rng() * 3;
        e.facing = rng() * Math.PI * 2;
      }
      const homeD = Math.hypot(e.homeX - e.x, e.homeY - e.y);
      if (homeD > 260) e.facing = Math.atan2(e.homeY - e.y, e.homeX - e.x);
      if (rng() < 0.72) {
        tryMove(e, Math.cos(e.facing) * stats.speed * 0.32 * dt, Math.sin(e.facing) * stats.speed * 0.32 * dt);
        e.moving = true;
      }
    }
  }
}

function updatePickups() {
  const p = state.player;
  for (const s of state.world.shards) {
    if (!s.taken && Math.hypot(s.x - p.x, s.y - p.y) < 54) {
      s.taken = true;
      p.shards++;
      state.stats.shards++;
      sound.shard();
      toast(`Sunshard gathered (${state.stats.shards} total)`);
      burst(s.x, s.y - 14, '#ffd873', 24, 190, 5, 0.9);
      gainXp(26);
      if (QUESTS[state.quest].id === 'shards' && state.stats.shards >= 5) advanceQuest();
    }
  }
  for (const h of state.world.herbs) {
    if (!h.taken && Math.hypot(h.x - p.x, h.y - p.y) < 46) {
      h.taken = true;
      p.hp = Math.min(p.maxHp, p.hp + 16);
      floater(p.x, p.y - 62, '+16', '#8ce8a8');
      sound.pickup();
      burst(h.x, h.y - 12, '#8ce8a8', 12, 120, 4, 0.7);
    }
  }
}

function updateArrows(dt) {
  for (const a of state.arrows) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.life -= dt;
    for (const e of state.enemies) {
      if (e.dead || a.life <= 0) continue;
      if (Math.hypot(e.x - a.x, e.y - 24 - a.y) < (e.kind === 'boss' ? 62 : 36)) {
        damageEnemy(e, state.player.bowDmg * (0.9 + rng() * 0.25), a.angle);
        a.life = 0;
      }
    }
  }
  state.arrows = state.arrows.filter((a) => a.life > 0);
}

function updateClock(dt) {
  state.dayT = (state.dayT + dt / 300) % 1; // a full day in five minutes
  state.clockLabel = clockLabel();
  state.weatherT -= dt;
  if (state.weatherT <= 0) {
    state.weatherT = 48 + rng() * 55;
    const roll = rng();
    const biome = biomeAt(state.player.x, state.player.y);
    state.weather = biome === 'snow' && roll < 0.55 ? 'snow'
      : roll < 0.52 ? 'clear' : roll < 0.72 ? 'rain' : roll < 0.88 ? 'fog' : 'clear';
    if (state.weather !== 'clear') toast(`Weather turns: ${state.weather} over the vale`);
  }
}

function handleActions() {
  const p = state.player;
  if (state.mode === 'title') {
    if (input.wasPressed('enter', ' ') || (input.mouse.clicked && inside(state.titleButton))) startGame();
    return;
  }
  if (state.mode === 'won' || state.mode === 'dead') {
    if (input.wasPressed('enter', 'r') || (input.mouse.clicked && inside(state.endButton))) {
      if (state.mode === 'dead') {
        p.hp = p.maxHp;
        p.x = 1500; p.y = 2620;
        p.mounted = false;
        state.horse.x = 1585; state.horse.y = 2560;
      }
      state.mode = 'play';
    }
    return;
  }
  if (input.wasPressed('m')) { state.mode = state.mode === 'map' ? 'play' : 'map'; sound.talk(); return; }
  if (input.wasPressed('u', 'i')) { state.mode = state.mode === 'gear' ? 'play' : 'gear'; sound.talk(); return; }
  if (input.wasPressed('h')) { state.mode = state.mode === 'help' ? 'play' : 'help'; return; }
  if (input.wasPressed('p')) { state.mode = state.mode === 'paused' ? 'play' : 'paused'; return; }
  if (input.wasPressed('escape')) {
    if (state.mode !== 'play') state.mode = 'play';
    else state.mode = 'paused';
    return;
  }
  if (state.mode === 'gear') {
    for (let i = 0; i < GEAR.length; i++) if (input.wasPressed(String(i + 1))) buyGear(i);
    if (input.mouse.clicked) {
      const idx = Math.floor((input.mouse.y - (74 + 138)) / 62);
      if (input.mouse.x > 328 && input.mouse.x < 952 && idx >= 0 && idx < GEAR.length) buyGear(idx);
    }
    return;
  }
  if (state.mode !== 'play') return;

  if (input.mouse.clicked || input.held('j')) {
    if (state.dialogue) interact();
    else if (!touchButtonHit('attack')) attackSword();
  }
  if (input.mouse.rightClicked || input.wasPressed('k')) shootBow();
  if (input.wasPressed('e') || touchButtonHit('use')) interact();
  if (input.wasPressed('f')) toggleHorse();
  if (input.wasPressed('q')) drinkPotion();
  if ((input.wasPressed(' ') || touchButtonHit('dash')) && p.dashCd <= 0 && p.stamina >= 22 && !p.mounted) {
    p.dashT = 0.19;
    p.dashCd = 0.75;
    p.stamina -= 22;
    p.invuln = Math.max(p.invuln, 0.24);
    sound.dash();
  }
  if (input.wasPressed('n')) sound.muted = !sound.muted, toast(sound.muted ? 'Sound off' : 'Sound on');
}

function inside(btn) {
  return btn && input.mouse.x > btn.bx && input.mouse.x < btn.bx + btn.bw
    && input.mouse.y > btn.by && input.mouse.y < btn.by + btn.bh;
}

function touchButtonHit(id) {
  if (!input.touchPoint || !input.mouse.clicked) return false;
  const b = TOUCH_BUTTONS.find((v) => v.id === id);
  return b && Math.hypot(input.touchPoint.x - b.x, input.touchPoint.y - b.y) < b.r;
}

function toggleHorse() {
  const p = state.player;
  if (p.mounted) {
    p.mounted = false;
    state.horse.x = p.x + 44;
    state.horse.y = p.y + 22;
    toast('You leave your horse to graze.');
  } else if (Math.hypot(state.horse.x - p.x, state.horse.y - p.y) < 130) {
    p.mounted = true;
    sound.talk();
    toast('Mounted — the vale just got smaller.');
  } else {
    toast('Your horse is elsewhere. The compass knows the road.');
  }
}

function drinkPotion() {
  const p = state.player;
  if (p.potions <= 0) { toast('No potions left. Chests and herbs help.'); return; }
  if (p.hp >= p.maxHp) { toast('Health is already full.'); return; }
  p.potions--;
  p.hp = Math.min(p.maxHp, p.hp + 45);
  floater(p.x, p.y - 66, '+45', '#8ce8a8');
  sound.pickup();
  burst(p.x, p.y - 30, '#8ce8a8', 18, 140, 4, 0.8);
}

function startGame() {
  sound.ensure();
  state.mode = 'play';
  banner('Emberfall Vale', 'Speak with Elder Maren in the town ahead.');
  sound.quest();
}

function update(dt) {
  state.time += dt;
  state.toastT = Math.max(0, state.toastT - dt);
  state.bannerT = Math.max(0, state.bannerT - dt);
  state.shake = Math.max(0, state.shake - dt * 26);
  if (input.anyKey) sound.ensure();
  handleActions();
  if (state.mode === 'play' || state.mode === 'title' || state.mode === 'won' || state.mode === 'dead') {
    updateClock(dt);
    if (state.mode === 'play') {
      state.stats.time += dt;
      if (!state.dialogue) updatePlayer(dt);
      updateEnemies(dt);
      updatePickups();
      updateArrows(dt);
      updatePlace();
    } else {
      // The title screen shows the living vale behind it.
      for (const e of state.enemies) { e.moving = false; e.flash = 0; }
    }
  }
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.y -= dt * 44; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  const danger = state.enemies.some((e) => !e.dead && Math.hypot(e.x - state.player.x, e.y - state.player.y) < 330);
  sound.updateMusic(dt, isNight(), danger && state.mode === 'play');
  // Camera follows with a look-ahead toward the aim.
  const lookX = (input.mouse.x - VIEW.w / 2) * 0.14;
  const lookY = (input.mouse.y - VIEW.h / 2) * 0.14;
  const tx = clamp(state.player.x + lookX - VIEW.w / 2, 0, WORLD.w - VIEW.w);
  const ty = clamp(state.player.y + lookY - VIEW.h / 2, 0, WORLD.h - VIEW.h);
  state.cam.x += (tx - state.cam.x) * Math.min(1, dt * 5.2);
  state.cam.y += (ty - state.cam.y) * Math.min(1, dt * 5.2);
  input.endFrame();
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function draw() {
  const cam = {
    x: state.cam.x + (state.shake ? (rng() - 0.5) * state.shake : 0),
    y: state.cam.y + (state.shake ? (rng() - 0.5) * state.shake : 0),
  };
  drawGround(ctx, cam, state.time);
  // Flat details first.
  for (const f of state.world.flowers) {
    const x = f.x - cam.x, y = f.y - cam.y;
    if (x < -20 || y < -20 || x > VIEW.w + 20 || y > VIEW.h + 20) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(46,92,44,.65)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const t of state.world.tufts) {
    const x = t.x - cam.x, y = t.y - cam.y;
    if (x < -20 || y < -20 || x > VIEW.w + 20 || y > VIEW.h + 20) continue;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 4 * t.s, y - 11 * t.s);
    ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 14 * t.s);
    ctx.moveTo(x, y); ctx.lineTo(x + 5 * t.s, y - 10 * t.s);
    ctx.stroke();
  }
  drawPickups(ctx, state, cam, state.time);
  // Depth-sorted world objects.
  const drawables = [];
  for (const t of state.world.trees) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, cam, state.time) });
  for (const r of state.world.rocks) drawables.push({ y: r.y, fn: () => drawRock(ctx, r, cam) });
  for (const h of state.world.houses) drawables.push({ y: h.y + h.h / 2, fn: () => drawHouse(ctx, h, cam, isNight()) });
  for (const lm of LANDMARKS) drawables.push({ y: lm.y + 60, fn: () => drawLandmark(ctx, lm, cam, state.time, state) });
  for (const npc of state.world.npcs) {
    drawables.push({
      y: npc.y,
      fn: () => {
        drawCharacter(ctx, npc.x - cam.x, npc.y - cam.y, {
          color: npc.color, cloak: npc.color, facing: Math.PI / 2 + Math.sin(state.time * 0.7 + npc.x) * 0.5,
          walkPhase: state.time * 1.6 + npc.x, moving: false,
        });
        ctx.font = '700 15px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(16,20,32,.6)';
        const w = ctx.measureText(npc.name).width + 20;
        ctx.beginPath(); ctx.roundRect(npc.x - cam.x - w / 2, npc.y - cam.y - 92, w, 25, 7); ctx.fill();
        ctx.fillStyle = '#f6e8c8';
        ctx.fillText(npc.name, npc.x - cam.x, npc.y - cam.y - 74);
        if (Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 110 && !state.dialogue) {
          ctx.font = '700 14px Georgia, serif'; ctx.fillStyle = '#ffd873';
          ctx.fillText('E — talk', npc.x - cam.x, npc.y - cam.y - 102);
        }
      },
    });
  }
  for (const e of state.enemies) {
    if (!e.dead) drawables.push({ y: e.y, fn: () => drawEnemy(ctx, e, cam, state.time) });
  }
  drawables.push({ y: state.horse.y, fn: () => drawHorse(ctx, state.horse, cam, state.time, state.player.mounted) });
  const p = state.player;
  drawables.push({
    y: p.y + (p.mounted ? 26 : 0),
    fn: () => drawCharacter(ctx, p.x - cam.x, p.y - cam.y - (p.mounted ? 27 : 0), {
      color: '#b8542e', cloak: '#31556e', hair: '#3a2617',
      facing: p.facing, walkPhase: p.walkPhase, moving: p.moving && !p.mounted,
      hurt: p.hurt, weapon: p.mounted ? null : p.weapon, swing: p.swing,
    }),
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawArrows(ctx, state.arrows, cam);
  drawParticles(ctx, state.particles, cam);
  // Floating combat text.
  ctx.textAlign = 'center';
  ctx.font = '700 19px Georgia, serif';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = 'rgba(10,12,20,.7)';
    ctx.fillText(f.text, f.x - cam.x + 2, f.y - cam.y + 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
  drawWeather(ctx, state, state.time);
  if (state.mode !== 'title') drawHud(ctx, state, state.time);
  drawDialogue(ctx, state);
  drawTouchButtons(ctx, input);
  if (state.mode === 'map') drawFullMap(ctx, state);
  if (state.mode === 'gear') drawGear(ctx, state);
  if (state.mode === 'help') drawHelp(ctx);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(8,10,18,.62)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.font = '700 54px Georgia, serif'; ctx.fillStyle = '#f6e8c8';
    ctx.fillText('Paused', VIEW.w / 2, 330);
    ctx.font = '20px Georgia, serif'; ctx.fillStyle = '#d8cbab';
    ctx.fillText('P or Esc to keep roaming · M map · U gear · H help', VIEW.w / 2, 376);
  }
  if (state.mode === 'title') state.titleButton = drawTitle(ctx, state, state.time);
  if (state.mode === 'won' || state.mode === 'dead') state.endButton = drawEnding(ctx, state);
}

// Screenshot / demo staging: ?shot=cover|village|night|map drops you into a
// real mid-game moment (same code paths as play, just a saved position).
function stageShot(name) {
  const p = state.player;
  state.mode = 'play';
  if (name === 'cover') {
    p.x = 2050; p.y = 1900; p.facing = -0.7; p.level = 4; p.hp = 104; p.maxHp = 148;
    p.shards = 6; p.gold = 132; p.potions = 4; p.mounted = true;
    state.quest = 2; state.stats.shards = 6; state.stats.questKills = 3; state.stats.kills = 9;
    state.dayT = 0.58; state.weather = 'clear';
    state.visited = new Set(['town', 'mill', 'harbor', 'chapel']);
    state.placeName = 'Windmill Ridge';
    banner('Windmill Ridge', 'The mill turns for the whole vale.');
  } else if (name === 'village') {
    p.x = 1465; p.y = 2470; p.facing = -1.1; p.level = 2; p.shards = 2; p.gold = 64;
    state.quest = 1; state.stats.shards = 2;
    state.dayT = 0.36; state.weather = 'clear';
    state.dialogue = {
      name: 'Elder Maren', color: '#7c4a8c', role: 'elder', index: 1,
      lines: ['The Ash Warden stirs in the keep, traveler.', 'Gather sunshards, light the beacons, then face him.', 'The shrine trades shards for gear worth having.'],
    };
    state.placeName = 'Emberfall Town';
  } else if (name === 'night') {
    p.x = 4240; p.y = 1040; p.facing = -0.5; p.level = 7; p.hp = 132; p.maxHp = 190;
    p.shards = 11; p.gold = 286; p.potions = 5; p.swordDmg = 36; p.armor = true;
    p.gear = new Set(['sword2', 'sword3', 'armor2', 'boots2']);
    state.quest = 4; state.stats.shards = 14; state.stats.kills = 31;
    state.world.beacons.forEach((b) => { b.lit = true; });
    state.dayT = 0.86; state.weather = 'rain';
    state.visited = new Set(LANDMARKS.map((l) => l.id));
    state.placeName = 'The Ashen Marches';
    toast('The Ash Warden is near — potions ready (Q)');
    const boss = state.enemies.find((e) => e.kind === 'boss');
    if (boss) { boss.x = 4490; boss.y = 880; boss.hp = boss.maxHp * 0.72; }
    state.bossAwake = true;
  } else if (name === 'map') {
    p.x = 2700; p.y = 2620; p.facing = -0.9; p.level = 5; p.shards = 8; p.gold = 198;
    p.gear = new Set(['sword2', 'bow2', 'boots2']);
    state.quest = 3; state.stats.shards = 9; state.stats.kills = 18;
    state.world.beacons[0].lit = true;
    state.dayT = 0.44; state.weather = 'clear';
    state.visited = new Set(['town', 'mill', 'harbor', 'chapel', 'tree', 'circle', 'shrine']);
    state.placeName = 'Wayfarer Shrine';
    state.mode = 'map';
  }
  state.horse.x = p.x + 60;
  state.horse.y = p.y + 40;
  if (p.mounted) { state.horse.x = p.x; state.horse.y = p.y + 16; }
  state.cam.x = clamp(p.x - VIEW.w / 2, 0, WORLD.w - VIEW.w);
  state.cam.y = clamp(p.y - VIEW.h / 2, 0, WORLD.h - VIEW.h);
  updatePlace();
}

const params = new URLSearchParams(location.search);
if (params.get('shot')) stageShot(params.get('shot'));
else {
  state.cam.x = clamp(state.player.x - VIEW.w / 2, 0, WORLD.w - VIEW.w);
  state.cam.y = clamp(state.player.y - VIEW.h / 2, 0, WORLD.h - VIEW.h);
}

canvas.addEventListener('mousemove', () => { state.lastMouseMove = state.time; });

// Small handle for automated play-testing; harmless in normal play.
window.__emberfall = { state, startGame, stageShot };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
