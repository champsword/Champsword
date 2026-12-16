/* ============================================================
   CHAMPSWORD v0.3.0 — 02 · AUDIO & HAPTICS
   Synthesised SFX (no files), procedural ambient music, vibration
   ============================================================ */

let actx = null;

/* ---------- sampled sounds (real recordings in assets/sounds) ---------- */
const SAMPLE_SOURCES = {
  card: './assets/sounds/play-card.mp3',          // card thrown onto the table
  draw: './assets/sounds/draw-card.mp3',          // card taken from the deck
  'color-red': './assets/sounds/color-red.mp3',   // colour named: red
  'color-blue': './assets/sounds/color-blue.mp3', // colour named: blue
  'color-green': './assets/sounds/color-green.mp3', // colour named: green
  'color-yellow': './assets/sounds/color-yellow.mp3', // colour named: yellow
  skip: './assets/sounds/skip-card.mp3',            // Skip card lands
  reverse: './assets/sounds/reverse-card.mp3'       // Reverse card lands
};

/* recorded samples run at double gain (2 × the old 1.2) so the voice lines
   are clearly audible. Every decoded buffer is peak-normalised first, and a
   compressor after the gain stage catches the peaks so it stays clean. */
const SAMPLE_GAIN = 2.4;
const SAMPLE_PEAK = 0.92;

const samples = {};
let sampleLimiter = null;

function normalizeBuffer(buf) {
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = d[i] < 0 ? -d[i] : d[i];
      if (a > peak) peak = a;
    }
  }
  if (peak > 0.0001) {
    const scale = SAMPLE_PEAK / peak;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] *= scale;
    }
  }
  return buf;
}

function getSampleLimiter(a) {
  if (sampleLimiter) return sampleLimiter;
  sampleLimiter = a.createDynamicsCompressor();
  sampleLimiter.threshold.value = -6;
  sampleLimiter.knee.value = 6;
  sampleLimiter.ratio.value = 14;
  sampleLimiter.attack.value = 0.003;
  sampleLimiter.release.value = 0.12;
  sampleLimiter.connect(a.destination);
  return sampleLimiter;
}

function decodeSample(entry, ctx) {
  if (!entry || entry.buffer || !entry.raw || !ctx) return;
  try {
    ctx.decodeAudioData(entry.raw.slice(0), (buf) => { entry.buffer = normalizeBuffer(buf); }, () => {});
  } catch (e) {}
}

/* fetch the file early (no AudioContext needed); decoding waits for the first
   audio context, which only exists after a user gesture */
function loadSamples() {
  Object.keys(SAMPLE_SOURCES).forEach((name) => {
    if (samples[name]) return;
    const entry = { raw: null, buffer: null, loading: true, failed: false };
    samples[name] = entry;
    fetch(SAMPLE_SOURCES[name])
      .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
      .then((raw) => { entry.raw = raw; entry.loading = false; decodeSample(entry, actx); })
      .catch(() => { entry.loading = false; entry.failed = true; });
  });
}

function playSample(name, opts) {
  const entry = samples[name];
  if (!entry) return false;
  const a = audio();
  if (!a) return false;
  if (!entry.buffer) { decodeSample(entry, a); return false; }
  const o = opts || {};
  try {
    const src = a.createBufferSource();
    src.buffer = entry.buffer;
    if (o.rate) src.playbackRate.value = o.rate;
    const g = a.createGain();
    g.gain.value = (o.vol === undefined ? 0.9 : o.vol) * st.sfxVol * SAMPLE_GAIN;
    src.connect(g);
    g.connect(getSampleLimiter(a));
    src.start(a.currentTime + (o.delay || 0));
    return true;
  } catch (e) {
    return false;
  }
}

/* colour-change / Wild +4: play the recording that matches the named colour;
   fall back to the synth chime when the sample is not available */
function playColorSound(color) {
  if (COLORS.indexOf(color) === -1) { sfx('wild'); return; }
  if (playSample('color-' + color, { vol: 0.92 })) return;
  sfx('wild');
}

function getACtx() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    Object.keys(samples).forEach((k) => decodeSample(samples[k], actx));
    if (actx.state === 'suspended') actx.resume();
    return actx;
  } catch (e) {
    return null;
  }
}

function audio() {
  if (!st.sfx) return null;
  return getACtx();
}

function tone(freq, dur, opts) {
  const a = audio();
  if (!a) return;
  const o = opts || {};
  try {
    const t0 = a.currentTime + (o.delay || 0);
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(24, o.to), t0 + dur);
    const vol = (o.vol === undefined ? 0.1 : o.vol) * st.sfxVol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  } catch (e) {}
}

function noiseBurst(dur, opts) {
  const a = audio();
  if (!a) return;
  const o = opts || {};
  try {
    const t0 = a.currentTime + (o.delay || 0);
    const len = Math.max(1, Math.floor(a.sampleRate * dur));
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.value = o.freq || 1800;
    f.Q.value = o.q || 0.8;
    const g = a.createGain();
    g.gain.setValueAtTime((o.vol === undefined ? 0.08 : o.vol) * st.sfxVol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(a.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  } catch (e) {}
}

function sfx(name) {
  if (!st.sfx) return;
  switch (name) {
    case 'click':
      tone(620, 0.09, { type: 'triangle', vol: 0.085 });
      tone(930, 0.07, { type: 'triangle', vol: 0.045, delay: 0.035 });
      break;
    case 'back':
      tone(430, 0.12, { type: 'triangle', vol: 0.075, to: 290 });
      break;
    case 'card':
      /* the recorded card slap, with the synthesised version as a fallback */
      if (playSample('card', { vol: 0.92 })) break;
      noiseBurst(0.16, { freq: 1500, vol: 0.12 });
      tone(300, 0.12, { type: 'sine', vol: 0.07, to: 180, delay: 0.05 });
      break;
    case 'deal':
      noiseBurst(0.07, { freq: 2600, vol: 0.065 });
      break;
    case 'draw':
      /* the recorded card slide, synth fallback underneath */
      if (playSample('draw', { vol: 0.92 })) break;
      noiseBurst(0.13, { freq: 2300, vol: 0.085 });
      tone(520, 0.09, { type: 'triangle', vol: 0.05, to: 660 });
      break;
    case 'bad':
      tone(150, 0.09, { type: 'square', vol: 0.06 });
      tone(118, 0.13, { type: 'square', vol: 0.055, delay: 0.085 });
      break;
    case 'turn':
      tone(660, 0.12, { type: 'triangle', vol: 0.08 });
      tone(880, 0.16, { type: 'triangle', vol: 0.08, delay: 0.1 });
      break;
    case 'uno':
      tone(784, 0.12, { type: 'square', vol: 0.06 });
      tone(988, 0.12, { type: 'square', vol: 0.06, delay: 0.1 });
      tone(1175, 0.24, { type: 'square', vol: 0.06, delay: 0.2 });
      break;
    case 'win':
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.32, { type: 'triangle', vol: 0.095, delay: i * 0.11 }));
      noiseBurst(0.6, { freq: 5200, vol: 0.035, delay: 0.2 });
      break;
    case 'lose':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, { type: 'sine', vol: 0.09, delay: i * 0.14 }));
      break;
    case 'coin':
      tone(1320, 0.1, { type: 'triangle', vol: 0.085 });
      tone(1760, 0.18, { type: 'triangle', vol: 0.075, delay: 0.07 });
      break;
    case 'bonus':
      [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.24, { type: 'triangle', vol: 0.085, delay: i * 0.09 }));
      break;
    case 'pause':
      tone(520, 0.14, { type: 'sine', vol: 0.07, to: 380 });
      break;
    case 'resume':
      tone(440, 0.12, { type: 'sine', vol: 0.07, to: 660 });
      break;
    case 'swap':
      noiseBurst(0.09, { freq: 3000, vol: 0.055 });
      tone(700, 0.08, { type: 'triangle', vol: 0.045 });
      break;
    case 'skip':
      /* recorded Skip hit, synth fallback underneath */
      if (playSample('skip', { vol: 0.92 })) break;
      tone(560, 0.16, { type: 'triangle', vol: 0.08, to: 260 });
      noiseBurst(0.18, { freq: 850, vol: 0.1 });
      break;
    case 'revx':
      /* recorded Reverse hit, synth fallback underneath */
      if (playSample('reverse', { vol: 0.92 })) break;
      tone(330, 0.2, { type: 'triangle', vol: 0.075, to: 700 });
      tone(700, 0.22, { type: 'triangle', vol: 0.06, delay: 0.16, to: 480 });
      break;
    case 'wild':
      tone(880, 0.14, { type: 'triangle', vol: 0.08 });
      tone(1175, 0.2, { type: 'triangle', vol: 0.075, delay: 0.08 });
      noiseBurst(0.28, { freq: 4200, vol: 0.035, delay: 0.02 });
      break;
    case 'penalty':
      tone(520, 0.11, { type: 'triangle', vol: 0.08, to: 300 });
      noiseBurst(0.14, { freq: 1700, vol: 0.075, delay: 0.05 });
      tone(300, 0.16, { type: 'triangle', vol: 0.06, to: 190, delay: 0.13 });
      break;
    case 'busted':
      /* challenge won: a rising three-note sting */
      [440, 587, 880].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.085, delay: i * 0.09 }));
      noiseBurst(0.22, { freq: 3600, vol: 0.04, delay: 0.16 });
      break;
    case 'dud':
      /* challenge lost: two dull thuds */
      tone(300, 0.14, { type: 'square', vol: 0.055, to: 200 });
      tone(170, 0.24, { type: 'square', vol: 0.06, delay: 0.13, to: 110 });
      break;
  }
}

function beep(f, t, d) {
  tone(f, d || 0.12, { type: t || 'sine', vol: 0.09 });
}

/* ---------- haptics ---------- */
function haptic(pattern) {
  if (!st.haptics) return;
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch (e) {}
}

/* ---------- ambient music: slow felt-lounge pad, generated live ---------- */
/* Four-bar loop: Cmaj7 → Am7 → Fmaj7 → G6, each held ~4.8 s, with quiet
   high sparkles drawn from the chord. No audio files, no licensing. */
const MUSIC_CHORDS = [
  { bass: 130.81, notes: [261.63, 329.63, 392.00, 493.88] },
  { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00] },
  { bass: 87.31,  notes: [174.61, 220.00, 261.63, 329.63] },
  { bass: 98.00,  notes: [196.00, 246.94, 293.66, 329.63] }
];
const MUSIC_STEP = 4.8;

const music = {
  on: false,
  master: null,
  timer: null,
  nextTime: 0,
  idx: 0
};

function musicGainTarget() {
  return st.musicVol * 0.42;
}

function schedulePad(t, chord, dur) {
  const a = getACtx();
  if (!a || !music.master) return;
  chord.notes.forEach((f, i) => {
    const osc = a.createOscillator();
    const detune = (i % 2 ? 6 : -6);
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.value = f;
    osc.detune.value = detune;
    const g = a.createGain();
    const peak = (i === 0 ? 0.10 : 0.07);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 1.6);
    g.gain.setValueAtTime(peak, t + dur - 1.8);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    lp.Q.value = 0.4;
    osc.connect(g);
    g.connect(lp);
    lp.connect(music.master);
    osc.start(t);
    osc.stop(t + dur + 0.1);
  });
  // soft bass
  const bass = a.createOscillator();
  const bg = a.createGain();
  bass.type = 'sine';
  bass.frequency.value = chord.bass;
  bg.gain.setValueAtTime(0.0001, t);
  bg.gain.linearRampToValueAtTime(0.14, t + 1.2);
  bg.gain.setValueAtTime(0.14, t + dur - 1.6);
  bg.gain.linearRampToValueAtTime(0.0001, t + dur);
  bass.connect(bg);
  bg.connect(music.master);
  bass.start(t);
  bass.stop(t + dur + 0.1);
}

function scheduleSparkle(t, freq) {
  const a = getACtx();
  if (!a || !music.master) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.035, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
  osc.connect(g);
  g.connect(music.master);
  osc.start(t);
  osc.stop(t + 1.2);
}

function scheduleMusic() {
  const a = getACtx();
  if (!a || !music.on) return;
  while (music.nextTime < a.currentTime + 1.2) {
    const chord = MUSIC_CHORDS[music.idx % MUSIC_CHORDS.length];
    schedulePad(music.nextTime, chord, MUSIC_STEP + 0.6);
    const t0 = music.nextTime;
    // three gentle sparkles per chord
    for (let i = 0; i < 3; i++) {
      const f = chord.notes[(i + music.idx) % chord.notes.length] * 2;
      scheduleSparkle(t0 + 0.9 + i * 1.35 + (i % 2 ? 0.22 : 0), f);
    }
    music.idx++;
    music.nextTime += MUSIC_STEP;
  }
}

function startMusic() {
  if (music.on) return;
  const a = getACtx();
  if (!a) return;
  music.on = true;
  if (!music.master) {
    music.master = a.createGain();
    music.master.gain.value = 0.0001;
    music.master.connect(a.destination);
  }
  music.master.gain.cancelScheduledValues(a.currentTime);
  music.master.gain.setTargetAtTime(musicGainTarget(), a.currentTime, 0.9);
  music.nextTime = a.currentTime + 0.15;
  music.idx = 0;
  scheduleMusic();
  music.timer = setInterval(scheduleMusic, 300);
}

function stopMusic() {
  if (!music.on) return;
  music.on = false;
  clearInterval(music.timer);
  music.timer = null;
  const a = getACtx();
  if (a && music.master) {
    music.master.gain.cancelScheduledValues(a.currentTime);
    music.master.gain.setTargetAtTime(0.0001, a.currentTime, 0.35);
  }
}

function setMusicVolume() {
  const a = getACtx();
  if (!a || !music.master || !music.on) return;
  music.master.gain.setTargetAtTime(musicGainTarget(), a.currentTime, 0.12);
}

function syncMusic() {
  if (st.musicOn) startMusic();
  else stopMusic();
}
