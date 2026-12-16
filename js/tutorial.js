/* ============================================================
   CHAMPSWORD v0.3.0 — 07 · COACH-MARK TUTORIAL
   Three spotlight hints over the real table on the first round
   ============================================================ */

const COACH_STEPS = [
  {
    title: 'Play a glowing card',
    text: 'Cards that match the pile by colour or letter light up. Tap one to throw it onto the pile.',
    target: '#h-0 .card.play',
    fallback: '#h-0 .card'
  },
  {
    title: 'No match? Draw a card',
    text: 'The deck is always open. Draw even when you hold a playable card — a drawn card that fits can be played right away.',
    target: '#draw-btn'
  },
  {
    title: 'One card left? Call UNO',
    text: 'When you are down to your last card the table expects a shout. Tap the pumpkin to call it.',
    target: '#uno-btn'
  }
];

const coach = { active: false, step: 0, el: null, t1: 0, t2: 0 };

function coachEls() {
  return {
    root: document.getElementById('coach'),
    ring: document.getElementById('coach-ring'),
    card: document.getElementById('coach-card'),
    step: document.getElementById('coach-step'),
    title: document.getElementById('coach-title'),
    text: document.getElementById('coach-text'),
    next: document.getElementById('coach-next'),
    skip: document.getElementById('coach-skip')
  };
}

function startTutorial() {
  if (coach.active || st.tutorialDone || st.over) return;
  if (!document.getElementById('game-screen').classList.contains('active')) return;
  coach.active = true;
  coach.step = 0;
  showCoach();
}

function showCoach() {
  if (!coach.active) { closeCoach(true); return; }
  const els = coachEls();
  if (!els.root) return;
  const def = COACH_STEPS[coach.step];
  if (!def) { finishTutorial(); return; }

  let el = document.querySelector(def.target);
  if (!el && def.fallback) el = document.querySelector(def.fallback);
  if (!el) {
    // target not on screen yet (e.g. AI turn cleared the hand highlight) — move on
    if (coach.step < COACH_STEPS.length - 1) { coach.step++; showCoach(); return; }
    finishTutorial();
    return;
  }
  coach.el = el;

  els.root.classList.remove('hidden');
  document.querySelectorAll('.coach-target').forEach(n => n.classList.remove('coach-target'));
  el.classList.add('coach-target');

  els.step.textContent = 'STEP ' + (coach.step + 1) + ' OF ' + COACH_STEPS.length;
  els.title.textContent = def.title;
  els.text.textContent = def.text;
  els.next.textContent = coach.step === COACH_STEPS.length - 1 ? 'GOT IT' : 'NEXT';

  placeCoach();
  els.card.classList.remove('pop-in');
  void els.card.offsetWidth;
  els.card.classList.add('pop-in');

  // cards may still be dealing or settling: re-measure once they come to rest
  clearTimeout(coach.t1);
  clearTimeout(coach.t2);
  coach.t1 = setTimeout(placeCoach, 380);
  coach.t2 = setTimeout(placeCoach, 900);
}

function placeCoach() {
  if (!coach.active || !coach.el) return;
  const els = coachEls();
  if (!els.ring || !els.card || !coach.el.isConnected) return;
  const r = toStage(coach.el.getBoundingClientRect());
  const pad = 12;
  const x = r.x - pad;
  const y = r.y - pad;
  const w = r.w + pad * 2;
  const h = r.h + pad * 2;

  els.ring.style.left = x + 'px';
  els.ring.style.top = y + 'px';
  els.ring.style.width = w + 'px';
  els.ring.style.height = h + 'px';

  const cw = 360;
  const ch = els.card.offsetHeight || 170;
  let cx = x + w / 2 - cw / 2;
  cx = Math.max(28, Math.min(STAGE_W - cw - 28, cx));
  let cy;
  if (y + h / 2 > STAGE_H * 0.52) cy = y - ch - 24;
  else cy = y + h + 24;
  cy = Math.max(70, Math.min(STAGE_H - ch - 20, cy));
  els.card.style.left = cx.toFixed(1) + 'px';
  els.card.style.top = cy.toFixed(1) + 'px';
}

window.addEventListener('resize', () => { if (coach.active) placeCoach(); });

function advanceCoach() {
  if (!coach.active) return;
  if (coach.step >= COACH_STEPS.length - 1) { finishTutorial(); return; }
  coach.step++;
  sfx('click');
  showCoach();
}

function finishTutorial() {
  const wasActive = coach.active;
  closeCoach(true);
  if (wasActive) {
    st.tutorialDone = true;
    writeSave();
    toast('Tutorial done — good luck!');
  }
}

function closeCoach(silent) {
  const els = coachEls();
  coach.active = false;
  coach.el = null;
  clearTimeout(coach.t1);
  clearTimeout(coach.t2);
  if (els.root) els.root.classList.add('hidden');
  document.querySelectorAll('.coach-target').forEach(n => n.classList.remove('coach-target'));
}

/* hooks from gameplay */
function tutorialOnPlay() {
  if (!coach.active) return;
  if (coach.step === 0) { coach.step = 1; showCoach(); }
}
function tutorialOnDraw() {
  if (!coach.active) return;
  if (coach.step <= 1) { coach.step = 2; showCoach(); }
}
function tutorialOnUno() {
  if (!coach.active) return;
  finishTutorial();
}
