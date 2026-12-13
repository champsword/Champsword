const COLORS = ['red', 'blue', 'green', 'yellow'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

let state = {
  sfx: true,
  coins: 2450,
  gems: 300,
  trophies: 15684,
  mode: 'classic',
  deck: new Array(0),
  discard: new Array(0),
  hands: new Array(4),
  turn: 0,
  activeColor: 'red',
  activeValue: 'A',
  unoCalled: false,
  gameOver: false
};

// Safe lazy AudioContext (only created after user interaction)
let audioCtx = null;
function playTone(freq, type = 'sine', duration = 0.12) {
  if (!state.sfx) return;
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (err) {
    // Ignore audio errors on restricted browsers
  }
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(id);
  if (target) target.classList.add('active');
}

// Guaranteed Splash Screen Loader
function startSplashLoader() {
  let pct = 0;
  const fill = document.getElementById('loading-fill');
  const status = document.getElementById('loading-status');

  const timer = setInterval(() => {
    pct += 20;
    if (pct >= 100) {
      pct = 100;
      if (fill) fill.style.width = '100%';
      if (status) status.textContent = 'Shuffling 76 Letter Cards... 100%';
      clearInterval(timer);
      setTimeout(() => showScreen('lobby-screen'), 350);
    } else {
      if (fill) fill.style.width = pct + '%';
      if (status) status.textContent = 'Shuffling 76 Letter Cards... ' + pct + '%';
    }
  }, 200);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startSplashLoader);
} else {
  startSplashLoader();
}

// Lobby Controls
document.getElementById('sfx-toggle').addEventListener('click', (e) => {
  state.sfx = !state.sfx;
  e.target.textContent = state.sfx ? '🔊 SFX ON' : '🔇 SFX OFF';
  playTone(520, 'triangle', 0.1);
});

document.querySelectorAll('.mode-card').forEach(card => {
  card.addEventListener('click', () => {
    playTone(620, 'triangle', 0.12);
    startGame(card.dataset.mode);
  });
});

document.getElementById('btn-quick').addEventListener('click', () => {
  playTone(660, 'triangle', 0.12);
  startGame('classic');
});

document.getElementById('btn-howto').addEventListener('click', () => {
  playTone(480);
  openModal(
    '📖 How to Play Letter UNO',
    `<p>• <strong>76-Card Deck:</strong> 4 colors (Red, Blue, Green, Yellow), Letters A–I (2 copies each), plus same-color <strong>Discard All (🔥)</strong> cards.<br>
     • Match the top card by <strong>Color</strong> or <strong>Letter</strong>.<br>
     • Playing <strong>Discard All (🔥)</strong> clears all cards of that same color from your hand!<br>
     • You may draw a card anytime even if you have a playable match.</p>`
  );
});

document.getElementById('btn-daily').addEventListener('click', () => {
  playTone(780, 'triangle', 0.2);
  state.coins += 250;
  document.getElementById('coin-count').textContent = state.coins.toLocaleString();
  openModal('🎁 Daily Bonus Claimed!', '<p>You received <strong>+250 Coins</strong>! Come back tomorrow for more rewards.</p>');
});

document.getElementById('btn-back-lobby').addEventListener('click', () => {
  state.gameOver = true;
  showScreen('lobby-screen');
});

document.getElementById('modal-close').addEventListener('click', () => {
  document.getElementById('modal-overlay').classList.add('hidden');
});

function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function buildDeck(mode) {
  const deck = new Array(0);
  COLORS.forEach(color => {
    LETTERS.forEach(letter => {
      deck.push({ color: color, value: letter, type: 'letter' });
      deck.push({ color: color, value: letter, type: 'letter' });
    });
    deck.push({ color: color, value: '🔥', type: 'discard_all' });
    if (mode === 'funpack') {
      deck.push({ color: color, value: '🔥', type: 'discard_all' });
    }
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = deck.at(i);
    deck.splice(i, 1, deck.at(j));
    deck.splice(j, 1, temp);
  }
  return deck;
}

function startGame(mode) {
  state.mode = mode;
  state.deck = buildDeck(mode);
  state.hands = [new Array(0), new Array(0), new Array(0), new Array(0)];
  state.turn = 0;
  state.unoCalled = false;
  state.gameOver = false;

  const labels = {
    classic: 'CLASSIC • 76 CARDS',
    gowild: 'GO WILD • 2× REWARDS',
    funpack: 'FUN PACK • EXTRA DISCARD ALL',
    contest: 'CONTEST • +150 TROPHIES'
  };
  document.getElementById('arena-mode-label').textContent = labels[mode];

  for (let r = 0; r < 7; r++) {
    for (let p = 0; p < 4; p++) {
      state.hands.at(p).push(state.deck.pop());
    }
  }

  let first = state.deck.pop();
  while (first.type === 'discard_all') {
    state.deck.unshift(first);
    first = state.deck.pop();
  }
  state.discard = [first];
  state.activeColor = first.color;
  state.activeValue = first.value;

  showScreen('game-screen');
  renderArena();
}

function isPlayable(card) {
  return card.color === state.activeColor || card.value === state.activeValue;
}

function createCardElement(card, playable = false) {
  const div = document.createElement('div');
  div.className = `uno-card color-${card.color}${playable ? ' playable' : ''}`;
  div.innerHTML = `
    <span class="tl">${card.value}</span>
    <div class="oval"><span>${card.value}</span></div>
    <span class="br">${card.value}</span>
  `;
  return div;
}

function renderArena() {
  const ring = document.getElementById('active-ring');
  const ringColors = { red: '#ff3b30', blue: '#2b8cff', green: '#32d74b', yellow: '#ffd60a' };
  ring.style.borderColor = ringColors[state.activeColor];

  const discardEl = document.getElementById('discard-pile');
  discardEl.innerHTML = '';
  const topCard = state.discard.at(-1);
  discardEl.appendChild(createCardElement(topCard));

  document.getElementById('deck-count').textContent = state.deck.length;

  [1, 2, 3].forEach(p => {
    const aiHand = state.hands.at(p);
    document.getElementById(`count-${p}`).textContent = aiHand.length;
    const hEl = document.getElementById(`hand-${p}`);
    hEl.innerHTML = '';
    aiHand.forEach(() => {
      const b = document.createElement('div');
      b.className = 'mini-back';
      hEl.appendChild(b);
    });
  });

  const p0El = document.getElementById('hand-0');
  p0El.innerHTML = '';
  state.hands.at(0).forEach((card, idx) => {
    const canPlay = state.turn === 0 && isPlayable(card);
    const cardEl = createCardElement(card, canPlay);
    if (canPlay) {
      cardEl.addEventListener('click', () => playCard(0, idx));
    }
    p0El.appendChild(cardEl);
  });

  const names = ['Your Turn', 'Bot Leo Thinking...', 'Bot Maya Thinking...', 'Bot Zara Thinking...'];
  document.getElementById('turn-banner').textContent = names.at(state.turn);
}

function drawFromDeck() {
  if (state.deck.length === 0) {
    const top = state.discard.pop();
    state.deck = state.discard.sort(() => Math.random() - 0.5);
    state.discard = [top];
  }
  return state.deck.pop();
}

document.getElementById('draw-pile').addEventListener('click', () => {
  if (state.turn !== 0 || state.gameOver) return;
  playTone(360, 'sine', 0.1);
  state.hands.at(0).push(drawFromDeck());
  advanceTurn();
});

document.getElementById('btn-uno').addEventListener('click', () => {
  state.unoCalled = true;
  playTone(880, 'triangle', 0.2);
});

function playCard(playerIdx, cardIdx) {
  if (state.gameOver) return;
  const hand = state.hands.at(playerIdx);
  const card = hand.splice(cardIdx, 1).at(0);

  state.discard.push(card);
  state.activeColor = card.color;
  state.activeValue = card.value;
  playTone(540, 'triangle', 0.14);

  if (card.type === 'discard_all') {
    state.hands.splice(playerIdx, 1, state.hands.at(playerIdx).filter(c => c.color !== card.color));
  }

  if (state.hands.at(playerIdx).length === 0) {
    state.gameOver = true;
    renderArena();
    handleWin(playerIdx);
    return;
  }

  advanceTurn();
}

function advanceTurn() {
  state.turn = (state.turn + 1) % 4;
  renderArena();

  if (state.turn !== 0 && !state.gameOver) {
    const delay = state.mode === 'gowild' ? 500 : 900;
    setTimeout(() => runAiTurn(state.turn), delay);
  }
}

function runAiTurn(p) {
  if (state.gameOver || state.turn !== p) return;
  const hand = state.hands.at(p);
  const playableIdx = hand.findIndex(isPlayable);

  if (playableIdx !== -1) {
    playCard(p, playableIdx);
  } else {
    hand.push(drawFromDeck());
    advanceTurn();
  }
}

function handleWin(winner) {
  const mult = state.mode === 'gowild' ? 2 : 1;
  if (winner === 0) {
    const coinGain = 200 * mult;
    const trophyGain = state.mode === 'contest' ? 150 : 35 * mult;
    state.coins += coinGain;
    state.trophies += trophyGain;
    document.getElementById('coin-count').textContent = state.coins.toLocaleString();
    document.getElementById('trophy-count').textContent = state.trophies.toLocaleString();
    playTone(880, 'triangle', 0.35);
    openModal('🏆 Victory!', `<p>You emptied your hand first!<br><strong>+${coinGain} Coins</strong> • <strong>+${trophyGain} Trophies</strong></p>`);
  } else {
