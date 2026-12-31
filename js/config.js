/* ============================================================
   CHAMPSWORD v0.3.0 — 01 · CONFIG & STATE
   Constants, runtime state, localStorage persistence, stage fit
   ============================================================ */

/* ---------- constants ---------- */
const COLORS = ['red', 'blue', 'green', 'yellow'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
const CHATS = ['Hi!', 'Nice move!', 'Watch out! 🔥', 'UNO time!', 'Good luck!', 'Haha! 😄'];

const PLAYER_NAMES = ['You', 'brooooo. 02', 'Nathalia', 'BuBu'];
const COLOR_NAMES = { red: 'RED', blue: 'BLUE', green: 'GREEN', yellow: 'YELLOW' };
const COLOR_HEX = { red: '#ff5a4d', blue: '#3f95f2', green: '#3fd06a', yellow: '#ffd733' };
const MODE_LABELS = {
  classic: 'CLASSIC • 76 CARDS',
  gowild: 'GO WILD • 2× REWARDS',
  funpack: 'FUN PACK • EXTRA DISCARD ALL',
  contest: 'CONTEST • +150 TROPHIES',
  powerpack: 'POWER PACK • 104 CARDS',
  daily: 'DAILY DEAL • SAME SHUFFLE FOR EVERYONE',
  duo: 'DUO • YOU AND NATHALIA AGAINST THE TABLE'
};
const TURN_SECONDS = 20;
const SAVE_KEY = 'champsword.save.v2';
const ROUND_KEY = 'champsword.round.v1';

/* ---------- runtime state ---------- */
const st = {
  sfx: true,
  sfxVol: 0.8,
  musicOn: false,
  musicVol: 0.5,
  haptics: true,
  cbMode: false,
  reduceMotion: false,
  tutorialDone: false,
  aiTier: 'normal',
  showOdds: false,
  stake: 0,
  matchScore: [0, 0, 0, 0],
  coins: 2450,
  cosmetics: { owned: ['back-classic'], equipped: 'back-classic' },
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
  drew: false,          /* the human has already drawn this turn — one card per turn */
  choosingColor: false,
  challenging: false,   /* a Wild +4 is waiting for the next seat's challenge call */
  wild4: null,          /* { by, prevColor, hadColor, victim } while that call is open */
  round: 0,
  timeUp: false,
  dir: 1,
  dailyDate: '',
  dailyStreak: 0,
  stats: { games: 0, wins: 0, streak: 0, bestStreak: 0, discards: 0 },
  missions: null,
  lastResult: null
};

/* ---------- profile save ---------- */
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch (e) { return {}; }
}

function writeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: st.coins,
      cosmetics: st.cosmetics || { owned: ['back-classic'], equipped: 'back-classic' },
      trophies: st.trophies,

      sfx: st.sfx,
      sfxVol: st.sfxVol,
      musicOn: st.musicOn,
      musicVol: st.musicVol,
      haptics: st.haptics,
      cbMode: st.cbMode,
      reduceMotion: st.reduceMotion,
      tutorialDone: st.tutorialDone,
      aiTier: st.aiTier,
      showOdds: st.showOdds,
      stake: st.stake,
      matchScore: st.matchScore,
      dailyDate: st.dailyDate,
      dailyStreak: st.dailyStreak,
      stats: st.stats,
      missions: st.missions
    }));
  } catch (e) {}
}

function applySave() {
  const s = loadSave();
  if (typeof s.coins === 'number') st.coins = s.coins;
  if (s.cosmetics && Array.isArray(s.cosmetics.owned)) {
    const valid = ['back-classic', 'back-royal', 'back-ember', 'back-forest', 'back-ocean'];
    const owned = s.cosmetics.owned.filter((id) => valid.includes(id));
    if (!owned.includes('back-classic')) owned.unshift('back-classic');
    st.cosmetics = { owned, equipped: owned.includes(s.cosmetics.equipped) ? s.cosmetics.equipped : 'back-classic' };
  }
  if (typeof s.trophies === 'number') st.trophies = s.trophies;

  if (typeof s.sfx === 'boolean') st.sfx = s.sfx;
  if (typeof s.sfxVol === 'number') st.sfxVol = Math.min(1, Math.max(0, s.sfxVol));
  if (typeof s.musicOn === 'boolean') st.musicOn = s.musicOn;
  if (typeof s.musicVol === 'number') st.musicVol = Math.min(1, Math.max(0, s.musicVol));
  if (typeof s.haptics === 'boolean') st.haptics = s.haptics;
  if (typeof s.cbMode === 'boolean') st.cbMode = s.cbMode;
  if (typeof s.reduceMotion === 'boolean') st.reduceMotion = s.reduceMotion;
  if (typeof s.tutorialDone === 'boolean') st.tutorialDone = s.tutorialDone;
  if (['easy', 'normal', 'hard'].indexOf(s.aiTier) !== -1) st.aiTier = s.aiTier;
  if (typeof s.showOdds === 'boolean') st.showOdds = s.showOdds;
  if ([0, 100, 250, 500].indexOf(s.stake) !== -1) st.stake = s.stake;
  if (Array.isArray(s.matchScore) && s.matchScore.length === 4) st.matchScore = s.matchScore.map(n => Number(n) || 0);
  if (typeof s.dailyDate === 'string') st.dailyDate = s.dailyDate;
  if (typeof s.dailyStreak === 'number') st.dailyStreak = s.dailyStreak;
  if (s.stats && typeof s.stats === 'object') {
    st.stats = Object.assign({ games: 0, wins: 0, streak: 0, bestStreak: 0, discards: 0 }, s.stats);
  }
  if (s.missions && typeof s.missions === 'object') st.missions = s.missions;
  document.documentElement.classList.toggle('reduce-motion', st.reduceMotion);
  document.documentElement.classList.toggle('cb-mode', st.cbMode);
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

/* ---------- in-progress round save (resume after reload) ---------- */
function saveRound() {
  try {
    if (!st || st.over || !st.deck || !st.deck.length) return;
    const game = document.getElementById('game-screen');
    if (!game || !game.classList.contains('active')) return;
    localStorage.setItem(ROUND_KEY, JSON.stringify({
      v: 1,
      mode: st.mode,
      round: st.round,
      deck: st.deck,
      discard: st.discard,
      hands: st.hands,
      turn: st.turn,
      color: st.color,
      val: st.val,
      sec: st.sec,
      deckPeak: st.deckPeak,
      dir: st.dir,
      wild4: (st.wild4 && st.wild4.victim !== undefined) ? st.wild4 : null,
      savedAt: Date.now()
    }));
  } catch (e) {}
}

function peekRound() {
  try {
    const raw = localStorage.getItem(ROUND_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw);
    if (!r || r.v !== 1) return null;
    if (!MODE_LABELS[r.mode]) return null;
    if (!Array.isArray(r.hands) || r.hands.length !== 4) return null;
    if (!Array.isArray(r.deck) || !Array.isArray(r.discard)) return null;
    if (!r.discard.length) return null;
    if (r.hands.some(h => !Array.isArray(h))) return null;
    if (Date.now() - (r.savedAt || 0) > 7 * 24 * 3600 * 1000) return null;
    return r;
  } catch (e) {
    return null;
  }
}

function clearRound() {
  try { localStorage.removeItem(ROUND_KEY); } catch (e) {}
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

/* ---------- fixed-aspect stage scaling (1440 × 664 design canvas) ---------- */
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
