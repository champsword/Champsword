/* =========================================
   STATE & SOUND EFFECTS (WEB AUDIO)
   ========================================= */
let sfxEnabled = true;
let coins = 2450;
let gems = 300;
let trophies = 15684;
let bonusClaimed = false;
let currentMode = 'CLASSIC';

const COLORS = ['red', 'blue', 'green', 'yellow'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

let deck = [];
let discardPile = [];
let hands = [[], [], [], []];
let currentTurn = 0;
let selectedCardIndex = -1;
let unoCalled = [false, false, false, false];
let gameActive = false;

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = 'sine', duration = 0.12) {
  if (!sfxEnabled) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function toggleSfx() {
  sfxEnabled = !sfxEnabled;
  document.getElementById('btn-sfx-home').textContent = sfxEnabled ? '🔊 SFX ON' : '🔇 SFX OFF';
  document.getElementById('btn-sfx-game').textContent = sfxEnabled ? '🔊' : '🔇';
  if (sfxEnabled) playTone(520, 'triangle', 0.1);
}

/* =========================================
   STRICT PAGE NAVIGATION (LOADING -> HOME -> GAME)
   ========================================= */
function switchPage(pageId) {
  document.querySelectorAll('.screen').forEach(sec => sec.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');
}

function tryLockLandscape() {
  if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock('landscape').catch(() => {});
  }
}

window.addEventListener('DOMContentLoaded', () => {
  tryLockLandscape();
  switchPage('page-loading');

  let progress = 0;
  const fillEl = document.getElementById('loader-fill');
  const statusEl = document.getElementById('loader-status');

  const timer = setInterval(() => {
    progress += Math.floor(Math.random() * 14) + 8;
    if (progress >= 100) {
      progress = 100;
      fillEl.style.width = '100%';
      statusEl.textContent = 'Ready! Entering Lobby... 100%';
      clearInterval(timer);
      setTimeout(() => switchPage('page-home'), 380);
    } else {
      fillEl.style.width = progress + '%';
      statusEl.textContent = `Shuffling 76 Letter Cards... ${progress}%`;
    }
  }, 140);
});

function goHome() {
  gameActive = false;
  updateStatsUI();
  switchPage('page-home');
}

function updateStatsUI() {
  document.getElementById('stat-coins').textContent = coins.toLocaleString();
  document.getElementById('stat-gems').textContent = gems.toLocaleString();
  document.getElementById('stat-trophies').textContent = trophies.toLocaleString();
}

function claimDailyBonus() {
  playTone(660, 'triangle', 0.18);
  if (!bonusClaimed) {
    bonusClaimed = true;
    coins += 250;
    gems += 15;
    updateStatsUI();
    document.getElementById('bonus-msg').textContent = 'You claimed +250 Coins & +15 Gems!';
  } else {
    document.getElementById('bonus-msg').textContent = 'Daily bonus already claimed today! Come back tomorrow.';
  }
  openModal('modal-bonus');
}

function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

/* =========================================
   76-CARD LETTER UNO ENGINE
   ========================================= */
function buildDeck(mode) {
  const newDeck = [];
  COLORS.forEach(color => {
    LETTERS.forEach(letter => {
      newDeck.push({ color, value: letter });
      newDeck.push({ color, value: letter });
    });
    const specialCount = mode === 'FUN PACK' ? 2 : 1;
    for (let i = 0; i < specialCount; i++) {
      newDeck.push({ color, value: '🔥' });
    }
  });
  return shuffle(newDeck);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function startGame(mode) {
  tryLockLandscape();
  currentMode = mode;
  deck = buildDeck(mode);
  discardPile = [];
  hands = [[], [], [], []];
  unoCalled = [false, false, false, false];
  selectedCardIndex = -1;
  currentTurn = 0;
  gameActive = true;

  for (let i = 0; i < 7; i++) {
    for (let p = 0; p < 4; p++) {
      hands[p].push(deck.pop());
    }
  }

  let firstCard = deck.pop();
  while (firstCard.value === '🔥') {
    deck.unshift(firstCard);
    firstCard = deck.pop();
  }
  discardPile.push(firstCard);

  switchPage('page-game');
  playTone(440, 'triangle', 0.15);
  renderArena();
  setStatus(`Your Turn (${mode}) — Tap a glowing card or Draw`);
}

function topDiscard() {
  return discardPile[discardPile.length - 1];
}

function isPlayable(card) {
  const top = topDiscard();
  return card.color === top.color || card.value === top.value;
}

function setStatus(msg) {
  document.getElementById('turn-status').textContent = msg;
}

function createCardHTML(card, extraClass = '') {
  return `
    <div class="uno-card card-${card.color} ${extraClass}">
      <span class="card-corner corner-tl">${card.value}</span>
      <div class="card-oval">
        <span class="card-symbol">${card.value}</span>
      </div>
      <span class="card-corner corner-br">${card.value}</span>
    </div>
  `;
}

function renderArena() {
  const top = topDiscard();
  document.getElementById('discard-pile').innerHTML = createCardHTML(top);
  const ring = document.getElementById('direction-ring');
  ring.className = `direction-ring ring-${top.color}`;

  document.getElementById('draw-count').textContent = `Draw (${deck.length})`;

  for (let p = 0; p < 4; p++) {
    const countEl = document.getElementById(`count-${p}`);
    if (countEl) countEl.textContent = `${hands[p].length} card${hands[p].length === 1 ? '' : 's'}`;

    const badge = document.getElementById(`uno-badge-${p}`);
    if (badge) {
      badge.classList.toggle('show', unoCalled[p] && hands[p].length <= 2);
    }

    if (p > 0) {
      document.getElementById(`seat-${p}`).classList.toggle('active-turn', currentTurn === p);
    }
  }

  const handContainer = document.getElementById('player-hand');
  handContainer.innerHTML = '';

  // Dynamic card overlap so large hands always stay inside the landscape screen without scrolling
  const count = hands[0].length;
  const overlap = count > 12 ? -32 : count > 9 ? -24 : -12;

  hands[0].forEach((card, idx) => {
    const canPlay = currentTurn === 0 && isPlayable(card);
    const wrapper = document.createElement('div');
    wrapper.innerHTML = createCardHTML(
      card,
      `hand-card ${canPlay ? 'playable' : 'unplayable'} ${selectedCardIndex === idx ? 'selected' : ''}`
    );
    const cardEl = wrapper.firstElementChild;
    if (idx > 0) cardEl.style.marginLeft = `${overlap}px`;
    cardEl.onclick = () => onHumanCardTap(idx);
    handContainer.appendChild(cardEl);
  });
}

function onHumanCardTap(idx) {
  if (!gameActive || currentTurn !== 0) return;
  const card = hands[0][idx];
  if (!isPlayable(card)) {
    playTone(190, 'sawtooth', 0.12);
    setStatus(`Match ${topDiscard().color.toUpperCase()} or ${topDiscard().value}!`);
    return;
  }
  if (selectedCardIndex === idx) {
    executePlay(0, idx);
  } else {
    selectedCardIndex = idx;
    playTone(540, 'sine', 0.07);
    renderArena();
  }
}

function playSelectedCard() {
  if (!gameActive || currentTurn !== 0) return;
  if (selectedCardIndex >= 0 && isPlayable(hands[0][selectedCardIndex])) {
    executePlay(0, selectedCardIndex);
  } else {
    const autoIdx = hands[0].findIndex(isPlayable);
    if (autoIdx >= 0) executePlay(0, autoIdx);
    else setStatus('No playable card — tap DRAW CARD!');
  }
}

function callUno() {
  if (!gameActive) return;
  if (hands[0].length <= 2 && !unoCalled[0]) {
    unoCalled[0] = true;
    coins += 50;
    updateStatsUI();
    playTone(780, 'triangle', 0.22);
    setStatus('🔥 UNO CALLED! +50 Bonus Coins!');
    renderArena();
  } else {
    playTone(220, 'sine', 0.1);
    setStatus('Call UNO when you have 1 or 2 cards left!');
  }
}

function drawFromDeck() {
  if (deck.length === 0) {
    if (discardPile.length <= 1) return null;
    const keepTop = discardPile.pop();
    deck = shuffle(discardPile);
    discardPile = [keepTop];
  }
  return deck.pop();
}

function humanDrawCard() {
  if (!gameActive || currentTurn !== 0) return;
  const drawn = drawFromDeck();
  if (drawn) {
    hands[0].push(drawn);
    unoCalled[0] = false;
    playTone(330, 'sine', 0.1);
  }
  selectedCardIndex = -1;
  advanceTurn();
}

function executePlay(playerIdx, cardIdx) {
  const played = hands[playerIdx].splice(cardIdx, 1)[0];
  discardPile.push(played);
  selectedCardIndex = -1;
  playTone(620, 'triangle', 0.14);

  if (played.value === '🔥') {
    const sameColor = hands[playerIdx].filter(c => c.color === played.color);
    hands[playerIdx] = hands[playerIdx].filter(c => c.color !== played.color);
    sameColor.forEach(c => discardPile.push(c));
    playTone(840, 'triangle', 0.22);
  }

  if (hands[playerIdx].length > 2) unoCalled[playerIdx] = false;
  if (playerIdx > 0 && hands[playerIdx].length === 1) unoCalled[playerIdx] = true;

  renderArena();

  if (hands[playerIdx].length === 0) {
    endMatch(playerIdx);
    return;
  }

  advanceTurn();
}

function advanceTurn() {
  currentTurn = (currentTurn + 1) % 4;
  renderArena();

  if (currentTurn === 0) {
    setStatus('Your Turn — Tap a glowing card or Draw');
  } else {
    const names = ['You', 'Player 2', 'Player 3', 'Player 4'];
    setStatus(`${names[currentTurn]} is thinking...`);
    const delay = currentMode === 'GO WILD' ? 450 : 800;
    setTimeout(() => runAiTurn(currentTurn), delay);
  }
}

function runAiTurn(aiIdx) {
  if (!gameActive || currentTurn !== aiIdx) return;
  const validIdx = hands[aiIdx].findIndex(isPlayable);
  if (validIdx >= 0) {
    executePlay(aiIdx, validIdx);
  } else {
    const drawn = drawFromDeck();
    if (drawn) hands[aiIdx].push(drawn);
    playTone(300, 'sine', 0.08);
    advanceTurn();
  }
}

function endMatch(winnerIdx) {
  gameActive = false;
  const names = ['You (Champ)', 'Player 2', 'Player 3', 'Player 4'];
  const winIcon = document.getElementById('win-icon');
  const winTitle = document.getElementById('win-title');
  const winSub = document.getElementById('win-subtitle');

  if (winnerIdx === 0) {
    const mult = currentMode === 'GO WILD' ? 2 : 1;
    const coinReward = 200 * mult;
    const trophyReward = currentMode === 'CONTEST' ? 150 : 35 * mult;
    coins += coinReward;
    trophies += trophyReward;
    updateStatsUI();

    winIcon.textContent = '🏆';
    winTitle.textContent = 'YOU WIN!';
    winSub.textContent = `Champion crowned! Earned +${coinReward} Coins & +${trophyReward} Trophies!`;
    playTone(880, 'triangle', 0.35);
  } else {
    winIcon.textContent = '🥈';
    winTitle.textContent = `${names[winnerIdx]} WINS!`;
    winSub.textContent = 'Good match! Jump back in to claim the crown.';
    playTone(240, 'sawtooth', 0.25);
  }
  openModal('modal-win');
}
