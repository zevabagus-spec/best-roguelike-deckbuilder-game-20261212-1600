// The card pool: every card the spire can deal you, as data. combat.js
// interprets `fx`; render.js draws the face. `up` overrides fields when the
// card is upgraded at a rest site. Numbers in `text` are filled from fx, so
// an upgraded card always reads true.

export const TYPE = { ATTACK: 'attack', SKILL: 'skill', POWER: 'power' };

function card(id, name, cost, type, rarity, glyph, hue, text, fx, up = {}) {
  return { id, name, cost, type, rarity, glyph, hue, text, fx, up };
}

export const CARDS = [
  // ---- starter deck ----
  card('ember_strike', 'Ember Strike', 1, 'attack', 'starter', '🗡️', 18,
    'Deal {dmg} damage.', { dmg: 6 }, { fx: { dmg: 9 } }),
  card('ash_guard', 'Ash Guard', 1, 'skill', 'starter', '🛡️', 210,
    'Gain {block} Block.', { block: 5 }, { fx: { block: 8 } }),
  card('kindle', 'Kindle', 0, 'skill', 'starter', '🔥', 32,
    'Gain {energy} Energy. Exhaust.', { energy: 1, exhaust: true }, { fx: { energy: 2, exhaust: true } }),

  // ---- common attacks ----
  card('cinder_arc', 'Cinder Arc', 1, 'attack', 'common', '🌙', 24,
    'Deal {dmg} damage to ALL enemies.', { dmg: 4, aoe: true }, { fx: { dmg: 6, aoe: true } }),
  card('double_tap', 'Twin Sparks', 1, 'attack', 'common', '✨', 45,
    'Deal {dmg} damage {hits} times.', { dmg: 4, hits: 2 }, { fx: { dmg: 5, hits: 2 } }),
  card('heavy_slag', 'Heavy Slag', 2, 'attack', 'common', '🔨', 12,
    'Deal {dmg} damage.', { dmg: 14 }, { fx: { dmg: 19 } }),
  card('searing_brand', 'Searing Brand', 1, 'attack', 'common', '♨️', 8,
    'Deal {dmg} damage. Apply {burn} Burn.', { dmg: 5, burn: 2 }, { fx: { dmg: 7, burn: 3 } }),
  card('shove', 'Shove', 1, 'attack', 'common', '👊', 36,
    'Deal {dmg} damage. Apply {weak} Weak.', { dmg: 6, weak: 1 }, { fx: { dmg: 8, weak: 2 } }),
  card('glass_dagger', 'Glass Dagger', 0, 'attack', 'common', '🔪', 190,
    'Deal {dmg} damage. Exhaust.', { dmg: 5, exhaust: true }, { fx: { dmg: 8, exhaust: true } }),
  card('reckless_swing', 'Reckless Swing', 1, 'attack', 'common', '🪓', 4,
    'Deal {dmg} damage. Lose {selfDmg} HP.', { dmg: 12, selfDmg: 3 }, { fx: { dmg: 16, selfDmg: 3 } }),
  card('fanning_flames', 'Fanning Flames', 2, 'attack', 'common', '🪭', 28,
    'Deal {dmg} damage to ALL enemies. Apply {burn} Burn to ALL.', { dmg: 6, aoe: true, burn: 2 },
    { fx: { dmg: 8, aoe: true, burn: 3 } }),

  // ---- common skills ----
  card('iron_stance', 'Iron Stance', 1, 'skill', 'common', '🧱', 220,
    'Gain {block} Block. Draw {draw} card.', { block: 6, draw: 1 }, { fx: { block: 9, draw: 1 } }),
  card('second_wind', 'Second Wind', 1, 'skill', 'common', '🌬️', 160,
    'Draw {draw} cards.', { draw: 2 }, { fx: { draw: 3 } }),
  card('smoke_veil', 'Smoke Veil', 1, 'skill', 'common', '🌫️', 260,
    'Gain {block} Block. Apply {weak} Weak to ALL enemies.', { block: 5, weakAll: 1 },
    { fx: { block: 7, weakAll: 2 } }),
  card('expose', 'Expose', 1, 'skill', 'common', '🎯', 340,
    'Apply {vuln} Vulnerable.', { vuln: 2 }, { fx: { vuln: 3 } }),
  card('ember_mend', 'Ember Mend', 1, 'skill', 'common', '❤️‍🔥', 350,
    'Heal {heal} HP. Exhaust.', { heal: 6, exhaust: true }, { fx: { heal: 10, exhaust: true } }),
  card('battle_rhythm', 'Battle Rhythm', 1, 'skill', 'common', '🥁', 50,
    'Gain {energy} Energy. Draw {draw} card.', { energy: 1, draw: 1 }, { cost: 0 }),

  // ---- uncommon ----
  card('phoenix_dive', 'Phoenix Dive', 2, 'attack', 'uncommon', '🦅', 20,
    'Deal {dmg} damage. If it kills, gain {energy} Energy and draw {draw}.',
    { dmg: 13, killEnergy: 1, killDraw: 1 }, { fx: { dmg: 17, killEnergy: 1, killDraw: 1 } }),
  card('whirlwind', 'Whirlwind', 2, 'attack', 'uncommon', '🌪️', 200,
    'Deal {dmg} damage {hits} times to a random enemy.', { dmg: 5, hits: 3, randomHits: true },
    { fx: { dmg: 6, hits: 3, randomHits: true } }),
  card('executioner', 'Executioner', 2, 'attack', 'uncommon', '⚔️', 0,
    'Deal {dmg} damage. Double if the enemy is below half HP.', { dmg: 10, execute: true },
    { fx: { dmg: 13, execute: true } }),
  card('blood_price', 'Blood Price', 0, 'skill', 'uncommon', '🩸', 355,
    'Lose {selfDmg} HP. Gain {energy} Energy. Draw {draw} cards.',
    { selfDmg: 3, energy: 2, draw: 2 }, { fx: { selfDmg: 3, energy: 2, draw: 3 } }),
  card('bulwark', 'Bulwark', 2, 'skill', 'uncommon', '🏰', 215,
    'Gain {block} Block.', { block: 14 }, { fx: { block: 19 } }),
  card('counter_ember', 'Counter-Ember', 1, 'skill', 'uncommon', '🪞', 42,
    'Gain {block} Block and {thorns} Thorns this turn.', { block: 6, thorns: 4 },
    { fx: { block: 8, thorns: 6 } }),
  card('stoke', 'Stoke the Fire', 1, 'power', 'uncommon', '♨️', 16,
    'Gain {str} Strength.', { str: 2 }, { fx: { str: 3 } }),
  card('ashen_skin', 'Ashen Skin', 1, 'power', 'uncommon', '🦎', 130,
    'At the start of your turn, gain {blockPerTurn} Block.', { blockPerTurn: 3 },
    { fx: { blockPerTurn: 4 } }),
  card('pyre_heart', 'Pyre Heart', 2, 'power', 'uncommon', '💓', 348,
    'Whenever you play an Attack, apply {burnOnAttack} Burn to its target.', { burnOnAttack: 1 },
    { cost: 1 }),
  card('greed', 'Gilded Greed', 1, 'skill', 'uncommon', '🪙', 48,
    'Gain {gold} Gold. Draw {draw} card. Exhaust.', { gold: 18, draw: 1, exhaust: true },
    { fx: { gold: 28, draw: 1, exhaust: true } }),
  card('flash_point', 'Flash Point', 1, 'attack', 'uncommon', '💥', 30,
    'Deal {dmg} damage. Deal {bonusPerBurn} more per Burn on the enemy.',
    { dmg: 6, bonusPerBurn: 2 }, { fx: { dmg: 8, bonusPerBurn: 3 } }),

  // ---- rare ----
  card('inferno', 'INFERNO', 3, 'attack', 'rare', '🌋', 10,
    'Deal {dmg} damage to ALL enemies. Apply {burn} Burn to ALL. Exhaust.',
    { dmg: 16, aoe: true, burn: 4, exhaust: true }, { fx: { dmg: 21, aoe: true, burn: 5, exhaust: true } }),
  card('ember_avatar', 'Ember Avatar', 3, 'power', 'rare', '👹', 14,
    'Gain {str} Strength and {blockPerTurn} Block each turn. Your Attacks apply {burnOnAttack} Burn.',
    { str: 3, blockPerTurn: 4, burnOnAttack: 1 }, { cost: 2 }),
  card('time_ash', 'Ashes of Time', 2, 'skill', 'rare', '⏳', 275,
    'Draw {draw} cards. Gain {energy} Energy. Exhaust.', { draw: 4, energy: 2, exhaust: true },
    { fx: { draw: 5, energy: 2, exhaust: true } }),
  card('last_stand', 'Last Stand', 1, 'skill', 'rare', '🚩', 358,
    'Gain {block} Block. Double it if you are below half HP.', { block: 10, desperate: true },
    { fx: { block: 14, desperate: true } }),
  card('soul_forge', 'Soul Forge', 2, 'power', 'rare', '⚒️', 38,
    'At the start of your turn, draw {drawPerTurn} extra card and gain {energyPerTurn} Energy.',
    { drawPerTurn: 1, energyPerTurn: 1 }, { cost: 1 }),
  card('meteor', 'Meteor Call', 3, 'attack', 'rare', '☄️', 26,
    'Deal {dmg} damage. Exhaust.', { dmg: 30, exhaust: true }, { fx: { dmg: 40, exhaust: true } }),

  // ---- curses / status (never offered as rewards) ----
  card('slag', 'Slag', 1, 'skill', 'curse', '🪨', 0,
    'Unplayable. At end of turn, lose 1 HP.', { unplayable: true, endTurnPain: 1 }),
  card('doubt', 'Doubt', 1, 'skill', 'curse', '❓', 280,
    'Unplayable.', { unplayable: true }),
];

export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));

/** The 10-card deck every run starts with. */
export const STARTER_DECK = [
  'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike',
  'ash_guard', 'ash_guard', 'ash_guard', 'ash_guard',
  'kindle', 'searing_brand',
];

/** Effective definition of a card instance ({id, upgraded}). */
export function defOf(instance) {
  const base = CARD_BY_ID.get(instance.id);
  if (!instance.upgraded) return base;
  return {
    ...base,
    cost: base.up.cost ?? base.cost,
    fx: base.up.fx ?? base.fx,
    name: `${base.name}+`,
  };
}

/** Card text with the effective numbers filled in. */
export function textOf(instance) {
  const def = defOf(instance);
  return def.text.replace(/\{(\w+)\}/g, (_, key) => String(def.fx[key] ?? '?'));
}

/** Reward pool by rarity (starters and curses excluded). */
export function rewardPool() {
  return CARDS.filter((c) => ['common', 'uncommon', 'rare'].includes(c.rarity));
}

export const RARITY_WEIGHT = { common: 62, uncommon: 30, rare: 8 };
export const RARITY_LABEL = { starter: 'Starter', common: 'Common', uncommon: 'Uncommon', rare: 'Rare', curse: 'Curse' };
