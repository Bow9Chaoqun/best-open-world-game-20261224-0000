// Emberfall Vale: the world itself — geography, landmarks, roads and loot.
// Everything is generated from one seed, so the vale is the same every visit
// and the map always matches the ground you walk on.

export const WORLD = { w: 5200, h: 3800 };

export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const LANDMARKS = [
  { id: 'town',    name: 'Emberfall Town',  x: 1500, y: 2350, kind: 'town',    icon: '⌂', blurb: 'Lanterns, a market and Elder Maren.' },
  { id: 'harbor',  name: 'Gull Harbor',     x: 760,  y: 3050, kind: 'harbor',  icon: '⚓', blurb: 'Boats, gulls and salt wind.' },
  { id: 'mill',    name: 'Windmill Ridge',  x: 2250, y: 1750, kind: 'mill',    icon: '✦', blurb: 'The mill turns for the whole vale.' },
  { id: 'chapel',  name: 'Sunken Chapel',   x: 1150, y: 1250, kind: 'chapel',  icon: '†', blurb: 'Bells under still water.' },
  { id: 'tree',    name: 'Mother Alder',    x: 650,  y: 700,  kind: 'tree',    icon: '♣', blurb: 'Older than every road.' },
  { id: 'circle',  name: 'Stone Circle',    x: 3050, y: 950,  kind: 'circle',  icon: '◎', blurb: 'Stones that hum at dusk.' },
  { id: 'hollow',  name: 'Crystal Hollow',  x: 3950, y: 2150, kind: 'hollow',  icon: '◆', blurb: 'Caves of singing crystal.' },
  { id: 'keep',    name: 'Ashen Keep',      x: 4450, y: 650,  kind: 'keep',    icon: '♜', blurb: 'The Ash Warden waits.' },
  { id: 'oasis',   name: 'Mirage Oasis',    x: 4300, y: 3100, kind: 'oasis',   icon: '☀', blurb: 'Water where the sand gives up.' },
  { id: 'shrine',  name: 'Wayfarer Shrine', x: 2700, y: 2700, kind: 'shrine',  icon: '✚', blurb: 'Trade shards for better gear.' },
];

export const ROADS = [
  [[760, 3050], [1150, 2750], [1500, 2350], [1900, 2050], [2250, 1750], [2700, 1450], [3050, 950], [3700, 800], [4450, 650]],
  [[1500, 2350], [2100, 2550], [2700, 2700], [3400, 2900], [4300, 3100]],
  [[1500, 2350], [1350, 1800], [1150, 1250], [850, 950], [650, 700]],
  [[2250, 1750], [3100, 1900], [3950, 2150], [4300, 3100]],
  [[3050, 950], [3500, 1500], [3950, 2150]],
];

export const RIVER = [[300, 200], [700, 650], [980, 1150], [1250, 1600], [1500, 2050], [1380, 2600], [1050, 3100], [700, 3550]];
export const LAKE = { x: 1150, y: 1250, rx: 430, ry: 300 };

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

export function distToPath(px, py, path) {
  let best = Infinity;
  for (let i = 0; i + 1 < path.length; i++) {
    best = Math.min(best, distToSegment(px, py, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]));
  }
  return best;
}

function noise2(x, y) {
  const v = Math.sin(x * 0.0016 + Math.sin(y * 0.0011) * 2.1) * Math.cos(y * 0.0014 - Math.sin(x * 0.0009) * 1.7);
  const w = Math.sin((x + y) * 0.0042) * 0.35 + Math.cos((x - y) * 0.0031) * 0.3;
  return v + w;
}

export function biomeAt(x, y) {
  const lakeD = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
  if (lakeD < 1) return 'water';
  if (distToPath(x, y, RIVER) < 52) return 'water';
  if (x < 330 || y > 3520) return 'water';
  if (y < 520 + noise2(x, y) * 160) return x > 3300 ? 'snow' : 'rock';
  if (x > 3750 && y > 2350) return 'sand';
  if (x > 4050 && y < 1250) return 'ash';
  if (x < 1250 && noise2(x + 900, y) > -0.25) return 'forest';
  if (noise2(x, y + 1400) > 0.72) return 'forest';
  if (noise2(x + 3000, y + 3000) > 0.86) return 'meadow';
  return 'grass';
}

export const BIOME_COLORS = {
  grass:  ['#5d8a46', '#547e3f', '#67954e'],
  meadow: ['#7fae52', '#74a24a', '#8cba5e'],
  forest: ['#3f6b3a', '#386033', '#477544'],
  sand:   ['#d9b878', '#cfad6b', '#e4c486'],
  snow:   ['#e8eef2', '#dde7ee', '#f2f6f9'],
  rock:   ['#7a7d84', '#6f7278', '#878b92'],
  ash:    ['#4a4148', '#423a42', '#554a52'],
  water:  ['#2e6f9e', '#2a6694', '#3580b0'],
};

export function buildWorld() {
  const rng = makeRng(20261224);
  const trees = [], rocks = [], flowers = [], tufts = [];
  for (let i = 0; i < 2600; i++) {
    const x = 120 + rng() * (WORLD.w - 240), y = 120 + rng() * (WORLD.h - 240);
    const b = biomeAt(x, y);
    if (b === 'water') continue;
    const nearRoad = ROADS.some((r) => distToPath(x, y, r) < 46);
    const nearTown = Math.hypot(x - 1500, y - 2350) < 300;
    if ((b === 'forest' || rng() < 0.16) && !nearRoad && !nearTown && trees.length < 1150) {
      trees.push({ x, y, s: 0.75 + rng() * 0.8, hue: rng(), pine: b === 'snow' || y < 900 || rng() < 0.3 });
    } else if ((b === 'rock' || b === 'ash' || rng() < 0.1) && rocks.length < 420) {
      rocks.push({ x, y, s: 0.5 + rng() * 1.3, rot: rng() * Math.PI });
    } else if (b === 'meadow' || b === 'grass') {
      if (rng() < 0.5) flowers.push({ x, y, c: ['#f2d16b', '#e88bb0', '#f5f0dc', '#b79ce8'][Math.floor(rng() * 4)] });
      else tufts.push({ x, y, s: 0.7 + rng() * 0.7 });
    }
  }

  const houses = [];
  const houseSpots = [
    [1380, 2240], [1520, 2200], [1640, 2280], [1360, 2400], [1620, 2440], [1480, 2520],
    [700, 2960], [830, 3000], [760, 3140], [2180, 1820], [2340, 1840], [4240, 3020], [4380, 3180],
  ];
  for (const [x, y] of houseSpots) houses.push({ x, y, w: 86 + rng() * 30, h: 64 + rng() * 22, roof: ['#9c4a32', '#7c4a5a', '#5a6e8c', '#8a6a3a'][Math.floor(rng() * 4)] });

  const shards = [];
  const shardSpots = [
    [650, 760], [1150, 1080], [2250, 1600], [3050, 860], [3950, 2020], [4300, 2980], [760, 2920],
    [1900, 2050], [2700, 2580], [3400, 2900], [850, 950], [3700, 800], [1500, 2050], [1050, 3100],
    [480, 1500], [2600, 700], [3300, 1500], [4650, 1600], [4800, 2600], [2100, 3200], [900, 2100],
    [2900, 3350], [1750, 950], [4100, 1250],
  ];
  shardSpots.forEach(([x, y], i) => shards.push({ id: i, x, y, taken: false, bob: rng() * 6.28 }));

  const herbs = [];
  for (let i = 0; i < 40; i++) {
    const x = 300 + rng() * (WORLD.w - 600), y = 300 + rng() * (WORLD.h - 600);
    if (biomeAt(x, y) !== 'water') herbs.push({ id: i, x, y, taken: false });
  }

  const chests = [
    [620, 640], [1180, 1180], [3020, 1010], [3980, 2240], [4420, 760], [4330, 3160], [720, 3180], [2280, 1680],
  ].map(([x, y], i) => ({ id: i, x, y, opened: false, gold: 40 + i * 15 }));

  const beacons = [
    { id: 0, name: 'Beacon of the Ridge', x: 2250, y: 1580, lit: false },
    { id: 1, name: 'Beacon of Stones', x: 3050, y: 820, lit: false },
    { id: 2, name: 'Beacon of Crystals', x: 3950, y: 1980, lit: false },
  ];

  const lore = [
    { x: 1500, y: 2280, text: '“The vale remembers every road.” — town plaque' },
    { x: 1150, y: 1320, text: 'The chapel bell rings once at midnight.' },
    { x: 3050, y: 990, text: 'Nine stones, one hum, no shadow at noon.' },
    { x: 4450, y: 720, text: '“Turn back, or burn bright.” — scorched gate' },
    { x: 650, y: 780, text: 'Mother Alder drops a leaf for every promise kept.' },
    { x: 4300, y: 3180, text: 'The oasis is real. The second one is not.' },
  ].map((l, i) => ({ ...l, id: i, read: false }));

  const spawns = [];
  const zones = [
    { kind: 'wolf', cx: 950, cy: 1600, n: 5, r: 420 },
    { kind: 'wolf', cx: 2400, cy: 1200, n: 4, r: 380 },
    { kind: 'bandit', cx: 3200, cy: 2400, n: 5, r: 420 },
    { kind: 'bandit', cx: 4400, cy: 2700, n: 4, r: 360 },
    { kind: 'sentinel', cx: 3050, cy: 950, n: 3, r: 300 },
    { kind: 'sentinel', cx: 3950, cy: 2150, n: 4, r: 340 },
    { kind: 'sentinel', cx: 4250, cy: 900, n: 4, r: 360 },
    { kind: 'wolf', cx: 1800, cy: 3050, n: 4, r: 400 },
  ];
  let sid = 0;
  for (const z of zones) {
    for (let i = 0; i < z.n; i++) {
      const a = rng() * Math.PI * 2, d = rng() * z.r;
      spawns.push({ id: sid++, kind: z.kind, x: z.cx + Math.cos(a) * d, y: z.cy + Math.sin(a) * d });
    }
  }

  const npcs = [
    { name: 'Elder Maren', x: 1500, y: 2300, color: '#7c4a8c', role: 'elder', lines: ['The Ash Warden stirs in the keep, traveler.', 'Gather sunshards, light the beacons, then face him.', 'The shrine trades shards for gear worth having.'] },
    { name: 'Bram the Smith', x: 1580, y: 2380, color: '#8c5a3a', role: 'smith', lines: ['A sharp edge and a full belly. That is the whole secret.', 'Wolves fear fire. Bandits fear patience.'] },
    { name: 'Pip', x: 1430, y: 2430, color: '#3a7c8c', role: 'kid', lines: ['I hid a chest by Mother Alder. Do not tell!', 'Press M and the whole vale fits on one page!'] },
    { name: 'Sella', x: 780, y: 3020, color: '#3a8c5a', role: 'fisher', lines: ['Gulls know weather before we do.', 'Rain coming? The compass still points true.'] },
    { name: 'Old Fen', x: 2260, y: 1800, color: '#6b6b4a', role: 'miller', lines: ['The mill sees every road. So will you, from the ridge.', 'A horse makes the vale half its size.'] },
  ];

  return { trees, rocks, flowers, tufts, houses, shards, herbs, chests, beacons, lore, spawns, npcs };
}

export const QUESTS = [
  { id: 'elder', title: 'Speak with Elder Maren', hint: 'Follow the compass to Emberfall Town.', target: { x: 1500, y: 2300 } },
  { id: 'shards', title: 'Gather 5 sunshards', hint: 'Golden shards glint at landmarks and along roads.', target: null },
  { id: 'wolves', title: 'Drive off 6 beasts & bandits', hint: 'Wolves haunt the forest; bandits watch the east road.', target: null },
  { id: 'beacons', title: 'Light the 3 beacons', hint: 'Ridge, Stones and Crystals. Press E at each brazier.', target: { x: 2250, y: 1580 } },
  { id: 'warden', title: 'Face the Ash Warden', hint: 'Ashen Keep, far north-east. Bring potions (Q).', target: { x: 4450, y: 650 } },
  { id: 'done', title: 'The vale is free', hint: 'Keep exploring — chests, lore and shards remain.', target: null },
];

export const GEAR = [
  { id: 'sword2', slot: 'Blade', name: 'Emberbrand', cost: 4, desc: '+6 sword damage' },
  { id: 'sword3', slot: 'Blade', name: 'Dawnreaver', cost: 9, desc: '+14 sword damage' },
  { id: 'bow2', slot: 'Bow', name: 'Alder Longbow', cost: 4, desc: '+8 arrow damage' },
  { id: 'armor2', slot: 'Armor', name: 'Vale Mail', cost: 5, desc: 'Take 30% less damage' },
  { id: 'boots2', slot: 'Boots', name: 'Windstep Boots', cost: 3, desc: '+18% move speed' },
  { id: 'heart2', slot: 'Charm', name: 'Heartwood Charm', cost: 6, desc: '+40 max health' },
];
