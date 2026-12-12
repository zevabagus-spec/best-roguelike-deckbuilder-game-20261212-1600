// Run state and everything between fights: rewards, the merchant's shelf,
// rest sites and the spire's strange little events.

import { STARTER_DECK, rewardPool, RARITY_WEIGHT } from './cards.js';
import { generateSpire } from './map.js';
import { rollRelic, relicFlags } from './relics.js';

export function newRun(rng, seed) {
  return {
    seed, rng,
    hp: 82, maxHp: 82, gold: 99,
    deck: STARTER_DECK.map((id) => ({ id, upgraded: false })),
    relics: [], potions: [],
    spire: generateSpire(rng),
    currentNodeId: null, floor: 0,
    visited: new Set(), reviveUsed: false,
    kills: 0, combatsWon: 0, cardsPlayed: 0,
    over: false, won: false,
  };
}

/** Roll one reward card id by rarity, avoiding duplicates in `exclude`. */
export function rollCardReward(rng, exclude = []) {
  const pool = rewardPool().filter((c) => !exclude.includes(c.id));
  const rarity = rng.weighted(
    Object.entries(RARITY_WEIGHT).map(([item, weight]) => ({ item, weight })),
  );
  const ofRarity = pool.filter((c) => c.rarity === rarity);
  return rng.pick(ofRarity.length ? ofRarity : pool).id;
}

/** What a won combat pays out. */
export function combatRewards(rng, run, kind) {
  const flags = relicFlags(run.relics);
  const baseGold = kind === 'elite' ? rng.int(38, 55) : kind === 'boss' ? 0 : rng.int(14, 26);
  const gold = Math.round(baseGold * (1 + (flags.goldBonus ?? 0)));
  const choices = 3 + (flags.extraChoice ?? 0);
  const cards = [];
  for (let i = 0; i < choices; i++) cards.push(rollCardReward(rng, cards));
  return {
    gold, cards,
    relic: kind === 'elite' ? rollRelic(rng, run.relics) : null,
    heal: 3 + (flags.healAfterCombat ?? 0),
  };
}

export function applyRewards(run, rewards, pickedCardId) {
  run.gold += rewards.gold;
  if (rewards.heal) run.hp = Math.min(run.maxHp, run.hp + rewards.heal);
  if (rewards.relic) run.relics.push(rewards.relic.id);
  if (pickedCardId) run.deck.push({ id: pickedCardId, upgraded: false });
}

/** The merchant's shelf for one visit. */
export function shopStock(rng, run) {
  const cards = [];
  for (let i = 0; i < 5; i++) {
    const id = rollCardReward(rng, cards.map((c) => c.id));
    const rarity = rewardPool().find((c) => c.id === id).rarity;
    const price = rarity === 'rare' ? rng.int(140, 175)
      : rarity === 'uncommon' ? rng.int(70, 95) : rng.int(42, 60);
    cards.push({ id, price, sold: false });
  }
  const relic = rollRelic(rng, run.relics);
  return {
    cards,
    relic: relic ? { ...relic, price: rng.int(130, 165), sold: false } : null,
    removalPrice: 75, removalUsed: false,
    healPrice: 45, healAmount: 24, healUsed: false,
  };
}

/** Rest site: heal amount (relic-aware). */
export function restHeal(run) {
  const flags = relicFlags(run.relics);
  return Math.round(run.maxHp * 0.3 * (1 + (flags.restHealBonus ?? 0)));
}

// ---- events: small stories with a real choice, rolled per visit ----
export const EVENTS = [
  {
    id: 'ember_shrine', glyph: '⛩️', title: 'The Ember Shrine',
    text: 'A shrine of banked coals hums with old prayers. The flame leans toward you, curious.',
    choices: [
      { label: 'Offer 8 HP to the flame', hint: 'Gain a relic', apply(run, rng) {
        run.hp = Math.max(1, run.hp - 8);
        const relic = rollRelic(rng, run.relics);
        if (relic) run.relics.push(relic.id);
        return relic ? `The flame accepts. You take the ${relic.name}.` : 'The flame accepts, but its shelf is bare.';
      } },
      { label: 'Warm your hands', hint: 'Heal 14 HP', apply(run) {
        run.hp = Math.min(run.maxHp, run.hp + 14);
        return 'Warmth seeps back into your bones.';
      } },
      { label: 'Leave it be', hint: 'Nothing happens', apply() { return 'The coals settle. You climb on.'; } },
    ],
  },
  {
    id: 'gambling_imp', glyph: '🎲', title: 'The Gambling Imp',
    text: '"Double or nothing, tall one?" The imp rattles a cup of bone dice, grinning with too many teeth.',
    choices: [
      { label: 'Bet 40 Gold', hint: '50%: win 90 Gold', apply(run, rng) {
        if (run.gold < 40) return 'The imp sniffs your empty purse and vanishes.';
        run.gold -= 40;
        if (rng.chance(0.5)) { run.gold += 90; return 'Snake eyes — for him. He pays, snarling.'; }
        return 'The dice love him. Your gold is gone.';
      } },
      { label: 'Challenge it to a duel', hint: 'Fight an elite-style foe for a relic', fight: 'elite' },
      { label: 'Walk away', hint: 'Nothing happens', apply() { return 'Its laughter follows you up the stairs.'; } },
    ],
  },
  {
    id: 'forgotten_forge', glyph: '⚒️', title: 'The Forgotten Forge',
    text: 'A forge still hot, its smith long gone. Your cards feel heavier here, eager.',
    choices: [
      { label: 'Reforge a card', hint: 'Upgrade a random card', apply(run, rng) {
        const plain = run.deck.filter((c) => !c.upgraded);
        if (!plain.length) return 'Every card already gleams.';
        const card = rng.pick(plain); card.upgraded = true;
        return 'Sparks fly. One card comes back sharper.';
      } },
      { label: 'Melt down a card', hint: 'Remove a random card, gain 30 Gold', apply(run, rng) {
        if (run.deck.length <= 5) return 'Your deck is too thin to melt.';
        const index = rng.int(0, run.deck.length - 1);
        run.deck.splice(index, 1); run.gold += 30;
        return 'It melts into a bright, spendable ingot.';
      } },
      { label: 'Leave', hint: 'Nothing happens', apply() { return 'The forge sighs and cools.'; } },
    ],
  },
  {
    id: 'ashen_library', glyph: '📚', title: 'The Ashen Library',
    text: 'Shelves of books that survived the burning by being too stubborn to catch. One lies open.',
    choices: [
      { label: 'Read the open page', hint: 'Add a random Rare card', apply(run, rng) {
        const rares = rewardPool().filter((c) => c.rarity === 'rare');
        const card = rng.pick(rares);
        run.deck.push({ id: card.id, upgraded: false });
        return `You memorise ${card.name}. The page crumbles.`;
      } },
      { label: 'Take the quiet corner', hint: 'Heal 18 HP', apply(run) {
        run.hp = Math.min(run.maxHp, run.hp + 18);
        return 'You rest among the stubborn books.';
      } },
      { label: 'Leave', hint: 'Nothing happens', apply() { return 'Dust, and the climb.'; } },
    ],
  },
  {
    id: 'wounded_knight', glyph: '🩹', title: 'The Wounded Knight',
    text: 'A knight in scorched armour leans on a broken lance. "Spare a draught, climber? I will not forget it."',
    choices: [
      { label: 'Share your supplies', hint: 'Lose 6 HP, gain a relic', apply(run, rng) {
        run.hp = Math.max(1, run.hp - 6);
        const relic = rollRelic(rng, run.relics);
        if (relic) run.relics.push(relic.id);
        return relic ? `She presses the ${relic.name} into your hand.` : 'She thanks you, and limps away.';
      } },
      { label: 'Take his gold pouch', hint: 'Gain 55 Gold, add a Doubt curse', apply(run) {
        run.gold += 55;
        run.deck.push({ id: 'doubt', upgraded: false });
        return 'He does not stop you. That is worse.';
      } },
      { label: 'Leave him', hint: 'Nothing happens', apply() { return 'His breathing fades behind you.'; } },
    ],
  },
];

export function rollEvent(rng) { return rng.pick(EVENTS); }

/** Score line for the end screen. */
export function runScore(run) {
  return run.combatsWon * 100 + run.kills * 25 + run.gold + run.deck.length * 5
    + (run.won ? 1000 + run.hp * 10 : run.floor * 60);
}
