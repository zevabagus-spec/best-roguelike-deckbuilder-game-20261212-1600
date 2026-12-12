// Relics: passive treasures from elites, shops and events. combat.js and
// run.js read these flags; nothing here runs code by itself.

function relic(id, name, glyph, text, flags) {
  return { id, name, glyph, text, flags };
}

export const RELICS = [
  relic('ember_heart', 'Ember Heart', '🧡', 'At the start of each combat, gain 2 Strength.', { startStr: 2 }),
  relic('iron_lantern', 'Iron Lantern', '🏮', 'Draw 1 extra card on the first turn of each combat.', { firstTurnDraw: 1 }),
  relic('ashen_aegis', 'Ashen Aegis', '🛡️', 'Start each combat with 10 Block.', { startBlock: 10 }),
  relic('blood_ruby', 'Blood Ruby', '♦️', 'Heal 4 HP after each combat.', { healAfterCombat: 4 }),
  relic('gilded_tongs', 'Gilded Tongs', '🥢', 'Gain 25% more Gold from combats.', { goldBonus: 0.25 }),
  relic('thorn_crown', 'Thorn Crown', '👑', 'Gain 3 Thorns in every combat.', { thorns: 3 }),
  relic('phoenix_feather', 'Phoenix Feather', '🪶', 'The first time you would die, revive at 30% HP instead.', { revive: 0.3 }),
  relic('war_drum', 'War Drum', '🪘', 'Gain 1 extra Energy on the first turn of each combat.', { firstTurnEnergy: 1 }),
  relic('frostbrand', 'Frostbrand Charm', '❄️', 'Enemies start each combat with 1 Weak.', { startWeakAll: 1 }),
  relic('ember_vial', 'Ember Vial', '🧪', 'Your Attacks apply +1 Burn.', { bonusBurn: 1 }),
  relic('stone_boots', 'Stone Boots', '🥾', 'Rest sites heal 50% more.', { restHealBonus: 0.5 }),
  relic('lucky_coin', 'Lucky Coin', '🪙', 'Card rewards offer 4 choices instead of 3.', { extraChoice: 1 }),
  relic('soul_lantern', 'Soul Lantern', '🔦', 'Whenever an enemy dies, draw 1 card.', { drawOnKill: 1 }),
  relic('obsidian_mirror', 'Obsidian Mirror', '🪞', 'Start each combat with 1 Vulnerable on ALL enemies.', { startVulnAll: 1 }),
];

export const RELIC_BY_ID = new Map(RELICS.map((r) => [r.id, r]));

/** Combined flags of a relic list (numbers add, revive keeps the best). */
export function relicFlags(relicIds) {
  const flags = {};
  for (const id of relicIds) {
    const def = RELIC_BY_ID.get(id);
    if (!def) continue;
    for (const [key, value] of Object.entries(def.flags)) {
      flags[key] = key === 'revive'
        ? Math.max(flags[key] ?? 0, value)
        : (flags[key] ?? 0) + value;
    }
  }
  return flags;
}

/** A relic the run does not own yet, or null when the shelf is empty. */
export function rollRelic(rng, ownedIds) {
  const pool = RELICS.filter((r) => !ownedIds.includes(r.id));
  return pool.length ? rng.pick(pool) : null;
}
