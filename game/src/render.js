// Rendering: turns game state into DOM. Screens are rebuilt on every state
// change (the game is turn-based, so this is cheap), while floating damage
// numbers, shakes and ember particles live on an FX layer that survives
// re-renders. Backdrop scenery is painted once per screen on a canvas.

import { defOf, textOf, RARITY_LABEL } from './cards.js';
import { intentLabel, intentTitle } from './enemies.js';
import { NODE_META, FLOORS } from './map.js';
import { RELIC_BY_ID } from './relics.js';
import { incomingDamage, canPlay } from './combat.js';

const $screen = () => document.getElementById('screen');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------------- backdrop painting ---------------- */

export function paintBackdrop(scene = 'spire') {
  const canvas = document.getElementById('backdrop');
  const ctx = canvas.getContext('2d');
  const W = canvas.width = 1280, H = canvas.height = 720;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (scene === 'boss') { sky.addColorStop(0, '#1c0510'); sky.addColorStop(.55, '#3d0a12'); sky.addColorStop(1, '#16040a'); }
  else if (scene === 'rest') { sky.addColorStop(0, '#101820'); sky.addColorStop(.6, '#1d2430'); sky.addColorStop(1, '#0d0a08'); }
  else { sky.addColorStop(0, '#170a12'); sky.addColorStop(.55, '#2c1016'); sky.addColorStop(1, '#140708'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  // A huge ember moon.
  const moon = ctx.createRadialGradient(1010, 128, 10, 1010, 128, 190);
  moon.addColorStop(0, 'rgba(255,214,150,.95)');
  moon.addColorStop(.32, 'rgba(255,150,70,.75)');
  moon.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = moon; ctx.beginPath(); ctx.arc(1010, 128, 190, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd9a0'; ctx.beginPath(); ctx.arc(1010, 128, 58, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(190,90,40,.35)';
  for (const [x, y, r] of [[988, 108, 13], [1032, 148, 9], [1006, 152, 7]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }

  // Spire silhouette with lit windows, and two nearer ridges.
  const ridge = (base, amp, color, seed) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H);
    let x = 0, s = seed;
    while (x < W) {
      s = (s * 16807) % 2147483647;
      const w = 90 + (s % 140);
      const peak = base - amp * (0.4 + ((s >> 4) % 60) / 100);
      ctx.lineTo(x + w / 2, peak); ctx.lineTo(x + w, base);
      x += w;
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  };
  ridge(560, 210, '#241016', 12345);
  // The spire itself.
  ctx.fillStyle = '#1a0b10';
  ctx.beginPath();
  ctx.moveTo(560, 560); ctx.lineTo(612, 210); ctx.lineTo(640, 96); ctx.lineTo(668, 210);
  ctx.lineTo(720, 560); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb35c';
  let s = 987;
  for (let i = 0; i < 46; i++) {
    s = (s * 16807) % 2147483647;
    const t = (s % 100) / 100;
    const y = 170 + t * 360;
    const half = 16 + t * 52;
    const x = 640 + (((s >> 5) % 100) / 100 - .5) * 2 * half;
    ctx.globalAlpha = .45 + ((s >> 9) % 50) / 100;
    ctx.fillRect(x, y, 4.5, 6.5);
  }
  ctx.globalAlpha = 1;
  ridge(640, 130, '#160a0c', 777);
  // Ground glow where the lava cracks through.
  const ground = ctx.createLinearGradient(0, 560, 0, H);
  ground.addColorStop(0, 'rgba(226,84,30,0)');
  ground.addColorStop(1, 'rgba(226,84,30,.30)');
  ctx.fillStyle = ground; ctx.fillRect(0, 560, W, H - 560);
  ctx.strokeStyle = 'rgba(255,140,60,.5)'; ctx.lineWidth = 2;
  s = 4242;
  for (let i = 0; i < 14; i++) {
    s = (s * 16807) % 2147483647;
    const x = s % W, y = 640 + (s >> 6) % 66;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + 26 + (s >> 3) % 40, y + 5); ctx.lineTo(x + 52 + (s >> 8) % 46, y + 1);
    ctx.stroke();
  }
}

/** Drifting embers over the scene (pure CSS animation, seeded positions). */
export function spawnEmbers(count = 26) {
  const fx = document.getElementById('fx');
  fx.querySelectorAll('.ember-particle').forEach((el) => el.remove());
  let s = 31337;
  for (let i = 0; i < count; i++) {
    s = (s * 16807) % 2147483647;
    const el = document.createElement('div');
    el.className = 'ember-particle';
    const size = 3 + (s % 6);
    el.style.cssText = `left:${s % 1280}px;bottom:${-10 - (s >> 4) % 60}px;width:${size}px;height:${size}px;`
      + `animation-duration:${7 + (s >> 7) % 9}s;animation-delay:${-((s >> 3) % 12)}s`;
    fx.appendChild(el);
  }
}

/* ---------------- shared pieces ---------------- */

export function topbarHtml(state) {
  const run = state.run;
  if (!run) return '';
  const relics = run.relics.map((id) => {
    const r = RELIC_BY_ID.get(id);
    return `<div class="relic-chip" title="${esc(r.name)} — ${esc(r.text)}">${r.glyph}</div>`;
  }).join('');
  return `<div class="topbar">
    <span class="brand">🔥 EMBERFALL</span>
    <span class="stat" title="Health">❤️ ${run.hp}/${run.maxHp}</span>
    <span class="stat" title="Gold">🪙 ${run.gold}</span>
    <span class="stat" title="Floor">🗼 Floor ${Math.min(run.floor + 1, FLOORS + 1)}/${FLOORS + 1}</span>
    <div class="relic-row">${relics}</div>
    <span class="spacer"></span>
    <button class="chip-btn" data-action="view-deck">🂠 Deck (${run.deck.length})</button>
    <button class="chip-btn" data-action="toggle-mute">${state.muted ? '🔇' : '🔊'}</button>
  </div>`;
}

export function cardHtml(instance, opts = {}) {
  const def = defOf(instance);
  const classes = ['card', def.type, `rarity-${def.rarity}`];
  if (opts.mini) classes.push('mini');
  if (opts.unaffordable) classes.push('unaffordable');
  if (opts.selected) classes.push('selected');
  if (def.rarity === 'curse') classes.push('curse');
  const artBg = `radial-gradient(circle at 50% 32%, hsl(${def.hue} 85% 52%), hsl(${def.hue} 70% 24%) 72%, hsl(${def.hue} 60% 13%))`;
  return `<div class="${classes.join(' ')}" ${opts.attrs ?? ''} role="button" aria-label="${esc(def.name)}">
    <div class="cost">${def.fx.unplayable ? '✕' : def.cost}</div>
    <div class="cname">${esc(def.name)}</div>
    <div class="art" style="background:${artBg}">${def.glyph}</div>
    <div class="ctype">${def.type}</div>
    <div class="ctext">${esc(textOf(instance))}</div>
    <div class="crarity">${RARITY_LABEL[def.rarity]}${instance.upgraded ? ' · Upgraded' : ''}</div>
  </div>`;
}

function statusChips(fighter, isPlayer = false) {
  const chips = [];
  if (fighter.str > 0) chips.push(`<span class="status-chip str" title="Strength: attacks deal +${fighter.str}">💪 ${fighter.str}</span>`);
  if (fighter.burn > 0) chips.push(`<span class="status-chip burn" title="Burn: takes ${fighter.burn} damage at the start of its turn">🔥 ${fighter.burn}</span>`);
  if (fighter.vuln > 0) chips.push(`<span class="status-chip vuln" title="Vulnerable: takes 50% more attack damage for ${fighter.vuln} turn(s)">💔 ${fighter.vuln}</span>`);
  if (fighter.weak > 0) chips.push(`<span class="status-chip weak" title="Weak: attacks deal 25% less for ${fighter.weak} turn(s)">🌀 ${fighter.weak}</span>`);
  if (isPlayer && fighter.thorns > 0) chips.push(`<span class="status-chip str" title="Thorns: attackers take ${fighter.thorns}">🌵 ${fighter.thorns}</span>`);
  return `<div class="status-row">${chips.join('')}</div>`;
}

function hpBar(hp, maxHp, player = false) {
  const pct = Math.max(0, Math.min(1, hp / maxHp));
  return `<div class="hpbar ${player ? 'player' : ''}">
    <div class="fill" style="transform:scaleX(${pct})"></div>
    <div class="hptext">${hp} / ${maxHp}</div></div>`;
}

/* ---------------- screens ---------------- */

export function renderTitle(state) {
  paintBackdrop('spire');
  $screen().innerHTML = `
  <div class="title-screen">
    <div class="game-subtitle">A roguelike deckbuilder</div>
    <h1 class="game-title">EMBERFALL</h1>
    <div class="game-subtitle">— The Ashen Spire —</div>
    <p class="title-blurb">Climb eight floors of a burning spire with a deck of ember arts.
      Read each enemy's <b>intent</b>, spend your <b>energy</b> wisely, draft cards that combine —
      burn, block, strength and thorns — and face <b>The Ashen Sovereign</b> at the summit.
      Every run deals a new spire.</p>
    <button class="btn" data-action="new-run">🔥 Begin the Climb</button>
    <div class="title-keys"><b>Click</b> a card to play it · <b>1–9</b> select · <b>E</b> end turn ·
      <b>D</b> view deck · Seed ${state.seed}</div>
  </div>`;
}

export function renderMap(state) {
  paintBackdrop('spire');
  const { run } = state;
  const reachable = new Set(state.reachable.map((n) => n.id));
  const nodes = [...run.spire.floors.flat(), run.spire.boss];
  const pos = (n) => ({ x: n.x * 900, y: 22 + n.y * 532 });
  let lines = '';
  for (const node of nodes) {
    for (const nextId of node.next) {
      const a = pos(node), b = pos(run.spire.byId.get(nextId));
      const hot = node.id === run.currentNodeId || (run.currentNodeId === null && node.floor === 0);
      lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
        stroke="${hot ? '#ffb35c' : 'rgba(200,150,100,.38)'}" stroke-width="${hot ? 3.5 : 2.5}"
        stroke-dasharray="7 6" stroke-linecap="round"/>`;
    }
  }
  const nodeHtml = nodes.map((node) => {
    const p = pos(node);
    const meta = NODE_META[node.type];
    const classes = ['map-node'];
    if (node.type === 'boss') classes.push('boss-node');
    if (reachable.has(node.id)) classes.push('reachable');
    if (run.visited.has(node.id)) classes.push('visited');
    if (node.id === run.currentNodeId) classes.push('current');
    return `<div class="${classes.join(' ')}" style="left:${p.x}px;top:${p.y}px"
      ${reachable.has(node.id) ? `data-action="enter-node" data-id="${node.id}"` : ''}
      title="${esc(meta.label)} — ${esc(meta.hint)}">${meta.glyph}
      <span class="nlabel">${node.type === 'boss' ? '👑 BOSS' : esc(meta.label)}</span></div>`;
  }).join('');
  const floorTags = Array.from({ length: FLOORS }, (_, f) =>
    `<div class="floor-tag" style="top:${22 + (1 - f / FLOORS) * 532}px">FLOOR ${f + 1}</div>`).join('');
  $screen().innerHTML = `${topbarHtml(state)}
  <div class="map-screen">
    <div class="map-title"><h2>THE ASHEN SPIRE</h2>
      <p>Choose your road up — glowing rooms are within reach. The Sovereign waits at the top.</p></div>
    <div class="map-board"><svg viewBox="0 0 900 560" preserveAspectRatio="none">${lines}</svg>
      ${floorTags}${nodeHtml}</div>
  </div>`;
}

export function renderCombat(state) {
  const { run, combat } = state;
  paintBackdrop(combat.kind === 'boss' ? 'boss' : 'spire');
  const incoming = incomingDamage(combat);
  const playerFighter = {
    str: combat.powers.str, weak: combat.playerWeak, vuln: combat.playerVuln,
    burn: 0, thorns: combat.powers.thorns,
  };
  const powers = [];
  if (combat.powers.blockPerTurn) powers.push(`<span class="status-chip">🧱 ${combat.powers.blockPerTurn}/turn</span>`);
  if (combat.powers.burnOnAttack) powers.push(`<span class="status-chip burn">🔥 +${combat.powers.burnOnAttack}/hit</span>`);
  if (combat.powers.drawPerTurn) powers.push(`<span class="status-chip">🂠 +${combat.powers.drawPerTurn}/turn</span>`);
  if (combat.powers.energyPerTurn) powers.push(`<span class="status-chip str">⚡ +${combat.powers.energyPerTurn}/turn</span>`);

  const enemySlots = combat.enemies.map((enemy, i) => {
    const left = combat.enemies.length === 1 ? 760
      : combat.enemies.length === 2 ? 600 + i * 300
      : 480 + i * 265;
    const move = enemy.intent;
    const calm = move.kind === 'defend' || move.kind === 'buff';
    return `<div class="fighter ${enemy.alive ? '' : 'dead'} ${state.selectedCard !== null && enemy.alive ? 'targetable' : ''}"
        style="left:${left}px" data-enemy="${enemy.uid}" ${enemy.alive ? 'data-action="target-enemy"' : ''}>
      ${enemy.alive ? `<div class="intent ${calm ? 'calm' : ''}" title="${esc(intentTitle(move))}">${intentLabel(move, enemy.str)}</div>` : ''}
      <div class="disc" style="background:radial-gradient(circle at 38% 28%, hsl(${enemy.def.hue} 55% 42%), hsl(${enemy.def.hue} 60% 16%) 75%)">${enemy.def.glyph}</div>
      ${enemy.block > 0 ? `<div class="block-badge" title="Block">🛡️${enemy.block}</div>` : ''}
      <div class="fname">${esc(enemy.def.name)}</div>
      <div class="fblurb">${esc(enemy.def.blurb)}</div>
      ${hpBar(enemy.hp, enemy.maxHp)}
      ${statusChips(enemy)}
    </div>`;
  }).join('');

  const hand = combat.hand.map((instance, i) => {
    const n = combat.hand.length;
    const tilt = (i - (n - 1) / 2) * 2.1;
    const lift = Math.abs(i - (n - 1) / 2) * 7;
    return `<div style="transform:rotate(${tilt}deg) translateY(${lift}px)">${
      cardHtml(instance, {
        unaffordable: !canPlay(combat, instance),
        selected: state.selectedCard === i,
        attrs: `data-action="play-card" data-index="${i}"`,
      })}</div>`;
  }).join('');

  $screen().innerHTML = `${topbarHtml(state)}
  <div class="turn-banner">${combat.kind === 'boss' ? '👑 THE SUMMIT' : combat.kind === 'elite' ? '💀 ELITE' : '⚔️ BATTLE'} · TURN ${combat.turn}</div>
  <div class="combat-log">${state.log.slice(-5).map((line) => `<div>${esc(line)}</div>`).join('')}</div>
  <div class="combat-field">
    <div class="fighter player-side" data-player="1">
      <div class="disc" style="background:radial-gradient(circle at 38% 28%, #8a4a20, #2c1408 75%)">♞</div>
      ${combat.playerBlock > 0 ? `<div class="block-badge" title="Block">🛡️${combat.playerBlock}</div>` : ''}
      <div class="fname">You, the Ember Knight</div>
      <div class="fblurb">Deck of ${run.deck.length} · ${run.relics.length} relic${run.relics.length === 1 ? '' : 's'}</div>
      ${hpBar(run.hp, run.maxHp, true)}
      ${statusChips(playerFighter, true)}
      <div class="powers-row">${powers.join('')}</div>
    </div>
    ${enemySlots}
  </div>
  <div class="combat-bottom">
    <div class="energy-orb" title="Energy: spend it to play cards">
      <div><div class="enum">${combat.energy}/${combat.maxEnergy}</div><div class="elabel">⚡ ENERGY</div></div>
    </div>
    <div class="pile draw"><span class="pile-icon">🂠</span>Draw<br>${combat.drawPile.length}</div>
    <div class="hand">${hand}</div>
    <div class="pile discard"><span class="pile-icon">🗑️</span>Discard<br>${combat.discardPile.length}</div>
    <div class="incoming">${incoming > 0 ? `⚠️ Incoming: <b>${incoming}</b> damage${combat.playerBlock ? ` (${combat.playerBlock} blocked)` : ''}` : '✨ No attack incoming'}</div>
    <button class="btn end-turn" data-action="end-turn">End Turn ⏭️</button>
  </div>`;
}

export function renderReward(state) {
  paintBackdrop('rest');
  const { rewards } = state;
  const cards = rewards.cards.map((id, i) =>
    cardHtml({ id, upgraded: false }, { attrs: `data-action="pick-reward" data-index="${i}"` })).join('');
  $screen().innerHTML = `${topbarHtml(state)}
  <div class="center-screen">
    <h2>🏆 VICTORY</h2>
    <div class="sub">Spoils: <b>🪙 ${rewards.gold} Gold</b>${rewards.heal ? ` · ❤️ healed ${rewards.heal}` : ''}
      ${rewards.relic ? ` · Relic: <b>${rewards.relic.glyph} ${esc(rewards.relic.name)}</b> — ${esc(rewards.relic.text)}` : ''}
      <br>Choose a card to add to your deck:</div>
    <div class="reward-row">${cards}</div>
    <button class="btn ghost" data-action="skip-reward">Skip — keep the deck lean</button>
  </div>`;
}

export function renderRest(state) {
  paintBackdrop('rest');
  const { run } = state;
  $screen().innerHTML = `${topbarHtml(state)}
  <div class="center-screen">
    <h2>🔥 REST SITE</h2>
    <div class="sub">A pocket of calm in the burning spire. The coals are kind here.</div>
    <div class="choice-row">
      <div class="panel choice-card" data-action="rest-heal">
        <span class="cglyph">😴</span><h3>Rest</h3>
        <p>Heal <b>${state.restHealAmount} HP</b> (now ${run.hp}/${run.maxHp}).</p></div>
      <div class="panel choice-card" data-action="rest-upgrade">
        <span class="cglyph">⚒️</span><h3>Forge</h3>
        <p>Upgrade a card in your deck — stronger numbers, same cost.</p></div>
    </div>
  </div>`;
}

export function renderShop(state) {
  paintBackdrop('rest');
  const { run, shop } = state;
  const items = shop.cards.map((item, i) => `
    <div class="shop-item ${item.sold ? 'sold' : ''}">
      ${cardHtml({ id: item.id, upgraded: false }, { mini: true, attrs: item.sold ? '' : `data-action="buy-card" data-index="${i}"` })}
      <div class="price-tag ${run.gold < item.price ? 'cant' : ''}">🪙 ${item.price}</div>
    </div>`).join('');
  const relic = shop.relic ? `
    <div class="shop-item ${shop.relic.sold ? 'sold' : ''}">
      <div class="panel choice-card" style="width:190px;height:210px;padding:16px 12px"
        ${shop.relic.sold ? '' : 'data-action="buy-relic"'}>
        <span class="cglyph" style="font-size:44px">${shop.relic.glyph}</span>
        <h3 style="font-size:18px">${esc(shop.relic.name)}</h3><p style="font-size:13.5px">${esc(shop.relic.text)}</p>
      </div>
      <div class="price-tag ${run.gold < shop.relic.price ? 'cant' : ''}">🪙 ${shop.relic.price}</div>
    </div>` : '';
  $screen().innerHTML = `${topbarHtml(state)}
  <div class="center-screen" style="justify-content:flex-start;padding-top:76px;gap:12px">
    <h2 style="font-size:36px">🛒 THE EMBER MERCHANT</h2>
    <div class="sub">"Gold for goods, climber. No refunds, no questions." &nbsp;·&nbsp; You carry <b>🪙 ${run.gold}</b></div>
    <div class="shop-grid">${items}${relic}</div>
    <div class="choice-row">
      <button class="btn ghost" data-action="buy-removal" ${shop.removalUsed || run.gold < shop.removalPrice ? 'disabled' : ''}>
        ✂️ Remove a card — 🪙 ${shop.removalPrice}</button>
      <button class="btn ghost" data-action="buy-heal" ${shop.healUsed || run.gold < shop.healPrice || run.hp >= run.maxHp ? 'disabled' : ''}>
        🍖 Feast +${shop.healAmount} HP — 🪙 ${shop.healPrice}</button>
      <button class="btn" data-action="leave-shop">Leave 🚪</button>
    </div>
  </div>`;
}

export function renderEvent(state) {
  paintBackdrop('spire');
  const ev = state.event;
  const choices = ev.choices.map((choice, i) => `
    <button class="event-choice" data-action="event-choice" data-index="${i}">
      ${esc(choice.label)}<span class="hint">${esc(choice.hint)}</span></button>`).join('');
  $screen().innerHTML = `${topbarHtml(state)}
  <div class="center-screen">
    <div class="panel event-box">
      <span class="eglyph">${ev.glyph}</span>
      <h2>${esc(ev.title)}</h2>
      <p class="etext">${state.eventResult ? esc(state.eventResult) : esc(ev.text)}</p>
      ${state.eventResult
        ? '<button class="btn" data-action="event-done">Climb On ⬆️</button>'
        : `<div class="event-choices">${choices}</div>`}
    </div>
  </div>`;
}

export function renderEnd(state) {
  const { run } = state;
  paintBackdrop(run.won ? 'rest' : 'boss');
  $screen().innerHTML = `${topbarHtml(state)}
  <div class="center-screen">
    <div style="font-size:84px">${run.won ? '👑' : '💀'}</div>
    <h2>${run.won ? 'THE SPIRE IS YOURS' : 'THE EMBERS CLAIM YOU'}</h2>
    <div class="sub">${run.won
      ? 'The Ashen Sovereign kneels. Every ember in the spire now answers to you.'
      : `Your climb ends on floor ${Math.min(run.floor + 1, FLOORS + 1)}. The spire keeps your name, for a while.`}</div>
    <div class="end-stats">
      <span><b>${run.combatsWon}</b>combats won</span>
      <span><b>${run.kills}</b>foes slain</span>
      <span><b>${run.deck.length}</b>cards drafted</span>
      <span><b>${run.relics.length}</b>relics</span>
      <span><b>${state.score}</b>score</span>
    </div>
    <button class="btn" data-action="new-run">🔥 Climb Again</button>
  </div>`;
}

export function renderDeckOverlay(state) {
  const cards = state.run.deck.map((instance, i) =>
    cardHtml(instance, { mini: true, attrs: state.deckPick
      ? `data-action="deck-pick" data-index="${i}"` : '' })).join('');
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.id = 'deck-overlay';
  overlay.innerHTML = `<h2>${state.deckPick ? esc(state.deckPickTitle) : `🂠 YOUR DECK (${state.run.deck.length})`}</h2>
    <div class="deck-grid">${cards}</div>
    <button class="btn ghost" data-action="close-deck">${state.deckPick ? 'Cancel' : 'Close'}</button>`;
  $screen().appendChild(overlay);
}

/* ---------------- FX ---------------- */

const FLOATER_STYLE = {
  damage: 'font-size:44px;color:#ffd23e',
  bigDamage: 'font-size:58px;color:#ff7a2e',
  blocked: 'font-size:26px;color:#bfe0ff',
  heal: 'font-size:34px;color:#7ee08a',
  burn: 'font-size:32px;color:#ff9a3e',
  gold: 'font-size:28px;color:#ffd97a',
  info: 'font-size:26px;color:#ffe9c4',
};

export function floater(x, y, text, style = 'damage') {
  const fx = document.getElementById('fx');
  const el = document.createElement('div');
  el.className = 'floater';
  el.style.cssText = `left:${x}px;top:${y}px;${FLOATER_STYLE[style]}`;
  el.textContent = text;
  fx.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

export function fighterCenter(uid) {
  const el = uid === 'player'
    ? document.querySelector('[data-player]')
    : document.querySelector(`[data-enemy="${uid}"]`);
  if (!el) return { x: 640, y: 300 };
  const stage = document.getElementById('stage').getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  const scale = 1280 / stage.width;
  return {
    x: (rect.left - stage.left + rect.width / 2) * scale,
    y: (rect.top - stage.top + 60) * scale,
  };
}

export function flashFighter(uid) {
  const el = uid === 'player'
    ? document.querySelector('[data-player]')
    : document.querySelector(`[data-enemy="${uid}"]`);
  if (!el) return;
  el.classList.add('hit-flash');
  setTimeout(() => el.classList.remove('hit-flash'), 160);
}

export function shakeStage() {
  const stage = document.getElementById('stage');
  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.classList.add('shake');
}
