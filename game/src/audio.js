// Sound, synthesised live with WebAudio: no audio files, no network.
// Every effect is a few oscillators and a noise burst shaped by an envelope.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', gain = 0.15, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.12, freq = 1200, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const length = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw() { noise(0.08, { gain: 0.05, freq: 2400 }); },
  play() { tone(520, 0.09, { type: 'triangle', gain: 0.1, slide: 240 }); noise(0.06, { gain: 0.06, freq: 1800 }); },
  hit(big = false) {
    noise(0.16, { gain: big ? 0.22 : 0.14, freq: 700 });
    tone(big ? 110 : 150, 0.18, { type: 'sawtooth', gain: 0.12, slide: -70 });
  },
  block() { tone(300, 0.1, { type: 'square', gain: 0.05 }); tone(450, 0.12, { type: 'square', gain: 0.04, delay: 0.03 }); },
  hurt() { tone(200, 0.22, { type: 'sawtooth', gain: 0.14, slide: -110 }); },
  burn() { noise(0.3, { gain: 0.1, freq: 900 }); tone(90, 0.3, { gain: 0.08, slide: 60 }); },
  kill() { tone(660, 0.14, { type: 'triangle', gain: 0.12 }); tone(880, 0.2, { type: 'triangle', gain: 0.12, delay: 0.09 }); noise(0.25, { gain: 0.1, freq: 500 }); },
  heal() { tone(523, 0.16, { gain: 0.09 }); tone(784, 0.22, { gain: 0.09, delay: 0.1 }); },
  gold() { tone(1320, 0.08, { type: 'triangle', gain: 0.08 }); tone(1760, 0.14, { type: 'triangle', gain: 0.07, delay: 0.06 }); },
  turn() { tone(392, 0.1, { type: 'triangle', gain: 0.07 }); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.13, delay: i * 0.13 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, { type: 'sawtooth', gain: 0.08, delay: i * 0.18 })); },
  click() { tone(700, 0.05, { type: 'triangle', gain: 0.06 }); },
};
