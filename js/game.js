/* ============================================================
   CHAMPSWORD v0.3.0 — 05 · GAME CORE
   Round state, turn clock, AI seats, play / draw / resolve,
   result scoring, resume
   ============================================================ */
function getHand(pl) {
  return st.hands.slice(pl, pl + 1).pop();
}

function startTimer(startAt) {
  clearInterval(st.timerId);
  st.sec = (typeof startAt === 'number') ? startAt : 179;
  const update = () => {
    const m = String(Math.floor(st.sec / 60)).padStart(2, '0');
    const s = String(st.sec % 60).padStart(2, '0');
    document.getElementById('timer').textContent = m + ':' + s;
    const pill = document.querySelector('.timer-pill');
    if (pill) pill.classList.toggle('warn', st.sec <= 30);
    if (st.sec > 0 && !st.over && !st.paused) st.sec--;
    if (st.sec <= 0 && !st.over && !st.paused && !st.timeUp) timeUp();
    if (!st.over && !st.paused) saveRound();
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
  if (st.over || st.turn !== 0 || st.paused || st.choosingColor) return;
  if (st.stack && st.stack.to === 0) { takeStack(0); return; }
  const pop = document.getElementById('draw-pop');
  if (st.pending) {
    /* the drawn card is already in hand (the Keep / Play pop is open or about
       to open) — time-up just keeps it and moves on */
    st.pending = false;
    if (pop) {
      pop.classList.add('hidden');
      delete pop.dataset.cid;
    }
    const faceSlot = document.getElementById('dp-face');
    if (faceSlot) faceSlot.innerHTML = '';
    next();
    return;
  }
  if (st.over || st.turn !== 0) return;
  sfx('draw');
  haptic(30);
  missionProgress('draw_cards', 1);
  noteMove('Time up — a card is drawn for you', '#ff8a6a');
  st.drew = true;
  const drawn = drawCard();
  if (!drawn) { next(); return; }
  getHand(0).push(drawn);
  render();
  flyDrawToHand(() => { if (!st.over && st.turn === 0 && !st.paused) next(); }, drawn.id);
}

/* a seeded shuffle: everyone who opens the daily gets the same deal */
let seededRng = null;

function seedRng(seed) {
  let a = seed >>> 0;
  seededRng = function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dailySeed() {
  const key = todayKey();
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function build(mode) {
  const d = new Array(0);
  COLORS.forEach(c => {
    LETTERS.forEach(l => {
      d.push({ c, v: l, t: 'num' }, { c, v: l, t: 'num' });
    });
    d.push({ c, v: '🔥', t: 'all' });
    if (mode === 'funpack') d.push({ c, v: '🔥', t: 'all' });
    if (mode === 'powerpack') {
      d.push({ c, v: 'skip', t: 'skip' }, { c, v: 'skip', t: 'skip' });
      d.push({ c, v: 'rev', t: 'rev' });
      d.push({ c, v: '+2', t: 'draw2' }, { c, v: '+2', t: 'draw2' });
    }
  });
  if (mode === 'powerpack') {
    /* four colourless colour-change cards + four Wild Draw Four cards */
    for (let w = 0; w < 4; w++) d.push({ c: 'wild', v: 'wild', t: 'wild' });
    for (let w = 0; w < 4; w++) d.push({ c: 'wild', v: 'wild4', t: 'wild4' });
  }
  d.forEach((c, i) => { c.id = i; });

  /* Fisher–Yates gives every possible card order equal probability. */
  const rng = seededRng || Math.random;
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

function start(mode) {
  clearInterval(iv);
  clearTimeout(splashTo);
  clearAiTimers();
  cancelTurnTimer();
  hideResult();
  closeCoach(true);
  document.getElementById('pause').classList.add('hidden');
  st.paused = false;
  st.pending = false;
  st.drew = false;
  modalChoice = null;
  st.mode = mode;
  st.round = (st.round || 0) + 1;
  st.timeUp = false;
  st.lastResult = null;
  st.dir = 1;
  st.choosingColor = false;
  hideWildPick();
  st.challenging = false;
  st.stack = null;
  clearUnoWatch();
  st.wild4 = null;
  hideWild4Ask();
  /* the daily deal is the same shuffle for every player, today */
  if (mode === 'daily') seedRng(dailySeed()); else seededRng = null;
  st.deck = build(mode);
  seededRng = null;
  st.hands = [new Array(0), new Array(0), new Array(0), new Array(0)];
  /* the stake goes on the table before the deal */
  st.stakeLive = 0;
  if (st.stake > 0 && st.coins >= st.stake) {
    st.coins -= st.stake;
    st.stakeLive = st.stake;
    writeSave();
    refreshLobby();
  }
  const stakePill = document.getElementById('stake-pill');
  if (stakePill) {
    stakePill.hidden = !st.stakeLive;
    const amt = document.getElementById('stake-amt');
    if (amt) amt.textContent = st.stakeLive;
  }
  st.turn = 0;
  st.over = false;

  document.getElementById('mode-lbl').textContent = MODE_LABELS[mode] || MODE_LABELS.classic;

  /* Deal one card to each seat per pass, seven passes in total. */
  for (let r = 0; r < 7; r++) {
    for (let offset = 0; offset < 4; offset++) {
      const pl = offset;
      getHand(pl).push(st.deck.pop());
    }
  }

  let first = st.deck.pop();
  while (first.t !== 'num') {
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
  if (!st.tutorialDone) setTimeout(() => { if (!st.over && !st.paused) startTutorial(); }, 1500);
}

function ok(card) {
  /* a Draw Two waiting on you can only be answered with another Draw Two */
  if (st.stack && st.stack.to === st.turn) return card.t === st.stack.t;
  if (card.t === 'wild' || card.t === 'wild4') return true;
  return card.c === st.color || card.v === st.val;
}

const COLOR_RANK = { red: 0, blue: 1, green: 2, yellow: 3 };

function cardSortKey(c) {
  if (c.t === 'all') return COLOR_RANK[c.c] * 100 + 99;
  if (c.t === 'draw2') return COLOR_RANK[c.c] * 100 + 90;
  if (c.t === 'skip') return COLOR_RANK[c.c] * 100 + 93;
  if (c.t === 'rev') return COLOR_RANK[c.c] * 100 + 95;
  if (c.t === 'wild') return 400;
  if (c.t === 'wild4') return 410;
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

/* Power Pack glyphs (skip / reverse) drawn inline so they
   stay crisp at every card size and work offline */
/* centre glyphs: white art over an ink underlay, like a printed UNO symbol */
const POWER_GLYPH = {
  skip: '<svg viewBox="0 0 48 48" aria-hidden="true">'
    + '<g fill="none" stroke="var(--ink)" stroke-linecap="round"><circle cx="24" cy="24" r="14.5" stroke-width="10.5"/><path d="M13.8 34.2 34.2 13.8" stroke-width="10.5"/></g>'
    + '<g fill="none" stroke="#ffffff" stroke-linecap="round"><circle cx="24" cy="24" r="14.5" stroke-width="6.4"/><path d="M13.8 34.2 34.2 13.8" stroke-width="6.4"/></g>'
    + '</svg>',
  rev: '<svg viewBox="0 0 48 48" aria-hidden="true">'
    + '<g fill="none" stroke="var(--ink)" stroke-width="10.5" stroke-linecap="round"><path d="M8.8 26.2A15.4 15.4 0 0 1 33.2 13.6"/><path d="M39.2 21.8A15.4 15.4 0 0 1 14.8 34.4"/></g>'
    + '<g fill="none" stroke="#ffffff" stroke-width="6.4" stroke-linecap="round"><path d="M8.8 26.2A15.4 15.4 0 0 1 33.2 13.6"/><path d="M39.2 21.8A15.4 15.4 0 0 1 14.8 34.4"/></g>'
    + '<g fill="#ffffff" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"><path d="M36.6 5.6 45 16.6 32 18.4z"/><path d="M11.4 42.4 3 31.4 16 29.6z"/></g>'
    + '</svg>',
};

/* corner indices for action cards: the same symbols, drawn heavier so they
   read clearly at hand size. Only letter cards show a character. */
const PIP_ICON = {
  skip: '<svg class="pip-ico" viewBox="0 0 48 48" aria-hidden="true">'
    + '<g fill="none" stroke="var(--ink)" stroke-linecap="round"><circle cx="24" cy="24" r="15" stroke-width="12"/><path d="M13.5 34.5 34.5 13.5" stroke-width="12"/></g>'
    + '<g fill="none" stroke="#ffffff" stroke-linecap="round"><circle cx="24" cy="24" r="15" stroke-width="7.2"/><path d="M13.5 34.5 34.5 13.5" stroke-width="7.2"/></g>'
    + '</svg>',
  rev: '<svg class="pip-ico" viewBox="0 0 48 48" aria-hidden="true">'
    + '<g fill="none" stroke="var(--ink)" stroke-width="12.5" stroke-linecap="round"><path d="M8.4 26.6A15.6 15.6 0 0 1 32.8 13.4"/><path d="M39.6 21.4A15.6 15.6 0 0 1 15.2 34.6"/></g>'
    + '<g fill="none" stroke="#ffffff" stroke-width="7.4" stroke-linecap="round"><path d="M8.4 26.6A15.6 15.6 0 0 1 32.8 13.4"/><path d="M39.6 21.4A15.6 15.6 0 0 1 15.2 34.6"/></g>'
    + '<g fill="#ffffff" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"><path d="M36.4 3.6 47.4 16.8 32 19z"/><path d="M11.6 44.4 0.6 31.2 16 29z"/></g>'
    + '</svg>',
  flame: '<svg class="pip-ico" viewBox="0 0 48 48" aria-hidden="true">'
    + '<path d="M24 3.5c7.6 7.6 13 13 13 21.5a13 13 0 0 1-26 0c0-4.6 1.9-7.7 4.3-9.9.7 4.3 2.1 6.5 4.2 6.5 3.2 0 4.5-3.6 4.5-18.1z" fill="#ffffff" stroke="var(--ink)" stroke-width="4.4" stroke-linejoin="round"/>'
    + '<path d="M24 22c3.6 3.8 5.8 6.9 5.8 10a5.8 5.8 0 0 1-11.6 0c0-3.2 1.7-5.5 2.8-6.9.8 2.5 1.5 3.6 2.3 3.6 1 0 1.7-2.1.7-6.7z" fill="#ffb02e" stroke="var(--ink)" stroke-width="2.6"/>'
    + '</svg>'
};

const MINI_GRID_HTML = '<span class="mini-grid" aria-hidden="true"><i class="mg-red"></i><i class="mg-blue"></i><i class="mg-green"></i><i class="mg-yellow"></i></span>';

function isPowerCard(c) {
  return c.t === 'skip' || c.t === 'rev';
}

function cardName(c) {
  if (c.t === 'all') return 'DISCARD ALL';
  if (c.t === 'skip') return 'SKIP';
  if (c.t === 'rev') return 'REVERSE';
  if (c.t === 'wild') return 'COLOUR CHANGE';
  if (c.t === 'draw2') return 'DRAW TWO';
  if (c.t === 'wild4') return 'WILD DRAW FOUR';
  return c.v;
}

function mkCard(card, play, faceColor) {
  const el = document.createElement('div');
  const all = card.t === 'all';
  const colorWild = card.t === 'wild' || card.t === 'wild4';
  const power = isPowerCard(card);
  /* corner index: letters show their letter, action cards show their symbol */
  let pipCls = 'letter';
  let pipHtml = card.v;
  if (card.t === 'all') { pipCls = 'ico'; pipHtml = PIP_ICON.flame; }
  else if (card.t === 'skip') { pipCls = 'ico'; pipHtml = PIP_ICON.skip; }
  else if (card.t === 'rev') { pipCls = 'ico'; pipHtml = PIP_ICON.rev; }
  else if (card.t === 'draw2') { pipCls = 'num'; pipHtml = '+2'; }
  else if (card.t === 'wild') { pipCls = 'ico'; pipHtml = MINI_GRID_HTML; }
  else if (card.t === 'wild4') { pipCls = 'num'; pipHtml = '+4'; }
  /* once a colour is named, the colour-change card on the pile wears that
     colour instead of staying black */
  const shownColor = (colorWild && faceColor) ? faceColor : card.c;
  el.className = 'card c-' + shownColor + (play ? ' play' : '') + (all ? ' all' : '') + (power ? ' power' : '') + (colorWild ? ' wild' : '')
    + (card.t === 'draw2' ? ' w2' : '') + (card.t === 'wild4' ? ' w4' : '');
  const face = all
    ? '<div class="oval"><span class="flame">' + FLAME + '</span></div>'
    : colorWild
      ? '<div class="oval"><span class="wild-grid">'
        + '<i class="wg wg-red"></i><i class="wg wg-blue"></i>'
        + '<i class="wg wg-green"></i><i class="wg wg-yellow"></i>'
        + '</span></div>'
      : power
        ? '<div class="oval"><span class="pwr">' + POWER_GLYPH[card.t] + '</span></div>'
        : '<div class="oval"><span>' + card.v + '</span></div>';
  el.innerHTML = '<div class="body">' + face + '</div>'
    + '<span class="tl ' + pipCls + '">' + pipHtml + '</span>'
    + '<span class="br ' + pipCls + '">' + pipHtml + '</span>'
    + '<span class="cb-shape" aria-hidden="true"></span>';
  return el;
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
  /* The felt stays green: the active colour is carried by the turn-ring
     arrows (recolour + pulse) and a flare on the pile itself. */
  ringColourFx(col);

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
    else applyRingColour(st.color);
  }

  const dp = document.getElementById('discard');
  const topCard = st.discard.slice(-1).pop();
  const topColor = ((topCard.t === 'wild' || topCard.t === 'wild4') && !st.choosingColor) ? st.color : null;
  dp.innerHTML = '';
  dp.appendChild(mkCard(topCard, false, topColor));
  document.getElementById('deck-cnt').textContent = st.deck.length;
  deckDepth();

  Array.of(1, 2, 3).forEach(pl => {
    const hData = getHand(pl);
    document.getElementById('c-' + pl).textContent = hData.length;
    const h = document.getElementById('h-' + pl);
    h.innerHTML = '';
    if (st.mode === 'duo' && pl === 2) {
      /* your partner's cards are open on the table */
      hData.forEach(card => {
        const el = mkCard(card, false);
        el.classList.add('partner-card');
        h.appendChild(el);
      });
    } else {
      hData.forEach(() => h.appendChild(document.createElement('div')));
    }
    layoutFan(pl, hData.length);
    const seat = document.getElementById('seat-' + pl);
    if (seat) seat.classList.toggle('turn', st.turn === pl);
  });

  /* UNO-style hand order: colours grouped together, letters low to high,
     action cards after the letters; a drawn card slots straight into its group */
  const myHand = getHand(0);
  if (myHand.length > 1) myHand.sort((a, b) => cardSortKey(a) - cardSortKey(b));

  const h0 = document.getElementById('h-0');
  h0.innerHTML = '';
  getHand(0).forEach((c, i) => {
    const can = st.turn === 0 && !st.challenging && !st.drew && ok(c);
    const el = mkCard(c, can);
    el.dataset.cid = c.id;
    el.onclick = () => {
      if (st.over || st.pending || st.paused || st.choosingColor || st.challenging || st.drew) return;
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
  const ring = document.getElementById('ring');
  if (ring) ring.classList.toggle('reverse', st.dir < 0);
  renderOdds();
  renderMatchHud();
  if (!st.over) saveRound();
}

function drawCard() {
  if (!st.deck.length) {
    const top = st.discard.pop();
    st.deck = st.discard.sort(() => Math.random() - 0.5);
    st.discard = [top];
  }
  return st.deck.pop();
}

/* the drawn card spins out of the deck, then Keep / Play appear under it */
function showDrawPop(card) {
  const pop = document.getElementById('draw-pop');
  const slot = document.getElementById('dp-face');
  const panel = document.getElementById('dp-panel');
  if (!pop || !slot) return;
  /* the turn may have ended in the 240 ms beat before the pop opens */
  if (!st.pending || st.over || st.turn !== 0) { st.pending = false; return; }

  /* the ring holds still while the player weighs Keep or Play */
  pauseTurnTimer();

  slot.innerHTML = '';
  const el = mkCard(card, false);
  el.classList.remove('play');
  el.style.animation = 'none';
  slot.appendChild(el);
  /* remember which card was drawn: the hand auto-sorts, so its slot can be
     anywhere — never assume it sits last */
  pop.dataset.cid = card.id;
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

function resolveDraw(kind) {
  const pop = document.getElementById('draw-pop');
  if (!pop || !st.pending) return;   // ignore a second tap while the draw is resolving
  const face = document.querySelector('#dp-face .card');
  const pile = toStage(document.getElementById('discard').getBoundingClientRect());
  const cid = Number(pop.dataset.cid);
  /* the drawn card was sorted into its colour/symbol group, so find it by id */
  const slotEl = document.querySelector('#h-0 .card[data-cid="' + cid + '"]');
  const dest = kind === 'play'
    ? pile
    : (slotEl ? toStage(slotEl.getBoundingClientRect()) : pile);

  let done = false;
  const finish = () => {
    if (done) return;              // animation end and the fallback must not both fire
    done = true;
    pop.classList.add('hidden');
    delete pop.dataset.cid;
    document.getElementById('dp-face').innerHTML = '';
    st.pending = false;
    if (kind === 'play') {
      const idx = getHand(0).findIndex(x => x.id === cid);
      if (idx >= 0) play(0, idx);
      else next();
    } else {
      next();
    }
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
  return name + ' ' + cardName(c);
}

function play(pl, idx) {
  if (st.over) return;
  /* the colour that was live on the table before this card — a Wild +4 is
     judged against it when the next seat challenges */
  const prevColor = st.color;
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
  const isWild = c.t === 'wild' || c.t === 'wild4';
  st.wild4 = null;
  st.discard.push(c);
  if (!isWild) st.color = c.c;
  st.val = c.v;
  sfx('card');
  haptic(12);
  if (pl === 0) {
    missionProgress('play_cards', 1);
    if (c.t === 'all') missionProgress('discard_all', 1);
    if (typeof tutorialOnPlay === 'function') tutorialOnPlay();
  }
  const who = PLAYER_NAMES[pl];
  const playedName = isWild ? cardName(c) : COLOR_NAMES[c.c] + ' ' + cardName(c);
  noteMove(who + ' played ' + playedName, isWild ? '#f4f4f6' : COLOR_HEX[c.c]);
  if (getHand(pl).length === 1) seatReaction(pl, 'UNO! One card left!');
  else if (c.t === 'skip') seatReaction(pl, 'Not this turn!');
  else if (c.t === 'rev') seatReaction(pl, 'Switching it up!');
  else if (c.t === 'draw2') seatReaction(pl, 'Take two!');
  else if (c.t === 'wild4') seatReaction(pl, 'Pick a colour!');
  else if (c.t === 'wild') seatReaction(pl, 'New colour!');
  else if (c.t === 'all') seatReaction(pl, 'Clear the colour!');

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

  /* Wild +4: remember the colour that was on the table and whether the
     thrower was still holding it — the challenge ruling is decided on this.
     A +4 that empties the hand wins outright, so no challenge follows. */
  if (!emptied && c.t === 'wild4') {
    st.wild4 = {
      by: pl,
      prevColor: prevColor,
      hadColor: getHand(pl).some(x => x.c === prevColor)
    };
  }

  /* Power Pack effects resolve before the next player is handed the turn.
     A card that empties the hand still wins outright, so effects only run
     when the round carries on. */
  let skippedSeat = -1;

  /* Wilds let the player name the colour. The AI decides at once, from the
     colours it holds most of; the human gets the four-colour picker. */
  let wildPending = false;
  if (!emptied && isWild) {
    if (pl === 0) {
      wildPending = true;
      st.choosingColor = true;   /* pile card stays neutral until a colour is named */
      cancelTurnTimer();
    } else {
      st.color = aiPickColor(hand);
    }
  }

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
    /* in duo the pair shares the win: seats 0+2 are yours, 1+3 the table's */
    const w = st.mode === 'duo' ? ((pl === 0 || pl === 2) ? 0 : 3) : pl;
    win(w);
    return;
  }
  if (getHand(pl).length === 1) {
    unoCall(pl);
    if (pl === 0) armUnoWatch();
  }

  if (wildPending) {
    /* the turn clock is already paused and the pile card stays neutral until the
       player names a colour; give the throw + emblem a beat to land first */
    setTimeout(() => { if (st.choosingColor) showWildPick(); }, 820);
    return;
  }
  if (isWild) {
    playColorSound(st.color);
    haptic(15);
    wildColorFx(pl);
    if (c.t === 'wild4') {
      startWild4Challenge();
    } else {
      next();
    }
    return;
  }
  if (c.t === 'draw2') {
    /* the next seat gets a chance to answer it with their own Draw Two */
    const victim = (pl + st.dir + 4) % 4;
    const carry = (st.stack && st.stack.t === 'draw2') ? st.stack.n : 0;
    st.stack = { t: 'draw2', n: carry + 2, to: victim };
    noteMove(PLAYER_NAMES[victim] + ' owes ' + st.stack.n + ' or can stack', '#ffd447');
    next(1);
    return;
  }
  if (c.t === 'skip') {
    powerSkipFx(skippedSeat);
    next(2);
    return;
  }
  if (c.t === 'rev') {
    st.dir = -st.dir;
    powerReverseFx();
    next();
    return;
  }
  next();
}

/* the colour an AI picks after throwing a wild: whatever it holds most of */
function aiPickColor(hand) {
  const counts = { red: 0, blue: 0, green: 0, yellow: 0 };
  hand.forEach(card => {
    if (counts[card.c] !== undefined) counts[card.c]++;
  });
  let best = COLORS[0];
  let bestN = -1;
  COLORS.forEach(col => {
    if (counts[col] > bestN) { bestN = counts[col]; best = col; }
  });
  if (bestN <= 0) return COLORS[Math.floor(Math.random() * COLORS.length)];
  return best;
}

/* ---------- wild colour picker ---------- */
function showWildPick() {
  const el = document.getElementById('wild-pick');
  if (!el) return;
  el.classList.remove('hidden', 'picked');
  const box = el.querySelector('.wp-box');
  if (box) {
    box.classList.remove('pop-in');
    void box.offsetWidth;
    box.classList.add('pop-in');
  }
}

function hideWildPick() {
  const el = document.getElementById('wild-pick');
  if (el) el.classList.add('hidden');
}

function resolveWild(color) {
  if (!st.choosingColor || COLORS.indexOf(color) === -1) return;
  const swatch = document.querySelector('.wp-swatch[data-color="' + color + '"]');
  if (swatch) swatch.classList.add('chosen');
  playColorSound(color);
  haptic(20);
  st.choosingColor = false;
  st.color = color;
  st.val = 'wild';
  setTimeout(() => {
    hideWildPick();
    document.querySelectorAll('.wp-swatch.chosen').forEach(n => n.classList.remove('chosen'));
  }, 170);
  noteMove('You changed the colour to ' + COLOR_NAMES[color], COLOR_HEX[color]);
  render();
  wildColorFx(0);
  const top = st.discard.slice(-1).pop();
  if (top && top.t === 'wild4') {
    startWild4Challenge();
  } else {
    next();
  }
}

/* ---------- Wild Draw Four: challenge or draw four (v0.10.0) ---------- */
/* After a Wild +4 is played and its colour named, the next seat decides:
   take 4 cards, or challenge the play. A challenge checks whether the thrower
   was still holding a card of the colour that had been on the table:
     · held it  → the play was illegal: the thrower draws 4, the challenger plays on
     · held none → the challenge fails: the challenger draws 6 and loses the turn */
function startWild4Challenge() {
  const info = st.wild4;
  if (!info) { next(); return; }
  const victim = (info.by + st.dir + 4) % 4;
  st.wild4 = { by: info.by, prevColor: info.prevColor, hadColor: info.hadColor, victim: victim };
  st.challenging = true;
  cancelTurnTimer();
  clearAiTimers();
  render();
  const colName = COLOR_NAMES[st.wild4.prevColor];
  noteMove(PLAYER_NAMES[victim] + ' — challenge the +4 or draw four?', '#ffd447');
  if (victim === 0) {
    showWild4Ask();
  } else {
    scheduleWild4Ai();
  }
}

/* the bot that has to answer the +4: it cannot see a hand, so it weighs the
   odds — a thrower left holding many cards was more likely to hold the colour */
function aiChallengesWild4(info) {
  const held = getHand(info.by).length;
  const chance = Math.min(0.78, 0.34 + held * 0.055);
  return Math.random() < chance;
}

function scheduleWild4Ai() {
  const info = st.wild4;
  if (!info || info.victim === 0) return;
  clearAiTimers();
  const think = 1500 + Math.random() * 1000;
  startTurnTimer(info.victim, think, null);
  st.aiTimers.push(setTimeout(() => {
    if (st.over || st.paused || !st.wild4) return;
    resolveWild4(aiChallengesWild4(st.wild4));
  }, think + 80));
}

function showWild4Ask() {
  const el = document.getElementById('wild4-ask');
  const info = st.wild4;
  if (!el || !info) return;
  const byName = info.by === 0 ? 'You' : PLAYER_NAMES[info.by];
  const hex = COLOR_HEX[info.prevColor];
  const colName = COLOR_NAMES[info.prevColor];
  const sub = document.getElementById('w4-sub');
  if (sub) {
    sub.innerHTML = (info.by === 0 ? 'You played' : byName + ' played')
      + ' Wild +4 and named <b style="color:' + hex + '">' + colName + '</b>.';
  }
  const note = document.getElementById('w4-note');
  if (note) {
    note.textContent = 'If they held a ' + colName + ' card, they draw 4. If not, you draw 6.';
  }
  el.classList.remove('hidden');
  const box = document.getElementById('w4-box');
  if (box) {
    box.classList.remove('pop-in');
    void box.offsetWidth;
    box.classList.add('pop-in');
  }
}

function hideWild4Ask() {
  const el = document.getElementById('wild4-ask');
  if (el) el.classList.add('hidden');
}

/* the human answers the +4: true = challenge, false = take the four cards */
function answerWild4(challenge) {
  if (!st.challenging || !st.wild4 || st.wild4.victim !== 0) return;
  sfx(challenge ? 'click' : 'draw');
  haptic(12);
  resolveWild4(!!challenge);
}

function resolveWild4(challenge) {
  const info = st.wild4;
  if (!info) return;
  st.wild4 = null;
  st.challenging = false;
  clearAiTimers();
  cancelTurnTimer();
  hideWild4Ask();
  const by = info.by;
  const victim = info.victim;
  const vName = victim === 0 ? 'You' : PLAYER_NAMES[victim];
  if (!challenge) {
    /* took the easy way out: four cards and the turn is gone */
    wild4TakeFx(victim);
    applyDrawPenalty(victim, 4, true);
    next(2);
    return;
  }
  wild4VerdictFx(info);
  if (info.hadColor) {
    applyDrawPenalty(by, 4, true);
    next(1);                     /* the challenger plays on */
  } else {
    applyDrawPenalty(victim, 6, true);
    next(2);                     /* six cards and the turn is lost */
  }
}

/* ---------- Draw Two / Wild Draw Four penalty ---------- */
/* The next seat takes 2 (or 4) cards from the deck and loses its turn.
   `quiet` skips the built-in stamp/ticker so the Wild +4 ruling can print its own. */
function applyDrawPenalty(victim, count, quiet) {
  const hand = getHand(victim);
  let taken = 0;
  for (let i = 0; i < count; i++) {
    const card = drawCard();
    if (!card) break;
    hand.push(card);
    taken++;
  }
  render();
  if (!taken) return;
  for (let i = 0; i < taken; i++) {
    setTimeout(() => {
      flyDrawToSeat(victim, null);
      sfx('draw');
    }, 130 + i * 190);
  }
  if (!quiet) penaltyFx(victim, taken);
  if (victim === 0) {
    const h0 = document.getElementById('h-0');
    if (h0) {
      h0.animate([
        { translate: '0 16px', opacity: 0.5 },
        { translate: '0 -3px', opacity: 1, offset: 0.65 },
        { translate: '0 0', opacity: 1 }
      ], { duration: 430, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
    }
    haptic([25, 40, 25]);
  }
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

function next(steps) {
  const n = steps || 1;
  st.drew = false;
  st.turn = ((st.turn + st.dir * n) % 4 + 4) % 4;
  render();
  if (!st.over) handOff(st.turn);
  if (st.turn !== 0 && !st.over) scheduleAi();
}

function ai(pl) {
  if (st.over || st.turn !== pl) return;
  const hand = getHand(pl);
  if (st.stack && st.stack.to === pl) {
    const answer = hand.findIndex(c => c.t === st.stack.t);
    if (answer !== -1) { play(pl, answer); return; }
    takeStack(pl);
    return;
  }
  const idx = aiChoose(pl, hand);
  if (idx !== -1) {
    play(pl, idx);
  } else {
    const drawn = drawCard();
    if (!drawn) { next(); return; }
    hand.push(drawn);
    const playable = ok(drawn);
    sfx('draw');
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

/* ---------- bot brains ---------- */
/* each seat has a temperament; the tier decides how carefully it plays */
const BOT_STYLE = { 1: 'attacker', 2: 'saver', 3: 'speedy' };

function aiScore(pl, hand, card, tier, style) {
  const nextSeat = (pl + st.dir + 4) % 4;
  const nextCount = getHand(nextSeat).length;
  const wild = card.t === 'wild' || card.t === 'wild4';
  let s = 0;
  /* wilds are the last resort — every bot holds them while a colour card fits */
  if (wild) s -= 40;
  if (card.t === 'draw2') s += nextCount <= 2 ? 34 : 8;
  if (card.t === 'skip') s += nextCount <= 2 ? 26 : 6;
  if (card.t === 'rev') s += 5;
  if (card.t === 'all') s += hand.length >= 4 ? 20 : -10;
  const same = hand.filter(x => x.c === card.c).length;
  s += same * 3;
  if (style === 'attacker' && !wild && card.t !== 'num') s += 12;
  if (style === 'saver' && wild) s -= 26;
  if (style === 'speedy') s += same * 2;
  if (tier === 'hard') {
    /* sit on the seat that is about to go out */
    if ((card.t === 'draw2' || card.t === 'skip') && nextCount <= 1) s += 22;
    if (card.t === 'all' && hand.length >= 3) s += 14;
    if (card.t === 'num' && nextCount <= 1) s -= 6;
  }
  return s;
}

function aiChoose(pl, hand) {
  const idxs = [];
  hand.forEach((c, i) => { if (ok(c)) idxs.push(i); });
  if (!idxs.length) return -1;
  const tier = st.aiTier || 'normal';
  if (tier === 'easy') return idxs[Math.floor(Math.random() * idxs.length)];
  const style = BOT_STYLE[pl] || 'speedy';
  let best = idxs[0];
  let bestS = -1e9;
  idxs.forEach(i => {
    const s = aiScore(pl, hand, hand[i], tier, style);
    if (s > bestS) { bestS = s; best = i; }
  });
  return best;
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
  if (pl !== 0) sfx('uno');
}

/* the human has to call it: miss the beat and a bot catches them */
function armUnoWatch() {
  clearUnoWatch();
  st.unoWatch = setTimeout(() => {
    st.unoWatch = null;
    if (st.over || st.paused) return;
    if (getHand(0).length !== 1) return;
    seatReaction(1, 'No UNO call — draw two!');
    noteMove('You forgot to call UNO — caught for 2', '#ff6a4d');
    applyDrawPenalty(0, 2);
  }, 3000);
}

function clearUnoWatch() {
  if (st.unoWatch) clearTimeout(st.unoWatch);
  st.unoWatch = null;
}

/* take the whole Draw Two pile and lose the turn */
function takeStack(pl) {
  const n = st.stack ? st.stack.n : 0;
  st.stack = null;
  if (!n) return;
  noteMove(PLAYER_NAMES[pl] + ' takes ' + n + ' cards', '#ff6a4d');
  applyDrawPenalty(pl, n);
  next(1);
}

/* ---------- match scoring ---------- */
const CARD_POINTS = { num: 5, all: 30, skip: 20, rev: 20, draw2: 20, wild: 50, wild4: 50 };
const MATCH_TARGET = 500;

function handPoints(hand) {
  return (hand || []).reduce((n, c) => n + (CARD_POINTS[c.t] || 5), 0);
}

/* the winner banks whatever the other three are still holding */
function awardRoundPoints(w) {
  if (!Array.isArray(st.matchScore) || st.matchScore.length !== 4) st.matchScore = [0, 0, 0, 0];
  let pts = 0;
  for (let i = 0; i < 4; i++) if (i !== w) pts += handPoints(getHand(i));
  st.matchScore[w] += pts;
  return pts;
}

/* cards the player cannot see yet: the whole deck minus the pile and their hand */
function unseenByColor() {
  const mode = st.mode;
  const total = { red: 0, blue: 0, green: 0, yellow: 0, wild: 0 };
  COLORS.forEach(c => {
    total[c] = 18 + 1 + (mode === 'funpack' ? 1 : 0);
    if (mode === 'powerpack') total[c] += 5;          /* 2 skip, 1 reverse, 2 draw two */
  });
  if (mode === 'powerpack') total.wild = 8;
  (st.discard || []).concat(getHand(0) || []).forEach(c => {
    if (total[c.c] !== undefined) total[c.c] = Math.max(0, total[c.c] - 1);
  });
  return total;
}

function renderOdds() {
  const el = document.getElementById('odds');
  if (!el) return;
  if (!st.showOdds || st.mode === 'duo' || st.mode === 'daily') {
    /* the daily deal is seeded but still a normal deck, so counts hold */
  }
  el.classList.toggle('hidden', !st.showOdds);
  if (!st.showOdds) return;
  const u = unseenByColor();
  const chip = (c, n) => '<span class="odd"><i class="' + c + '"></i>' + n + '</span>';
  el.innerHTML = chip('red', u.red) + chip('blue', u.blue) + chip('green', u.green)
    + chip('yellow', u.yellow) + '<span class="odd"><i class="wild"></i>' + u.wild + '</span>';
}

function renderMatchHud() {
  const pill = document.getElementById('match-pill');
  if (!pill) return;
  const score = Array.isArray(st.matchScore) ? st.matchScore : [0, 0, 0, 0];
  const top = Math.max(...score);
  pill.hidden = top === 0;
  const pts = document.getElementById('match-pts');
  if (pts) pts.textContent = score[0];
}

function win(w) {
  clearAiTimers();
  cancelTurnTimer();
  clearUnoWatch();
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
    if (st.mode === 'powerpack') {
      cg = 300;
      tg = 50;
    } else {
      cg = 200 * m;
      tg = st.mode === 'contest' ? 150 : 35 * m;
    }
    st.coins += cg;
    st.trophies += tg;
    s.wins++;
    s.streak++;
    if (s.streak > s.bestStreak) s.bestStreak = s.streak;
  } else {
    cg = st.mode === 'powerpack' ? 30 : 20 * m;
    st.coins += cg;
    s.streak = 0;
  }
  /* the stake came off before the deal; a win returns it doubled */
  let pot = 0;
  if (st.stakeLive) {
    if (won) { pot = st.stakeLive; st.coins += st.stakeLive * 2; cg += pot; }
    st.stakeLive = 0;
    const stakePill = document.getElementById('stake-pill');
    if (stakePill) stakePill.hidden = true;
  }
  st.choosingColor = false;
  st.challenging = false;
  st.wild4 = null;
  hideWildPick();
  hideWild4Ask();
  /* round points: the winner banks whatever the other three are holding */
  const roundPts = awardRoundPoints(w);
  const scores = st.matchScore.slice();
  const champion = scores[w] >= MATCH_TARGET;
  if (champion) st.matchScore = [0, 0, 0, 0];
  st.lastResult = { won: won, cg: cg, tg: tg, streak: s.streak, mode: st.mode, round: st.round, timeUp: st.timeUp, winner: w, pts: roundPts, champion: champion };
  missionProgress('play_rounds', 1);
  if (won) missionProgress('win_rounds', 1);
  missionSet('win_streak', s.streak);
  clearRound();
  writeSave();
  refreshLobby();
  updateStreakHud();
  closeCoach(true);
  haptic(won ? [40, 60, 120] : 40);

  const box = document.getElementById('result');
  box.classList.remove('hidden', 'win', 'lose');
  box.classList.add(won ? 'win' : 'lose');

  document.getElementById('res-kicker').textContent = champion
    ? 'MATCH WON · ' + MATCH_TARGET + ' CLUB'
    : (st.timeUp
      ? 'TIME UP · ROUND ' + st.round
      : 'ROUND ' + st.round + (won ? ' WON' : ' OVER'));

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
  const note = won && s.streak >= 2
    ? s.streak + ' wins in a row — keep the streak alive!'
    : 'Win rate ' + Math.round((s.wins / s.games) * 100) + '% · Best streak ' + s.bestStreak;
  const board = scores.map((n, i) =>
    '<span class="rb-row' + (i === w ? ' on' : '') + '"><b>' + (i === 0 ? 'You' : PLAYER_NAMES[i]) + '</b><i>' + n + '</i></span>'
  ).join('');
  extra.innerHTML = '<div class="res-board">' + board + '</div>'
    + '<div class="res-board-foot">' + (champion ? 'You took the match at ' + MATCH_TARGET + '!' : 'Round points +' + roundPts + ' · first to ' + MATCH_TARGET) + '</div>'
    + '<div class="res-note">' + note + '</div>';

  show('lobby-screen');
  const ls = document.getElementById('lobby-screen');
  if (ls) ls.classList.remove('enter');
  const shareBtn = document.getElementById('res-share');
  if (shareBtn) shareBtn.hidden = false;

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

/* ---------- resume a saved round ---------- */
function resumeRound() {
  const r = peekRound();
  if (!r) { toast('No saved round to continue'); clearRound(); refreshLobby(); return; }
  clearAiTimers();
  cancelTurnTimer();
  hideResult();
  closeCoach(true);
  document.getElementById('pause').classList.add('hidden');
  st.paused = false;
  st.pending = false;
  st.drew = false;
  st.choosingColor = false;
  hideWildPick();
  st.challenging = false;
  st.wild4 = null;
  hideWild4Ask();
  modalChoice = null;
  st.mode = r.mode;
  st.round = r.round || ((st.round || 0) + 1);
  st.timeUp = false;
  st.lastResult = null;
  st.over = false;
  st.deck = r.deck;
  st.discard = r.discard;
  st.hands = r.hands;
  st.turn = Math.min(3, Math.max(0, r.turn | 0));
  st.color = COLOR_NAMES[r.color] ? r.color : 'red';
  st.val = r.val;
  st.deckPeak = r.deckPeak || r.deck.length || 1;
  st.dir = r.dir === -1 ? -1 : 1;
  /* a Wild +4 that was still waiting for its challenge ruling */
  const w4 = r.wild4;
  if (w4 && typeof w4.by === 'number' && typeof w4.victim === 'number' && COLOR_HEX[w4.prevColor]) {
    st.wild4 = { by: w4.by | 0, prevColor: w4.prevColor, hadColor: !!w4.hadColor, victim: w4.victim | 0 };
    st.challenging = true;
  }
  st.dealt = true;
  st.shownColor = undefined;
  document.getElementById('mode-lbl').textContent = MODE_LABELS[st.mode] || MODE_LABELS.classic;
  const disc = document.getElementById('discard');
  if (disc) disc.classList.remove('incoming');
  startTimer(typeof r.sec === 'number' ? r.sec : 179);
  show('game-screen');
  spawnMotes();
  updateStreakHud();
  render();
  noteMove('Round ' + st.round + ' resumed — ' + (st.turn === 0 ? 'your move' : PLAYER_NAMES[st.turn] + ' is up'), '#ffd447');
  sfx('resume');
  if (st.wild4) {
    const v = st.wild4.victim;
    if (v === 0) setTimeout(() => { if (st.wild4 && !st.paused) showWild4Ask(); }, 500);
    else setTimeout(() => { if (st.wild4 && !st.paused) scheduleWild4Ai(); }, 500);
  } else if (st.turn === 0) {
    setTimeout(() => { if (!st.over && st.turn === 0 && !st.paused) handOff(0); }, 500);
  } else {
    setTimeout(() => { if (!st.over && st.turn !== 0 && !st.paused) { handOff(st.turn); scheduleAi(); } }, 500);
  }
}
