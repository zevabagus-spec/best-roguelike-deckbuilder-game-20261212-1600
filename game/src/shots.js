// Screenshot scenes (?shot=cover|map|reward|boss&seed=N). Each one stages a
// real game state by playing the actual rules forward — drafting cards,
// winning fights, climbing floors — so every frame is the game as played,
// and the same seed always gives the same frame.

import { createCombat, playCard, endTurn, canPlay } from './combat.js';
import { encounterFor } from './enemies.js';
import { combatRewards } from './run.js';
import { defOf } from './cards.js';

/** A greedy autopilot: block when the intent hurts, else hit the weakest. */
export function autopilotTurn(rng, run, combat) {
  let guard = 0;
  while (!combat.over && guard++ < 30) {
    const playable = combat.hand
      .map((instance, index) => ({ instance, index, def: defOf(instance) }))
      .filter(({ instance }) => canPlay(combat, instance));
    if (!playable.length) break;
    const incoming = combat.enemies
      .filter((e) => e.alive && (e.intent.kind === 'attack' || e.intent.kind === 'drain'))
      .reduce((sum, e) => sum + e.intent.dmg * (e.intent.hits ?? 1), 0);
    const blockCard = playable.find(({ def }) => def.fx.block && incoming > combat.playerBlock + 4);
    const attack = playable
      .filter(({ def }) => def.type === 'attack')
      .sort((a, b) => (b.def.fx.dmg ?? 0) - (a.def.fx.dmg ?? 0))[0];
    const chosen = blockCard ?? attack ?? playable[0];
    const weakest = combat.enemies.filter((e) => e.alive)
      .sort((a, b) => a.hp - b.hp)[0];
    playCard(rng, run, combat, chosen.index, weakest ? weakest.uid : 0);
  }
  if (!combat.over) endTurn(rng, run, combat);
}

/** Fight a whole combat with the autopilot. Returns true on victory. */
export function autopilotCombat(rng, run, combat) {
  let turns = 0;
  while (!combat.over && turns++ < 60) autopilotTurn(rng, run, combat);
  return combat.won;
}

/** Draft the strongest-looking reward, like a player building a plan. */
function draftBest(run, rewards) {
  const scored = rewards.cards.map((id) => {
    const def = defOf({ id, upgraded: false });
    const fx = def.fx;
    const score = (fx.dmg ?? 0) * (fx.hits ?? 1) + (fx.block ?? 0) + (fx.draw ?? 0) * 4
      + (fx.str ?? 0) * 6 + (fx.burn ?? 0) * 2 + (def.rarity === 'rare' ? 8 : def.rarity === 'uncommon' ? 4 : 0);
    return { id, score };
  }).sort((a, b) => b.score - a.score);
  run.deck.push({ id: scored[0].id, upgraded: false });
}

/** Climb `floors` floors of real battles, drafting and healing a little. */
export function climbFloors(rng, run, floors, { healBetween = 10 } = {}) {
  for (let floor = 0; floor < floors && run.hp > 0; floor++) {
    run.floor = floor;
    const combat = createCombat(rng, run, encounterFor(rng, floor, 'battle'), 'battle');
    if (!autopilotCombat(rng, run, combat)) break;
    run.combatsWon += 1;
    const rewards = combatRewards(rng, run, 'battle');
    run.gold += rewards.gold;
    draftBest(run, rewards);
    run.hp = Math.min(run.maxHp, run.hp + healBetween);
  }
  run.floor = floors;
}
