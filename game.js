const COLORS = ['red', 'blue', 'green', 'yellow'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
const CHATS = ['Hi!', 'Nice move!', 'Watch out! 🔥', 'UNO time!', 'Good luck!', 'Haha! 😄'];

const PLAYER_NAMES = ['You', 'brooooo. 02', 'Nathalia', 'BuBu'];
const COLOR_NAMES = { red: 'RED', blue: 'BLUE', green: 'GREEN', yellow: 'YELLOW' };
const COLOR_HEX = { red: '#ff5a4d', blue: '#3f95f2', green: '#3fd06a', yellow: '#ffd733' };
const TURN_SECONDS = 20;
const SAVE_KEY = 'champsword.save.v2';

const st = {
  sfx: true,
  reduceMotion: false,
  coins: 2450,
  trophies: 15684,
  mode: 'classic',
  deck: new Array(0),
  discard: new Array(0),
  hands: [new Array(0), new Array(0), new Array(0), new Array(0)],
  turn: 0,
  color: 'red',
  val: 'A',
  over: false,
  sec: 179,
  timerId: null,
  chatIdx: 0,
  paused: false,
  pending: false,
  round: 0,
  timeUp: false,
  dailyDate: '',
  dailyStreak: 0,
  stats: { games: 0, wins: 0, streak: 0, bestStreak: 0, discards: 0 }
};

/* ---------- persistence ---------- */
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch (e) { return {}; }
}

function writeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: st.coins,
      trophies: st.trophies,
      sfx: st.sfx,
      reduceMotion: st.reduceMotion,
      dailyDate: st.dailyDate,
      dailyStreak: st.dailyStreak,
      stats: st.stats
    }));
  } catch (e) {}
}

function applySave() {
  const s = loadSave();
  if (typeof s.coins === 'number') st.coins = s.coins;
  if (typeof s.trophies === 'number') st.trophies = s.trophies;
  if (typeof s.sfx === 'boolean') st.sfx = s.sfx;
  if (typeof s.reduceMotion === 'boolean') st.reduceMotion = s.reduceMotion;
  if (typeof s.dailyDate === 'string') st.dailyDate = s.dailyDate;
  if (typeof s.dailyStreak === 'number') st.dailyStreak = s.dailyStreak;
  if (s.stats && typeof s.stats === 'object') {
    st.stats = Object.assign({ games: 0, wins: 0, streak: 0, bestStreak: 0, discards: 0 }, s.stats);
  }
  document.documentElement.classList.toggle('reduce-motion', st.reduceMotion);
}

function dateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function todayKey() { return dateKey(new Date()); }

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dateKey(d);
}

/* reduced motion: clamp every Web Animation unless the caller opts out */
const nativeAnimate = Element.prototype.animate;
Element.prototype.animate = function (frames, opts) {
  if (st.reduceMotion && opts && typeof opts === 'object' && !opts.ignoreMotion) {
    const o = Object.assign({}, opts);
    if (o.duration) o.duration = Math.min(o.duration, 40);
    o.delay = 0;
    opts = o;
  }
  return nativeAnimate.call(this, frames, opts);
};

/* ---------- fixed-aspect stage scaling (1440 x 720 design canvas) ---------- */
const STAGE_W = 1440;
const STAGE_H = 664;

function fitStage() {
  const w = window.innerWidth || STAGE_W;
  const h = window.innerHeight || STAGE_H;
  const scale = Math.min(w / STAGE_W, h / STAGE_H);
  document.documentElement.style.setProperty('--scale', scale.toFixed(4));
}

fitStage();
window.addEventListener('resize', fitStage);
window.addEventListener('orientationchange', () => setTimeout(fitStage, 120));
if (window.visualViewport) window.visualViewport.addEventListener('resize', fitStage);

/* ---------- audio: a tiny synth so every action has its own voice ---------- */
let actx = null;

function audio() {
  if (!st.sfx) return null;
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  } catch (e) {
    return null;
  }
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
    const vol = o.vol === undefined ? 0.1 : o.vol;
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
    g.gain.setValueAtTime(o.vol === undefined ? 0.08 : o.vol, t0);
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
      noiseBurst(0.16, { freq: 1500, vol: 0.12 });
      tone(300, 0.12, { type: 'sine', vol: 0.07, to: 180, delay: 0.05 });
      break;
    case 'deal':
      noiseBurst(0.07, { freq: 2600, vol: 0.065 });
      break;
    case 'draw':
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
  }
}

function beep(f, t, d) {
  tone(f, d || 0.12, { type: t || 'sine', vol: 0.09 });
}

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function getHand(pl) {
  return st.hands.slice(pl, pl + 1).pop();
}

let p = 0;
let splashTo = 0;
const iv = setInterval(() => {
  p += 25;
  const fill = document.getElementById('bar-fill');
  const txt = document.getElementById('bar-txt');
  if (fill) fill.style.width = Math.min(p, 100) + '%';
  if (txt) txt.textContent = 'Shuffling 76 Letter Cards... ' + Math.min(p, 100) + '%';
  if (p >= 100) {
    clearInterval(iv);
    splashTo = setTimeout(gotoLobby, 260);
  }
}, 180);

function sayBubble(msg) {
  const b = document.getElementById('speech');
  if (!b) return;
  b.textContent = msg;
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = 'popBubble 0.25s ease-out';
}

let modalChoice = null;

function modal(t, h, opts) {
  document.getElementById('m-title').textContent = t;
  document.getElementById('m-body').innerHTML = h;
  const ok = document.getElementById('m-ok');
  const no = document.getElementById('m-no');
  if (opts && opts.onYes) {
    ok.textContent = opts.yes || 'YES';
    no.textContent = opts.no || 'NO';
    no.classList.remove('hidden');
    modalChoice = opts;
  } else {
    ok.textContent = (opts && opts.ok) || 'GOT IT';
    no.classList.add('hidden');
    modalChoice = null;
  }
  document.getElementById('modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
  document.getElementById('m-no').classList.add('hidden');
}

/* ---------- lobby: entry motion + live numbers ---------- */
function gotoLobby() {
  closeModal();
  show('lobby-screen');
  enterLobby();
}

function enterLobby() {
  refreshLobby();
  const ls = document.getElementById('lobby-screen');
  if (!ls) return;
  document.querySelectorAll('.m-card').forEach((c, i) => c.style.setProperty('--i', i));
  ls.classList.remove('enter');
  void ls.offsetWidth;
  ls.classList.add('enter');
}

function updateStreakHud() {
  const el = document.getElementById('hud-streak');
  if (!el) return;
  const s = st.stats.streak;
  el.hidden = s < 2;
  if (s >= 2) el.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2c4 4 7 7 7 12a7 7 0 0 1-14 0c0-2.4 1-4.2 2.4-5.4.4 2.4 1.2 3.6 2.4 3.6 1.8 0 2.5-2.4 2.2-10.2z" fill="#fff"/></svg><b>' + s + '</b> WIN STREAK';
}

function refreshLobby() {
  const coinsEl = document.getElementById('coins');
  const troEl = document.getElementById('trophies');
  if (coinsEl) coinsEl.textContent = st.coins.toLocaleString();
  if (troEl) troEl.textContent = st.trophies.toLocaleString();
  const level = Math.max(1, Math.floor(st.trophies / 800));
  const pct = Math.min(100, Math.round(((st.trophies % 800) / 800) * 100));
  const lvl = document.getElementById('lvl-txt');
  if (lvl) lvl.textContent = 'Pass Lv.' + level;
  const fill = document.getElementById('pc-xp-fill');
  if (fill) fill.style.width = Math.max(4, pct) + '%';
  const claimed = st.dailyDate === todayKey();
  const db = document.getElementById('day-btn');
  if (db) db.classList.toggle('claimed', claimed);
  const dl = document.getElementById('day-lbl');
  if (dl) dl.textContent = claimed ? 'CLAIMED TODAY' : 'DAILY BONUS';
  updateStreakHud();
}

function popEl(el) {
  if (!el) return;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

function syncSfxUI() {
  const lbl = document.getElementById('sfx-lbl');
  const btn = document.getElementById('sfx-btn');
  if (lbl) lbl.textContent = st.sfx ? 'SFX ON' : 'SFX OFF';
  if (btn) btn.classList.toggle('off', !st.sfx);
  document.querySelectorAll('.set-row[data-key="sfx"]').forEach(r => r.classList.toggle('on', st.sfx));
}

/* ---------- settings / stats ---------- */
function setRow(key, title, desc) {
  const on = !!st[key];
  return '<button class="set-row' + (on ? ' on' : '') + '" data-key="' + key + '" type="button">'
    + '<span><b>' + title + '</b><small>' + desc + '</small></span>'
    + '<i class="sw"></i></button>';
}

function openSettings() {
  sfx('click');
  modal('Settings',
    '<div class="set-list">'
    + setRow('sfx', 'Sound effects', 'Card flicks, chimes and win fanfares')
    + setRow('reduceMotion', 'Reduced motion', 'Shortens animations across the game')
    + '</div>'
    + '<button class="set-row danger" id="set-reset" type="button">RESET PROGRESS</button>',
    { ok: 'DONE' });
  document.querySelectorAll('.set-row[data-key]').forEach(row => {
    row.onclick = () => {
      const k = row.getAttribute('data-key');
      st[k] = !st[k];
      row.classList.toggle('on', st[k]);
      if (k === 'sfx') { syncSfxUI(); }
      if (k === 'reduceMotion') document.documentElement.classList.toggle('reduce-motion', st.reduceMotion);
      writeSave();
      sfx('click');
    };
  });
  const reset = document.getElementById('set-reset');
  if (reset) reset.onclick = () => {
    sfx('click');
    modal('Reset progress?', '<p>This clears your coins, trophies, streak and stats. It cannot be undone.</p>', {
      yes: 'RESET', no: 'KEEP',
      onYes: () => {
        st.coins = 2450;
        st.trophies = 15684;
        st.dailyDate = '';
        st.dailyStreak = 0;
        st.stats = { games: 0, wins: 0, streak: 0, bestStreak: 0, discards: 0 };
        writeSave();
        refreshLobby();
        modal('Progress reset', '<p>Fresh start. Your coins, trophies and stats are back to defaults.</p>');
      }
    });
  };
}

function openStats() {
  sfx('click');
  const s = st.stats;
  const rate = s.games ? Math.round((s.wins / s.games) * 100) : 0;
  const cell = (v, label) => '<div class="stat-cell"><b>' + v + '</b><small>' + label + '</small></div>';
  modal('My Stats',
    '<div class="stat-grid">'
    + cell(s.games, 'ROUNDS PLAYED')
    + cell(s.wins, 'ROUNDS WON')
    + cell(rate + '%', 'WIN RATE')
    + cell(s.streak, 'CURRENT STREAK')
    + cell(s.bestStreak, 'BEST STREAK')
    + cell(s.discards, 'CARDS DISCARDED')
    + '</div>',
    { ok: 'CLOSE' });
}

/* ---------- lobby buttons ---------- */
const sfxBtn = document.getElementById('sfx-btn');
sfxBtn.onclick = () => {
  st.sfx = !st.sfx;
  syncSfxUI();
  writeSave();
  sfx('click');
};

document.getElementById('set-btn').onclick = openSettings;
document.getElementById('stats-btn').onclick = openStats;

document.querySelectorAll('.m-card').forEach(c => {
  c.onclick = () => {
    sfx('click');
    start(c.getAttribute('data-mode') || 'classic');
  };
});

document.getElementById('qck-btn').onclick = () => {
  sfx('click');
  start('classic');
};

document.getElementById('how-btn').onclick = () => {
  sfx('click');
  modal('How to Play',
    '<div class="help-legend" aria-hidden="true">'
    + '<span class="c-red">A</span><span class="c-blue">E</span><span class="c-green">G</span><span class="c-yellow">I</span>'
    + '</div>'
    + '<ul class="m-list">'
    + '<li><b>76-card deck:</b> red, blue, green and yellow. Letters A–I (two of each) plus one same-colour <b>Discard All</b> card.</li>'
    + '<li>Match the top card by <b>colour</b> or by <b>letter</b>.</li>'
    + '<li><b>Discard All</b> clears every card of that colour from your hand.</li>'
    + '<li>You may draw at any time, even when you hold a playable card. A drawn card that fits can be played at once.</li>'
    + '<li>You get <b>' + TURN_SECONDS + ' seconds</b> per turn — if the ring around your avatar runs out, a card is drawn for you.</li>'
    + '</ul>',
    { ok: 'LET\'S PLAY' });
};

document.getElementById('day-btn').onclick = () => {
  if (st.dailyDate === todayKey()) {
    sfx('back');
    modal('Already claimed', '<p>Your next daily bonus unlocks tomorrow. Come back and keep the streak alive.</p>');
    return;
  }
  st.dailyStreak = st.dailyDate === yesterdayKey() ? st.dailyStreak + 1 : 1;
  const reward = 250 + Math.min(4, st.dailyStreak - 1) * 50;
  st.coins += reward;
  st.dailyDate = todayKey();
  writeSave();
  refreshLobby();
  popEl(document.querySelector('.pill.gold'));
  sfx('bonus');
  const streakLine = st.dailyStreak > 1
    ? '<p><b>' + st.dailyStreak + '-day streak</b> · keep it going tomorrow for a bigger reward.</p>'
    : '<p>Come back tomorrow to build a streak and grow the reward.</p>';
  modal('Daily Bonus Claimed',
    '<p>You received <b>+' + reward + ' coins</b>.</p>' + streakLine);
};

document.getElementById('back-btn').onclick = openPause;

document.getElementById('m-ok').onclick = () => {
  const c = modalChoice;
  modalChoice = null;
  closeModal();
  sfx('click');
  if (c && c.onYes) c.onYes();
};

document.getElementById('m-no').onclick = () => {
  const c = modalChoice;
  modalChoice = null;
  closeModal();
  sfx('back');
  if (c && c.onNo) c.onNo();
};

document.getElementById('uno-btn').onclick = () => {
  sfx('uno');
  sayBubble('UNO! 🔥');
  noteMove('You shouted UNO!', '#ff6a4d');
};

document.getElementById('chat-btn').onclick = () => {
  sfx('click');
  st.chatIdx = (st.chatIdx + 1) % CHATS.length;
  sayBubble(CHATS.slice(st.chatIdx, st.chatIdx + 1).pop());
};

document.getElementById('sort-btn').onclick = sortHand;

function startTimer() {
  clearInterval(st.timerId);
  st.sec = 179;
  const update = () => {
    const m = String(Math.floor(st.sec / 60)).padStart(2, '0');
    const s = String(st.sec % 60).padStart(2, '0');
    document.getElementById('timer').textContent = m + ':' + s;
    const pill = document.querySelector('.timer-pill');
    if (pill) pill.classList.toggle('warn', st.sec <= 30);
    if (st.sec > 0 && !st.over && !st.paused) st.sec--;
    if (st.sec <= 0 && !st.over && !st.paused && !st.timeUp) timeUp();
  };
  update();
  st.timerId = setInterval(update, 1000);
}

function timeUp() {
  if (st.over) return;
  st.over = true;
  st.timeUp = true;
  clearInterval(st.timerId);
  clearAiTimers();
  cancelTurnTimer();
  let w = 0;
  for (let i = 1; i < 4; i++) {
    if (getHand(i).length < getHand(w).length) w = i;
  }
  victoryPulse(w);
  setTimeout(() => showResult(w), 1000);
}

/* ---------- per-turn countdown ring ---------- */
let turnTimer = null;

function cancelTurnTimer() {
  if (!turnTimer) return;
  clearTimeout(turnTimer.to);
  clearTimeout(turnTimer.low);
  if (turnTimer.anim) {
    try { turnTimer.anim.cancel(); } catch (e) {}
  }
  if (turnTimer.ring && turnTimer.ring.parentNode) turnTimer.ring.remove();
  turnTimer = null;
}

function startTurnTimer(pl, dur, onEnd) {
  cancelTurnTimer();
  const face = seatFace(pl);
  const ns = 'http://www.w3.org/2000/svg';
  if (!face) {
    turnTimer = { pl: pl, dur: dur, onEnd: onEnd, anim: null, ring: null, to: 0, low: 0, pausedAt: 0 };
    turnTimer.to = setTimeout(() => { if (!st.paused && turnTimer && turnTimer.onEnd) turnTimer.onEnd(); }, dur);
    return;
  }
  const ring = document.createElementNS(ns, 'svg');
  ring.setAttribute('class', 'turn-ring');
  ring.setAttribute('viewBox', '0 0 100 100');
  ring.setAttribute('aria-hidden', 'true');
  const bg = document.createElementNS(ns, 'circle');
  bg.setAttribute('class', 'tr-bg');
  bg.setAttribute('cx', '50');
  bg.setAttribute('cy', '50');
  bg.setAttribute('r', '47');
  const fg = document.createElementNS(ns, 'circle');
  fg.setAttribute('class', 'tr-fg');
  fg.setAttribute('cx', '50');
  fg.setAttribute('cy', '50');
  fg.setAttribute('r', '47');
  const C = 2 * Math.PI * 47;
  fg.style.strokeDasharray = C.toFixed(2);
  fg.style.strokeDashoffset = '0';
  ring.appendChild(bg);
  ring.appendChild(fg);
  face.appendChild(ring);
  const anim = fg.animate(
    [{ strokeDashoffset: 0 }, { strokeDashoffset: C }],
    { duration: dur, easing: 'linear', fill: 'forwards', ignoreMotion: true }
  );
  turnTimer = { pl: pl, dur: dur, ring: ring, anim: anim, onEnd: onEnd, pausedAt: 0, to: 0, low: 0 };
  if (dur > 6500) {
    turnTimer.low = setTimeout(() => {
      if (turnTimer && turnTimer.ring) turnTimer.ring.classList.add('low');
    }, dur - 6000);
  }
  turnTimer.to = setTimeout(() => {
    if (st.paused) return;
    const t = turnTimer;
    if (t && t.onEnd) t.onEnd();
  }, dur + 20);
}

function pauseTurnTimer() {
  const tt = turnTimer;
  if (!tt) return;
  clearTimeout(tt.to);
  clearTimeout(tt.low);
  if (tt.anim) {
    try {
      tt.anim.pause();
      tt.pausedAt = tt.anim.currentTime || 0;
    } catch (e) {}
  }
}

function resumeTurnTimer() {
  const tt = turnTimer;
  if (!tt) return;
  if (tt.anim) {
    try { tt.anim.play(); } catch (e) {}
  }
  const remain = Math.max(300, tt.dur - (tt.pausedAt || 0));
  if (tt.dur > 6500) {
    if (tt.ring) tt.ring.classList.remove('low');
    if (remain <= 6000) {
      if (tt.ring) tt.ring.classList.add('low');
    } else {
      tt.low = setTimeout(() => {
        if (turnTimer === tt && tt.ring) tt.ring.classList.add('low');
      }, remain - 6000);
    }
  }
  tt.to = setTimeout(() => {
    if (st.paused) return;
    if (tt.onEnd) tt.onEnd();
  }, remain);
}

/* a human who runs out of time draws one card and the turn passes on */
function humanTimeout() {
  if (st.over || st.turn !== 0 || st.paused) return;
  const pop = document.getElementById('draw-pop');
  if (pop && !pop.classList.contains('hidden')) {
    pop.classList.add('hidden');
    document.getElementById('dp-face').innerHTML = '';
    st.pending = false;
  }
  if (st.over || st.turn !== 0) return;
  sfx('bad');
  noteMove('Time up — a card is drawn for you', '#ff8a6a');
  const drawn = drawCard();
  if (!drawn) { next(); return; }
  getHand(0).push(drawn);
  render();
  flyDrawToHand(() => { if (!st.over && st.turn === 0 && !st.paused) next(); });
}

/* ---------- pause ---------- */
function openPause() {
  if (st.over || st.paused) return;
  if (!document.getElementById('game-screen').classList.contains('active')) return;
  st.paused = true;
  pauseTurnTimer();
  clearAiTimers();
  closeModal();
  document.getElementById('pause').classList.remove('hidden');
  sfx('pause');
}

function closePause(resume) {
  document.getElementById('pause').classList.add('hidden');
  st.paused = false;
  if (resume) {
    sfx('resume');
    resumeTurnTimer();
    if (st.turn !== 0 && !st.over) scheduleAi();
  }
}

function quitToLobby() {
  st.paused = false;
  st.over = true;
  clearInterval(st.timerId);
  clearAiTimers();
  cancelTurnTimer();
  hideResult();
  document.getElementById('pause').classList.add('hidden');
  gotoLobby();
}

function build(mode) {
  const d = new Array(0);
  COLORS.forEach(c => {
    LETTERS.forEach(l => {
      d.push({ c, v: l, t: 'num' }, { c, v: l, t: 'num' });
    });
    d.push({ c, v: '🔥', t: 'all' });
    if (mode === 'funpack') d.push({ c, v: '🔥', t: 'all' });
  });
  d.forEach((c, i) => { c.id = i; });
  return d.sort(() => Math.random() - 0.5);
}

function start(mode) {
  clearInterval(iv);
  clearTimeout(splashTo);
  clearAiTimers();
  cancelTurnTimer();
  hideResult();
  document.getElementById('pause').classList.add('hidden');
  st.paused = false;
  st.pending = false;
  modalChoice = null;
  st.mode = mode;
  st.round = (st.round || 0) + 1;
  st.timeUp = false;
  st.deck = build(mode);
  st.hands = [new Array(0), new Array(0), new Array(0), new Array(0)];
  st.turn = 0;
  st.over = false;

  const lbl = {
    classic: 'CLASSIC • 76 CARDS',
    gowild: 'GO WILD • 2× REWARDS',
    funpack: 'FUN PACK • EXTRA DISCARD ALL',
    contest: 'CONTEST • +150 TROPHIES'
  };
  document.getElementById('mode-lbl').textContent = lbl[mode] || 'CLASSIC • 76 CARDS';

  for (let r = 0; r < 7; r++) {
    for (let pl = 0; pl < 4; pl++) {
      getHand(pl).push(st.deck.pop());
    }
  }

  let first = st.deck.pop();
  while (first.t === 'all') {
    st.deck.unshift(first);
    first = st.deck.pop();
  }
  st.discard = [first];
  st.color = first.c;
  st.val = first.v;
  /* remember a full pile so the deck's thickness can track what is left */
  st.deckPeak = st.deck.length;
  st.dealt = false;

  const disc = document.getElementById('discard');
  if (disc) disc.classList.remove('incoming');
  sayBubble('Hi!');
  startTimer();
  show('game-screen');
  spawnMotes();
  updateStreakHud();
  render();
  noteMove('Round ' + st.round + ' — you start', '#ffd447');
  /* the opening card should not bloom the felt, only real colour changes do */
  setTimeout(() => { st.dealt = true; }, 60);
  requestAnimationFrame(() => requestAnimationFrame(dealAnimate));
  setTimeout(() => { if (!st.over && st.turn === 0 && !st.paused) handOff(0); }, 700);
}

function ok(card) {
  return card.c === st.color || card.v === st.val;
}

/* ---------- HUD helpers ---------- */
function noteMove(text, hex) {
  const el = document.getElementById('last-move');
  const txt = document.getElementById('last-move-txt');
  if (!el || !txt) return;
  txt.textContent = text;
  if (hex) el.style.setProperty('--lm', hex);
  el.animate([
    { opacity: 0, translate: '0 -7px' },
    { opacity: 1, translate: '0 0' }
  ], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1)' });
}

function updateColorChip() {
  const chip = document.getElementById('color-chip');
  if (!chip) return;
  const hex = COLOR_HEX[st.color] || '#ffffff';
  chip.style.setProperty('--cc', hex);
  document.getElementById('color-name').textContent = COLOR_NAMES[st.color] || '';
  chip.classList.remove('flash');
  void chip.offsetWidth;
  chip.classList.add('flash');
}

/* ---------- hand layout + FLIP animation ---------- */
function snapshotHand() {
  const map = {};
  document.querySelectorAll('#h-0 .card').forEach(el => {
    if (el.dataset.cid) map[el.dataset.cid] = el.getBoundingClientRect();
  });
  return map;
}

function flipHand(before) {
  if (!before) return;
  const m = stageMetrics();
  document.querySelectorAll('#h-0 .card').forEach(el => {
    const r0 = before[el.dataset.cid];
    if (!r0) return;
    const r1 = el.getBoundingClientRect();
    const dx = (r0.left - r1.left) / m.scale;
    const dy = (r0.top - r1.top) / m.scale;
    if (Math.hypot(dx, dy) < 1.5) return;
    el.animate([
      { translate: dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px', rotate: '0deg', offset: 0 },
      { translate: '0px 0px', rotate: '0deg' }
    ], { duration: 320, easing: 'cubic-bezier(.22,.9,.3,1)' });
  });
}

const COLOR_RANK = { red: 0, blue: 1, green: 2, yellow: 3 };

function cardSortKey(c) {
  if (c.t === 'all') return COLOR_RANK[c.c] * 100 + 99;
  return COLOR_RANK[c.c] * 100 + LETTERS.indexOf(c.v);
}

function sortHand() {
  if (st.over || st.paused) return;
  const hand = getHand(0);
  if (hand.length < 2) return;
  const sorted = hand.slice().sort((a, b) => cardSortKey(a) - cardSortKey(b));
  if (sorted.every((c, i) => c === hand[i])) {
    sfx('back');
    return;
  }
  const before = snapshotHand();
  st.hands.splice(0, 1, sorted);
  render();
  flipHand(before);
  sfx('swap');
  noteMove('Hand sorted by colour', '#9fe8b5');
}

const FLAME = '<svg viewBox="0 0 48 48" aria-hidden="true">'
  + '<path d="M24 4c7 7 12 12.5 12 21a12 12 0 0 1-24 0c0-4.4 1.8-7.3 4-9.4.7 4.1 2 6.2 4 6.2 3 0 4.2-3.4 4-9.8z" fill="#f4580a"/>'
  + '<path d="M24 21c3.4 3.6 5.4 6.6 5.4 9.6a5.4 5.4 0 0 1-10.8 0c0-3 1.6-5.2 2.6-6.6.8 2.4 1.4 3.4 2.2 3.4.9 0 1.6-2 .6-6.4z" fill="#ffc02e"/>'
  + '</svg>';

function mkCard(card, play) {
  const el = document.createElement('div');
  const wild = card.t === 'all';
  const pip = wild ? 'ALL' : card.v;
  el.className = 'card c-' + card.c + (play ? ' play' : '') + (wild ? ' all' : '');
  const face = wild
    ? '<div class="oval"><span class="flame">' + FLAME + '</span></div>'
    : '<div class="oval"><span>' + card.v + '</span></div>';
  el.innerHTML = '<div class="body">' + face + '</div>'
    + '<span class="tl">' + pip + '</span>'
    + '<span class="br">' + pip + '</span>';
  return el;
}

/* ---------- flight animations (deal / play / draw) ---------- */
function stageMetrics() {
  const r = document.getElementById('stage').getBoundingClientRect();
  return { left: r.left, top: r.top, scale: r.width / STAGE_W };
}

function toStage(rect) {
  const m = stageMetrics();
  return {
    x: (rect.left - m.left) / m.scale,
    y: (rect.top - m.top) / m.scale,
    w: rect.width / m.scale,
    h: rect.height / m.scale
  };
}

function flyNode(node, from, to, opts) {
  const layer = document.getElementById('fly-layer');
  if (!layer || !from) return;
  const o = opts || {};
  const el = node.cloneNode(true);
  el.classList.add('flying-card');
  el.style.position = 'absolute';
  el.style.margin = '0';
  el.style.left = '0';
  el.style.top = '0';
  el.style.width = from.w + 'px';
  el.style.height = from.h + 'px';
  el.style.animation = 'none';
  el.style.transform = 'none';
  el.style.zIndex = '5';
  layer.appendChild(el);

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const sx = to.w / from.w;
  const sy = to.h / from.h;
  const arc = o.arc === undefined ? -70 : o.arc;

  const frames = [
    { transform: `translate(${from.x}px, ${from.y}px) rotate(0deg) scale(1)` },
    { transform: `translate(${from.x + dx * 0.55}px, ${from.y + dy * 0.55 + arc}px) rotate(${(o.spin || 12) * 0.6}deg) scale(${(1 + sx) / 2})`, offset: 0.55 },
    { transform: `translate(${to.x}px, ${to.y}px) rotate(${o.spin || 12}deg) scale(${sx}, ${sy})` }
  ];
  const anim = el.animate(frames, {
    duration: o.duration || 420,
    easing: 'cubic-bezier(.34,.9,.4,1)'
  });
  anim.onfinish = () => el.remove();
  setTimeout(() => el.remove(), (o.duration || 420) + 120);
}

/* ============================================================
   THROW V2
   The card is flicked out of the seat at that seat's true angle,
   tumbles out of the felt plane in 3D, drags a smear and a ground
   shadow, then snaps onto the pile with a squash and a dust ring.
   ============================================================ */
const SEAT_POSE = {
  0: { rot: 0, skew: 0 },
  1: { rot: -47, skew: -26 },
  2: { rot: 0, skew: 0 },
  3: { rot: 47, skew: 26 }
};

function seatPose(pl) { return SEAT_POSE[pl] || SEAT_POSE[0]; }

/* dust specks at an arbitrary stage point */
function dustAt(cx, cy, n, scale) {
  const layer = document.getElementById('fly-layer');
  if (!layer) return;
  const k = scale || 1;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('span');
    d.className = 'dust';
    d.style.left = cx + 'px';
    d.style.top = cy + 'px';
    layer.appendChild(d);
    const dx = (i - (n - 1) / 2) * 17 * k + (Math.random() * 14 - 7);
    const dy = -(10 + Math.random() * 16) * k;
    d.animate([
      { transform: 'translate(-50%,-50%) scale(.45)', opacity: 0.78 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${1.5 * k})`, opacity: 0 }
    ], { duration: 460, easing: 'cubic-bezier(.2,.7,.4,1)' });
    setTimeout(() => d.remove(), 520);
  }
}

/* the felt takes the hit: a soft ring blooms under the card */
function impactRing(to) {
  const layer = document.getElementById('fly-layer');
  if (!layer) return;
  const r = document.createElement('span');
  r.className = 'throw-ring';
  r.style.width = to.w + 'px';
  r.style.height = to.w * 0.44 + 'px';
  r.style.left = (to.x + to.w / 2) + 'px';
  r.style.top = (to.y + to.h * 0.62) + 'px';
  layer.appendChild(r);
  const a = r.animate([
    { transform: 'translate(-50%,-50%) scale(.45)', opacity: 0.85 },
    { transform: 'translate(-50%,-50%) scale(1.85)', opacity: 0 }
  ], { duration: 520, easing: 'cubic-bezier(.15,.75,.3,1)' });
  a.onfinish = () => r.remove();
  setTimeout(() => r.remove(), 600);
}

/* one element's full transform: the individual translate/rotate/scale
   properties first, then the transform property, exactly like CSS does */
function cssMatrix(cs) {
  const m = new DOMMatrix();
  const tr = cs.translate;
  if (tr && tr !== 'none') {
    const p = tr.split(' ').map(parseFloat);
    m.translateSelf(p[0] || 0, p[1] || 0, p[2] || 0);
  }
  const ro = cs.rotate;
  if (ro && ro !== 'none') {
    const p = ro.split(' ');
    if (p.length === 1) m.rotateSelf(parseFloat(p[0]));
    else m.rotateSelf(parseFloat(p[0]), parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3]));
  }
  const sc = cs.scale;
  if (sc && sc !== 'none') {
    const p = sc.split(' ').map(parseFloat);
    m.scaleSelf(p[0], p[1] === undefined ? p[0] : p[1], p[2] === undefined ? 1 : p[2]);
  }
  const tf = cs.transform;
  if (tf && tf !== 'none') m.multiplySelf(new DOMMatrix(tf));
  return m;
}

/* a card in a rotated hand has a slanted bounding box, so the card's real
   rendered size comes from its composed matrix and only the centre from the box */
function srcBox(el) {
  if (!el) return null;
  const lm = stageMetrics();
  const r = el.getBoundingClientRect();
  const m = layerMatrix(el);
  const w = el.offsetWidth * Math.hypot(m.a, m.b) / lm.scale;
  const h = el.offsetHeight * Math.hypot(m.c, m.d) / lm.scale;
  return {
    x: (r.left + r.width / 2 - lm.left) / lm.scale - w / 2,
    y: (r.top + r.height / 2 - lm.top) / lm.scale - h / 2,
    w: w,
    h: h
  };
}

function layerMatrix(el) {
  const stop = document.getElementById('fly-layer');
  let m = new DOMMatrix();
  let n = el;
  while (n && n !== stop && n.nodeType === 1) {
    m = cssMatrix(getComputedStyle(n)).multiply(m);
    n = n.parentElement;
  }
  return m;
}

function throwToPile(from, card, seat, onLand) {
  const layer = document.getElementById('fly-layer');
  const disc = document.getElementById('discard');
  const landing = disc && disc.querySelector('.card');
  const done = typeof onLand === 'function' ? onLand : function () {};
  if (!from || !from.w || !landing || !layer) { done(); return; }

  const to = toStage(landing.getBoundingClientRect());
  const pose = seatPose(seat);

  const sx = to.w / from.w;
  const sy = to.h / from.h;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lift = Math.min(150, 58 + Math.abs(dy) * 0.24 + Math.abs(dx) * 0.05);

  /* the pile stays dark until the throw actually arrives */
  disc.classList.add('incoming');

  const cl = landing.cloneNode(true);
  cl.classList.add('flying-card', 'throw-card');
  cl.style.position = 'absolute';
  cl.style.margin = '0';
  cl.style.left = '0';
  cl.style.top = '0';
  cl.style.width = from.w + 'px';
  cl.style.height = from.h + 'px';
  cl.style.animation = 'none';
  cl.style.zIndex = '7';
  layer.appendChild(cl);

  /* one frame list for every flying layer so they stay in lockstep */
  const gx0 = 1 + (sx - 1) * 0.10;
  const gx1 = 1 + (sx - 1) * 0.40;
  const gx2 = 1 + (sx - 1) * 0.90;
  const gy0 = 1 + (sy - 1) * 0.10;
  const gy1 = 1 + (sy - 1) * 0.40;
  const gy2 = 1 + (sy - 1) * 0.90;
  /* the card scales about its own centre, so the flight is driven from the
     two card centres — that lands the scaled card exactly on the pile card */
  const cx0 = from.x + from.w / 2;
  const cy0 = from.y + from.h / 2;
  const cx1 = to.x + to.w / 2;
  const cy1 = to.y + to.h / 2;
  const fx = (k, l, o) => {
    const tx = cx0 + (cx1 - cx0) * k - from.w / 2;
    const ty = cy0 + (cy1 - cy0) * k - l - from.h / 2;
    return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) `
      + `rotate(${o.rot.toFixed(1)}deg) rotateY(${o.yaw.toFixed(1)}deg) `
      + `rotateX(${o.pitch.toFixed(1)}deg) skewX(${o.skew.toFixed(1)}deg) `
      + `scale(${o.sx.toFixed(3)}, ${o.sy.toFixed(3)})`;
  };

  const frames = [
    { offset: 0,    transform: fx(0, 0, { rot: pose.rot, yaw: 0, pitch: 0, skew: pose.skew, sx: 1, sy: 1 }),
      easing: 'cubic-bezier(.38,.02,.7,.34)' },
    { offset: 0.17, transform: fx(0.17, lift * 0.34, { rot: pose.rot * 0.6, yaw: -15, pitch: -24, skew: pose.skew * 0.4, sx: gx0, sy: gy0 }),
      easing: 'cubic-bezier(.2,.72,.4,1)' },
    { offset: 0.52, transform: fx(0.56, lift, { rot: pose.rot * 0.12 - 9, yaw: -31, pitch: -43, skew: pose.skew * 0.1, sx: gx1, sy: gy1 }),
      easing: 'cubic-bezier(.34,.3,.6,1)' },
    { offset: 0.80, transform: fx(0.92, lift * 0.20, { rot: 5, yaw: 11, pitch: -12, skew: 0, sx: gx2, sy: gy2 }),
      easing: 'cubic-bezier(.4,.1,.75,.5)' },
    { offset: 1,    transform: fx(1, 0, { rot: 0, yaw: 0, pitch: 0, skew: 0, sx: sx, sy: sy }) }
  ];

  const dur = 430;
  const anim = cl.animate(frames, { duration: dur, fill: 'forwards' });

  /* motion smear: two lagging copies of the same flight */
  const ghosts = [0, 1].map(i => {
    const g = cl.cloneNode(true);
    g.classList.remove('throw-card');
    g.classList.add('throw-ghost');
    g.style.opacity = '0';
    layer.appendChild(g);
    g.animate(frames, { duration: dur, delay: 34 * (i + 1), fill: 'both' });
    g.animate([
      { opacity: 0, offset: 0 },
      { opacity: i ? 0.10 : 0.20, offset: 0.30 },
      { opacity: 0, offset: 0.94 }
    ], { duration: dur, delay: 34 * (i + 1), fill: 'both' });
    return g;
  });

  /* ground shadow: travels the felt, spreads and fades as the card rises */
  const sh = document.createElement('span');
  sh.className = 'throw-shadow';
  sh.style.width = (from.w * 1.12) + 'px';
  sh.style.height = (from.w * 0.42) + 'px';
  layer.appendChild(sh);
  const sgx = from.x + from.w / 2;
  const sgy = from.y + from.h - from.h * 0.12;
  const sgx2 = to.x + to.w / 2;
  const sgy2 = to.y + to.h - to.h * 0.10;
  sh.animate([
    { transform: `translate(${sgx}px, ${sgy}px) translate(-50%,-50%) scale(.72)`, opacity: 0.5, offset: 0 },
    { transform: `translate(${sgx + (sgx2 - sgx) * 0.11}px, ${sgy + (sgy2 - sgy) * 0.11}px) translate(-50%,-50%) scale(1.05)`, opacity: 0.30, offset: 0.17 },
    { transform: `translate(${sgx + (sgx2 - sgx) * 0.55}px, ${sgy + (sgy2 - sgy) * 0.55}px) translate(-50%,-50%) scale(1.42)`, opacity: 0.16, offset: 0.52 },
    { transform: `translate(${sgx + (sgx2 - sgx) * 0.86}px, ${sgy + (sgy2 - sgy) * 0.86}px) translate(-50%,-50%) scale(1.10)`, opacity: 0.34, offset: 0.80 },
    { transform: `translate(${sgx2}px, ${sgy2}px) translate(-50%,-50%) scale(.9)`, opacity: 0.55, offset: 1 }
  ], { duration: dur, easing: 'linear', fill: 'forwards' });

  let settled = false;
  const settle = () => {
    if (settled) return;
    settled = true;
    cl.remove();
    sh.remove();
    ghosts.forEach(g => g.remove());

    disc.classList.remove('incoming');
    const seated = disc.querySelector('.card');
    if (seated) seated.animate([
      { transform: 'scale(1.10, .92)', offset: 0 },
      { transform: 'scale(.97, 1.035)', offset: 0.48 },
      { transform: 'scale(1.015, .99)', offset: 0.76 },
      { transform: 'scale(1)', offset: 1 }
    ], { duration: 300, easing: 'cubic-bezier(.22,.9,.32,1)' });

    const pileDisc = document.querySelector('.pile-disc');
    if (pileDisc) {
      pileDisc.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
        { duration: 320, easing: 'ease-out' }
      );
    }
    impactRing(to);
    dustAt(to.x + to.w / 2, to.y + to.h * 0.86, 5, 1.15);
    done();
  };

  anim.onfinish = settle;
  setTimeout(settle, dur + 50);
}

/* the played symbol blows up over the table, like the reference */
/* a colour wave rolls out across the felt from the pile */
function feltShock(hex) {
  const felt = document.querySelector('.felt');
  if (!felt) return;
  const s = document.createElement('span');
  s.className = 'felt-shock';
  s.style.setProperty('--shock', hex);
  felt.appendChild(s);
  s.animate([
    { transform: 'translate(-50%, -50%) scale(.14)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(.4)', opacity: 0.9, offset: 0.16 },
    { transform: 'translate(-50%, -50%) scale(1.05)', opacity: 0 }
  ], { duration: 840, easing: 'cubic-bezier(.14,.6,.32,1)' });
  setTimeout(() => s.remove(), 900);
}

/* the rest of that colour peels off the hand and chases the card to the pile */
function blowAway(items, card) {
  const layer = document.getElementById('fly-layer');
  const hex = { red: '#ff4b3c', blue: '#2f8dff', green: '#35d067', yellow: '#ffd21f' }[card.c] || '#ffffff';
  feltShock(hex);
  if (!layer) return;

  const pile = toStage(document.getElementById('discard').getBoundingClientRect());
  const px = pile.x + pile.w / 2;
  const py = pile.y + pile.h / 2;

  items.forEach((it, i) => {
    const b = it.box;
    if (!b || !it.node) return;
    const el = it.node.cloneNode(true);
    el.classList.add('flying-card');
    el.setAttribute('data-blow', '1');
    el.style.position = 'absolute';
    el.style.left = '0';
    el.style.top = '0';
    el.style.margin = '0';
    el.style.transform = 'none';
    el.style.animation = 'none';
    el.style.visibility = 'visible';
    el.style.zIndex = '5';
    el.style.willChange = 'transform, opacity';
    layer.appendChild(el);

    const sx = b.x, sy = b.y;
    const tx = px - b.w / 2, ty = py - b.h / 2;
    const mx = sx + (tx - sx) * 0.5 + (i % 2 ? 60 : -60);
    const my = sy + (ty - sy) * 0.5 - 74;

    const a = el.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(1) rotate(0deg)`, opacity: 1, offset: 0 },
      { transform: `translate(${mx}px, ${my}px) scale(.74) rotate(${i % 2 ? 26 : -26}deg)`, opacity: 1, offset: 0.48 },
      { transform: `translate(${tx}px, ${ty}px) scale(.18) rotate(${i % 2 ? 52 : -52}deg)`, opacity: 0, offset: 1 }
    ], { duration: 470, delay: 60 + i * 70, fill: 'both', easing: 'cubic-bezier(.3,.05,.4,1)' });

    a.onfinish = () => el.remove();
    setTimeout(() => el.remove(), 700 + i * 70);
  });
}

function playFlourish(card) {
  const layer = document.getElementById('fly-layer');
  if (!layer) return;
  const to = toStage(document.getElementById('discard').getBoundingClientRect());
  const el = document.createElement('div');
  el.className = 'flourish c-' + card.c + (card.t === 'all' ? ' all' : '');
  el.style.left = (to.x + to.w / 2) + 'px';
  el.style.top = (to.y + to.h / 2) + 'px';
  el.textContent = card.t === 'all' ? 'ALL' : card.v;
  layer.appendChild(el);
  const a = el.animate([
    { transform: 'translate(-50%,-50%) scale(.35) rotate(-20deg)', opacity: 0, offset: 0 },
    { transform: 'translate(-50%,-50%) scale(1.22) rotate(6deg)', opacity: .74, offset: .40 },
    { transform: 'translate(-50%,-50%) scale(1.04) rotate(3deg)', opacity: .68, offset: .64 },
    { transform: 'translate(-50%,-50%) scale(1.7) rotate(-3deg)', opacity: 0, offset: 1 }
  ], { duration: 700, easing: 'cubic-bezier(.2,.75,.3,1)' });
  a.onfinish = () => el.remove();
  setTimeout(() => el.remove(), 950);
}

function dealAnimate() {
  const deckEl = document.querySelector('.deck-face');
  if (!deckEl) return;
  const deck = toStage(deckEl.getBoundingClientRect());
  const cards = Array.from(document.querySelectorAll('#h-0 .card, .fan > div'));
  cards.forEach((el, i) => {
    const r = toStage(el.getBoundingClientRect());
    el.animate(
      [
        { translate: (deck.x - r.x) + 'px ' + (deck.y - r.y) + 'px', scale: '.5', opacity: 0 },
        { translate: '0 0', scale: '1', opacity: 1 }
      ],
      { duration: 420, delay: i * 34, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' }
    );
  });
}

/* opponent hands: straight rows; only z-order is set here */
function layoutFan(pl, n) {
  const host = document.getElementById('h-' + pl);
  if (!host) return;
  const cards = Array.from(host.children);
  cards.forEach((el, i) => {
    // right row is reversed: the card furthest right must sit on top
    el.style.zIndex = String(10 + (pl === 3 ? cards.length - 1 - i : i));
  });
}

function layoutHand() {
  const h0 = document.getElementById('h-0');
  if (!h0) return;
  const cards = Array.from(h0.children);
  const n = cards.length;
  if (!n) return;
  const pitch = n > 10 ? 46 : n > 8 ? 52 : 62;
  const arcMax = Math.min(7.5, 2.2 + n * 0.45);
  const mid = (n - 1) / 2;
  cards.forEach((el, i) => {
    const d = i - mid;
    const x = d * pitch;
    const y = d * d * 0.62;                       // centre cards ride high, edges dip
    const rot = mid ? (d / mid) * arcMax : 0;
    el.style.transform = 'translateX(' + x.toFixed(1) + 'px) translateY(' + y.toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg)';
    el.style.zIndex = String(10 + i);
  });
}

/* a card you cannot play shrugs it off */
function badTap(el, wrongTurn) {
  sfx('bad');
  el.classList.add('bad');
  setTimeout(() => el.classList.remove('bad'), 240);
  el.animate([
    { translate: '0 0' },
    { translate: '-7px 0', offset: 0.16 },
    { translate: '6px 0', offset: 0.36 },
    { translate: '-4px 0', offset: 0.56 },
    { translate: '3px 0', offset: 0.76 },
    { translate: '0 0' }
  ], { duration: 220, easing: 'ease-out' });
  if (wrongTurn) {
    const pill = document.getElementById('turn-lbl');
    if (pill) {
      pill.animate([
        { transform: 'translateY(0)' },
        { transform: 'translateY(-4px)', offset: 0.3 },
        { transform: 'translateY(0)' },
        { transform: 'translateY(-2px)', offset: 0.75 },
        { transform: 'translateY(0)' }
      ], { duration: 260, easing: 'ease-out' });
    }
  }
}

/* the pile physically thins as cards are taken and swells again on a reshuffle */
function deckDepth() {
  const wrap = document.querySelector('.deck-wrap');
  if (!wrap) return;
  const peak = st.deckPeak || st.deck.length || 1;
  const load = Math.max(0, Math.min(1, st.deck.length / peak));
  wrap.style.setProperty('--dl', (0.30 + 0.70 * load).toFixed(3));
}

/* when the live colour changes the felt takes a bloom of it, so the table
   always reads which colour is on the pile */
function colourWash(col) {
  const el = document.querySelector('.felt-wash');
  if (!el) return;
  const hex = { red: '#ff2418', blue: '#1f7dff', green: '#2ee060', yellow: '#ffd400' }[col] || '#ffffff';
  el.style.setProperty('--wash', hex);

  if (el.__an) el.__an.cancel();
  el.__an = el.animate([
    { opacity: 0, transform: 'scale(.58)' },
    { opacity: 0.62, transform: 'scale(1.04)', offset: 0.42 },
    { opacity: 0.45, transform: 'scale(1)', offset: 1 }
  ], { duration: 720, easing: 'cubic-bezier(.2,.75,.3,1)', fill: 'forwards' });

  /* the pile itself flares in the new colour, which names it unambiguously */
  const glow = document.querySelector('.pile-glow');
  if (glow) {
    if (glow.__an) glow.__an.cancel();
    glow.__an = glow.animate([
      { opacity: 0.22, transform: 'scale(1)' },
      { opacity: 0.9, transform: 'scale(1.55)', offset: 0.3 },
      { opacity: 0.22, transform: 'scale(1)' }
    ], { duration: 780, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }
}

function render() {
  const rc = { red: '#ff5a4d', blue: '#3f95f2', green: '#3fd06a', yellow: '#ffd733' };
  const glow = document.querySelector('.pile-glow');
  if (glow) glow.style.setProperty('--turn', rc[st.color]);

  if (st.shownColor !== st.color) {
    st.shownColor = st.color;
    updateColorChip();
    if (st.dealt) colourWash(st.color);
  }

  const dp = document.getElementById('discard');
  dp.innerHTML = '';
  dp.appendChild(mkCard(st.discard.slice(-1).pop(), false));
  document.getElementById('deck-cnt').textContent = st.deck.length;
  deckDepth();

  Array.of(1, 2, 3).forEach(pl => {
    const hData = getHand(pl);
    document.getElementById('c-' + pl).textContent = hData.length;
    const h = document.getElementById('h-' + pl);
    h.innerHTML = '';
    hData.forEach(() => h.appendChild(document.createElement('div')));
    layoutFan(pl, hData.length);
    const seat = document.getElementById('seat-' + pl);
    if (seat) seat.classList.toggle('turn', st.turn === pl);
  });

  const h0 = document.getElementById('h-0');
  h0.innerHTML = '';
  getHand(0).forEach((c, i) => {
    const can = st.turn === 0 && ok(c);
    const el = mkCard(c, can);
    el.dataset.cid = c.id;
    el.onclick = () => {
      if (st.over || st.pending || st.paused) return;
      if (can) { play(0, i); return; }
      badTap(el, st.turn !== 0);
    };
    h0.appendChild(el);
  });
  layoutHand();
  h0.classList.toggle('locked', st.turn !== 0);
  document.querySelector('.me-corner').classList.toggle('turn', st.turn === 0);

  const lbl = document.getElementById('turn-lbl');
  const key = 'turn-' + st.turn;
  if (lbl.dataset.key !== key) {
    lbl.dataset.key = key;
    lbl.innerHTML = st.turn === 0
      ? 'Your Turn'
      : PLAYER_NAMES[st.turn] + '<span class="dots"><i></i><i></i><i></i></span>';
    lbl.animate([
      { opacity: 0, transform: 'translateY(7px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: 230, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
}

function drawCard() {
  if (!st.deck.length) {
    const top = st.discard.pop();
    st.deck = st.discard.sort(() => Math.random() - 0.5);
    st.discard = [top];
  }
  return st.deck.pop();
}

document.getElementById('draw-btn').onclick = () => {
  if (st.turn !== 0 || st.over || st.pending || st.paused) return;
  sfx('draw');
  noteMove('You drew a card', '#9fe8b5');
  const deckEl = document.querySelector('.deck');
  if (deckEl) {
    deckEl.classList.add('drawing');
    setTimeout(() => deckEl.classList.remove('drawing'), 380);
  }
  const prev = snapshotHand();
  const drawn = drawCard();
  if (!drawn) return;
  getHand(0).push(drawn);
  render();
  flipHand(prev);

  // a drawn card that fits may be thrown immediately — the player decides
  if (ok(drawn)) {
    st.pending = true;
    setTimeout(() => showDrawPop(drawn), 240);
  } else {
    flyDrawToHand(() => next());
  }
};

/* the card that just arrived tips up out of the hand for a beat, so you
   actually register what you drew before it settles */
function peekCard(el) {
  if (!el) return;
  el.animate([
    { rotate: '0deg', translate: '0 0', scale: '1' },
    { rotate: '-7deg', translate: '0 -15px', scale: '1.06', offset: 0.30 },
    { rotate: '-7deg', translate: '0 -15px', scale: '1.06', offset: 0.58 },
    { rotate: '2.5deg', translate: '0 0', scale: '0.985', offset: 0.84 },
    { rotate: '0deg', translate: '0 0', scale: '1' }
  ], { duration: 340, easing: 'cubic-bezier(.22,.9,.3,2)' });
}

/* a dead card is dealt straight into the hand, no prompt */
function flyDrawToHand(done) {
  const last = document.querySelector('#h-0 .card:last-child');
  const deckEl = document.querySelector('.deck-face');
  const layer = document.getElementById('fly-layer');
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    const el = layer && layer.querySelector('.flying-card[data-draw]');
    if (el) { if (el.__shadow) el.__shadow.remove(); el.remove(); }
    puff();
    if (last) {
      last.style.visibility = '';
      peekCard(last);
      /* next() rebuilds the hand, so let the peek finish first; if the player
         plays the card in the meantime the turn has already moved on */
      const turnAt = st.turn;
      setTimeout(() => { if (st.turn === turnAt && !st.over) done(); }, 340);
    } else {
      done();
    }
  };

  if (!last || !deckEl || !layer) { finish(); return; }

  const from = toStage(deckEl.getBoundingClientRect());
  const to = toStage(last.getBoundingClientRect());
  const cw = to.w, ch = to.h;
  const scale0 = Math.max(0.4, Math.min(0.8, from.w / cw));
  const startX = from.x + from.w / 2 - cw / 2;
  const startY = from.y + from.h / 2 - ch / 2;

  last.style.visibility = 'hidden';

  const el = last.cloneNode(true);
  el.setAttribute('data-draw', '1');
  el.classList.add('flying-card');
  el.style.position = 'absolute';
  el.style.left = '0';
  el.style.top = '0';
  el.style.margin = '0';
  el.style.transform = 'none';
  el.style.animation = 'none';
  el.style.visibility = 'visible';
  el.style.zIndex = '6';
  el.style.willChange = 'transform, filter';
  layer.appendChild(el);

  const midX = startX + (to.x - startX) * 0.5;
  const midY = startY + (to.y - startY) * 0.5 - 52;

  const sh = document.createElement('span');
  sh.className = 'fly-shadow';
  sh.style.left = (cw / 2) + 'px';
  sh.style.top = (ch - 18) + 'px';
  layer.appendChild(sh);

  sh.animate([
    { transform: `translate(${startX}px, ${startY + 26}px) scale(${(scale0 * 0.9).toFixed(3)})`, opacity: 0.18 },
    { transform: `translate(${midX}px, ${midY + 74}px) scale(.8)`, opacity: 0.3, offset: 0.52 },
    { transform: `translate(${to.x}px, ${to.y + 16}px) scale(1)`, opacity: 0.34, offset: 1 }
  ], { duration: 520, easing: 'linear' });
  el.__shadow = sh;

  el.animate([
    { transform: `translate(${startX}px, ${startY}px) scale(${scale0.toFixed(3)}) rotate(-3deg)`,
      filter: 'drop-shadow(0 14px 12px rgba(0,0,0,.3))', offset: 0 },
    { transform: `translate(${midX}px, ${midY}px) scale(0.86) rotate(2.5deg)`,
      filter: 'drop-shadow(0 20px 16px rgba(0,0,0,.32))', offset: 0.52,
      easing: 'cubic-bezier(.32,.06,.3,1)' },
    { transform: `translate(${to.x}px, ${to.y + 7}px) scale(1.03) rotate(-0.5deg)`,
      filter: 'drop-shadow(0 10px 12px rgba(0,0,0,.4))', offset: 0.86,
      easing: 'cubic-bezier(.55,0,.85,.5)' },
    { transform: `translate(${to.x}px, ${to.y}px) scale(1) rotate(0deg)`,
      filter: 'drop-shadow(0 10px 12px rgba(0,0,0,.34))', offset: 1 }
  ], { duration: 520, easing: 'linear' });

  // the fall lands once, then the hand card takes over
  el.getAnimations()[0].onfinish = finish;
  setTimeout(finish, 640);
}

/* small dust puff where the card lands */
function puff() {
  const layer = document.getElementById('fly-layer');
  const last = document.querySelector('#h-0 .card:last-child');
  if (!layer || !last) return;
  const r = toStage(last.getBoundingClientRect());
  for (let i = 0; i < 5; i++) {
    const d = document.createElement('span');
    d.className = 'dust';
    d.style.left = (r.x + r.w / 2) + 'px';
    d.style.top = (r.y + r.h - 12) + 'px';
    layer.appendChild(d);
    const dx = (i - 2) * 16 + (Math.random() * 12 - 6);
    d.animate([
      { transform: 'translate(-50%,-50%) scale(.5)', opacity: 0.7 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% - 14px)) scale(1.4)`, opacity: 0 }
    ], { duration: 420, easing: 'ease-out' });
    setTimeout(() => d.remove(), 460);
  }
}

/* a bot pulling a card: a back spins out of the deck and tucks into their
   count badge, so you can see who drew and that the deck is being eaten */
function bumpCount(pl) {
  const b = document.getElementById('c-' + pl);
  if (!b) return;
  b.animate([
    { transform: 'scale(1)', color: 'inherit' },
    { transform: 'scale(1.55)', color: '#ffe27a', offset: 0.34 },
    { transform: 'scale(0.94)', offset: 0.72 },
    { transform: 'scale(1)', color: 'inherit' }
  ], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.4)' });
}

function flyDrawToSeat(pl, done) {
  const layer = document.getElementById('fly-layer');
  const deckEl = document.querySelector('.deck-face');
  const badge = document.getElementById('c-' + pl);
  let fired = false;
  const fin = () => { if (fired) return; fired = true; done && done(); };

  if (!layer || !deckEl || !badge) { fin(); return; }

  const from = toStage(deckEl.getBoundingClientRect());
  const to = toStage(badge.getBoundingClientRect());
  const cw = 88, ch = 137;

  const sx = from.x + from.w / 2 - cw / 2;
  const sy = from.y + from.h / 2 - ch / 2;
  const tx = to.x + to.w / 2 - cw / 2;
  const ty = to.y + to.h / 2 - ch / 2;
  const midX = sx + (tx - sx) * 0.5;
  const midY = sy + (ty - sy) * 0.5 - 68;

  const el = document.createElement('span');
  el.className = 'drawback flying-card';
  el.style.width = cw + 'px';
  el.style.height = ch + 'px';
  el.style.zIndex = '6';
  el.innerHTML = '<i class="deck-mark">C</i>';
  layer.appendChild(el);

  const deck = document.querySelector('.deck');
  if (deck) {
    deck.classList.add('drawing');
    setTimeout(() => deck.classList.remove('drawing'), 380);
  }

  const a = el.animate([
    { transform: `translate(${sx}px, ${sy}px) scale(.78) rotate(-6deg)`, opacity: 1, offset: 0 },
    { transform: `translate(${midX}px, ${midY}px) scale(.72) rotate(9deg)`, opacity: 1, offset: 0.5,
      easing: 'cubic-bezier(.3,.05,.3,1)' },
    { transform: `translate(${tx}px, ${ty}px) scale(.30) rotate(-4deg)`, opacity: 0.95, offset: 1 }
  ], { duration: 430, easing: 'linear' });

  a.onfinish = () => { el.remove(); bumpCount(pl); fin(); };
  setTimeout(() => { el.remove(); fin(); }, 560);
}

/* the drawn card spins out of the deck, then Keep / Play appear under it */
function showDrawPop(card) {
  const pop = document.getElementById('draw-pop');
  const slot = document.getElementById('dp-face');
  const panel = document.getElementById('dp-panel');
  if (!pop || !slot) return;

  slot.innerHTML = '';
  const el = mkCard(card, false);
  el.classList.remove('play');
  el.style.animation = 'none';
  slot.appendChild(el);
  pop.classList.remove('hidden');

  const deck = toStage(document.querySelector('.deck-face').getBoundingClientRect());
  const target = toStage(slot.getBoundingClientRect());
  const dx = (deck.x + deck.w / 2) - (target.x + target.w / 2);
  const dy = (deck.y + deck.h / 2) - (target.y + target.h / 2);

  el.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(.34) rotate(-210deg)`, opacity: 0, offset: 0 },
    { opacity: 1, offset: 0.22 },
    { transform: `translate(${dx * 0.28}px, ${dy * 0.28}px) scale(1.14) rotate(-24deg)`, offset: 0.66 },
    { transform: 'translate(0px, 0px) scale(1) rotate(-4deg)', opacity: 1, offset: 1 }
  ], { duration: 640, easing: 'cubic-bezier(.2,.85,.25,1)' });

  panel.animate([
    { transform: 'translateY(26px) scale(.86)', opacity: 0 },
    { transform: 'translateY(-4px) scale(1.03)', opacity: 1, offset: 0.7 },
    { transform: 'translateY(0) scale(1)', opacity: 1 }
  ], { duration: 300, delay: 380, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' });

  sparks();

  document.getElementById('dp-keep').onclick = () => resolveDraw('keep');
  document.getElementById('dp-play').onclick = () => resolveDraw('play');
}

function sparks() {
  const host = document.getElementById('dp-sparks');
  if (!host) return;
  host.innerHTML = '';
  for (let i = 0; i < 10; i++) {
    const d = document.createElement('span');
    d.className = 'dp-spark';
    host.appendChild(d);
    const ang = (i / 10) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 150 + Math.random() * 130;
    d.animate([
      { transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 },
      { transform: `translate(${Math.cos(ang) * dist * 0.6 - 50}%, ${Math.sin(ang) * dist * 0.6 - 50}%) scale(1)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${Math.cos(ang) * dist - 50}%, ${Math.sin(ang) * dist - 50}%) scale(.4)`, opacity: 0 }
    ], { duration: 720 + Math.random() * 260, easing: 'ease-out' });
  }
}

function resolveDraw(kind) {
  const pop = document.getElementById('draw-pop');
  const face = document.querySelector('#dp-face .card');
  const pile = toStage(document.getElementById('discard').getBoundingClientRect());
  const hand = document.querySelectorAll('#h-0 .card');
  const last = hand[hand.length - 1];
  const dest = kind === 'play'
    ? pile
    : (last ? toStage(last.getBoundingClientRect()) : pile);

  let done = false;
  const finish = () => {
    if (done) return;              // animation end and the fallback must not both fire
    done = true;
    pop.classList.add('hidden');
    document.getElementById('dp-face').innerHTML = '';
    st.pending = false;
    if (kind === 'play') play(0, getHand(0).length - 1);
    else next();
  };

  if (!face) return finish();
  const from = toStage(face.getBoundingClientRect());
  const dx = (dest.x + dest.w / 2) - (from.x + from.w / 2);
  const dy = (dest.y + dest.h / 2) - (from.y + from.h / 2);
  const s = dest.w / from.w;

  const a = face.animate([
    { transform: 'translate(0,0) scale(1) rotate(-4deg)', opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 40}px) scale(${(1 + s) / 2}) rotate(6deg)`, opacity: 1, offset: 0.6 },
    { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(0deg)`, opacity: 0.9 }
  ], { duration: 380, easing: 'cubic-bezier(.3,.8,.3,1)' });
  a.onfinish = finish;
  setTimeout(finish, 520);
}

function cardLabel(c) {
  const name = { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' }[c.c] || '';
  return name + ' ' + (c.t === 'all' ? 'Discard All' : c.v);
}

function play(pl, idx) {
  if (st.over) return;
  let srcEl = null;
  if (pl === 0) {
    const els = document.querySelectorAll('#h-0 .card');
    if (els[idx]) srcEl = els[idx];
  } else {
    const backs = document.querySelectorAll('#h-' + pl + ' > div');
    if (backs.length) srcEl = backs[backs.length - 1];
  }
  const srcFrom = srcBox(srcEl);

  const hand = getHand(pl);
  const c = hand.splice(idx, 1).pop();
  st.discard.push(c);
  st.color = c.c;
  st.val = c.v;
  sfx('card');
  const who = PLAYER_NAMES[pl];
  const playedName = COLOR_NAMES[c.c] + ' ' + (c.t === 'all' ? 'DISCARD ALL' : c.v);
  noteMove(who + ' played ' + playedName, COLOR_HEX[c.c]);

  let blowItems = [];
  if (c.t === 'all') {
    const kept = hand.filter(x => x.c !== c.c);
    /* where the doomed cards sit right now, before the hand is rebuilt */
    if (pl === 0) {
      const els = Array.prototype.slice.call(document.querySelectorAll('#h-0 .card'));
      hand.forEach((x, i) => {
        if (x.c !== c.c) return;
        const el = els[i >= idx ? i + 1 : i];
        if (el) blowItems.push({ box: srcBox(el), node: el });
      });
    } else {
      const backs = Array.prototype.slice.call(document.querySelectorAll('#h-' + pl + ' > div'));
      const n = hand.filter(x => x.c === c.c).length;
      backs.slice(0, n).forEach(el => blowItems.push({ box: srcBox(el), node: el }));
    }
    st.hands.splice(pl, 1, kept);
    st.stats.discards += 1 + blowItems.length;
    if (pl === 0) sayBubble('DISCARD ALL!');
    if (blowItems.length) {
      noteMove(who + ' discarded ' + (blowItems.length + 1) + ' ' + COLOR_NAMES[c.c] + ' cards!', COLOR_HEX[c.c]);
    }
  }

  const emptied = !getHand(pl).length;
  const before = pl === 0 ? snapshotHand() : null;
  render();
  flipHand(before);
  throwToPile(srcFrom, c, pl, () => {
    playFlourish(c);
    if (blowItems.length) blowAway(blowItems, c);
  });

  if (emptied) {
    st.over = true;
    clearInterval(st.timerId);
    cancelTurnTimer();
    win(pl);
    return;
  }
  if (getHand(pl).length === 1) unoCall(pl);
  next();
}

/* ---------- turn hand-off ---------- */
function seatFace(pl) {
  const n = pl === 0 ? document.querySelector('.me-corner') : document.getElementById('seat-' + pl);
  if (!n) return null;
  return n.querySelector(pl === 0 ? '.me-pic' : '.av-frame');
}

/* dust in the air over the felt, seeded once per game */
function spawnMotes() {
  const host = document.querySelector('.felt-motes');
  if (!host || host.childElementCount) return;
  for (let i = 0; i < 12; i++) {
    const m = document.createElement('i');
    m.className = 'mote';
    const size = 5 + Math.random() * 8;
    m.style.width = size + 'px';
    m.style.height = size + 'px';
    m.style.left = (6 + Math.random() * 88) + '%';
    m.style.top = (26 + Math.random() * 62) + '%';
    m.style.setProperty('--dx', ((Math.random() * 90) - 45).toFixed(0) + 'px');
    m.style.animationDuration = (11 + Math.random() * 13).toFixed(1) + 's';
    m.style.animationDelay = (-Math.random() * 18).toFixed(1) + 's';
    host.appendChild(m);
  }
}

/* the felt sends a dash round the ring in the direction of play */
function ringSurge() {
  const g = document.querySelector('.ring-surge');
  if (!g) return;
  Array.prototype.forEach.call(g.querySelectorAll('path'), (p, i) => {
    let len = 0;
    try { len = p.getTotalLength(); } catch (e) { return; }
    p.style.strokeDasharray = (len * 0.17).toFixed(1) + ' ' + (len * 1.4).toFixed(1);
    p.animate([
      { strokeDashoffset: len, opacity: 0 },
      { strokeDashoffset: len * 0.72, opacity: 0.95, offset: 0.16 },
      { strokeDashoffset: 0, opacity: 0.95, offset: 0.82 },
      { strokeDashoffset: -len * 0.28, opacity: 0 }
    ], { duration: 620, delay: i * 70, fill: 'forwards', easing: 'cubic-bezier(.35,.05,.55,1)' });
  });
}

/* the turn arriving: the new seat lights up while the ring passes it */
function handOff(pl) {
  const face = seatFace(pl);
  if (face) {
    const halo = document.createElement('span');
    halo.className = 'seat-halo';
    face.appendChild(halo);
    const a = halo.animate([
      { transform: 'scale(.82)', opacity: 0.95 },
      { transform: 'scale(1.10)', opacity: 0.55, offset: 0.55 },
      { transform: 'scale(1.24)', opacity: 0 }
    ], { duration: 470, easing: 'cubic-bezier(.2,.7,.4,1)' });
    a.onfinish = () => halo.remove();
    setTimeout(() => halo.remove(), 540);
  }
  ringSurge();
  if (pl === 0 && !st.over) {
    sfx('turn');
    startTurnTimer(0, TURN_SECONDS * 1000, humanTimeout);
  }
}

function clearAiTimers() {
  (st.aiTimers || []).forEach(clearTimeout);
  st.aiTimers = [];
}

/* each bot thinks for a random beat, then commits a moment later */
function scheduleAi() {
  clearAiTimers();
  const fast = st.mode === 'gowild';
  const think = (fast ? 750 : 1300) + Math.random() * (fast ? 900 : 2100);
  const commit = 220 + Math.random() * 340;
  if (!st.paused) startTurnTimer(st.turn, think + commit, null);
  st.aiTimers.push(setTimeout(() => {
    if (st.over || st.turn === 0 || st.paused) return;
    st.aiTimers.push(setTimeout(() => { if (!st.paused) ai(st.turn); }, commit));
  }, think));
}

function next() {
  st.turn = (st.turn + 1) % 4;
  render();
  if (!st.over) handOff(st.turn);
  if (st.turn !== 0 && !st.over) scheduleAi();
}

function ai(pl) {
  if (st.over || st.turn !== pl) return;
  const hand = getHand(pl);
  const idx = hand.findIndex(ok);
  if (idx !== -1) {
    play(pl, idx);
  } else {
    const drawn = drawCard();
    if (!drawn) { next(); return; }
    hand.push(drawn);
    const playable = ok(drawn);
    sfx('deal');
    noteMove(PLAYER_NAMES[pl] + ' drew a card', '#9fe8b5');
    /* hold the count until the card actually reaches the seat */
    flyDrawToSeat(pl, () => {
      render();
      if (st.over || st.turn !== pl || st.paused) return;
      if (playable) {
        st.aiTimers.push(setTimeout(() => {
          if (!st.over && st.turn === pl && !st.paused) play(pl, getHand(pl).length - 1);
        }, 470));
      } else {
        st.aiTimers.push(setTimeout(() => { if (!st.over && st.turn === pl && !st.paused) next(); }, 300));
      }
    });
  }
}

/* down to one card: the seat shouts UNO and the badge goes hot */
function unoCall(pl) {
  noteMove(PLAYER_NAMES[pl] + ' is down to one card — UNO!', '#ff6a4d');
  const face = seatFace(pl);
  const layer = document.getElementById('fly-layer');
  if (face && layer) {
    const r = toStage(face.getBoundingClientRect());
    const tag = document.createElement('span');
    tag.className = 'uno-call';
    tag.textContent = 'UNO!';
    /* keep the shout on screen even when the seat hugs a corner */
    const cx = Math.min(Math.max(r.x + r.w / 2, 108), STAGE_W - 108);
    tag.style.left = cx + 'px';
    tag.style.top = (r.y + r.h * 0.12) + 'px';
    layer.appendChild(tag);
    /* the corner seat has a speech bubble right above it, so its shout
       stays put instead of drifting up through it */
    const rise = pl === 0 ? 26 : 118;
    tag.animate([
      { transform: 'translate(-50%,-50%) scale(.3) rotate(-16deg)', opacity: 0, offset: 0 },
      { transform: 'translate(-50%,-50%) scale(1.22) rotate(4deg)', opacity: 1, offset: 0.24 },
      { transform: 'translate(-50%,-50%) scale(1) rotate(-2deg)', opacity: 1, offset: 0.42 },
      { transform: `translate(-50%,-${rise}%) scale(1) rotate(-2deg)`, opacity: 1, offset: 0.72 },
      { transform: `translate(-50%,-${rise + 32}%) scale(.92) rotate(-2deg)`, opacity: 0 }
    ], { duration: 1250, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' });
    setTimeout(() => tag.remove(), 1320);
  }

  const badge = document.getElementById('c-' + pl);
  if (badge) {
    badge.animate([
      { transform: 'scale(1)', color: 'inherit' },
      { transform: 'scale(1.7)', color: '#ff4b3c', offset: 0.3 },
      { transform: 'scale(1.1)', color: '#ff4b3c', offset: 0.62 },
      { transform: 'scale(1)', color: 'inherit' }
    ], { duration: 620, easing: 'cubic-bezier(.2,.9,.3,1.3)' });
  }

  /* the human is on the hook: nudge the pumpkin that calls it */
  if (pl === 0) {
    const btn = document.getElementById('uno-btn');
    if (btn) {
      btn.animate([
        { transform: 'scale(1)', filter: 'drop-shadow(0 12px 20px rgba(0,0,0,.5))' },
        { transform: 'scale(1.18)', filter: 'drop-shadow(0 0 26px rgba(255,196,60,.95))', offset: 0.28 },
        { transform: 'scale(.96)', filter: 'drop-shadow(0 0 10px rgba(255,196,60,.5))', offset: 0.62 },
        { transform: 'scale(1.06)', filter: 'drop-shadow(0 0 20px rgba(255,196,60,.8))', offset: 0.82 },
        { transform: 'scale(1)', filter: 'drop-shadow(0 12px 20px rgba(0,0,0,.5))' }
      ], { duration: 1100, delay: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
  }
  sfx('uno');
}

/* the round ends: the table throws a gold wave and the winner leaps */
function victoryPulse(w) {
  feltShock('#ffd447');

  const face = seatFace(w);
  if (face) {
    const halo = document.createElement('span');
    halo.className = 'seat-halo win';
    face.appendChild(halo);
    halo.animate([
      { transform: 'scale(.6)', opacity: 0 },
      { transform: 'scale(1.05)', opacity: 1, offset: 0.28 },
      { transform: 'scale(1.5)', opacity: 0 }
    ], { duration: 900, easing: 'cubic-bezier(.2,.7,.35,1)' });
    setTimeout(() => halo.remove(), 940);

    face.animate([
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(-15px) scale(1.13)', offset: 0.32 },
      { transform: 'translateY(0) scale(0.95)', offset: 0.62 },
      { transform: 'translateY(-7px) scale(1.05)', offset: 0.82 },
      { transform: 'translateY(0) scale(1)' }
    ], { duration: 820, delay: 90, easing: 'cubic-bezier(.3,.7,.4,1)' });
  }

  /* a handful of gold sparks off the pile */
  const layer = document.getElementById('fly-layer');
  const pile = document.getElementById('discard');
  if (layer && pile) {
    const to = toStage(pile.getBoundingClientRect());
    for (let i = 0; i < 14; i++) {
      const sp = document.createElement('span');
      sp.className = 'win-spark';
      sp.style.left = (to.x + to.w / 2) + 'px';
      sp.style.top = (to.y + to.h / 2) + 'px';
      layer.appendChild(sp);
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 90 + Math.random() * 110;
      sp.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * dist * 0.55}px), calc(-50% + ${Math.sin(ang) * dist * 0.55}px)) scale(1.1)`, opacity: 1, offset: 0.4 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist - 26}px)) scale(.35)`, opacity: 0 }
      ], { duration: 760 + Math.random() * 220, delay: 60 + i * 22, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.4,1)' });
      setTimeout(() => sp.remove(), 1200);
    }
  }
}

function win(w) {
  clearAiTimers();
  cancelTurnTimer();
  /* the winning card is still in the air, so the celebration waits for it */
  setTimeout(() => victoryPulse(w), 380);
  setTimeout(() => showResult(w), 1320);
}

function showResult(w) {
  const m = st.mode === 'gowild' ? 2 : 1;
  const s = st.stats;
  const won = w === 0;
  s.games++;
  let cg = 0;
  let tg = 0;
  if (won) {
    cg = 200 * m;
    tg = st.mode === 'contest' ? 150 : 35 * m;
    st.coins += cg;
    st.trophies += tg;
    s.wins++;
    s.streak++;
    if (s.streak > s.bestStreak) s.bestStreak = s.streak;
  } else {
    cg = 20 * m;
    st.coins += cg;
    s.streak = 0;
  }
  writeSave();
  refreshLobby();
  updateStreakHud();

  const box = document.getElementById('result');
  box.classList.remove('hidden', 'win', 'lose');
  box.classList.add(won ? 'win' : 'lose');

  document.getElementById('res-kicker').textContent = st.timeUp
    ? 'TIME UP · ROUND ' + st.round
    : 'ROUND ' + st.round + (won ? ' WON' : ' OVER');

  document.getElementById('res-title').textContent = won ? 'VICTORY!' : (st.timeUp ? 'TIME UP' : 'SO CLOSE!');

  let sub;
  if (won) sub = 'You emptied your hand first.';
  else if (st.timeUp) sub = PLAYER_NAMES[w] + ' had the fewest cards when the clock ran out.';
  else sub = PLAYER_NAMES[w] + ' emptied their hand first.';
  document.getElementById('res-sub').textContent = sub;

  document.getElementById('res-coins').textContent = '+0';
  document.getElementById('res-troph').textContent = '+0';
  const rewardEls = document.querySelectorAll('#res-rewards .reward');
  if (rewardEls[1]) rewardEls[1].hidden = !won;

  const extra = document.getElementById('res-extra');
  if (won) {
    extra.textContent = s.streak >= 2
      ? s.streak + ' wins in a row — keep the streak alive!'
      : 'Win rate ' + Math.round((s.wins / s.games) * 100) + '% · Best streak ' + s.bestStreak;
  } else {
    extra.textContent = 'Win rate ' + Math.round((s.wins / s.games) * 100) + '% · Best streak ' + s.bestStreak;
  }

  show('lobby-screen');
  const ls = document.getElementById('lobby-screen');
  if (ls) ls.classList.remove('enter');

  countUp(document.getElementById('res-coins'), cg, 750, '+');
  if (won) countUp(document.getElementById('res-troph'), tg, 900, '+');

  if (won) {
    sfx('win');
    setTimeout(() => sfx('coin'), 420);
    burstConfetti(70);
    clearInterval(confettiTimer);
    confettiTimer = setInterval(() => {
      if (!box.classList.contains('hidden') && !st.reduceMotion) burstConfetti(26);
      else { clearInterval(confettiTimer); confettiTimer = null; }
    }, 2800);
  } else {
    sfx('lose');
  }
}

let confettiTimer = null;

function hideResult() {
  const box = document.getElementById('result');
  if (!box) return;
  box.classList.add('hidden');
  box.classList.remove('win', 'lose');
  clearInterval(confettiTimer);
  confettiTimer = null;
  const host = document.getElementById('res-confetti');
  if (host) host.innerHTML = '';
}

function countUp(el, to, dur, prefix) {
  if (!el) return;
  const pre = prefix || '';
  const start = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = pre + Math.round(to * e).toLocaleString();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function burstConfetti(n) {
  if (st.reduceMotion) return;
  const host = document.getElementById('res-confetti');
  if (!host) return;
  const palette = ['#ff4b3c', '#3f95f2', '#3fd06a', '#ffd733', '#ffffff', '#ffb347', '#b06be0'];
  for (let i = 0; i < n; i++) {
    const piece = document.createElement('span');
    const cardlet = i % 5 === 0;
    piece.className = 'cf' + (cardlet ? ' cardlet' : '');
    const col = palette[Math.floor(Math.random() * palette.length)];
    if (cardlet) piece.style.background = 'linear-gradient(160deg, ' + col + ', rgba(0,0,0,.28))';
    else piece.style.background = col;
    piece.style.left = (Math.random() * 100) + '%';
    if (!cardlet) {
      piece.style.width = (6 + Math.random() * 7) + 'px';
      piece.style.height = (10 + Math.random() * 12) + 'px';
    }
    host.appendChild(piece);
    const drift = (Math.random() * 260 - 130);
    const spin = (360 + Math.random() * 720) * (Math.random() < 0.5 ? -1 : 1);
    const dur = 2600 + Math.random() * 2600;
    const a = piece.animate([
      { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.06 },
      { transform: 'translate3d(' + (drift * 0.55).toFixed(0) + 'px, ' + ((STAGE_H + 240) * 0.55).toFixed(0) + 'px, 0) rotate(' + (spin * 0.55).toFixed(0) + 'deg)', opacity: 1, offset: 0.55 },
      { transform: 'translate3d(' + drift.toFixed(0) + 'px, ' + (STAGE_H + 240) + 'px, 0) rotate(' + spin.toFixed(0) + 'deg)', opacity: 0.9 }
    ], { duration: dur, delay: Math.random() * 900, easing: 'cubic-bezier(.25,.4,.55,1)', fill: 'both' });
    a.onfinish = () => piece.remove();
    setTimeout(() => piece.remove(), dur + 1100);
  }
}

/* result overlay buttons */
document.getElementById('res-rematch').onclick = () => {
  sfx('click');
  hideResult();
  start(st.mode);
};

document.getElementById('res-lobby').onclick = () => {
  sfx('click');
  hideResult();
  quitToLobby();
};

/* pause overlay buttons */
document.getElementById('pause-resume').onclick = () => closePause(true);
document.getElementById('pause-restart').onclick = () => {
  document.getElementById('pause').classList.add('hidden');
  st.paused = false;
  sfx('click');
  start(st.mode);
};
document.getElementById('pause-settings').onclick = openSettings;
document.getElementById('pause-quit').onclick = () => { sfx('back'); quitToLobby(); };

/* keyboard shortcuts */
window.addEventListener('keydown', (e) => {
  const modalOpen = !document.getElementById('modal').classList.contains('hidden');
  const pauseOpen = !document.getElementById('pause').classList.contains('hidden');
  const gameOn = document.getElementById('game-screen').classList.contains('active');

  if (e.key === 'Escape') {
    if (modalOpen) { closeModal(); return; }
    if (pauseOpen) { closePause(true); return; }
    if (gameOn && !st.over) openPause();
    return;
  }
  if (modalOpen) {
    if (e.key === 'Enter') document.getElementById('m-ok').click();
    return;
  }
  if (pauseOpen || !gameOn || st.over || st.paused || st.pending) return;

  if (e.key >= '1' && e.key <= '9') {
    const idx = parseInt(e.key, 10) - 1;
    const cards = document.querySelectorAll('#h-0 .card');
    if (cards[idx]) cards[idx].click();
  } else if (e.key === 'd' || e.key === 'D') {
    document.getElementById('draw-btn').click();
  } else if (e.key === 's' || e.key === 'S') {
    sortHand();
  } else if (e.key === 'u' || e.key === 'U') {
    document.getElementById('uno-btn').click();
  }
});

/* ---------- boot ---------- */
applySave();
syncSfxUI();
refreshLobby();
