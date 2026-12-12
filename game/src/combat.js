// Combat rules: energy, hands, intents, statuses. Pure state transitions —
// every action returns a list of events ({kind, ...}) that render.js turns
// into damage numbers, shakes and sounds. The intent badge is rolled here,
// so what it promises is exactly what lands.

import { defOf } from './cards.js';
import { ENEMY_BY_ID } from './enemies.js';
import { relicFlags } from './relics.js';

export const BASE_ENERGY = 3;
export const HAND_SIZE = 5;

function rollIntent(rng, enemy) {
  const move = rng.weighted(enemy.def.moves.map((m) => ({ item: m, weight: m.weight })));
  // Never buff twice in a row: re-roll once into something else.
  if (move.kind === 'buff' && enemy.lastMove === 'buff') {
    const others = enemy.def.moves.filter((m) => m.kind !== 'buff');
    return rng.weighted(others.map((m) => ({ item: m, weight: m.weight })));
  }
  return move;
}

export function createCombat(rng, run, enemyIds, kind) {
  const flags = relicFlags(run.relics);
  const floorScale = 1 + run.floor * 0.025;
  const enemies = enemyIds.map((id, i) => {
    const def = ENEMY_BY_ID.get(id);
    const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * (kind === 'battle' ? floorScale : 1));
    return {
      uid: i, def, hp, maxHp: hp, block: 0, str: 0,
      vuln: flags.startVulnAll ?? 0, weak: flags.startWeakAll ?? 0, burn: 0,
      intent: null, lastMove: null, alive: true,
    };
  });
  const combat = {
    kind, enemies, turn: 0,
    energy: BASE_ENERGY, maxEnergy: BASE_ENERGY,
    hand: [], drawPile: rng.shuffle(run.deck.map((c) => ({ ...c }))),
    discardPile: [], exhaustPile: [],
    playerBlock: flags.startBlock ?? 0,
    playerWeak: 0, playerVuln: 0,
    powers: {
      str: flags.startStr ?? 0, blockPerTurn: 0, burnOnAttack: flags.bonusBurn ?? 0,
      drawPerTurn: 0, energyPerTurn: 0, thorns: flags.thorns ?? 0,
    },
    flags, over: false, won: false, log: [],
  };
  for (const enemy of enemies) enemy.intent = rollIntent(rng, enemy);
  startPlayerTurn(rng, run, combat, []);
  return combat;
}

function drawCards(rng, combat, count, events) {
  for (let i = 0; i < count; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = rng.shuffle(combat.discardPile);
      combat.discardPile = [];
      events.push({ kind: 'shuffle' });
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

function startPlayerTurn(rng, run, combat, events) {
  combat.turn += 1;
  combat.energy = combat.maxEnergy + combat.powers.energyPerTurn
    + (combat.turn === 1 ? (combat.flags.firstTurnEnergy ?? 0) : 0);
  if (combat.turn > 1) combat.playerBlock = 0;
  if (combat.powers.blockPerTurn) combat.playerBlock += combat.powers.blockPerTurn;
  const draw = HAND_SIZE + combat.powers.drawPerTurn
    + (combat.turn === 1 ? (combat.flags.firstTurnDraw ?? 0) : 0);
  drawCards(rng, combat, draw, events);
  events.push({ kind: 'turn', turn: combat.turn });
}

/** Damage after Strength, Weak and Vulnerable, before Block. */
export function previewDamage(base, attackerStr, attackerWeak, targetVuln) {
  let dmg = base + attackerStr;
  if (attackerWeak > 0) dmg = Math.floor(dmg * 0.75);
  if (targetVuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

function damageEnemy(rng, run, combat, enemy, raw, events, source = 'card') {
  if (!enemy.alive) return 0;
  const blocked = Math.min(enemy.block, raw);
  enemy.block -= blocked;
  const dealt = raw - blocked;
  enemy.hp -= dealt;
  events.push({ kind: 'hit', target: enemy.uid, amount: dealt, blocked, source });
  if (enemy.hp <= 0) {
    enemy.hp = 0; enemy.alive = false;
    events.push({ kind: 'kill', target: enemy.uid, name: enemy.def.name });
    if (combat.flags.drawOnKill) drawCards(rng, combat, combat.flags.drawOnKill, events);
    if (combat.enemies.every((e) => !e.alive)) { combat.over = true; combat.won = true; }
  }
  return dealt;
}

function damagePlayer(run, combat, raw, events, attacker = null) {
  const blocked = Math.min(combat.playerBlock, raw);
  combat.playerBlock -= blocked;
  const dealt = raw - blocked;
  run.hp -= dealt;
  events.push({ kind: 'playerHit', amount: dealt, blocked });
  if (attacker && combat.powers.thorns > 0 && dealt + blocked > 0) {
    // Thorns answer every hit that reaches you, blocked or not.
    events.push({ kind: 'thorns', target: attacker.uid, amount: combat.powers.thorns });
  }
  if (run.hp <= 0) {
    if (combat.flags.revive && !run.reviveUsed) {
      run.reviveUsed = true;
      run.hp = Math.max(1, Math.round(run.maxHp * combat.flags.revive));
      events.push({ kind: 'revive', hp: run.hp });
    } else {
      run.hp = 0; combat.over = true; combat.won = false;
    }
  }
  return dealt;
}

export function canPlay(combat, instance) {
  const def = defOf(instance);
  return !combat.over && !def.fx.unplayable && def.cost <= combat.energy;
}

/** Play hand[handIndex] at enemies[targetIndex] (ignored for AoE/self cards). */
export function playCard(rng, run, combat, handIndex, targetIndex = 0) {
  const events = [];
  const instance = combat.hand[handIndex];
  if (!instance || !canPlay(combat, instance)) return events;
  const def = defOf(instance);
  const fx = def.fx;
  combat.energy -= def.cost;
  combat.hand.splice(handIndex, 1);
  events.push({ kind: 'play', name: def.name, type: def.type });

  const alive = combat.enemies.filter((e) => e.alive);
  const target = combat.enemies[targetIndex]?.alive ? combat.enemies[targetIndex] : alive[0];

  if (fx.selfDmg) damagePlayer(run, combat, fx.selfDmg, events);
  if (fx.heal) { run.hp = Math.min(run.maxHp, run.hp + fx.heal); events.push({ kind: 'heal', amount: fx.heal }); }
  if (fx.gold) { run.gold += fx.gold; events.push({ kind: 'gold', amount: fx.gold }); }
  if (fx.block) {
    let block = fx.block;
    if (fx.desperate && run.hp < run.maxHp / 2) block *= 2;
    combat.playerBlock += block;
    events.push({ kind: 'block', amount: block });
  }
  if (fx.thorns) combat.powers.thorns += fx.thorns;
  if (fx.str) combat.powers.str += fx.str;
  if (fx.blockPerTurn) combat.powers.blockPerTurn += fx.blockPerTurn;
  if (fx.burnOnAttack) combat.powers.burnOnAttack += fx.burnOnAttack;
  if (fx.drawPerTurn) combat.powers.drawPerTurn += fx.drawPerTurn;
  if (fx.energyPerTurn) combat.powers.energyPerTurn += fx.energyPerTurn;
  if (fx.energy) combat.energy += fx.energy;
  if (fx.weakAll) for (const e of alive) e.weak += fx.weakAll;

  if (def.type === 'attack' && fx.dmg) {
    const targets = fx.aoe ? alive : [target].filter(Boolean);
    const hits = fx.hits ?? 1;
    for (let h = 0; h < hits; h++) {
      const victims = fx.randomHits
        ? [rng.pick(combat.enemies.filter((e) => e.alive))].filter(Boolean)
        : targets.filter((e) => e.alive);
      for (const victim of victims) {
        let base = fx.dmg;
        if (fx.execute && victim.hp < victim.maxHp / 2) base *= 2;
        if (fx.bonusPerBurn) base += fx.bonusPerBurn * victim.burn;
        const raw = previewDamage(base, combat.powers.str, combat.playerWeak, victim.vuln);
        const wasAlive = victim.alive;
        damageEnemy(rng, run, combat, victim, raw, events);
        if (combat.powers.burnOnAttack && victim.alive) victim.burn += combat.powers.burnOnAttack;
        if (wasAlive && !victim.alive && fx.killEnergy) {
          combat.energy += fx.killEnergy;
          if (fx.killDraw) drawCards(rng, combat, fx.killDraw, events);
        }
      }
    }
  }
  if (fx.burn) {
    const victims = fx.aoe ? combat.enemies.filter((e) => e.alive) : [target].filter((e) => e?.alive);
    for (const v of victims) { v.burn += fx.burn; events.push({ kind: 'burnApply', target: v.uid, amount: fx.burn }); }
  }
  if (fx.vuln && target?.alive) target.vuln += fx.vuln;
  if (fx.weak && target?.alive) target.weak += fx.weak;
  if (fx.draw) drawCards(rng, combat, fx.draw, events);

  if (def.type === 'power' || fx.exhaust) combat.exhaustPile.push(instance);
  else combat.discardPile.push(instance);
  return events;
}

/** End the player turn: curses bite, enemies act on their intents, new hand. */
export function endTurn(rng, run, combat) {
  const events = [];
  if (combat.over) return events;

  for (const instance of combat.hand) {
    const fx = defOf(instance).fx;
    if (fx.endTurnPain) {
      events.push({ kind: 'cursePain', amount: fx.endTurnPain });
      damagePlayer(run, combat, fx.endTurnPain, events);
    }
    combat.discardPile.push(instance);
  }
  combat.hand = [];
  if (combat.playerWeak > 0) combat.playerWeak -= 1;
  if (combat.over) return events;

  for (const enemy of combat.enemies) {
    if (!enemy.alive || combat.over) continue;
    // Burn ticks before the enemy acts, then fades by one.
    if (enemy.burn > 0) {
      events.push({ kind: 'burnTick', target: enemy.uid, amount: enemy.burn });
      damageEnemy(rng, run, combat, enemy, enemy.burn, events, 'burn');
      enemy.burn = Math.max(0, enemy.burn - 1);
      if (!enemy.alive) continue;
    }
    enemy.block = 0;
    const move = enemy.intent;
    enemy.lastMove = move.kind;
    events.push({ kind: 'enemyAct', target: enemy.uid, move: move.kind });
    if (move.kind === 'attack' || move.kind === 'drain') {
      const hits = move.hits ?? 1;
      for (let h = 0; h < hits && !combat.over; h++) {
        const raw = previewDamage(move.dmg, enemy.str, enemy.weak, combat.playerVuln);
        const before = events.length;
        damagePlayer(run, combat, raw, events, enemy);
        // Apply thorns damage the event announced.
        for (const ev of events.slice(before)) {
          if (ev.kind === 'thorns') damageEnemy(rng, run, combat, enemy, ev.amount, events, 'thorns');
        }
        if (!enemy.alive) break;
      }
      if (move.kind === 'drain' && enemy.alive) {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.heal);
        events.push({ kind: 'enemyHeal', target: enemy.uid, amount: move.heal });
      }
    } else if (move.kind === 'defend') {
      enemy.block += move.block;
    } else if (move.kind === 'buff') {
      enemy.str += move.str;
    } else if (move.kind === 'hex') {
      if (move.weak) combat.playerWeak += move.weak;
      if (move.vuln) combat.playerVuln += move.vuln;
      for (let i = 0; i < (move.slag ?? 0); i++) {
        combat.discardPile.push({ id: 'slag', upgraded: false });
        events.push({ kind: 'slag' });
      }
    }
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.alive) enemy.intent = rollIntent(rng, enemy);
  }
  if (combat.playerVuln > 0) combat.playerVuln -= 1;
  if (!combat.over) startPlayerTurn(rng, run, combat, events);
  return events;
}

/** Total damage the intents promise next enemy phase (before your Block). */
export function incomingDamage(combat) {
  let total = 0;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    const move = enemy.intent;
    if (move.kind === 'attack' || move.kind === 'drain') {
      total += previewDamage(move.dmg, enemy.str, enemy.weak, combat.playerVuln) * (move.hits ?? 1);
    }
  }
  return total;
}
