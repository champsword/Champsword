/* ============================================================
   CHAMPSWORD v0.3.0 — 06 · DAILY MISSIONS
   Three rotating goals per day, progress tracked in the save
   ============================================================ */

const MISSION_POOL = [
  { id: 'play_cards',  icon: 'card',   text: 'Play 15 cards',            target: 15, reward: 100 },
  { id: 'win_rounds',  icon: 'trophy', text: 'Win 1 round',              target: 1,  reward: 150 },
  { id: 'discard_all', icon: 'flame',  text: 'Play 2 Discard All cards', target: 2,  reward: 120 },
  { id: 'draw_cards',  icon: 'deck',   text: 'Draw 5 cards',             target: 5,  reward: 80 },
  { id: 'play_rounds', icon: 'flag',   text: 'Finish 2 rounds',          target: 2,  reward: 100 },
  { id: 'call_uno',    icon: 'uno',    text: 'Call UNO 2 times',         target: 2,  reward: 90 },
  { id: 'win_streak',  icon: 'streak', text: 'Reach a 2-win streak',     target: 2,  reward: 200 }
];

function missionDef(id) {
  return MISSION_POOL.find(m => m.id === id) || null;
}

function missionHash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function ensureMissions() {
  const today = todayKey();
  if (!st.missions || st.missions.date !== today || !Array.isArray(st.missions.items) || st.missions.items.length !== 3) {
    const pool = MISSION_POOL.slice();
    let seed = missionHash('missions:' + today) || 1;
    for (let i = pool.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      const t = pool[i];
      pool[i] = pool[j];
      pool[j] = t;
    }
    st.missions = {
      date: today,
      items: pool.slice(0, 3).map(d => ({ id: d.id, progress: 0, claimed: false }))
    };
    writeSave();
  }
  return st.missions;
}

function missionAnnounce(it, def) {
  if (it.progress >= def.target) {
    sfx('bonus');
    toast('Mission complete — ' + def.text);
  }
}

function missionProgress(id, n) {
  if (!st.stats) return;
  const ms = ensureMissions();
  const def = missionDef(id);
  if (!def) return;
  let changed = false;
  ms.items.forEach(it => {
    if (it.id !== id || it.claimed) return;
    const before = it.progress;
    it.progress = Math.min(def.target, before + (n || 1));
    if (it.progress !== before) {
      changed = true;
      if (before < def.target && it.progress >= def.target) missionAnnounce(it, def);
    }
  });
  if (changed) {
    writeSave();
    updateMissionsBadge();
  }
}

function missionSet(id, value) {
  const ms = ensureMissions();
  const def = missionDef(id);
  if (!def) return;
  const it = ms.items.find(x => x.id === id);
  if (!it || it.claimed) return;
  const before = it.progress;
  it.progress = Math.max(before, Math.min(def.target, value || 0));
  if (it.progress !== before) {
    if (before < def.target && it.progress >= def.target) missionAnnounce(it, def);
    writeSave();
    updateMissionsBadge();
  }
}

function missionIcon(name) {
  const wrap = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  switch (name) {
    case 'card':   return wrap('<rect x="5" y="3" width="14" height="18" rx="3" fill="currentColor" opacity=".9"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4" stroke="#0e2416" stroke-width="1.8" stroke-linecap="round"/>');
    case 'trophy': return wrap('<path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="currentColor"/><rect x="10.5" y="12.5" width="3" height="4" fill="currentColor" opacity=".8"/><rect x="7" y="16.5" width="10" height="3.5" rx="1.6" fill="currentColor"/>');
    case 'flame':  return wrap('<path d="M12 2c4 4 7 7 7 12a7 7 0 0 1-14 0c0-2.4 1-4.2 2.4-5.4.4 2.4 1.2 3.6 2.4 3.6 1.8 0 2.5-2.4 2.2-10.2z" fill="currentColor"/>');
    case 'deck':   return wrap('<rect x="4" y="6" width="13" height="15" rx="2.4" fill="currentColor" opacity=".55"/><rect x="8" y="3.6" width="13" height="15" rx="2.4" fill="currentColor"/>');
    case 'flag':   return wrap('<path d="M6 3v18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M8 4.5h10l-2.4 4 2.4 4H8z" fill="currentColor"/>');
    case 'uno':    return wrap('<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7.5l1.4 3.1 3.3.3-2.5 2.2.8 3.3-3-1.8-3 1.8.8-3.3-2.5-2.2 3.3-.3z" fill="currentColor"/>');
    default:       return wrap('<path d="M12 2c4 4 7 7 7 12a7 7 0 0 1-14 0c0-2.4 1-4.2 2.4-5.4.4 2.4 1.2 3.6 2.4 3.6 1.8 0 2.5-2.4 2.2-10.2z" fill="currentColor"/>');
  }
}

function missionsClaimable() {
  const ms = ensureMissions();
  return ms.items.filter(it => {
    const d = missionDef(it.id);
    return d && !it.claimed && it.progress >= d.target;
  }).length;
}

function updateMissionsBadge() {
  const dot = document.getElementById('mission-dot');
  if (!dot) return;
  const n = missionsClaimable();
  dot.hidden = n === 0;
  dot.textContent = n ? String(n) : '';
}

function openMissions(silent) {
  if (!silent) sfx('click');
  const ms = ensureMissions();
  const rows = ms.items.map(it => {
    const def = missionDef(it.id);
    if (!def) return '';
    const done = it.progress >= def.target;
    const pct = Math.max(0, Math.min(100, Math.round((it.progress / def.target) * 100)));
    const right = it.claimed
      ? '<span class="ms-tag done">CLAIMED</span>'
      : done
        ? '<button class="ms-claim btn" data-claim="' + it.id + '" type="button">CLAIM</button>'
        : '<span class="ms-tag">' + it.progress + ' / ' + def.target + '</span>';
    return '<div class="mission' + (it.claimed ? ' claimed' : done ? ' ready' : '') + '">'
      + '<span class="ms-ico">' + missionIcon(def.icon) + '</span>'
      + '<div class="ms-main">'
      + '<b>' + def.text + '</b>'
      + '<div class="ms-bar"><i style="width:' + pct + '%"></i></div>'
      + '<small>' + (it.claimed ? 'Reward collected' : '+' + def.reward + ' coins') + '</small>'
      + '</div>'
      + right
      + '</div>';
  }).join('');
  modal('Daily Missions',
    '<div class="mission-list">' + rows + '</div>'
    + '<p class="ms-note">Three new missions arrive at midnight. Progress counts only while a mission is active.</p>',
    { ok: 'CLOSE' });
  document.querySelectorAll('[data-claim]').forEach(b => {
    b.onclick = () => claimMission(b.getAttribute('data-claim'));
  });
}

function claimMission(id) {
  const ms = ensureMissions();
  const it = ms.items.find(x => x.id === id);
  const def = missionDef(id);
  if (!it || !def || it.claimed || it.progress < def.target) return;
  it.claimed = true;
  st.coins += def.reward;
  writeSave();
  refreshLobby();
  popEl(document.querySelector('.pill.gold'));
  sfx('bonus');
  haptic(20);
  toast('+' + def.reward + ' coins — mission claimed');
  openMissions(true);
}
