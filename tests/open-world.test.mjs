// Mistbound Isles — logic tests. Run: node tests/open-world.test.mjs
import assert from 'node:assert/strict';
import {
  ISLANDS, LINKS, CRYSTALS, NPCS, BRAZIERS, CAT_HOME, LIGHTHOUSE,
  PLAYER_START, createGame, step, interact, objective, npcMarker,
  isWalkable, islandAt, questsDone, lighthouseReady, computeScore,
  generateDecor,
} from '../game/js/logic.js';

let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`ok ${passed} - ${name}`); };
const teleport = (s, x, y) => { s.player.x = x; s.player.y = y; };
const npc = (id) => NPCS.find((n) => n.id === id);
const walk = (s, dx, dy, seconds, sprint = false) => {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 60) events.push(...step(s, { dx, dy, sprint }, 1 / 60));
  return events;
};

// ---------------------------------------------------------- world sanity
check('world has 5 islands, 12 crystals, 3 braziers, 4 villagers', () => {
  assert.equal(ISLANDS.length, 5);
  assert.equal(CRYSTALS.length, 12);
  assert.equal(BRAZIERS.length, 3);
  assert.equal(NPCS.length, 4);
  assert.deepEqual(ISLANDS.map((i) => i.id), ['harbor', 'pine', 'cove', 'windmill', 'lighthouse']);
});

check('every crystal, villager, brazier and the cat sit on walkable land', () => {
  for (const c of CRYSTALS) assert.ok(isWalkable(c.x, c.y), `crystal at ${c.x},${c.y}`);
  for (const n of NPCS) assert.ok(isWalkable(n.x, n.y), n.id);
  for (const b of BRAZIERS) assert.ok(isWalkable(b.x, b.y));
  assert.ok(isWalkable(CAT_HOME.x, CAT_HOME.y));
  assert.ok(isWalkable(LIGHTHOUSE.doorX, LIGHTHOUSE.doorY));
  assert.ok(isWalkable(PLAYER_START.x, PLAYER_START.y));
});

check('every bridge/causeway/shallows endpoint lands on an island', () => {
  for (const link of LINKS) {
    assert.ok(islandAt(link.x1, link.y1), `link start ${link.x1},${link.y1}`);
    assert.ok(islandAt(link.x2, link.y2), `link end ${link.x2},${link.y2}`);
    const midX = (link.x1 + link.x2) / 2, midY = (link.y1 + link.y2) / 2;
    assert.ok(isWalkable(midX, midY), 'link midpoint walkable');
  }
});

check('open water is not walkable', () => {
  assert.equal(isWalkable(1600, 1000), false); // middle of the sea
  assert.equal(isWalkable(300, 300), false);
  assert.equal(isWalkable(2900, 1700), false);
});

// ------------------------------------------------------------- movement
check('walking moves the player and sets facing', () => {
  const s = createGame();
  walk(s, 1, 0, 0.5);
  assert.ok(s.player.x > PLAYER_START.x + 80);
  assert.equal(s.player.dir, 1);
  walk(s, -1, 0, 0.25);
  assert.equal(s.player.dir, -1);
});

check('water blocks movement at the shore', () => {
  const s = createGame();
  teleport(s, 500, 960); // harbor north shore, away from the bridge
  walk(s, 0, -1, 2);
  assert.ok(s.player.y > 885, `stopped at shore, y=${s.player.y.toFixed(0)}`);
  assert.equal(islandAt(s.player.x, s.player.y)?.id, 'harbor');
});

check('the bridge carries the player from Harbor to Pine Forest', () => {
  const s = createGame();
  teleport(s, 660, 905);
  walk(s, 0, -1, 2.2);
  assert.equal(islandAt(s.player.x, s.player.y)?.id, 'pine');
});

check('buildings block movement (slide, not pass-through)', () => {
  const s = createGame();
  teleport(s, 415, 1083); // west of the red-roof house
  walk(s, 1, 0, 1);
  assert.ok(s.player.x > 420, 'moved toward the house');
  assert.ok(s.player.x < 452, `stopped at the wall, x=${s.player.x.toFixed(0)}`);
});

check('sprint is faster, drains stamina, and stamina regenerates', () => {
  const s = createGame();
  teleport(s, 620, 1200);
  const x0 = s.player.x;
  walk(s, 1, 0, 0.5, true);
  const sprintDist = s.player.x - x0;
  assert.ok(sprintDist > 150, `sprint covered ${sprintDist.toFixed(0)} units`);
  assert.ok(s.stamina < 0.92, 'stamina drained');
  const drained = s.stamina;
  walk(s, 0, 0, 3); // rest
  assert.ok(s.stamina > drained + 0.1 && s.stamina <= 1, 'stamina regenerated');
});

check('the day clock advances and wraps past midnight', () => {
  const s = createGame();
  assert.equal(s.clock, 16 * 60 + 40);
  walk(s, 0, 0, 10);
  assert.ok(s.clock > 16 * 60 + 40 && s.clock < 17 * 60 + 30);
  s.clock = 23 * 60 + 59;
  walk(s, 0, 0, 5);
  assert.ok(s.clock < 60, 'wrapped to the small hours');
});

// ------------------------------------------------------------- crystals
check('touching a tide crystal collects it exactly once', () => {
  const s = createGame();
  teleport(s, CRYSTALS[0].x, CRYSTALS[0].y);
  const events = step(s, { dx: 0, dy: 0, sprint: false }, 1 / 60);
  assert.ok(events.includes('crystal'));
  assert.equal(s.crystalCount, 1);
  step(s, { dx: 0, dy: 0, sprint: false }, 1 / 60);
  assert.equal(s.crystalCount, 1, 'no double count');
  assert.match(s.toast.text, /1 \/ 12/);
});

check('all twelve crystals can be gathered island by island', () => {
  const s = createGame();
  for (const c of CRYSTALS) {
    teleport(s, c.x, c.y);
    step(s, { dx: 0, dy: 0, sprint: false }, 1 / 60);
  }
  assert.equal(s.crystalCount, 12);
  assert.match(s.toast.text, /All 12/);
});

// ---------------------------------------------------------------- quests
check('parcel quest: Mina hands it over, Tomas completes it', () => {
  const s = createGame();
  assert.equal(npcMarker(s, 'mina'), '!');
  assert.equal(npcMarker(s, 'tomas'), '');
  teleport(s, npc('mina').x, npc('mina').y);
  interact(s);
  assert.equal(s.quests.parcel.stage, 1);
  assert.equal(npcMarker(s, 'tomas'), '?');
  assert.match(objective(s).text, /parcel/);
  teleport(s, npc('tomas').x, npc('tomas').y);
  const events = interact(s);
  assert.ok(events.includes('quest'));
  assert.equal(s.quests.parcel.done, true);
  assert.equal(questsDone(s), 1);
});

check('brazier quest: lighting all three harbor braziers completes it', () => {
  const s = createGame();
  teleport(s, npc('bo').x, npc('bo').y);
  interact(s);
  assert.equal(s.quests.braziers.stage, 1);
  BRAZIERS.forEach((b, i) => {
    teleport(s, b.x, b.y);
    interact(s);
    assert.equal(s.quests.braziers.lit[i], true);
  });
  assert.equal(s.quests.braziers.done, true);
  assert.equal(npcMarker(s, 'bo'), '');
});

check('braziers can be lit even before talking to Fisher Bo', () => {
  const s = createGame();
  teleport(s, BRAZIERS[0].x, BRAZIERS[0].y);
  interact(s);
  assert.equal(s.quests.braziers.lit[0], true);
  assert.equal(s.quests.braziers.stage, 1);
});

check('cat quest: Fen asks, Mochi follows, Fen completes it', () => {
  const s = createGame();
  teleport(s, npc('fen').x, npc('fen').y);
  interact(s);
  assert.equal(s.quests.cat.stage, 1);
  assert.match(objective(s).text, /Mochi/);
  teleport(s, s.cat.x, s.cat.y);
  interact(s);
  assert.equal(s.quests.cat.stage, 2);
  assert.equal(s.cat.following, true);
  assert.equal(npcMarker(s, 'fen'), '?');
  // The cat trots after the player.
  const catX = s.cat.x;
  teleport(s, s.cat.x + 300, s.cat.y);
  walk(s, 0, 0, 1.5);
  assert.ok(s.cat.x > catX + 150, 'cat followed');
  teleport(s, npc('fen').x, npc('fen').y);
  s.cat.x = npc('fen').x + 60; s.cat.y = npc('fen').y;
  interact(s);
  assert.equal(s.quests.cat.done, true);
  assert.equal(s.cat.following, false);
});

check('interacting with nothing nearby is a harmless no-op', () => {
  const s = createGame();
  teleport(s, 1760, 500); // middle of Crystal Cove, nobody around
  assert.deepEqual(interact(s), []);
  assert.equal(questsDone(s), 0);
});

// ------------------------------------------------- lighthouse + winning
check('lighthouse stays locked until 12 crystals AND 3 quests', () => {
  const s = createGame();
  assert.equal(lighthouseReady(s), false);
  s.crystals.fill(true); s.crystalCount = 12;
  assert.equal(lighthouseReady(s), false, 'crystals alone are not enough');
  s.quests.parcel.done = true; s.quests.braziers.done = true;
  assert.equal(lighthouseReady(s), false, 'two quests are not enough');
  s.quests.cat.done = true;
  assert.equal(lighthouseReady(s), true);
  const s2 = createGame();
  s2.quests.parcel.done = s2.quests.braziers.done = s2.quests.cat.done = true;
  s2.crystalCount = 11;
  assert.equal(lighthouseReady(s2), false, 'eleven crystals are not enough');
});

check('trying the locked lighthouse explains what is missing', () => {
  const s = createGame();
  teleport(s, LIGHTHOUSE.doorX, LIGHTHOUSE.doorY);
  const events = interact(s);
  assert.ok(events.includes('locked'));
  assert.equal(s.won, false);
  assert.match(s.toast.text, /12 tide crystals and 3 villager quests/);
});

check('full voyage: crystals + quests relight the lighthouse and win', () => {
  const s = createGame();
  for (const c of CRYSTALS) {
    teleport(s, c.x, c.y);
    step(s, { dx: 0, dy: 0, sprint: false }, 1 / 60);
  }
  teleport(s, npc('mina').x, npc('mina').y); interact(s);
  teleport(s, npc('tomas').x, npc('tomas').y); interact(s);
  for (const b of BRAZIERS) { teleport(s, b.x, b.y); interact(s); }
  teleport(s, npc('fen').x, npc('fen').y); interact(s);
  teleport(s, s.cat.x, s.cat.y); interact(s);
  teleport(s, npc('fen').x, npc('fen').y); interact(s);
  assert.equal(questsDone(s), 3);
  assert.match(objective(s).text, /Relight the lighthouse/);
  teleport(s, LIGHTHOUSE.doorX, LIGHTHOUSE.doorY);
  const events = interact(s);
  assert.ok(events.includes('win'));
  assert.equal(s.lighthouseLit, true);
  assert.equal(s.won, true);
  assert.ok(s.winTime !== null && s.winTime >= 0);
});

check('score: crystals, quests, lighthouse and time bonus add up', () => {
  const s = createGame();
  assert.equal(computeScore(s), 0);
  s.crystalCount = 7;
  s.quests.parcel.done = true; s.quests.braziers.done = true;
  assert.equal(computeScore(s), 700 + 500);
  s.crystalCount = 12;
  s.quests.cat.done = true;
  s.lighthouseLit = true;
  s.won = true;
  s.winTime = 600; // ten minutes -> 1800 time bonus
  assert.equal(computeScore(s), 1200 + 750 + 500 + 1800);
  s.winTime = 99999; // a very slow voyage earns no time bonus, never negative
  assert.equal(computeScore(s), 1200 + 750 + 500);
});

check('objective guides a fresh player to the nearest crystal', () => {
  const s = createGame();
  const obj = objective(s);
  assert.match(obj.text, /Collect tide crystals  0 \/ 12/);
  assert.match(obj.sub, /Harbor Village/);
});

// ----------------------------------------------------------------- decor
check('decoration scatter is deterministic and plentiful', () => {
  const a = generateDecor();
  const b = generateDecor();
  assert.equal(a.length, b.length);
  assert.ok(a.length > 300, `${a.length} decor items`);
  assert.deepEqual(a[0], b[0]);
  assert.ok(a.every((d) => isWalkable(d.x, d.y) || islandAt(d.x, d.y)));
});

console.log(`\nAll ${passed} tests passed.`);
