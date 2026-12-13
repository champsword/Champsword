const COLORS = ['red', 'blue', 'green', 'yellow'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

let state = {
  sfx: true,
  coins: 2450,
  gems: 300,
  trophies: 15684,
  mode: 'classic',
  deck: [],
  discard: [],
  hands: [[], [], [], []],
  turn: 0,
  activeColor: 'red',
  activeValue: 'A',
  unoCalled: false,
  gameOver: false
};

// Web Audio API Sound Effects
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type = 'sine', duration = 0.12) {
  if (!state.sfx) return;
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
}

// Screen Switcher
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// Splash Screen Loading Animation
window.addEventListener('DOMContentLoaded', () => {
  let pct = 0;
  const fill = document.getElementById('loading-fill');
  const status = document.getElementById('loading-status');

  const timer = setInterval(() => {
    pct += 15;
    if (pct >= 100) {
      pct = 100;
      fill.style.width = '100%';
      status.textContent = 'Shuffling 76 Letter Cards... 100%';
      clearInterval(timer);
      setTimeout(() => showScreen('lobby-screen'), 450);
    } else {
      fill.style.width = pct + '%';
      status.textContent = `Shuffling 76 Letter Cards... ${pct}%`;
    }
  }, 220);
});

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

// Build 76-Card Deck (4 colors * (9 letters * 2 + 1 Discard All) = 76)
function buildDeck(mode) {
  const deck = [];
  COLORS.forEach(color => {
    LETTERS.forEach(letter => {
      deck.push({ color, value: letter, type: 'letter' });
      deck.push({ color, value: letter, type: 'letter' });
    });
    deck.push({ color, value: '🔥', type: 'discard_all' });
    if (mode === 'funpack') {
      deck.push({ color, value: '🔥', type: 'discard_all' });
    }
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function startGame(mode) {
  state.mode = mode;
  state.deck = buildDeck(mode);
  state.hands = [[], [], [], []];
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

  // Deal 7 cards to each of the 4 players
  for (let r = 0; r < 7; r++) {
    for (let p = 0; p < 4; p++) {
      state.hands[p].push(state.deck.pop());
    }
  }

  // Flip first letter card to start discard pile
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
  // Update ring & discard
  const ring = document.getElementById('active-ring');
  const ringColors = { red: '#ff3b30', blue: '#2b8cff', green: '#32d74b', yellow: '#ffd60a' };
  ring.style.borderColor = ringColors[state.activeColor];

  const discardEl = document.getElementById('discard-pile');
  discardEl.innerHTML = '';
  const topCard = state.discard[state.discard.length - 1];
  discardEl.appendChild(createCardElement(topCard));

  document.getElementById('deck-count').textContent = state.deck.length;

  // Render AI hands
  [1, 2, 3].forEach(p => {
    document.getElementById(`count-${p}`).textContent = state.hands[p].length;
    const hEl = document.getElementById(`hand-${p}`);
    hEl.innerHTML = '';
    state.hands[p].forEach(() => {
      const b = document.createElement('div');
      b.className = 'mini-back';
      hEl.appendChild(b);
    });
  });

  // Render Human hand
  const p0El = document.getElementById('hand-0');
  p0El.innerHTML = '';
  state.hands[0].forEach((card, idx) => {
    const canPlay = state.turn === 0 && isPlayable(card);
    const cardEl = createCardElement(card, canPlay);
    if (canPlay) {
      cardEl.addEventListener('click', () => playCard(0, idx));
    }
    p0El.appendChild(cardEl);
  });

  const names = ['Your Turn', 'Bot Leo Thinking...', 'Bot Maya Thinking...', 'Bot Zara Thinking...'];
  document.getElementById('turn-banner').textContent = names[state.turn];
}

function drawFromDeck() {
  if (state.deck.length === 0) {
    const top = state.discard.pop();
    state.deck = state.discard.sort(() => Math.random() - 0.5);
    state.discard = [top];
  }
  return state.deck.pop();
}

// Human Draw Button (allowed even when playable cards exist)
document.getElementById('draw-pile').addEventListener('click', () => {
  if (state.turn !== 0 || state.gameOver) return;
  playTone(360, 'sine', 0.1);
  state.hands[0].push(drawFromDeck());
  advanceTurn();
});

document.getElementById('btn-uno').addEventListener('click', () => {
  state.unoCalled = true;
  playTone(880, 'triangle', 0.2);
});

function playCard(playerIdx, cardIdx) {
  if (state.gameOver) return;
  const hand = state.hands[playerIdx];
  const card = hand.splice(cardIdx, 1)[0];

  state.discard.push(card);
  state.activeColor = card.color;
  state.activeValue = card.value;
  playTone(540, 'triangle', 0.14);

  // Same-color Discard All rule
  if (card.type === 'discard_all') {
    state.hands[playerIdx] = state.hands[playerIdx].filter(c => c.color !== card.color);
  }

  // Check Win
  if (state.hands[playerIdx].length === 0) {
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
  const hand = state.hands[p];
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
    const names = ['You', 'Bot Leo', 'Bot Maya', 'Bot Zara'];
    openModal('Game Over', `<p><strong>${names[winner]}</strong> won this round! Try again to claim the crown.</p>`);
  }
  showScreen('lobby-screen');
}
