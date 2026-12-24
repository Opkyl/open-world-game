// Mistbound Isles 《雾海群岛》 — pure game logic.
// World layout, movement + collision, tide crystals, villager quests,
// the lighthouse unlock and scoring. No DOM, no canvas: this module is
// imported by the browser shell (main.js) and by the node test suite.

export const WORLD = { w: 3200, h: 2000 };

// Five islands in one continuous sea. Each island is an ellipse; the
// palettes give every shore its own colour so the archipelago reads at
// a glance on the minimap and from the lighthouse cliff.
export const ISLANDS = [
  { id: 'harbor',     name: 'Harbor Village',  zh: '渔港',   x: 620,  y: 1200, rx: 440, ry: 300,
    grass: '#7cc453', grassDark: '#5aa63e', sand: '#f4d98c', accent: '#e4572e' },
  { id: 'pine',       name: 'Pine Forest',     zh: '松林',   x: 700,  y: 470,  rx: 400, ry: 270,
    grass: '#4f9e57', grassDark: '#357a41', sand: '#e8d29a', accent: '#1d5c38' },
  { id: 'cove',       name: 'Crystal Cove',    zh: '水晶湾', x: 1760, y: 500,  rx: 430, ry: 300,
    grass: '#4fc4a5', grassDark: '#34a184', sand: '#f7e3ae', accent: '#7b5ea7' },
  { id: 'windmill',   name: 'Windmill Hill',   zh: '风车山', x: 1850, y: 1420, rx: 450, ry: 320,
    grass: '#93cf4e', grassDark: '#74b23a', sand: '#f2d492', accent: '#d9a441' },
  { id: 'lighthouse', name: 'Lighthouse Point', zh: '灯塔角', x: 2790, y: 940, rx: 370, ry: 310,
    grass: '#7fb069', grassDark: '#5d8a4c', sand: '#d9c9a3', accent: '#c73e3a' },
];

// Walkable links between islands. Water blocks movement everywhere else,
// so these bridges, stone causeways and one sandbar shallows are the
// roads of the open world — every island is reachable in any order.
export const LINKS = [
  { x1: 640,  y1: 940,  x2: 680,  y2: 715,  w: 66, kind: 'bridge' },    // Harbor <-> Pine
  { x1: 975,  y1: 1280, x2: 1485, y2: 1380, w: 78, kind: 'causeway' },  // Harbor <-> Windmill
  { x1: 1035, y1: 480,  x2: 1385, y2: 500,  w: 66, kind: 'bridge' },    // Pine <-> Cove
  { x1: 1820, y1: 755,  x2: 1840, y2: 1145, w: 78, kind: 'causeway' },  // Cove <-> Windmill
  { x1: 2235, y1: 1285, x2: 2475, y2: 1055, w: 66, kind: 'bridge' },    // Windmill <-> Lighthouse
  { x1: 2115, y1: 620,  x2: 2475, y2: 825,  w: 92, kind: 'shallows' },  // Cove <-> Lighthouse sandbar
];

// Twelve tide crystals, spread so every island rewards a visit.
export const CRYSTALS = [
  { x: 350,  y: 1080, island: 'harbor' },     { x: 880,  y: 1340, island: 'harbor' },
  { x: 450,  y: 330,  island: 'pine' },       { x: 920,  y: 380,  island: 'pine' },
  { x: 700,  y: 600,  island: 'pine' },
  { x: 1500, y: 420,  island: 'cove' },       { x: 1760, y: 640,  island: 'cove' },
  { x: 2050, y: 430,  island: 'cove' },
  { x: 1600, y: 1520, island: 'windmill' },   { x: 2100, y: 1500, island: 'windmill' },
  { x: 2620, y: 760,  island: 'lighthouse' }, { x: 2980, y: 1080, island: 'lighthouse' },
];
export const CRYSTAL_TOTAL = CRYSTALS.length; // 12

export const NPCS = [
  { id: 'mina',  name: 'Mina',       zh: '米娜', role: 'parcel sender',   x: 560,  y: 1150, color: '#e4572e', hair: '#5b3413' },
  { id: 'bo',    name: 'Fisher Bo',  zh: '阿波', role: 'harbor fisher',   x: 430,  y: 1335, color: '#2e86ab', hair: '#222222' },
  { id: 'fen',   name: 'Old Fen',    zh: '芬伯', role: 'cat owner',       x: 730,  y: 1115, color: '#7b5ea7', hair: '#e8e8e8' },
  { id: 'tomas', name: 'Tomas',      zh: '托马斯', role: 'windmill keeper', x: 1815, y: 1345, color: '#d9a441', hair: '#3a2a18' },
];

export const BRAZIERS = [
  { x: 380, y: 1275 }, { x: 620, y: 1405 }, { x: 865, y: 1240 },
];
export const CAT_HOME = { x: 555, y: 375 };          // lost in the Pine Forest
export const LIGHTHOUSE = { x: 2790, y: 855, doorX: 2790, doorY: 965 };
export const WINDMILL = { x: 1905, y: 1235 };
export const HOUSES = [
  { x: 475, y: 1075, roof: '#c73e3a' }, { x: 665, y: 1045, roof: '#2e86ab' },
  { x: 810, y: 1155, roof: '#e4572e' }, { x: 505, y: 1245, roof: '#7b5ea7' },
  { x: 1655, y: 1330, roof: '#c73e3a' }, { x: 2060, y: 1300, roof: '#2e86ab' },
];
// Solid circles the player slides around: houses, windmill, lighthouse.
export const OBSTACLES = [
  ...HOUSES.map((h) => ({ x: h.x, y: h.y + 8, r: 36 })),
  { x: WINDMILL.x, y: WINDMILL.y + 30, r: 42 },
  { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y + 55, r: 48 },
];

export const PLAYER_START = { x: 600, y: 1265 };
export const WALK_SPEED = 235;      // world units per second
export const SPRINT_SPEED = 375;
export const INTERACT_RADIUS = 82;
export const PICKUP_RADIUS = 38;
const DAY_MINUTES = 24 * 60;
const DAY_LENGTH_SECONDS = 480;     // one full day/night cycle in 8 minutes

export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  return dist(px, py, x1 + t * dx, y1 + t * dy);
}

/** Which island (if any) contains a point. */
export function islandAt(x, y) {
  for (const isle of ISLANDS) {
    const nx = (x - isle.x) / isle.rx, ny = (y - isle.y) / isle.ry;
    if (nx * nx + ny * ny <= 1) return isle;
  }
  return null;
}

/** Land, bridge, causeway or shallows — anywhere feet can go. */
export function isWalkable(x, y) {
  if (x < 24 || y < 24 || x > WORLD.w - 24 || y > WORLD.h - 24) return false;
  if (islandAt(x, y)) return true;
  for (const link of LINKS) {
    if (distToSegment(x, y, link.x1, link.y1, link.x2, link.y2) <= link.w / 2) return true;
  }
  return false;
}

function blockedByObstacle(x, y) {
  return OBSTACLES.some((o) => dist(x, y, o.x, o.y) < o.r);
}

/** A fresh run: late afternoon, empty satchel, dark lighthouse. */
export function createGame() {
  return {
    t: 0,                                   // seconds played
    clock: 16 * 60 + 40,                    // minutes since midnight (16:40)
    player: { x: PLAYER_START.x, y: PLAYER_START.y, dir: 1, moving: false, sprinting: false, walkPhase: 0 },
    stamina: 1,                             // 0..1, drained by sprinting
    staminaRest: 0,
    crystals: CRYSTALS.map(() => false),
    crystalCount: 0,
    quests: {
      parcel:   { stage: 0, done: false },              // 0 new, 1 carrying, 2 delivered
      braziers: { stage: 0, lit: [false, false, false], done: false },
      cat:      { stage: 0, done: false },              // 0 new, 1 searching, 2 following, 3 home
    },
    cat: { x: CAT_HOME.x, y: CAT_HOME.y, following: false },
    lighthouseLit: false,
    won: false,
    winTime: null,
    toast: null,                            // { text, until } in game seconds
    lastEvent: null,
  };
}

export const questsDone = (s) =>
  [s.quests.parcel, s.quests.braziers, s.quests.cat].filter((q) => q.done).length;

export const lighthouseReady = (s) => s.crystalCount >= CRYSTAL_TOTAL && questsDone(s) >= 3;

/** Score: crystals and kindness first, then a gentle time bonus. */
export function computeScore(s) {
  let score = s.crystalCount * 100 + questsDone(s) * 250;
  if (s.lighthouseLit) score += 500;
  if (s.won && s.winTime !== null) score += Math.max(0, 2400 - Math.floor(s.winTime));
  return score;
}

function say(s, text, seconds = 4.2) {
  s.toast = { text, until: s.t + seconds };
}

/**
 * Advance the world. input = { dx, dy, sprint } with dx/dy in -1..1.
 * Returns event names ('crystal', 'cat-follow', ...) for sound + juice.
 */
export function step(s, input, dt) {
  const events = [];
  if (s.won) return events;
  s.t += dt;
  s.clock = (s.clock + (dt * DAY_MINUTES) / DAY_LENGTH_SECONDS) % DAY_MINUTES;

  const p = s.player;
  const mag = Math.hypot(input.dx, input.dy);
  const wantSprint = input.sprint && mag > 0 && s.stamina > 0.02;
  if (wantSprint) {
    s.stamina = Math.max(0, s.stamina - dt * 0.26);
    s.staminaRest = 0.7;
  } else {
    s.staminaRest = Math.max(0, s.staminaRest - dt);
    if (s.staminaRest === 0) s.stamina = Math.min(1, s.stamina + dt * 0.2);
  }
  p.sprinting = wantSprint;
  p.moving = mag > 0;
  if (mag > 0) {
    const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
    const vx = (input.dx / mag) * speed * dt;
    const vy = (input.dy / mag) * speed * dt;
    if (input.dx !== 0) p.dir = Math.sign(input.dx);
    // Axis-separated movement: slide along shores and walls instead of sticking.
    if (isWalkable(p.x + vx, p.y) && !blockedByObstacle(p.x + vx, p.y)) p.x += vx;
    if (isWalkable(p.x, p.y + vy) && !blockedByObstacle(p.x, p.y + vy)) p.y += vy;
    p.walkPhase += dt * (wantSprint ? 13 : 9);
  }

  // Tide crystals drift into the satchel on touch.
  CRYSTALS.forEach((c, i) => {
    if (!s.crystals[i] && dist(p.x, p.y, c.x, c.y) <= PICKUP_RADIUS) {
      s.crystals[i] = true;
      s.crystalCount += 1;
      events.push('crystal');
      say(s, s.crystalCount >= CRYSTAL_TOTAL
        ? 'All 12 tide crystals gathered! The lighthouse is waiting.'
        : `Tide crystal collected!  ${s.crystalCount} / ${CRYSTAL_TOTAL}`);
    }
  });

  // The rescued cat trots after the player, keeping a polite distance.
  if (s.cat.following) {
    const d = dist(s.cat.x, s.cat.y, p.x, p.y);
    if (d > 52) {
      const sp = Math.min(d - 44, 330 * dt);
      s.cat.x += ((p.x - s.cat.x) / d) * sp;
      s.cat.y += ((p.y - s.cat.y) / d) * sp;
    }
  }
  return events;
}

/** Everything the E key can touch right now, nearest first. */
export function interactables(s) {
  const list = [];
  for (const npc of NPCS) list.push({ kind: 'npc', id: npc.id, x: npc.x, y: npc.y, label: `Talk to ${npc.name}` });
  BRAZIERS.forEach((b, i) => {
    if (!s.quests.braziers.lit[i]) list.push({ kind: 'brazier', id: i, x: b.x, y: b.y, label: 'Light the harbor brazier' });
  });
  if (s.quests.cat.stage === 1) list.push({ kind: 'cat', id: 'cat', x: s.cat.x, y: s.cat.y, label: 'Call Mochi the cat' });
  list.push({ kind: 'lighthouse', id: 'lighthouse', x: LIGHTHOUSE.doorX, y: LIGHTHOUSE.doorY, label: 'Relight the lighthouse' });
  return list
    .map((it) => ({ ...it, d: dist(s.player.x, s.player.y, it.x, it.y) }))
    .filter((it) => it.d <= INTERACT_RADIUS)
    .sort((a, b) => a.d - b.d);
}

export const nearestInteractable = (s) => interactables(s)[0] ?? null;

/** Press E: talk, deliver, light, rescue — or try the lighthouse door. */
export function interact(s) {
  const events = [];
  if (s.won) return events;
  const target = nearestInteractable(s);
  if (!target) return events;
  const q = s.quests;

  if (target.kind === 'brazier') {
    if (q.braziers.stage === 0) q.braziers.stage = 1;
    q.braziers.lit[target.id] = true;
    const lit = q.braziers.lit.filter(Boolean).length;
    events.push('brazier');
    if (lit >= 3) {
      q.braziers.done = true;
      events.push('quest');
      say(s, 'All three harbor braziers burn bright. Quest complete!');
    } else {
      say(s, `Brazier lit!  ${lit} / 3 — the harbor glows a little warmer.`);
    }
    return events;
  }

  if (target.kind === 'cat') {
    q.cat.stage = 2;
    s.cat.following = true;
    events.push('cat-follow');
    say(s, 'Mochi! There you are. Come on, Old Fen is waiting at the harbor.');
    return events;
  }

  if (target.kind === 'lighthouse') {
    if (lighthouseReady(s)) {
      s.lighthouseLit = true;
      s.won = true;
      s.winTime = s.t;
      events.push('win');
      say(s, 'The lighthouse blazes back to life over the Mistbound Isles!', 8);
    } else {
      const needC = CRYSTAL_TOTAL - s.crystalCount;
      const needQ = 3 - questsDone(s);
      events.push('locked');
      say(s, `The lamp is cold. Still needed: ${needC} tide crystal${needC === 1 ? '' : 's'} and ${needQ} villager quest${needQ === 1 ? '' : 's'}.`);
    }
    return events;
  }

  // Villagers.
  if (target.id === 'mina') {
    if (q.parcel.stage === 0) {
      q.parcel.stage = 1;
      events.push('talk');
      say(s, 'Mina: "Please take this parcel of sailcloth to Tomas at the windmill!"');
    } else if (q.parcel.done) say(s, 'Mina: "Tomas sent word — thank you, traveler!"');
    else say(s, 'Mina: "The windmill is east, across the stone causeway."');
  } else if (target.id === 'tomas') {
    if (q.parcel.stage === 1) {
      q.parcel.stage = 2;
      q.parcel.done = true;
      events.push('quest');
      say(s, 'Tomas: "Sailcloth at last — the windmill turns again. Quest complete!"');
    } else say(s, 'Tomas: "Mind the gulls, they steal hats up here."');
  } else if (target.id === 'bo') {
    if (q.braziers.done) say(s, 'Fisher Bo: "Fine work. The boats can see home now."');
    else if (q.braziers.stage === 0) {
      q.braziers.stage = 1;
      events.push('talk');
      say(s, 'Fisher Bo: "Light the 3 harbor braziers before dark, would you?"');
    } else say(s, `Fisher Bo: "${q.braziers.lit.filter(Boolean).length} of 3 braziers lit — keep going!"`);
  } else if (target.id === 'fen') {
    if (q.cat.stage === 2) {
      q.cat.stage = 3;
      q.cat.done = true;
      s.cat.following = false;
      s.cat.x = NPCS[2].x + 34; s.cat.y = NPCS[2].y + 22;
      events.push('quest');
      say(s, 'Old Fen: "Mochi! Oh, thank you. Quest complete!"');
    } else if (q.cat.stage === 0) {
      q.cat.stage = 1;
      events.push('talk');
      say(s, 'Old Fen: "My cat Mochi wandered into the Pine Forest. Please find her!"');
    } else if (q.cat.done) say(s, 'Old Fen: "Mochi sleeps by the fire again, thanks to you."');
    else say(s, 'Old Fen: "North, across the bridge — she loves the tall pines."');
  }
  return events;
}

/**
 * The current guiding objective for the tracker + arrow. In-progress
 * errands outrank crystal hunting; the lighthouse is the finale.
 */
export function objective(s) {
  const q = s.quests;
  const npc = (id) => NPCS.find((n) => n.id === id);
  if (s.won) return { text: 'The lighthouse shines again!', sub: 'Free roam — press R to play again', x: LIGHTHOUSE.x, y: LIGHTHOUSE.y };
  if (q.parcel.stage === 1) return { text: 'Deliver Mina\'s parcel', sub: 'To Tomas at Windmill Hill 风车山', x: npc('tomas').x, y: npc('tomas').y };
  if (q.cat.stage === 2) return { text: 'Bring Mochi home', sub: 'Return to Old Fen at Harbor Village 渔港', x: npc('fen').x, y: npc('fen').y };
  if (q.braziers.stage === 1 && !q.braziers.done) {
    const lit = q.braziers.lit.filter(Boolean).length;
    let best = null;
    BRAZIERS.forEach((b, i) => {
      if (!q.braziers.lit[i] && (!best || dist(s.player.x, s.player.y, b.x, b.y) < best.d)) {
        best = { ...b, d: dist(s.player.x, s.player.y, b.x, b.y) };
      }
    });
    return { text: `Light the harbor braziers  ${lit} / 3`, sub: 'Press E beside an unlit brazier', x: best.x, y: best.y };
  }
  if (q.cat.stage === 1) return { text: 'Find Mochi the cat', sub: 'Somewhere in the Pine Forest 松林', x: s.cat.x, y: s.cat.y };
  if (s.crystalCount < CRYSTAL_TOTAL) {
    let best = null;
    CRYSTALS.forEach((c, i) => {
      if (!s.crystals[i] && (!best || dist(s.player.x, s.player.y, c.x, c.y) < best.d)) {
        best = { ...c, d: dist(s.player.x, s.player.y, c.x, c.y) };
      }
    });
    const isle = ISLANDS.find((i) => i.id === best.island);
    return {
      text: `Collect tide crystals  ${s.crystalCount} / ${CRYSTAL_TOTAL}`,
      sub: `Nearest glimmers on ${isle.name} ${isle.zh} · villagers marked ! need help`,
      x: best.x, y: best.y,
    };
  }
  if (!q.parcel.done) return { text: 'Help Mina at the harbor', sub: 'Harbor Village 渔港 — look for the ! marker', x: npc('mina').x, y: npc('mina').y };
  if (!q.braziers.done) return { text: 'Help Fisher Bo', sub: 'Harbor Village 渔港 — light the braziers', x: npc('bo').x, y: npc('bo').y };
  if (!q.cat.done) return { text: 'Help Old Fen', sub: 'Harbor Village 渔港 — find the lost cat', x: npc('fen').x, y: npc('fen').y };
  return { text: 'Relight the lighthouse!', sub: 'Lighthouse Point 灯塔角 — press E at the door', x: LIGHTHOUSE.doorX, y: LIGHTHOUSE.doorY };
}

/** Marker over a villager's head: '!' wants help, '?' awaits a delivery, '' content. */
export function npcMarker(s, id) {
  const q = s.quests;
  if (id === 'mina') return q.parcel.stage === 0 ? '!' : '';
  if (id === 'bo') return q.braziers.done ? '' : '!';
  if (id === 'fen') return q.cat.stage === 0 ? '!' : q.cat.stage === 2 ? '?' : '';
  if (id === 'tomas') return q.parcel.stage === 1 ? '?' : '';
  return '';
}

// Deterministic decoration scatter (seeded, so every visit looks the same
// and screenshots are reproducible). Positions only — art.js draws them.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDecor() {
  const rand = mulberry32(20261224);
  const keepClear = [
    ...NPCS, ...CRYSTALS, ...BRAZIERS, ...HOUSES,
    WINDMILL, { x: LIGHTHOUSE.x, y: LIGHTHOUSE.y + 40 }, PLAYER_START, CAT_HOME,
    ...LINKS.flatMap((l) => [{ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }]),
  ];
  const decor = [];
  const kinds = {
    harbor: ['tree', 'tree', 'flower', 'rock', 'barrel'],
    pine: ['pine', 'pine', 'pine', 'pine', 'rock', 'mushroom'],
    cove: ['shard', 'shard', 'tree', 'flower', 'rock'],
    windmill: ['wheat', 'wheat', 'tree', 'flower', 'rock'],
    lighthouse: ['rock', 'rock', 'pine', 'flower', 'tree'],
  };
  for (const isle of ISLANDS) {
    const count = isle.id === 'pine' ? 150 : 95;
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 0.9;
      const x = isle.x + Math.cos(ang) * isle.rx * rad;
      const y = isle.y + Math.sin(ang) * isle.ry * rad;
      if (keepClear.some((k) => dist(x, y, k.x, k.y) < 78)) continue;
      const pool = kinds[isle.id];
      decor.push({ kind: pool[Math.floor(rand() * pool.length)], x, y, s: 0.75 + rand() * 0.6, seed: rand() });
    }
  }
  return decor.sort((a, b) => a.y - b.y);
}
