const COLORS = ['red', 'blue', 'green', 'yellow'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
const CHATS = ['Hi!', 'Nice move!', 'Watch out! 🔥', 'UNO time!', 'Good luck!', 'Haha! 😄'];

const st = {
  sfx: true,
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
  chatIdx: 0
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

let ctx = null;
function beep(f, t, d) {
  if (!st.sfx) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = t || 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (d || 0.12));
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + (d || 0.12));
  } catch (e) {}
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
const iv = setInterval(() => {
  p += 25;
  const fill = document.getElementById('bar-fill');
  const txt = document.getElementById('bar-txt');
  if (fill) fill.style.width = Math.min(p, 100) + '%';
  if (txt) txt.textContent = 'Shuffling 76 Letter Cards... ' + Math.min(p, 100) + '%';
  if (p >= 100) {
    clearInterval(iv);
    setTimeout(() => show('lobby-screen'), 250);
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

const sfxBtn = document.getElementById('sfx-btn');
sfxBtn.onclick = () => {
  st.sfx = !st.sfx;
  document.getElementById('sfx-lbl').textContent = st.sfx ? 'SFX ON' : 'SFX OFF';
  sfxBtn.classList.toggle('off', !st.sfx);
  beep(520, 'triangle', 0.1);
};

document.querySelectorAll('.m-card').forEach(c => {
  c.onclick = () => {
    beep(620, 'triangle', 0.12);
    start(c.getAttribute('data-mode') || 'classic');
  };
});

document.getElementById('qck-btn').onclick = () => {
  beep(660, 'triangle', 0.12);
  start('classic');
};

document.getElementById('how-btn').onclick = () => {
  beep(480);
  modal('How to Play Letter UNO',
    '<ul class="m-list">'
    + '<li><b>76-card deck:</b> red, blue, green and yellow. Letters A–I (two of each) plus one same-colour <b>Discard All</b> card.</li>'
    + '<li>Match the top card by <b>colour</b> or by <b>letter</b>.</li>'
    + '<li><b>Discard All</b> clears every card of that colour from your hand.</li>'
    + '<li>You may draw at any time, even when you hold a playable card.</li>'
    + '</ul>');
};

document.getElementById('day-btn').onclick = () => {
  beep(780, 'triangle', 0.2);
  st.coins += 250;
  document.getElementById('coins').textContent = st.coins.toLocaleString();
  modal('Daily Bonus Claimed', '<p>You received <b>+250 coins</b>.</p>');
};

document.getElementById('back-btn').onclick = () => {
  st.over = true;
  clearInterval(st.timerId);
  show('lobby-screen');
};

document.getElementById('m-ok').onclick = () => {
  const c = modalChoice;
  modalChoice = null;
  closeModal();
  if (c && c.onYes) c.onYes();
};

document.getElementById('m-no').onclick = () => {
  const c = modalChoice;
  modalChoice = null;
  closeModal();
  if (c && c.onNo) c.onNo();
};
document.getElementById('uno-btn').onclick = () => { beep(880, 'triangle', 0.22); sayBubble('UNO! 🔥'); };
document.getElementById('chat-btn').onclick = () => {
  beep(600, 'sine', 0.08);
  st.chatIdx = (st.chatIdx + 1) % CHATS.length;
  sayBubble(CHATS.slice(st.chatIdx, st.chatIdx + 1).pop());
};
function startTimer() {
  clearInterval(st.timerId);
  st.sec = 179;
  const update = () => {
    const m = String(Math.floor(st.sec / 60)).padStart(2, '0');
    const s = String(st.sec % 60).padStart(2, '0');
    document.getElementById('timer').textContent = m + ':' + s;
    const pill = document.querySelector('.timer-pill');
    if (pill) pill.classList.toggle('warn', st.sec <= 30);
    if (st.sec > 0 && !st.over) st.sec--;
  };
  update();
  st.timerId = setInterval(update, 1000);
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
  return d.sort(() => Math.random() - 0.5);
}

function start(mode) {
  clearAiTimers();
  st.pending = false;
  modalChoice = null;
  st.mode = mode;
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

  sayBubble('Hi!');
  startTimer();
  show('game-screen');
  render();
  requestAnimationFrame(() => requestAnimationFrame(dealAnimate));
}

function ok(card) {
  return card.c === st.color || card.v === st.val;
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

/* card leaves the hand, arcs across the table and lands on the pile */
function throwToPile(srcRect, card) {
  const to = toStage(document.getElementById('discard').getBoundingClientRect());
  const landing = document.querySelector('#discard .card');
  if (!srcRect || !landing) return;
  const from = toStage(srcRect);
  const layer = document.getElementById('fly-layer');
  if (!layer) return;

  const el = landing.cloneNode(true);
  el.classList.add('flying-card');
  el.style.position = 'absolute';
  el.style.margin = '0';
  el.style.left = '0';
  el.style.top = '0';
  el.style.width = from.w + 'px';
  el.style.height = from.h + 'px';
  el.style.animation = 'none';
  el.style.zIndex = '5';
  layer.appendChild(el);

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const s = to.w / from.w;

  const anim = el.animate([
    { transform: `translate(${from.x}px, ${from.y}px) rotate(0deg) scale(1)`,
      filter: 'drop-shadow(0 10px 14px rgba(0,0,0,.3))', offset: 0 },
    { transform: `translate(${from.x + dx * 0.45}px, ${from.y + dy * 0.45 - 86}px) rotate(-17deg) scale(${Math.min(1.02, (1 + s) / 2 + 0.04)})`,
      filter: 'drop-shadow(0 26px 26px rgba(0,0,0,.4))', offset: 0.46 },
    { transform: `translate(${from.x + dx * 0.82}px, ${from.y + dy * 0.82 - 22}px) rotate(-6deg) scale(${s * 1.05})`,
      offset: 0.82 },
    { transform: `translate(${to.x}px, ${to.y}px) rotate(0deg) scale(${s})`,
      filter: 'drop-shadow(0 8px 12px rgba(0,0,0,.35))', offset: 1 }
  ], { duration: 430, easing: 'cubic-bezier(.2,.85,.25,1)' });

  anim.onfinish = () => {
    el.remove();
    landing.animate(
      [{ transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
      { duration: 190, easing: 'cubic-bezier(.2,.9,.3,1)' }
    );
  };
  setTimeout(() => el.remove(), 700);
}

/* the played symbol blows up over the table, like the reference */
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
  const pitch = n > 8 ? 52 : 62;           // straight row, no arc
  cards.forEach((el, i) => {
    const x = (i - (n - 1) / 2) * pitch;
    el.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
    el.style.zIndex = String(10 + i);
  });
}

function render() {
  const rc = { red: '#ff5a4d', blue: '#3f95f2', green: '#3fd06a', yellow: '#ffd733' };
  const glow = document.querySelector('.pile-glow');
  if (glow) glow.style.setProperty('--turn', rc[st.color]);

  const dp = document.getElementById('discard');
  dp.innerHTML = '';
  dp.appendChild(mkCard(st.discard.slice(-1).pop(), false));
  document.getElementById('deck-cnt').textContent = st.deck.length;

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
    if (can) el.onclick = () => play(0, i);
    h0.appendChild(el);
  });
  layoutHand();
  h0.classList.toggle('locked', st.turn !== 0);
  document.querySelector('.me-corner').classList.toggle('turn', st.turn === 0);

  const nm = ['Your Turn', 'brooooo. 02...', 'Nathalia...', 'BuBu...'];
  document.getElementById('turn-lbl').textContent = nm.slice(st.turn, st.turn + 1).pop();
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
  if (st.turn !== 0 || st.over || st.pending) return;
  beep(360);
  const deckEl = document.querySelector('.deck');
  if (deckEl) {
    deckEl.classList.add('drawing');
    setTimeout(() => deckEl.classList.remove('drawing'), 380);
  }
  const drawn = drawCard();
  getHand(0).push(drawn);
  render();

  // a drawn card that fits may be thrown immediately — the player decides
  if (ok(drawn)) {
    st.pending = true;
    setTimeout(() => showDrawPop(drawn), 240);
  } else {
    flyDrawToHand(() => next());
  }
};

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
    if (last) {
      last.style.visibility = '';
      const base = last.style.transform || '';
      last.animate(
        [{ transform: base + ' translateY(-6px) scale(1.05)' },
         { transform: base + ' translateY(0) scale(1)' }],
        { duration: 170, easing: 'cubic-bezier(.2,.9,.3,1)' }
      );
    }
    puff();
    done();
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
  let srcRect = null;
  if (pl === 0) {
    const els = document.querySelectorAll('#h-0 .card');
    if (els[idx]) srcRect = els[idx].getBoundingClientRect();
  } else {
    const backs = document.querySelectorAll('#h-' + pl + ' > div');
    if (backs.length) srcRect = backs[backs.length - 1].getBoundingClientRect();
  }

  const hand = getHand(pl);
  const c = hand.splice(idx, 1).pop();
  st.discard.push(c);
  st.color = c.c;
  st.val = c.v;
  beep(540, 'triangle', 0.14);

  if (c.t === 'all') {
    const kept = hand.filter(x => x.c !== c.c);
    st.hands.splice(pl, 1, kept);
    if (pl === 0) sayBubble('DISCARD ALL!');
  }

  const emptied = !getHand(pl).length;
  render();
  if (srcRect) {
    throwToPile(srcRect, c);
    setTimeout(() => playFlourish(c), 340);
  }

  if (emptied) {
    st.over = true;
    clearInterval(st.timerId);
    win(pl);
    return;
  }
  next();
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
  st.aiTimers.push(setTimeout(() => {
    if (st.over || st.turn === 0) return;
    st.aiTimers.push(setTimeout(() => ai(st.turn), commit));
  }, think));
}

function next() {
  st.turn = (st.turn + 1) % 4;
  render();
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
    hand.push(drawn);
    render();
    if (ok(drawn)) {
      st.aiTimers.push(setTimeout(() => {
        if (!st.over && st.turn === pl) play(pl, getHand(pl).length - 1);
      }, 520));
    } else {
      st.aiTimers.push(setTimeout(() => { if (!st.over) next(); }, 320));
    }
  }
}

function win(w) {
  clearAiTimers();
  const m = st.mode === 'gowild' ? 2 : 1;
  if (w === 0) {
    const cg = 200 * m;
    const tg = st.mode === 'contest' ? 150 : 35 * m;
    st.coins += cg;
    st.trophies += tg;
    document.getElementById('coins').textContent = st.coins.toLocaleString();
    document.getElementById('trophies').textContent = st.trophies.toLocaleString();
    beep(880, 'triangle', 0.35);
    modal('Victory', `<p>You emptied your hand first!</p><p><b>+${cg} coins</b> &nbsp;·&nbsp; <b>+${tg} trophies</b></p>`);
  } else {
    const nm = ['You', 'brooooo. 02', 'Nathalia', 'BuBu'];
    modal('Round Over', `<p><b>${nm.slice(w, w + 1).pop()}</b> won this round. Try again to claim the crown.</p>`);
  }
  show('lobby-screen');
}
