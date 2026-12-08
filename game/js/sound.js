// Emberfield: every sound is synthesized with WebAudio — no audio files.
// Whistle, kick thump, crowd cheer and goal horn, all built from
// oscillators and filtered noise, so the game loads nothing over the network.

let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;

function ensure() {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 1.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a user gesture so the browser lets audio start. */
export function unlockAudio() {
  ensure();
}

export function setMuted(m) {
  muted = m;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensure();
  if (!c || muted) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, filterFreq, swell) {
  const c = ensure();
  if (!c || muted || !noiseBuf) return;
  const t0 = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const gain = c.createGain();
  if (swell) {
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.4);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  } else {
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  }
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** A short low thump when a foot meets the ball. */
export function playKick() {
  tone(150, 0.09, 'sine', 0.7, 55);
  noise(0.05, 0.25, 900, false);
}

/** The referee's whistle. `long` is the full-time blast. */
export function playWhistle(long) {
  const c = ensure();
  if (!c || muted) return;
  // Two blasts: a short peep, then a longer one.
  tone(2150, 0.22, 'square', 0.16);
  window.setTimeout(() => tone(2150, long ? 0.9 : 0.45, 'square', 0.16), 260);
}

/** The crowd rises when a goal goes in. */
export function playCheer() {
  noise(1.8, 0.5, 1100, true);
  noise(1.8, 0.3, 2400, true);
}

/** A low horn for a goal. */
export function playHorn() {
  tone(196, 0.9, 'sawtooth', 0.22);
  tone(247, 0.9, 'sawtooth', 0.18);
  tone(294, 0.9, 'sawtooth', 0.14);
}
