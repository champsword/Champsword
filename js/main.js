/* ============================================================
   CHAMPSWORD v0.3.0 — 09 · BOOT & EVENT WIRING
   Splash, button bindings, shortcuts, PWA, install prompt, music unlock
   ============================================================ */

/* ---------- splash loader ---------- */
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
    splashTo = setTimeout(() => {
      const q = new URLSearchParams(location.search);
      if (q.get('quick') === '1') start('classic');
      else if (!peekRound() && q.get('play') === 'classic') start('classic');
      else gotoLobby();
    }, 260);
  }
}, 180);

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

document.getElementById('missions-btn').onclick = () => openMissions(false);

document.querySelectorAll('.m-card').forEach(c => {
  c.onclick = () => {
    sfx('click');
    start(c.getAttribute('data-mode') || 'classic');
  };
});

document.getElementById('daily-btn').onclick = () => {
  sfx('click');
  start('daily');
};

document.getElementById('duo-btn').onclick = () => {
  sfx('click');
  start('duo');
};

document.getElementById('qck-btn').onclick = () => {
  sfx('click');
  start('classic');
};

document.getElementById('continue-btn').onclick = () => {
  sfx('click');
  resumeRound();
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
    + '<li><b>Power Pack</b> (104 cards): <b>Skip</b> (next seat loses a turn), <b>Reverse</b> (play order flips), <b>Draw Two +2</b> (next seat draws 2 and loses a turn), <b>Colour Change</b> (playable on anything, choose a colour) and <b>Wild Draw Four +4</b> (playable on anything, choose a colour, next seat draws 4 and loses a turn).</li>'
    + '<li>You get <b>' + TURN_SECONDS + ' seconds</b> per turn — if the ring around your avatar runs out, a card is drawn for you.</li>'
    + '<li>Your round is <b>saved automatically</b> — close the tab and continue from the lobby.</li>'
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
  haptic(20);
  const streakLine = st.dailyStreak > 1
    ? '<p><b>' + st.dailyStreak + '-day streak</b> · keep it going tomorrow for a bigger reward.</p>'
    : '<p>Come back tomorrow to build a streak and grow the reward.</p>';
  modal('Daily Bonus Claimed',
    '<p>You received <b>+' + reward + ' coins</b>.</p>' + streakLine);
};

/* ---------- game screen buttons ---------- */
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
  haptic(20);
  sayBubble('UNO! 🔥');
  noteMove('You shouted UNO!', '#ff6a4d');
  tutorialOnUno();
  if (st.unoWatch) {
    clearUnoWatch();
    missionProgress('call_uno', 1);
    haptic([25, 40, 25]);
  }
};

document.getElementById('chat-btn').onclick = () => {
  sfx('click');
  st.chatIdx = (st.chatIdx + 1) % CHATS.length;
  sayBubble(CHATS.slice(st.chatIdx, st.chatIdx + 1).pop());
};

document.getElementById('draw-btn').onclick = () => {
  if (st.turn !== 0 || st.over || st.pending || st.paused || st.choosingColor || st.challenging || st.drew) return;
  /* a Draw Two waiting on you: the deck means "I'll take them" */
  if (st.stack && st.stack.to === 0) { takeStack(0); return; }
  st.drew = true;                    /* one card per turn — extra taps do nothing */
  sfx('draw');
  haptic(10);
  noteMove('You drew a card', '#9fe8b5');
  missionProgress('draw_cards', 1);
  tutorialOnDraw();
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
    st.pending = true;               // locks the hand & draw button at once
    setTimeout(() => showDrawPop(drawn), 240);
  } else {
    flyDrawToHand(() => next(), drawn.id);
  }
};

/* result overlay buttons */
document.getElementById('res-rematch').onclick = () => {
  sfx('click');
  hideResult();
  start(st.mode);
};

document.getElementById('res-share').onclick = () => shareResult();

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

/* wild colour picker */
document.querySelectorAll('.wp-swatch').forEach(btn => {
  btn.onclick = () => resolveWild(btn.getAttribute('data-color'));
});

/* Wild +4: challenge the thrower or take the four cards */
document.getElementById('w4-challenge').onclick = () => answerWild4(true);
document.getElementById('w4-take').onclick = () => answerWild4(false);

/* coach-mark buttons */
document.getElementById('coach-next').onclick = advanceCoach;
document.getElementById('coach-skip').onclick = () => { sfx('back'); finishTutorial(); };

/* ---------- keyboard shortcuts ---------- */
window.addEventListener('keydown', (e) => {
  if (st.choosingColor) {
    if (e.key >= '1' && e.key <= '4') {
      e.preventDefault();
      resolveWild(COLORS[parseInt(e.key, 10) - 1]);
    }
    return;
  }
  if (st.challenging && st.wild4) {
    if (e.key === '1') { e.preventDefault(); answerWild4(true); }
    else if (e.key === '2') { e.preventDefault(); answerWild4(false); }
    return;
  }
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
  if (pauseOpen || !gameOn || st.over || st.paused || st.pending || st.challenging) return;

  if (e.key >= '1' && e.key <= '9') {
    const idx = parseInt(e.key, 10) - 1;
    const cards = document.querySelectorAll('#h-0 .card');
    if (cards[idx]) cards[idx].click();
  } else if (e.key === 'd' || e.key === 'D') {
    document.getElementById('draw-btn').click();
  } else if (e.key === 'u' || e.key === 'U') {
    document.getElementById('uno-btn').click();
  }
});

/* ---------- PWA: service worker + install prompt ---------- */
let deferredInstall = null;

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!local && location.protocol !== 'https:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

function initInstallPrompt() {
  const btn = document.getElementById('install-btn');
  if (!btn) return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    btn.hidden = false;
  });
  btn.onclick = async () => {
    if (!deferredInstall) return;
    sfx('click');
    btn.hidden = true;
    const promptEvent = deferredInstall;
    deferredInstall = null;
    try {
      promptEvent.prompt();
      await promptEvent.userChoice;
    } catch (e) {}
  };
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    btn.hidden = true;
    toast('Champsword installed — look for it on your home screen');
  });
}

/* ---------- boot ---------- */
applySave();
loadSamples();
syncSfxUI();
ensureMissions();
refreshLobby();
registerServiceWorker();
initInstallPrompt();
updateMissionsBadge();

/* Browsers block audio before the first gesture: if music was left on,
   start the loop on the first tap or key press. */
function unlockMusic() {
  if (st.musicOn) startMusic();
  window.removeEventListener('pointerdown', unlockMusic);
  window.removeEventListener('keydown', unlockMusic);
  window.removeEventListener('touchstart', unlockMusic);
}
window.addEventListener('pointerdown', unlockMusic);
window.addEventListener('keydown', unlockMusic);
window.addEventListener('touchstart', unlockMusic);

/* Save a round if the page is being closed or backgrounded */
window.addEventListener('pagehide', () => { if (!st.over) saveRound(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && !st.over) saveRound();
});
