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
  const d = [];
  COLORS.forEach(c => {
    LETTERS.forEach(l => {
      d.push({ c, v: l, t: 'num' }, { c, v: l, t: 'num' });
    });
    d.push({ c, v: '🔥', t: 'all' });
    if (mode === 'funpack') d.push({ c, v: '🔥', t: 'all' });
  });
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = d[i];
    d[i] = d[j];
    d[j] = tmp;
  }
  return d;
}

function start(mode) {
  st.mode = mode;
  st.deck = build(mode);
  st.hands = [[], [], [], []];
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
      st.hands[pl].push(st.deck.pop());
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
}

function ok(card) {
  return card.c === st.color || card.v === st.val;
}

function mkCard(card, play) {
  const el = document.createElement('div');
  el.className = 'card c-' + card.c + (play ? ' play' : '');
  el.innerHTML = `<span class="tl">${card.v}</span><div class="ov"><span>${card.v}</span></div><span class="br">${card.v}</span>`;
  return el;
}

function render() {
  const rc = { red: '#ff3b30', blue: '#2b8cff', green: '#32d74b', yellow: '#ffd60a' };
  document.getElementById('ring').style.borderColor = rc[st.color];

  const dp = document.getElementById('discard');
  dp.innerHTML = '';
  dp.appendChild(mkCard(st.discard[st.discard.length - 1], false));
  document.getElementById('deck-cnt').textContent = st.deck.length;

  [1, 2, 3].forEach(pl => {
    document.getElementById('c-' + pl).textContent = st.hands[pl].length;
    const h = document.getElementById('h-' + pl);
    h.innerHTML = '';
    st.hands[pl].forEach(() => h.appendChild(document.createElement('div')));
  });

  const h0 = document.getElementById('h-0');
  h0.innerHTML = '';
  st.hands[0].forEach((c, i) => {
    const can = st.turn === 0 && ok(c);
    const el = mkCard(c, can);
    if (can) el.onclick = () => play(0, i);
    h0.appendChild(el);
  });

  const nm = ['Your Turn', 'brooooo. 02...', 'Nathalia...', 'BuBu...'];
  document.getElementById('turn-lbl').textContent = nm[st.turn];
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
  if (st.turn !== 0 || st.over) return;
  beep(360);
  st.hands[0].push(drawCard());
  next();
};

function play(pl, idx) {
  if (st.over) return;
  const c = st.hands[pl].splice(idx, 1)[0];
  st.discard.push(c);
  st.color = c.c;
  st.val = c.v;
  beep(540, 'triangle', 0.14);

  if (c.t === 'all') {
    st.hands[pl] = st.hands[pl].filter(x => x.c !== c.c);
    if (pl === 0) sayBubble('DISCARD ALL! 🔥');
  }

  if (!st.hands[pl].length) {
    st.over = true;
    clearInterval(st.timerId);
    render();
    win(pl);
    return;
  }
  next();
}

function next() {
  st.turn = (st.turn + 1) % 4;
  render();
  if (st.turn !== 0 && !st.over) {
    setTimeout(() => ai(st.turn), st.mode === 'gowild' ? 450 : 850);
  }
}

function ai(pl) {
  if (st.over || st.turn !== pl) return;
  const idx = st.hands[pl].findIndex(ok);
  if (idx !== -1) {
    play(pl, idx);
  } else {
    st.hands[pl].push(drawCard());
    next();
  }
}

function win(w) {
  const m = st.mode === 'gowild' ? 2 : 1;
  if (w === 0) {
    const cg = 200 * m;
    const tg = st.mode === 'contest' ? 150 : 35 * m;
    st.coins += cg;
    st.trophies += tg;
    document.getElementById('coins').textContent = st.coins.toLocaleString();
    document.getElementById('trophies').textContent = st.trophies.toLocaleString();
    beep(880, 'triangle', 0.35);
    modal('🏆 Victory!', `<p>You emptied your hand first!<br><b>+${cg} Coins</b> • <b>+${tg} Trophies</b></p>`);
  } else {
    const nm = ['You', 'brooooo. 02', 'Nathalia', 'BuBu'];
    modal('Game Over', `<p><b>${nm[w]}</b> won this round! Try again to claim the crown.</p>`);
  }
  show('lobby-screen');
}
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
    LETTERS.forEach(l => {
      d.push({ c, v: l, t: 'num' }, { c, v: l, t: 'num' });
    });
    d.push({ c, v: '🔥', t: 'all' });
    if (mode === 'funpack') d.push({ c, v: '🔥', t: 'all' });
  });
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = d.at(i);
    d.splice(i, 1, d.at(j));
    d.splice(j, 1, tmp);
  }
  return d;
}

function start(mode) {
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
      st.hands.at(pl).push(st.deck.pop());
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
}

function ok(card) {
  return card.c === st.color || card.v === st.val;
}

function mkCard(card, play) {
  const el = document.createElement('div');
  el.className = 'card c-' + card.c + (play ? ' play' : '');
  el.innerHTML = `<span class="tl">${card.v}</span><div class="ov"><span>${card.v}</span></div><span class="br">${card.v}</span>`;
  return el;
}

function render() {
  const rc = { red: '#ff3b30', blue: '#2b8cff', green: '#32d74b', yellow: '#ffd60a' };
  document.getElementById('ring').style.borderColor = rc[st.color];

  const dp = document.getElementById('discard');
  dp.innerHTML = '';
  dp.appendChild(mkCard(st.discard.at(-1), false));
  document.getElementById('deck-cnt').textContent = st.deck.length;

  Array.of(1, 2, 3).forEach(pl => {
    document.getElementById('c-' + pl).textContent = st.hands.at(pl).length;
    const h = document.getElementById('h-' + pl);
    h.innerHTML = '';
    st.hands.at(pl).forEach(() => h.appendChild(document.createElement('div')));
  });

  const h0 = document.getElementById('h-0');
  h0.innerHTML = '';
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
  if (!st.deck.length) {
    const top = st.discard.pop();
    st.deck = st.discard.sort(() => Math.random() - 0.5);
    st.discard = [top];
  }
  return st.deck.pop();
}

document.getElementById('draw-btn').onclick = () => {
  if (st.turn !== 0 || st.over) return;
  beep(360);
  st.hands.at(0).push(drawCard());
  next();
};

function play(pl, idx) {
  if (st.over) return;
  const c = st.hands.at(pl).splice(idx, 1).at(0);
  st.discard.push(c);
  st.color = c.c;
  st.val = c.v;
  beep(540, 'triangle', 0.14);

  if (c.t === 'all') {
    st.hands.splice(pl, 1, st.hands.at(pl).filter(x => x.c !== c.c));
    if (pl === 0) sayBubble('DISCARD ALL! 🔥');
  }

  if (!st.hands.at(pl).length) {
    st.over = true;
    clearInterval(st.timerId);
    render();
    win(pl);
    return;
  }
  next();
}

function next() {
  st.turn = (st.turn + 1) % 4;
  render();
  if (st.turn !== 0 && !st.over) {
    setTimeout(() => ai(st.turn), st.mode === 'gowild' ? 450 : 850);
  }
}

function ai(pl) {
  if (st.over || st.turn !== pl) return;
  const idx = st.hands.at(pl).findIndex(ok);
  if (idx !== -1) {
    play(pl, idx);
  } else {
    st.hands.at(pl).push(drawCard());
    next();
  }
}

function win(w) {
  const m = st.mode === 'gowild' ? 2 : 1;
  if (w === 0) {
    const cg = 200 * m;
    const tg = st.mode === 'contest' ? 150 : 35 * m;
    st.coins += cg;
    st.trophies += tg;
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
