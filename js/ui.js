/* ============================================================
   CHAMPSWORD v0.3.0 — 04 · UI SHELL
   Screens, modals, lobby, settings, stats, pause, toast, HUD text
   ============================================================ */

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function sayBubble(msg) {
  const b = document.getElementById('speech');
  if (!b) return;
  b.textContent = msg;
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = 'popBubble 0.25s ease-out';
}

/* ---------- toast ---------- */
let toastTimer = null;

function toast(msg, up) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('up', !!up);
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- modal ---------- */
let modalChoice = null;

function modal(t, h, opts) {
  document.getElementById('m-title').textContent = t;
  document.getElementById('modal').classList.toggle('cosmetics-open', t === 'Card Back Shop');
  const body = document.getElementById('m-body');
  body.innerHTML = h;
  /* long lists fade at the cut so it reads as "more below" */
  body.classList.toggle('scrollable', body.scrollHeight > body.clientHeight + 4);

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
  document.getElementById('modal').classList.remove('cosmetics-open');
  document.getElementById('m-no').classList.add('hidden');
}

/* ---------- lobby: entry motion + live numbers ---------- */
function gotoLobby() {
  closeModal();
  closeCoach(true);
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
  refreshContinue();
  if (typeof updateMissionsBadge === 'function') updateMissionsBadge();
}

function refreshContinue() {
  const btn = document.getElementById('continue-btn');
  const lbl = document.getElementById('continue-lbl');
  if (!btn) return;
  const saved = peekRound();
  btn.hidden = !saved;
  if (saved && lbl) {
    const name = { classic: 'CLASSIC', gowild: 'GO WILD', funpack: 'FUN PACK', contest: 'CONTEST', powerpack: 'POWER PACK' }[saved.mode] || 'ROUND';
    lbl.textContent = 'CONTINUE · ' + name;
  }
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

/* ---------- settings ---------- */
function setRow(key, title, desc) {
  const on = !!st[key];
  return '<button class="set-row' + (on ? ' on' : '') + '" data-key="' + key + '" type="button">'
    + '<span><b>' + title + '</b><small>' + desc + '</small></span>'
    + '<i class="sw"></i></button>';
}

function setSlider(key, title, desc) {
  const val = Math.round((st[key] || 0) * 100);
  return '<label class="set-row slider" data-slider="' + key + '">'
    + '<span><b>' + title + '</b><small>' + desc + '</small></span>'
    + '<input class="set-range" type="range" min="0" max="100" step="5" value="' + val + '" aria-label="' + title + '" /></label>';
}

/* a row that cycles through a list of values instead of toggling */
function setCycle(key, title, desc, values, labels) {
  const cur = values.indexOf(st[key]);
  const label = labels[cur === -1 ? 0 : cur];
  return '<button class="set-row cycle" data-cycle="' + key + '" type="button">'
    + '<span><b>' + title + '</b><small>' + desc + '</small></span>'
    + '<i class="set-val">' + label + '</i></button>';
}

function openSettings() {
  sfx('click');
  modal('Settings',
    '<div class="set-list">'
    + '<div class="set-group">AUDIO</div>'
    + setRow('sfx', 'Sound effects', 'Card flicks, chimes and win fanfares')
    + setSlider('sfxVol', 'Effects volume', 'Loudness of game sounds')
    + setRow('musicOn', 'Ambient music', 'Soft lounge pad, generated live')
    + setSlider('musicVol', 'Music volume', 'Loudness of the background loop')
    + '<div class="set-group">GAMEPLAY</div>'
    + setCycle('aiTier', 'Bot skill', 'Easy makes mistakes, Hard punishes a short hand', ['easy', 'normal', 'hard'], ['EASY', 'NORMAL', 'HARD'])
    + setCycle('stake', 'Coin stake', 'Coins on the table — a win pays double', [0, 100, 250, 500], ['OFF', '100', '250', '500'])
    + setRow('showOdds', 'Card odds', 'Shows how many of each colour are still unseen')
    + setRow('cbMode', 'Colour-blind markers', 'Adds a distinct shape to every card colour')
    + setRow('haptics', 'Vibration feedback', 'Short buzz on play, invalid tap, UNO and win')
    + setRow('reduceMotion', 'Reduced motion', 'Shortens animations across the game')
    + '<div class="set-group">HELP</div>'
    + '<button class="set-row action" id="set-tutorial" type="button">'
    + '<span><b>Replay tutorial</b><small>Show the first-turn coach marks again</small></span>'
    + '<i class="chev">›</i></button>'
    + '</div>'
    + '<button class="set-row danger" id="set-reset" type="button">RESET PROGRESS</button>',
    { ok: 'DONE' });

  document.querySelectorAll('.set-row[data-key]').forEach(row => {
    row.onclick = () => {
      const k = row.getAttribute('data-key');
      st[k] = !st[k];
      row.classList.toggle('on', st[k]);
      if (k === 'sfx') syncSfxUI();
      if (k === 'musicOn') syncMusic();
      if (k === 'cbMode') document.documentElement.classList.toggle('cb-mode', st.cbMode);
      if (k === 'reduceMotion') document.documentElement.classList.toggle('reduce-motion', st.reduceMotion);
      if (k === 'haptics' && st.haptics) haptic(20);
      writeSave();
      sfx('click');
    };
  });

  const CYCLE_VALUES = { aiTier: ['easy', 'normal', 'hard'], stake: [0, 100, 250, 500] };
  const CYCLE_LABELS = { aiTier: ['EASY', 'NORMAL', 'HARD'], stake: ['OFF', '100', '250', '500'] };
  document.querySelectorAll('.set-row[data-cycle]').forEach(row => {
    row.onclick = () => {
      const k = row.getAttribute('data-cycle');
      const order = CYCLE_VALUES[k] || [];
      const at = order.indexOf(st[k]);
      const nextIdx = (at + 1) % order.length;
      st[k] = order[nextIdx];
      const val = row.querySelector('.set-val');
      if (val) val.textContent = (CYCLE_LABELS[k] || order.map(String))[nextIdx];
      writeSave();
      sfx('click');
      if (k === 'aiTier') toast('Bots: ' + String(st[k]).toUpperCase());
      if (k === 'stake') toast(st.stake ? 'Stake: ' + st.stake + ' coins a round' : 'Stake off');
    };
  });

  document.querySelectorAll('.set-row[data-slider]').forEach(row => {
    const key = row.getAttribute('data-slider');
    const input = row.querySelector('input');
    if (!input) return;
    input.oninput = () => {
      st[key] = Number(input.value) / 100;
      if (key === 'musicVol') setMusicVolume();
      writeSave();
    };
    input.onchange = () => {
      if (key === 'sfxVol') sfx('click');
    };
  });

  const tut = document.getElementById('set-tutorial');
  if (tut) tut.onclick = () => {
    st.tutorialDone = false;
    writeSave();
    closeModal();
    document.getElementById('pause').classList.add('hidden');
    st.paused = false;
    sfx('click');
    start('classic');
  };

  const reset = document.getElementById('set-reset');
  if (reset) reset.onclick = () => {
    sfx('click');
    modal('Reset progress?', '<p>This clears your coins, trophies, streak, stats and missions. It cannot be undone.</p>', {
      yes: 'RESET', no: 'KEEP',
      onYes: () => {
        st.coins = 2450;
        st.trophies = 15684;
        st.dailyDate = '';
        st.dailyStreak = 0;
        st.stats = { games: 0, wins: 0, streak: 0, bestStreak: 0, discards: 0 };
        st.missions = null;
        clearRound();
        writeSave();
        if (typeof ensureMissions === 'function') ensureMissions();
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

/* ---------- pause ---------- */
function openPause() {
  if (st.over || st.paused) return;
  if (!document.getElementById('game-screen').classList.contains('active')) return;
  st.paused = true;
  pauseTurnTimer();
  clearAiTimers();
  closeModal();
  closeCoach(true);
  document.getElementById('pause').classList.remove('hidden');
  sfx('pause');
}

function closePause(resume) {
  document.getElementById('pause').classList.add('hidden');
  st.paused = false;
  if (resume) {
    sfx('resume');
    resumeTurnTimer();
    if (st.wild4) {
      /* a Wild +4 ruling is still open: the human overlay is already up,
         a bot's decision timer has to be re-armed */
      if (st.wild4.victim !== 0) scheduleWild4Ai();
    } else if (st.turn !== 0 && !st.over) scheduleAi();
  }
}

function quitToLobby() {
  st.paused = false;
  st.over = true;
  st.choosingColor = false;
  st.challenging = false;
  st.wild4 = null;
  if (typeof hideWildPick === 'function') hideWildPick();
  if (typeof hideWild4Ask === 'function') hideWild4Ask();
  clearInterval(st.timerId);
  clearAiTimers();
  cancelTurnTimer();
  hideResult();
  clearRound();
  document.getElementById('pause').classList.add('hidden');
  gotoLobby();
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
  chip.setAttribute('data-color', st.color);
  document.getElementById('color-name').textContent = COLOR_NAMES[st.color] || '';
  chip.classList.remove('flash');
  void chip.offsetWidth;
  chip.classList.add('flash');
}
