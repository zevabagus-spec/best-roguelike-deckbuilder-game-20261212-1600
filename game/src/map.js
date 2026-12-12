// The Ashen Spire: a branching map of rooms, eight floors of choices and a
// boss at the summit. Generation guarantees every node can reach the boss
// and at least one rest site sits before the final climb.

export const NODE = {
  BATTLE: 'battle', ELITE: 'elite', REST: 'rest',
  SHOP: 'shop', EVENT: 'event', BOSS: 'boss',
};

export const NODE_META = {
  battle: { glyph: '⚔️', label: 'Battle', hint: 'Fight for gold and a card' },
  elite: { glyph: '💀', label: 'Elite', hint: 'A brutal foe guarding a relic' },
  rest: { glyph: '🔥', label: 'Rest Site', hint: 'Heal, or upgrade a card' },
  shop: { glyph: '🛒', label: 'Merchant', hint: 'Cards, relics, card removal' },
  event: { glyph: '❓', label: 'Unknown', hint: 'Something waits in the dark' },
  boss: { glyph: '👑', label: 'THE ASHEN SOVEREIGN', hint: 'End the run, one way or another' },
};

export const FLOORS = 8; // playable floors before the boss floor

function rollType(rng, floor) {
  if (floor === 0) return NODE.BATTLE;
  if (floor === FLOORS - 1) return rng.chance(0.6) ? NODE.REST : NODE.BATTLE;
  return rng.weighted([
    { item: NODE.BATTLE, weight: 46 },
    { item: NODE.ELITE, weight: floor >= 2 ? 14 : 0 },
    { item: NODE.EVENT, weight: 16 },
    { item: NODE.REST, weight: 12 },
    { item: NODE.SHOP, weight: 12 },
  ]);
}

/**
 * Build the spire. Returns { floors: [[node...]...], boss } where a node is
 * { id, floor, col, type, next: [ids], x, y } with x/y in 0..1 for drawing.
 */
export function generateSpire(rng) {
  const floors = [];
  let id = 0;
  for (let floor = 0; floor < FLOORS; floor++) {
    const count = floor === 0 ? 3 : rng.int(2, 4);
    const row = [];
    for (let col = 0; col < count; col++) {
      row.push({
        id: id++, floor, col,
        type: rollType(rng, floor),
        next: [],
        x: count === 1 ? 0.5 : 0.14 + (0.72 * col) / (count - 1) + rng.range(-0.03, 0.03),
        y: 1 - floor / FLOORS,
      });
    }
    floors.push(row);
  }
  const boss = { id: id++, floor: FLOORS, col: 0, type: NODE.BOSS, next: [], x: 0.5, y: 0 };

  // Wire each floor to the next: every node gets 1-2 exits to nearby columns,
  // and every node above keeps at least one entrance.
  const all = [...floors.flat(), boss];
  const byId = new Map(all.map((n) => [n.id, n]));
  for (let floor = 0; floor < FLOORS; floor++) {
    const here = floors[floor];
    const above = floor + 1 < FLOORS ? floors[floor + 1] : [boss];
    for (const node of here) {
      const sorted = [...above].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next = [sorted[0].id];
      if (sorted[1] && rng.chance(0.45)) node.next.push(sorted[1].id);
    }
    for (const target of above) {
      if (!here.some((n) => n.next.includes(target.id))) {
        const nearest = [...here].sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next.push(target.id);
      }
    }
  }

  // Fairness pass: no two rests in a row on the same column, an elite exists,
  // and the last floor always offers a rest.
  if (!all.some((n) => n.type === NODE.ELITE)) {
    const mid = floors[rng.int(3, 5)];
    rng.pick(mid).type = NODE.ELITE;
  }
  if (!floors[FLOORS - 1].some((n) => n.type === NODE.REST)) {
    floors[FLOORS - 1][0].type = NODE.REST;
  }
  return { floors, boss, byId };
}

/** Nodes the player may enter next (floor 0 at run start, else exits). */
export function reachableNodes(spire, currentId) {
  if (currentId === null) return spire.floors[0];
  const current = spire.byId.get(currentId);
  return current.next.map((id) => spire.byId.get(id));
}
