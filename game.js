const COLORS = ['red', 'blue', 'green', 'yellow'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
const CHATS = ['Hi!', 'Nice move!', 'Watch out! 🔥', 'UNO time!', 'Good luck!', 'Haha! 😄'];
const st = { sfx: true, coins: 2450, trophies: 15684, mode: 'classic', deck: new Array(0), discard: new Array(0), hands: new Array(4), turn: 0, color: 'red', val: 'A', over: false, sec: 179, timerId: null, chatIdx: 0 };

let ctx = null;
function beep(f, t, d) {
  if (!st.sfx) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = t || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (d || 0.12));
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + (d || 0.12));
  } catch (e) {}
}

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

let p = 0;
const iv = setInterval(() => {
  p += 25;
  document.getElementById('bar-fill').style.width = Math.min(p, 100) + '%';
  document.getElementById('bar-txt').textContent = 'Shuffling 76 Letter Cards... ' + Math.min(p, 100) + '%';
  if (p >= 100) { clearInterval(iv); setTimeout(() => show('lobby-screen'), 300); }
}, 200);

function sayBubble(msg) {
  const b = document.getElementById('speech');
  b.textContent = msg;
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = 'popBubble 0.25s ease-out';
}

document.getElementById('sfx-btn').onclick = e => { st.sfx = !st.sfx; e.target.textContent = st.sfx ? '🔊 SFX ON' : '🔇 SFX OFF'; beep(520, 'triangle', 0.1); };
document.querySelectorAll('.m-card').forEach(c => c.onclick = () => { beep(620, 'triangle', 0.12); start(c.dataset.mode); });
document.getElementById('qck-btn').onclick = () => { beep(660, 'triangle', 0.12); start('classic'); };
document.getElementById('how-btn').onclick = () => { beep(480); modal('📖 How to Play Letter UNO', '<p>• <b>76-Card Deck:</b> Red, Blue, Green, Yellow • Letters A–I (2 each) + same-color <b>Discard All (🔥)</b>.<br>• Match top card by <b>Color</b> or <b>Letter</b>.<br>• <b>Discard All (🔥)</b> clears all cards of that color from your hand!<br>• You may draw anytime even with a playable match.</p>'); };
document.getElementById('day-btn').onclick = () => { beep(780, 'triangle', 0.2); st.coins += 250; document.getElementById('coins').textContent = st.coins.toLocaleString(); modal('🎁 Daily Bonus Claimed!', '<p>You received <b>+250 Coins</b>!</p>'); };
document.getElementById('back-btn').onclick = () => { st.over = true; clearInterval(st.timerId); show('lobby-screen'); };
document.getElementById('m-ok').onclick = () => document.getElementById('modal').classList.add('hidden');
document.getElementById('uno-btn').onclick = () => { beep(880, 'triangle', 0.22); sayBubble('UNO! 🔥'); };
document.getElementById('chat-btn').onclick = () => { beep(600, 'sine', 0.08); st.chatIdx = (st.chatIdx + 1) % CHATS.length; sayBubble(CHATS.at(st.chatIdx)); };

function modal(t, h) { document.getElementById('m-title').textContent = t; document.getElementById('m-body').innerHTML = h; document.getElementById('modal').classList.remove('hidden'); }
function startTimer() {
  clearInterval(st.timerId);
  st.sec = 179;
  const update = () => {
    const m = String(Math.floor(st.sec / 60)).padStart(2, '0');
    const s = String(st.sec % 60).padStart(2, '0');
    document.getElementById('timer').textContent = m + ':' + s;
    if (st.sec > 0 && !st.over) st.sec--;
  };
  update();
  st.timerId = setInterval(update, 1000);
}

function build(mode) {
  const d = new Array(0);
  COLORS.forEach(c => {
    LETTERS.forEach(l => { d.push({ c, v: l, t: 'num' }, { c, v: l, t: 'num' }); });
    d.push({ c, v: '🔥', t: 'all' });
    if (mode === 'funpack') d.push({ c, v: '🔥', t: 'all' });
  });
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = d.at(i); d.splice(i, 1, d.at(j)); d.splice(j, 1, tmp);
  }
  return d;
}

function start(mode) {
  st.mode = mode; st.deck = build(mode); st.hands = [new Array(0), new Array(0), new Array(0), new Array(0)]; st.turn = 0; st.over = false;
  const lbl = { classic: 'CLASSIC • 76 CARDS', gowild: 'GO WILD • 2× REWARDS', funpack: 'FUN PACK • EXTRA DISCARD ALL', contest: 'CONTEST • +150 TROPHIES' };
  document.getElementById('mode-lbl').textContent = lbl[mode];
  for (let r = 0; r < 7; r++) for (let pl = 0; pl < 4; pl++) st.hands.at(pl).push(st.deck.pop());
  let first = st.deck.pop();
  while (first.t === 'all') { st.deck.unshift(first); first = st.deck.pop(); }
  st.discard = [first]; st.color = first.c; st.val = first.v;
  sayBubble('Hi!');
  startTimer();
  show('game-screen');
  render();
}

function ok(card) { return card.c === st.color || card.v === st.val; }

function mkCard(card, play) {
  const el = document.createElement('div');
  el.className = 'card c-' + card.c + (play ? ' play' : '');
  el.innerHTML = `<span class="tl">${card.v}</span><div class="ov"><span>${card.v}</span></div><span class="br">${card.v}</span>`;
  return el;
}

function render() {
  const rc = { red: '#ff3b30', blue: '#2b8cff', green: '#32d74b', yellow: '#ffd60a' };
  document.getElementById('ring').style.borderColor = rc[st.color];
  const dp = document.getElementById('discard'); dp.innerHTML = ''; dp.appendChild(mkCard(st.discard.at(-1), false));
  document.getElementById('deck-cnt').textContent = st.deck.length;

  Array.of(1, 2, 3).forEach(pl => {
    document.getElementById('c-' + pl).textContent = st.hands.at(pl).length;
    const h = document.getElementById('h-' + pl); h.innerHTML = '';
    st.hands.at(pl).forEach(() => h.appendChild(document.createElement('div')));
  });

  const h0 = document.getElementById('h-0'); h0.innerHTML = '';
  st.hands.at(0).forEach((c, i) => {
    const can = st.turn === 0 && ok(c);
    const el = mkCard(c, can);
    if (can) el.onclick = () => play(0, i);
    h0.appendChild(el);
  });

  const nm = ['Your Turn', 'brooooo. 02...', 'Nathalia...', 'BuBu...'];
  document.getElementById('turn-lbl').textContent = nm.at(st.turn);
}

function drawCard() {
  if (!st.deck.length) { const top = st.discard.pop(); st.deck = st.discard.sort(() => Math.random() - 0.5); st.discard = [top]; }
  return st.deck.pop();
}

document.getElementById('draw-btn').onclick = () => {
  if (st.turn !== 0 || st.over) return;
  beep(360); st.hands.at(0).push(drawCard()); next();
};

function play(pl, idx) {
  if (st.over) return;
  const c = st.hands.at(pl).splice(idx, 1).at(0);
  st.discard.push(c); st.color = c.c; st.val = c.v; beep(540, 'triangle', 0.14);
  if (c.t === 'all') {
    st.hands.splice(pl, 1, st.hands.at(pl).filter(x => x.c !== c.c));
    if (pl === 0) sayBubble('DISCARD ALL! 🔥');
  }
  if (!st.hands.at(pl).length) { st.over = true; clearInterval(st.timerId); render(); win(pl); return; }
  next();
}

function next() {
  st.turn = (st.turn + 1) % 4; render();
  if (st.turn !== 0 && !st.over) setTimeout(() => ai(st.turn), st.mode === 'gowild' ? 450 : 850);
}

function ai(pl) {
  if (st.over || st.turn !== pl) return;
  const idx = st.hands.at(pl).findIndex(ok);
  if (idx !== -1) play(pl, idx); else { st.hands.at(pl).push(drawCard()); next(); }
}

function win(w) {
  const m = st.mode === 'gowild' ? 2 : 1;
  if (w === 0) {
    const cg = 200 * m, tg = st.mode === 'contest' ? 150 : 35 * m;
    st.coins += cg; st.trophies += tg;
    document.getElementById('coins').textContent = st.coins.toLocaleString();
    document.getElementById('trophies').textContent = st.trophies.toLocaleString();
    beep(880, 'triangle', 0.35);
    modal('🏆 Victory!', `<p>You emptied your hand first!<br><b>+${cg} Coins</b> • <b>+${tg} Trophies</b></p>`);
  } else {
    const nm = ['You', 'brooooo. 02', 'Nathalia', 'BuBu'];
    modal('Game Over', `<p><b>${nm.at(w)}</b> won this round! Try again to claim the crown.</p>`);
  }
  show('lobby-screen');
}
