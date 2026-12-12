// The spire's inhabitants. Each enemy is a move table; combat.js rolls the
// next intent from it every turn, so what the intent badge promises is
// exactly what lands. `tier` gates which floors an enemy can haunt.

function foe(id, name, glyph, hue, hp, tier, moves, blurb) {
  return { id, name, glyph, hue, hp, tier, moves, blurb };
}

// Move kinds: attack {dmg,hits} · defend {block} · buff {str} ·
// hex {weak,vuln,slag} · drain {dmg,heal} · summon is boss-only flavour via attack.
export const ENEMIES = [
  foe('cinder_imp', 'Cinder Imp', '👺', 14, [22, 28], 1, [
    { kind: 'attack', dmg: 6, weight: 3 },
    { kind: 'attack', dmg: 4, hits: 2, weight: 2 },
    { kind: 'hex', weak: 1, weight: 1 },
  ], 'It giggles through a mouth full of sparks.'),
  foe('ash_wolf', 'Ash Wolf', '🐺', 220, [26, 32], 1, [
    { kind: 'attack', dmg: 8, weight: 3 },
    { kind: 'buff', str: 2, weight: 1 },
    { kind: 'attack', dmg: 5, hits: 2, weight: 2 },
  ], 'Its howl smells of a burned forest.'),
  foe('slag_golem', 'Slag Golem', '🗿', 30, [38, 46], 1, [
    { kind: 'attack', dmg: 10, weight: 2 },
    { kind: 'defend', block: 12, weight: 2 },
    { kind: 'attack', dmg: 7, weight: 2 },
  ], 'Slow, heavy, and very hard to argue with.'),
  foe('soot_bat', 'Soot Bat', '🦇', 265, [18, 24], 1, [
    { kind: 'attack', dmg: 4, hits: 2, weight: 3 },
    { kind: 'hex', vuln: 1, weight: 1 },
    { kind: 'attack', dmg: 7, weight: 2 },
  ], 'It nests in chimneys that no longer exist.'),
  foe('kiln_witch', 'Kiln Witch', '🧙‍♀️', 300, [30, 36], 2, [
    { kind: 'hex', slag: 1, weight: 2 },
    { kind: 'attack', dmg: 9, weight: 3 },
    { kind: 'buff', str: 2, weight: 1 },
    { kind: 'defend', block: 10, weight: 1 },
  ], 'She bakes curses until they crackle.'),
  foe('ember_knight', 'Fallen Ember Knight', '♞', 8, [44, 52], 2, [
    { kind: 'attack', dmg: 11, weight: 3 },
    { kind: 'defend', block: 14, weight: 2 },
    { kind: 'attack', dmg: 6, hits: 2, weight: 2 },
  ], 'He climbed this spire once. He is still climbing.'),
  foe('magma_serpent', 'Magma Serpent', '🐍', 22, [40, 48], 2, [
    { kind: 'attack', dmg: 9, weight: 3 },
    { kind: 'drain', dmg: 7, heal: 7, weight: 2 },
    { kind: 'hex', weak: 2, weight: 1 },
  ], 'Its scales glow brighter when it is hungry.'),
  foe('bell_ghost', 'Bell Ghost', '🔔', 200, [34, 40], 2, [
    { kind: 'hex', vuln: 2, weight: 2 },
    { kind: 'attack', dmg: 12, weight: 2 },
    { kind: 'attack', dmg: 5, hits: 3, weight: 2 },
  ], 'Every toll is a name it remembers.'),
  foe('obsidian_brute', 'Obsidian Brute', '🦏', 250, [58, 68], 3, [
    { kind: 'attack', dmg: 15, weight: 3 },
    { kind: 'buff', str: 3, weight: 1 },
    { kind: 'defend', block: 16, weight: 1 },
  ], 'Volcanic glass given a grudge and legs.'),
  foe('pyre_acolyte', 'Pyre Acolyte', '🕯️', 42, [36, 44], 3, [
    { kind: 'buff', str: 3, weight: 2 },
    { kind: 'attack', dmg: 10, weight: 3 },
    { kind: 'hex', slag: 1, weak: 1, weight: 1 },
  ], 'The flame chose her. She did not argue.'),
  foe('storm_crow', 'Storm Crow', '🐦‍⬛', 230, [32, 40], 3, [
    { kind: 'attack', dmg: 6, hits: 3, weight: 3 },
    { kind: 'hex', vuln: 1, weak: 1, weight: 2 },
    { kind: 'attack', dmg: 13, weight: 2 },
  ], 'It steals bright things, then eyes.'),
];

// Elites: bigger, meaner, guarding relics.
export const ELITES = [
  foe('forge_titan', 'FORGE TITAN', '🤖', 18, [82, 92], 9, [
    { kind: 'attack', dmg: 12, weight: 3 },
    { kind: 'defend', block: 20, weight: 2 },
    { kind: 'buff', str: 3, weight: 1 },
    { kind: 'attack', dmg: 8, hits: 2, weight: 2 },
  ], 'The spire was built around it, not the other way.'),
  foe('widow_of_ash', 'WIDOW OF ASH', '🕷️', 320, [72, 80], 9, [
    { kind: 'hex', slag: 2, weight: 2 },
    { kind: 'attack', dmg: 9, hits: 3, weight: 3 },
    { kind: 'drain', dmg: 11, heal: 11, weight: 2 },
  ], 'She keeps every husband the mountain took.'),
  foe('cinder_dragon', 'CINDER WYRM', '🐉', 4, [92, 102], 9, [
    { kind: 'attack', dmg: 16, weight: 3 },
    { kind: 'attack', dmg: 7, hits: 3, weight: 2 },
    { kind: 'buff', str: 2, weight: 1 },
    { kind: 'defend', block: 18, weight: 1 },
  ], 'Old enough to remember when the spire was a volcano.'),
];

// The summit.
export const BOSS = foe('ashen_sovereign', 'THE ASHEN SOVEREIGN', '👑', 45, [148, 158], 99, [
  { kind: 'attack', dmg: 12, weight: 3 },
  { kind: 'attack', dmg: 7, hits: 3, weight: 2 },
  { kind: 'hex', slag: 1, vuln: 1, weight: 2 },
  { kind: 'buff', str: 3, weight: 1 },
  { kind: 'defend', block: 24, weight: 1 },
  { kind: 'drain', dmg: 13, heal: 13, weight: 1 },
], 'Every ember in the spire answers to her. Yours included — for now.');

export const ENEMY_BY_ID = new Map(
  [...ENEMIES, ...ELITES, BOSS].map((e) => [e.id, e]),
);

/** Encounter table: groups by how deep into the spire you are. */
export function encounterFor(rng, floor, kind) {
  if (kind === 'boss') return [BOSS.id];
  if (kind === 'elite') return [rng.pick(ELITES).id];
  const tier = floor <= 2 ? 1 : floor <= 5 ? 2 : 3;
  const pool = ENEMIES.filter((e) => e.tier <= tier);
  const count = floor === 0 ? 1 : rng.weighted([
    { item: 1, weight: 3 }, { item: 2, weight: 5 }, { item: 3, weight: tier >= 2 ? 2 : 0 },
  ]);
  const group = [];
  for (let i = 0; i < count; i++) group.push(rng.pick(pool).id);
  // No triplets of the same face; swap the third for variety.
  if (count === 3 && group[0] === group[1] && group[1] === group[2]) {
    group[2] = rng.pick(pool.filter((e) => e.id !== group[0])).id;
  }
  return group;
}

/** Human-readable intent, shown on the badge before it lands. */
export function intentLabel(move, strength = 0) {
  switch (move.kind) {
    case 'attack': {
      const dmg = move.dmg + strength;
      return move.hits > 1 ? `⚔️ ${dmg}×${move.hits}` : `⚔️ ${dmg}`;
    }
    case 'defend': return `🛡️ ${move.block}`;
    case 'buff': return `💪 +${move.str} Str`;
    case 'drain': return `🩸 ${move.dmg + strength}`;
    case 'hex': {
      const bits = [];
      if (move.slag) bits.push(`Slag×${move.slag}`);
      if (move.weak) bits.push(`Weak ${move.weak}`);
      if (move.vuln) bits.push(`Vuln ${move.vuln}`);
      return `🔮 ${bits.join(' · ')}`;
    }
    default: return '❔';
  }
}

export function intentTitle(move) {
  switch (move.kind) {
    case 'attack': return 'Intends to attack';
    case 'defend': return 'Intends to defend';
    case 'buff': return 'Intends to grow stronger';
    case 'drain': return 'Intends to drain your life';
    case 'hex': return 'Intends to curse you';
    default: return 'Intent unknown';
  }
}
