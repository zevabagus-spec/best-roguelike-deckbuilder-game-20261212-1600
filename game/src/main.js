// EMBERFALL boot and wiring: owns the screen state machine, translates
// clicks and keys into run/combat actions, and turns combat events into
// floating numbers, shakes and sounds.

import { makeRng, freshSeed } from './random.js';
import { defOf } from './cards.js';
import { encounterFor } from './enemies.js';
import { reachableNodes } from './map.js';
import { createCombat, playCard, endTurn, canPlay } from './combat.js';
import {
  newRun, combatRewards, applyRewards, shopStock, restHeal, rollEvent, runScore,
} from './run.js';
import { rollRelic } from './relics.js';
import * as view from './render.js';
import { sfx, setMuted } from './audio.js';
import { autopilotTurn, climbFloors } from './shots.js';

const params = new URLSearchParams(location.search);
const state = {
  screen: 'title',
  seed: Number(params.get('seed')) || freshSeed(),
  run: null, combat: null, reachable: [],
  selectedCard: null, log: [],
  rewards: null, shop: null, event: null, eventResult: null,
  restHealAmount: 0, deckPick: null, deckPickTitle: '',
  score: 0, muted: false, busy: false,
};

function announce(text) {
  document.getElementById('status').textContent = text;
}

function render() {
  const screens = {
    title: view.renderTitle, map: view.renderMap, combat: view.renderCombat,
    reward: view.renderReward, rest: view.renderRest, shop: view.renderShop,
    event: view.renderEvent, end: view.renderEnd,
  };
  screens[state.screen](state);
  if (state.deckView) view.renderDeckOverlay(state);
}

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

/* ---------------- run flow ---------------- */

function startRun(seed) {
  state.seed = seed;
  const rng = makeRng(seed);
  state.run = newRun(rng, seed);
  state.combat = null;
  state.log = [];
  state.reachable = reachableNodes(state.run.spire, null);
  state.screen = 'map';
  view.spawnEmbers();
  render();
  announce('A new climb begins. Choose a room on floor 1.');
}

function toMap() {
  const run = state.run;
  state.reachable = reachableNodes(run.spire, run.currentNodeId);
  state.screen = 'map';
  render();
}

function enterNode(node) {
  const run = state.run;
  run.currentNodeId = node.id;
  run.floor = node.floor;
  run.visited.add(node.id);
  sfx.click();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    beginCombat(node.type);
  } else if (node.type === 'rest') {
    state.restHealAmount = restHeal(run);
    state.screen = 'rest'; render();
  } else if (node.type === 'shop') {
    state.shop = shopStock(run.rng, run);
    state.screen = 'shop'; render();
  } else if (node.type === 'event') {
    state.event = rollEvent(run.rng);
    state.eventResult = null;
    state.screen = 'event'; render();
  }
}

function beginCombat(kind) {
  const run = state.run;
  const enemyIds = encounterFor(run.rng, run.floor, kind);
  state.combat = createCombat(run.rng, run, enemyIds, kind);
  state.selectedCard = null;
  state.log = [`${kind === 'boss' ? 'The Ashen Sovereign rises!' : kind === 'elite' ? 'An elite blocks the way!' : 'Battle joined!'}`];
  state.screen = 'combat';
  render();
}

function finishCombat() {
  const run = state.run;
  const combat = state.combat;
  if (!combat.won) {
    run.over = true; run.won = false;
    state.score = runScore(run);
    state.screen = 'end';
    sfx.defeat();
    render();
    return;
  }
  run.combatsWon += 1;
  run.kills += combat.enemies.length;
  if (combat.kind === 'boss') {
    run.over = true; run.won = true;
    state.score = runScore(run);
    state.screen = 'end';
    sfx.victory();
    render();
    return;
  }
  state.rewards = combatRewards(run.rng, run, combat.kind);
  state.screen = 'reward';
  sfx.victory();
  render();
}

/* ---------------- combat actions ---------------- */

function applyEvents(events) {
  let delay = 0;
  for (const ev of events) {
    const at = (fn) => setTimeout(fn, delay);
    if (ev.kind === 'hit' && (ev.amount > 0 || ev.blocked > 0)) {
      at(() => {
        const c = view.fighterCenter(ev.target);
        view.flashFighter(ev.target);
        if (ev.amount > 0) view.floater(c.x + (Math.random() * 50 - 25), c.y, `-${ev.amount}`,
          ev.amount >= 14 ? 'bigDamage' : 'damage');
        if (ev.blocked > 0) view.floater(c.x, c.y + 34, `🛡️ ${ev.blocked}`, 'blocked');
        sfx.hit(ev.amount >= 14);
        if (ev.amount >= 14) view.shakeStage();
      });
      delay += 130;
    } else if (ev.kind === 'playerHit' && (ev.amount > 0 || ev.blocked > 0)) {
      at(() => {
        const c = view.fighterCenter('player');
        view.flashFighter('player');
        if (ev.amount > 0) { view.floater(c.x, c.y, `-${ev.amount}`, 'bigDamage'); sfx.hurt(); view.shakeStage(); }
        if (ev.blocked > 0) { view.floater(c.x, c.y + 34, `🛡️ ${ev.blocked}`, 'blocked'); sfx.block(); }
      });
      delay += 160;
    } else if (ev.kind === 'kill') {
      at(() => { const c = view.fighterCenter(ev.target); view.floater(c.x, c.y - 20, '💀 SLAIN', 'info'); sfx.kill(); });
      logLine(`${ev.name} is slain!`);
      delay += 150;
    } else if (ev.kind === 'burnTick') {
      at(() => { const c = view.fighterCenter(ev.target); view.floater(c.x, c.y, `🔥 -${ev.amount}`, 'burn'); sfx.burn(); });
      delay += 130;
    } else if (ev.kind === 'heal') {
      at(() => { const c = view.fighterCenter('player'); view.floater(c.x, c.y, `+${ev.amount} ❤️`, 'heal'); sfx.heal(); });
    } else if (ev.kind === 'gold') {
      at(() => { const c = view.fighterCenter('player'); view.floater(c.x, c.y - 30, `+${ev.amount} 🪙`, 'gold'); sfx.gold(); });
    } else if (ev.kind === 'block') {
      at(() => { const c = view.fighterCenter('player'); view.floater(c.x, c.y - 24, `🛡️ +${ev.amount}`, 'blocked'); sfx.block(); });
    } else if (ev.kind === 'revive') {
      logLine('🪶 The Phoenix Feather burns — you rise again!');
      at(() => { const c = view.fighterCenter('player'); view.floater(c.x, c.y - 40, '🪶 REVIVED', 'heal'); sfx.heal(); });
    } else if (ev.kind === 'slag') {
      logLine('🪨 Slag clogs your discard pile.');
    } else if (ev.kind === 'shuffle') {
      logLine('🂠 Discard shuffled into a new draw pile.');
    }
  }
  return delay;
}

function afterAction(events) {
  const delay = applyEvents(events);
  render();
  if (state.combat.over) {
    state.busy = true;
    setTimeout(() => { state.busy = false; finishCombat(); }, Math.max(650, delay + 350));
  }
}

function tryPlayCard(index, targetUid = null) {
  const { run, combat } = state;
  if (state.busy || combat.over) return;
  const instance = combat.hand[index];
  if (!instance || !canPlay(combat, instance)) { sfx.click(); return; }
  const def = defOf(instance);
  const needsTarget = def.type === 'attack' && !def.fx.aoe
    && combat.enemies.filter((e) => e.alive).length > 1;
  if (needsTarget && targetUid === null) {
    state.selectedCard = state.selectedCard === index ? null : index;
    sfx.click();
    render();
    announce(`${def.name} selected. Choose a target.`);
    return;
  }
  const target = targetUid ?? combat.enemies.find((e) => e.alive)?.uid ?? 0;
  state.selectedCard = null;
  run.cardsPlayed += 1;
  sfx.play();
  logLine(`Played ${def.name}.`);
  afterAction(playCard(run.rng, run, combat, index, target));
}

function doEndTurn() {
  const { run, combat } = state;
  if (state.busy || combat.over) return;
  state.selectedCard = null;
  logLine('— Enemy turn —');
  afterAction(endTurn(run.rng, run, combat));
  if (!combat.over) { sfx.turn(); logLine(`Turn ${combat.turn}: your move.`); render(); }
}

/* ---------------- actions from the DOM ---------------- */

const actions = {
  'new-run': () => startRun(freshSeed()),
  'enter-node': (el) => {
    const node = state.run.spire.byId.get(Number(el.dataset.id));
    if (node) enterNode(node);
  },
  'play-card': (el) => tryPlayCard(Number(el.dataset.index)),
  'target-enemy': (el) => {
    if (state.selectedCard !== null) {
      tryPlayCard(state.selectedCard, Number(el.closest('[data-enemy]').dataset.enemy));
    }
  },
  'end-turn': () => doEndTurn(),
  'pick-reward': (el) => {
    applyRewards(state.run, state.rewards, state.rewards.cards[Number(el.dataset.index)]);
    sfx.gold(); toMap();
  },
  'skip-reward': () => { applyRewards(state.run, state.rewards, null); toMap(); },
  'rest-heal': () => {
    const run = state.run;
    run.hp = Math.min(run.maxHp, run.hp + state.restHealAmount);
    sfx.heal(); toMap();
  },
  'rest-upgrade': () => {
    state.deckView = true; state.deckPick = 'upgrade';
    state.deckPickTitle = '⚒️ CHOOSE A CARD TO UPGRADE';
    render();
  },
  'buy-card': (el) => {
    const run = state.run;
    const item = state.shop.cards[Number(el.dataset.index)];
    if (item.sold || run.gold < item.price) return;
    run.gold -= item.price; item.sold = true;
    run.deck.push({ id: item.id, upgraded: false });
    sfx.gold(); render();
  },
  'buy-relic': () => {
    const run = state.run;
    const item = state.shop.relic;
    if (!item || item.sold || run.gold < item.price) return;
    run.gold -= item.price; item.sold = true;
    run.relics.push(item.id);
    sfx.gold(); render();
  },
  'buy-removal': () => {
    const run = state.run;
    if (state.shop.removalUsed || run.gold < state.shop.removalPrice) return;
    state.deckView = true; state.deckPick = 'remove';
    state.deckPickTitle = '✂️ CHOOSE A CARD TO REMOVE';
    render();
  },
  'buy-heal': () => {
    const run = state.run;
    if (state.shop.healUsed || run.gold < state.shop.healPrice) return;
    run.gold -= state.shop.healPrice;
    state.shop.healUsed = true;
    run.hp = Math.min(run.maxHp, run.hp + state.shop.healAmount);
    sfx.heal(); render();
  },
  'leave-shop': () => toMap(),
  'event-choice': (el) => {
    const run = state.run;
    const choice = state.event.choices[Number(el.dataset.index)];
    if (choice.fight) { beginCombat(choice.fight); return; }
    state.eventResult = choice.apply(run, run.rng);
    sfx.click(); render();
  },
  'event-done': () => toMap(),
  'view-deck': () => { state.deckView = true; state.deckPick = null; render(); },
  'close-deck': () => { state.deckView = false; state.deckPick = null; render(); },
  'deck-pick': (el) => {
    const run = state.run;
    const index = Number(el.dataset.index);
    if (state.deckPick === 'upgrade') {
      if (run.deck[index].upgraded) return;
      run.deck[index].upgraded = true;
      state.deckView = false; state.deckPick = null;
      sfx.gold(); toMap();
    } else if (state.deckPick === 'remove') {
      run.gold -= state.shop.removalPrice;
      state.shop.removalUsed = true;
      run.deck.splice(index, 1);
      state.deckView = false; state.deckPick = null;
      sfx.click(); render();
    }
  },
  'toggle-mute': () => {
    state.muted = !state.muted;
    setMuted(state.muted);
    render();
  },
};

document.getElementById('screen').addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el, event);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (state.deckView) actions['close-deck']();
    else if (state.selectedCard !== null) { state.selectedCard = null; render(); }
    return;
  }
  if (state.screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    startRun(freshSeed()); return;
  }
  if (state.deckView) return;
  if ((event.key === 'd' || event.key === 'D') && state.run) { actions['view-deck'](); return; }
  if (state.screen !== 'combat') return;
  if (event.key === 'e' || event.key === 'E' || event.key === ' ') { event.preventDefault(); doEndTurn(); }
  const n = Number(event.key);
  if (n >= 1 && n <= 9 && state.combat.hand[n - 1]) tryPlayCard(n - 1);
});

/* ---------------- stage scaling ---------------- */

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  document.getElementById('stage').style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

/* ---------------- screenshot scenes ---------------- */

function stageShot(name, seed) {
  const rng = makeRng(seed);
  state.seed = seed;
  state.run = newRun(rng, seed);
  const run = state.run;
  view.spawnEmbers();

  if (name === 'map') {
    // Mid-climb: three floors cleared, standing at a fork.
    climbFloors(rng, run, 3);
    const floor3 = run.spire.floors[3];
    const current = floor3[0];
    run.currentNodeId = current.id;
    run.floor = 3;
    for (const row of run.spire.floors.slice(0, 4)) run.visited.add(row[0].id);
    run.relics.push(rollRelic(rng, run.relics).id);
    state.reachable = reachableNodes(run.spire, current.id);
    state.screen = 'map';
  } else if (name === 'reward') {
    climbFloors(rng, run, 2);
    run.floor = 2;
    state.rewards = combatRewards(rng, run, 'elite');
    state.screen = 'reward';
  } else if (name === 'boss') {
    climbFloors(rng, run, 6, { healBetween: 16 });
    run.floor = 8;
    run.relics.push(rollRelic(rng, run.relics).id, rollRelic(rng, run.relics).id);
    state.combat = createCombat(rng, run, encounterFor(rng, 8, 'boss'), 'boss');
    autopilotTurn(rng, run, state.combat);
    state.log = ['The Ashen Sovereign rises!', 'Turn 2: your move.'];
    state.screen = 'combat';
  } else {
    // cover: a rich mid-fight — drafted deck, relic, two foes with intents.
    climbFloors(rng, run, 3);
    run.floor = 3;
    run.relics.push(rollRelic(rng, run.relics).id);
    let ids = encounterFor(rng, 3, 'battle');
    while (ids.length < 2) ids = encounterFor(rng, 3, 'battle');
    state.combat = createCombat(rng, run, ids, 'battle');
    autopilotTurn(rng, run, state.combat);
    state.log = ['Battle joined!', 'Turn 2: your move.'];
    state.screen = 'combat';
  }
  render();
}

const shot = params.get('shot');
if (shot) stageShot(shot, state.seed);
else { view.spawnEmbers(); render(); }

// Exposed for local verification (headless playthrough checks).
window.__emberfall = { state, startRun, enterNode, tryPlayCard, doEndTurn };
