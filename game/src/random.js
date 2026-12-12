// Seeded randomness: one stream per run, so a seed always deals the same spire,
// the same hands and the same rewards. Screenshot scenes pin a seed and stage
// real game states from it.

/** mulberry32: tiny, fast, good enough for shuffling decks and rolling intents. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Integer in [lo, hi], inclusive. */
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    /** Float in [lo, hi). */
    range(lo, hi) { return lo + next() * (hi - lo); },
    chance(p) { return next() < p; },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    /** Fisher-Yates, in place, returns the list. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    },
    /** Weighted pick from [{item, weight}]. */
    weighted(entries) {
      let total = 0;
      for (const e of entries) total += e.weight;
      let roll = next() * total;
      for (const e of entries) { roll -= e.weight; if (roll <= 0) return e.item; }
      return entries[entries.length - 1].item;
    },
  };
}

/** A fresh seed from the clock, for ordinary runs. */
export function freshSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
