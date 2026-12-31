/* ============================================================
   CHAMPSWORD v0.3.0 — 03 · FLIGHT & PARTICLE EFFECTS
   Stage metrics, card throws, deal/draw flights, felt washes,
   discard-all shockwave, UNO shout, victory pulse, confetti
   ============================================================ */
const FLAME = '<svg viewBox="0 0 48 48" aria-hidden="true">'
  + '<path d="M24 3.5c7.6 7.6 13 13 13 21.5a13 13 0 0 1-26 0c0-4.6 1.9-7.7 4.3-9.9.7 4.3 2.1 6.5 4.2 6.5 3.2 0 4.5-3.6 4.5-18.1z" fill="#fff" stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round"/>'
  + '<path d="M24 22c3.6 3.8 5.8 6.9 5.8 10a5.8 5.8 0 0 1-11.6 0c0-3.2 1.7-5.5 2.8-6.9.8 2.5 1.5 3.6 2.3 3.6 1 0 1.7-2.1.7-6.7z" fill="#ffb02e" stroke="var(--ink)" stroke-width="1.6"/>'
  + '</svg>';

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

/* ============================================================
   THROW V2
   The card is flicked out of the seat at that seat's true angle,
   tumbles out of the felt plane in 3D, drags a smear and a ground
   shadow, then snaps onto the pile with a squash and a dust ring.
   ============================================================ */
const SEAT_POSE = {
  0: { rot: 0, skew: 0 },
  1: { rot: -47, skew: -26 },
  2: { rot: 0, skew: 0 },
  3: { rot: 47, skew: 26 }
};

function seatPose(pl) { return SEAT_POSE[pl] || SEAT_POSE[0]; }

/* dust specks at an arbitrary stage point */
function dustAt(cx, cy, n, scale) {
  const layer = document.getElementById('fly-layer');
  if (!layer) return;
  const k = scale || 1;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('span');
    d.className = 'dust';
    d.style.left = cx + 'px';
    d.style.top = cy + 'px';
    layer.appendChild(d);
    const dx = (i - (n - 1) / 2) * 17 * k + (Math.random() * 14 - 7);
    const dy = -(10 + Math.random() * 16) * k;
    d.animate([
      { transform: 'translate(-50%,-50%) scale(.45)', opacity: 0.78 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${1.5 * k})`, opacity: 0 }
    ], { duration: 460, easing: 'cubic-bezier(.2,.7,.4,1)' });
    setTimeout(() => d.remove(), 520);
  }
}

/* the felt takes the hit: a soft ring blooms under the card */
function impactRing(to) {
  const layer = document.getElementById('fly-layer');
  if (!layer) return;
  const r = document.createElement('span');
  r.className = 'throw-ring';
  r.style.width = to.w + 'px';
  r.style.height = to.w * 0.44 + 'px';
  r.style.left = (to.x + to.w / 2) + 'px';
  r.style.top = (to.y + to.h * 0.62) + 'px';
  layer.appendChild(r);
  const a = r.animate([
    { transform: 'translate(-50%,-50%) scale(.45)', opacity: 0.85 },
    { transform: 'translate(-50%,-50%) scale(1.85)', opacity: 0 }
  ], { duration: 520, easing: 'cubic-bezier(.15,.75,.3,1)' });
  a.onfinish = () => r.remove();
  setTimeout(() => r.remove(), 600);
}

/* one element's full transform: the individual translate/rotate/scale
   properties first, then the transform property, exactly like CSS does */
function cssMatrix(cs) {
  const m = new DOMMatrix();
  const tr = cs.translate;
  if (tr && tr !== 'none') {
    const p = tr.split(' ').map(parseFloat);
    m.translateSelf(p[0] || 0, p[1] || 0, p[2] || 0);
  }
  const ro = cs.rotate;
  if (ro && ro !== 'none') {
    const p = ro.split(' ');
    if (p.length === 1) m.rotateSelf(parseFloat(p[0]));
    else m.rotateSelf(parseFloat(p[0]), parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3]));
  }
  const sc = cs.scale;
  if (sc && sc !== 'none') {
    const p = sc.split(' ').map(parseFloat);
    m.scaleSelf(p[0], p[1] === undefined ? p[0] : p[1], p[2] === undefined ? 1 : p[2]);
  }
  const tf = cs.transform;
  if (tf && tf !== 'none') m.multiplySelf(new DOMMatrix(tf));
  return m;
}

/* a card in a rotated hand has a slanted bounding box, so the card's real
   rendered size comes from its composed matrix and only the centre from the box */
function srcBox(el) {
  if (!el) return null;
  const lm = stageMetrics();
  const r = el.getBoundingClientRect();
  const m = layerMatrix(el);
  const w = el.offsetWidth * Math.hypot(m.a, m.b) / lm.scale;
  const h = el.offsetHeight * Math.hypot(m.c, m.d) / lm.scale;
  return {
    x: (r.left + r.width / 2 - lm.left) / lm.scale - w / 2,
    y: (r.top + r.height / 2 - lm.top) / lm.scale - h / 2,
    w: w,
    h: h
  };
}

function layerMatrix(el) {
  const stop = document.getElementById('fly-layer');
  let m = new DOMMatrix();
  let n = el;
  while (n && n !== stop && n.nodeType === 1) {
    m = cssMatrix(getComputedStyle(n)).multiply(m);
    n = n.parentElement;
  }
  return m;
}

function throwToPile(from, card, seat, onLand) {
  const layer = document.getElementById('fly-layer');
  const disc = document.getElementById('discard');
  const landing = disc && disc.querySelector('.card');
  const done = typeof onLand === 'function' ? onLand : function () {};
  if (!from || !from.w || !landing || !layer) { done(); return; }

  const to = toStage(landing.getBoundingClientRect());
  const pose = seatPose(seat);

  const sx = to.w / from.w;
  const sy = to.h / from.h;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lift = Math.min(150, 58 + Math.abs(dy) * 0.24 + Math.abs(dx) * 0.05);

  /* the pile stays dark until the throw actually arrives */
  disc.classList.add('incoming');

  const cl = landing.cloneNode(true);
  cl.classList.add('flying-card', 'throw-card');
  cl.style.position = 'absolute';
  cl.style.margin = '0';
  cl.style.left = '0';
  cl.style.top = '0';
  cl.style.width = from.w + 'px';
  cl.style.height = from.h + 'px';
  cl.style.animation = 'none';
  cl.style.zIndex = '7';
  layer.appendChild(cl);

  /* one frame list for every flying layer so they stay in lockstep */
  const gx0 = 1 + (sx - 1) * 0.10;
  const gx1 = 1 + (sx - 1) * 0.40;
  const gx2 = 1 + (sx - 1) * 0.90;
  const gy0 = 1 + (sy - 1) * 0.10;
  const gy1 = 1 + (sy - 1) * 0.40;
  const gy2 = 1 + (sy - 1) * 0.90;
  /* the card scales about its own centre, so the flight is driven from the
     two card centres — that lands the scaled card exactly on the pile card */
  const cx0 = from.x + from.w / 2;
  const cy0 = from.y + from.h / 2;
  const cx1 = to.x + to.w / 2;
  const cy1 = to.y + to.h / 2;
  const fx = (k, l, o) => {
    const tx = cx0 + (cx1 - cx0) * k - from.w / 2;
    const ty = cy0 + (cy1 - cy0) * k - l - from.h / 2;
    return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) `
      + `rotate(${o.rot.toFixed(1)}deg) rotateY(${o.yaw.toFixed(1)}deg) `
      + `rotateX(${o.pitch.toFixed(1)}deg) skewX(${o.skew.toFixed(1)}deg) `
      + `scale(${o.sx.toFixed(3)}, ${o.sy.toFixed(3)})`;
  };

  const frames = [
    { offset: 0,    transform: fx(0, 0, { rot: pose.rot, yaw: 0, pitch: 0, skew: pose.skew, sx: 1, sy: 1 }),
      easing: 'cubic-bezier(.38,.02,.7,.34)' },
    { offset: 0.17, transform: fx(0.17, lift * 0.34, { rot: pose.rot * 0.6, yaw: -15, pitch: -24, skew: pose.skew * 0.4, sx: gx0, sy: gy0 }),
      easing: 'cubic-bezier(.2,.72,.4,1)' },
    { offset: 0.52, transform: fx(0.56, lift, { rot: pose.rot * 0.12 - 9, yaw: -31, pitch: -43, skew: pose.skew * 0.1, sx: gx1, sy: gy1 }),
      easing: 'cubic-bezier(.34,.3,.6,1)' },
    { offset: 0.80, transform: fx(0.92, lift * 0.20, { rot: 5, yaw: 11, pitch: -12, skew: 0, sx: gx2, sy: gy2 }),
      easing: 'cubic-bezier(.4,.1,.75,.5)' },
    { offset: 1,    transform: fx(1, 0, { rot: 0, yaw: 0, pitch: 0, skew: 0, sx: sx, sy: sy }) }
  ];

  const dur = 430;
  const anim = cl.animate(frames, { duration: dur, fill: 'forwards' });

  /* motion smear: two lagging copies of the same flight */
  const ghosts = [0, 1].map(i => {
    const g = cl.cloneNode(true);
    g.classList.remove('throw-card');
    g.classList.add('throw-ghost');
    g.style.opacity = '0';
    layer.appendChild(g);
    g.animate(frames, { duration: dur, delay: 34 * (i + 1), fill: 'both' });
    g.animate([
      { opacity: 0, offset: 0 },
      { opacity: i ? 0.10 : 0.20, offset: 0.30 },
      { opacity: 0, offset: 0.94 }
    ], { duration: dur, delay: 34 * (i + 1), fill: 'both' });
    return g;
  });

  /* ground shadow: travels the felt, spreads and fades as the card rises */
  const sh = document.createElement('span');
  sh.className = 'throw-shadow';
  sh.style.width = (from.w * 1.12) + 'px';
  sh.style.height = (from.w * 0.42) + 'px';
  layer.appendChild(sh);
  const sgx = from.x + from.w / 2;
  const sgy = from.y + from.h - from.h * 0.12;
  const sgx2 = to.x + to.w / 2;
  const sgy2 = to.y + to.h - to.h * 0.10;
  sh.animate([
    { transform: `translate(${sgx}px, ${sgy}px) translate(-50%,-50%) scale(.72)`, opacity: 0.5, offset: 0 },
    { transform: `translate(${sgx + (sgx2 - sgx) * 0.11}px, ${sgy + (sgy2 - sgy) * 0.11}px) translate(-50%,-50%) scale(1.05)`, opacity: 0.30, offset: 0.17 },
    { transform: `translate(${sgx + (sgx2 - sgx) * 0.55}px, ${sgy + (sgy2 - sgy) * 0.55}px) translate(-50%,-50%) scale(1.42)`, opacity: 0.16, offset: 0.52 },
    { transform: `translate(${sgx + (sgx2 - sgx) * 0.86}px, ${sgy + (sgy2 - sgy) * 0.86}px) translate(-50%,-50%) scale(1.10)`, opacity: 0.34, offset: 0.80 },
    { transform: `translate(${sgx2}px, ${sgy2}px) translate(-50%,-50%) scale(.9)`, opacity: 0.55, offset: 1 }
  ], { duration: dur, easing: 'linear', fill: 'forwards' });

  let settled = false;
  const settle = () => {
    if (settled) return;
    settled = true;
    cl.remove();
    sh.remove();
    ghosts.forEach(g => g.remove());

    disc.classList.remove('incoming');
    const seated = disc.querySelector('.card');
    if (seated) seated.animate([
      { transform: 'scale(1.10, .92)', offset: 0 },
      { transform: 'scale(.97, 1.035)', offset: 0.48 },
      { transform: 'scale(1.015, .99)', offset: 0.76 },
      { transform: 'scale(1)', offset: 1 }
    ], { duration: 300, easing: 'cubic-bezier(.22,.9,.32,1)' });

    const pileDisc = document.querySelector('.pile-disc');
    if (pileDisc) {
      pileDisc.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
        { duration: 320, easing: 'ease-out' }
      );
    }
    impactRing(to);
    dustAt(to.x + to.w / 2, to.y + to.h * 0.86, 5, 1.15);
    done();
  };

  anim.onfinish = settle;
  setTimeout(settle, dur + 50);
}

/* the played symbol blows up over the table, like the reference */
/* a colour wave rolls out across the felt from the pile */
function feltShock(hex) {
  const felt = document.querySelector('.felt');
  if (!felt) return;
  const s = document.createElement('span');
  s.className = 'felt-shock';
  s.style.setProperty('--shock', hex);
  felt.appendChild(s);
  s.animate([
    { transform: 'translate(-50%, -50%) scale(.14)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(.4)', opacity: 0.9, offset: 0.16 },
    { transform: 'translate(-50%, -50%) scale(1.05)', opacity: 0 }
  ], { duration: 840, easing: 'cubic-bezier(.14,.6,.32,1)' });
  setTimeout(() => s.remove(), 900);
}

/* the rest of that colour peels off the hand and chases the card to the pile */
function blowAway(items, card) {
  const layer = document.getElementById('fly-layer');
  const hex = { red: '#ff4b3c', blue: '#2f8dff', green: '#35d067', yellow: '#ffd21f' }[card.c] || '#ffffff';
  feltShock(hex);
  if (!layer) return;

  const pile = toStage(document.getElementById('discard').getBoundingClientRect());
  const px = pile.x + pile.w / 2;
  const py = pile.y + pile.h / 2;

  items.forEach((it, i) => {
    const b = it.box;
    if (!b || !it.node) return;
    const el = it.node.cloneNode(true);
    el.classList.add('flying-card');
    el.setAttribute('data-blow', '1');
    el.style.position = 'absolute';
    el.style.left = '0';
    el.style.top = '0';
    el.style.margin = '0';
    el.style.transform = 'none';
    el.style.animation = 'none';
    el.style.visibility = 'visible';
    el.style.zIndex = '5';
    el.style.willChange = 'transform, opacity';
    layer.appendChild(el);

    const sx = b.x, sy = b.y;
    const tx = px - b.w / 2, ty = py - b.h / 2;
    const mx = sx + (tx - sx) * 0.5 + (i % 2 ? 60 : -60);
    const my = sy + (ty - sy) * 0.5 - 74;

    const a = el.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(1) rotate(0deg)`, opacity: 1, offset: 0 },
      { transform: `translate(${mx}px, ${my}px) scale(.74) rotate(${i % 2 ? 26 : -26}deg)`, opacity: 1, offset: 0.48 },
      { transform: `translate(${tx}px, ${ty}px) scale(.18) rotate(${i % 2 ? 52 : -52}deg)`, opacity: 0, offset: 1 }
    ], { duration: 470, delay: 60 + i * 70, fill: 'both', easing: 'cubic-bezier(.3,.05,.4,1)' });

    a.onfinish = () => el.remove();
    setTimeout(() => el.remove(), 700 + i * 70);
  });
}

function playFlourish(card) {
  const layer = document.getElementById('fly-layer');
  if (!layer) return;
  const to = toStage(document.getElementById('discard').getBoundingClientRect());
  const el = document.createElement('div');
  const powerWord = { skip: 'SKIP!', rev: 'REVERSE', draw2: '+2!' }[card.t] || '';
  const emblem = card.t === 'wild' || card.t === 'wild4';
  el.className = 'flourish c-' + card.c + (card.t === 'all' ? ' all' : '') + (powerWord ? ' power-word' : '') + (emblem ? ' flourish-emblem' : '');
  el.style.left = (to.x + to.w / 2) + 'px';
  el.style.top = (to.y + to.h / 2) + 'px';
  if (emblem) {
    el.innerHTML = '<i class="fg-red"></i><i class="fg-blue"></i><i class="fg-green"></i><i class="fg-yellow"></i>'
      + (card.t === 'wild4' ? '<b class="fg-plus">+4</b>' : '');
  } else {
    el.textContent = card.t === 'all' ? 'ALL' : powerWord || card.v;
  }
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
  const hands = [
    Array.from(document.querySelectorAll('#h-0 .card')),
    Array.from(document.querySelectorAll('#h-1 > div')),
    Array.from(document.querySelectorAll('#h-2 > div')),
    Array.from(document.querySelectorAll('#h-3 > div'))
  ];
  const cards = [];
  for (let pass = 0; pass < 7; pass++) {
    for (let player = 0; player < 4; player++) {
      if (hands[player][pass]) cards.push(hands[player][pass]);
    }
  }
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

/* Opponent hands stay inside one seven-card-wide strip. Extra cards overlap
   more as the hand grows; card size stays uniform within each hand. */
const FAN_BACK_W = 82;
const FAN_BACK_H = 127;
const FAN_BACK_PITCH = 28;
const FAN_BACK_STRIP = FAN_BACK_W + 6 * FAN_BACK_PITCH;
function layoutFan(pl, n) {
  const host = document.getElementById('h-' + pl);
  if (!host) return;
  const cards = Array.from(host.children);
  const count = cards.length;
  if (!count) return;
  /* a face-up partner hand needs more air than a row of backs */
  const faceUp = st.mode === 'duo' && pl === 2;
  const stripW = faceUp ? Math.min(760, FAN_BACK_W + Math.max(0, count - 1) * 52) : FAN_BACK_STRIP;
  host.style.width = stripW + 'px';
  host.style.maxWidth = 'none';
  host.style.height = FAN_BACK_H + 'px';
  host.style.flexWrap = 'nowrap';
  host.style.position = 'absolute';
  host.style.left = pl === 3 ? '84%' : pl === 2 ? '50%' : '8.5%';
  host.style.top = pl === 3 ? '44%' : pl === 2 ? '1.8%' : '41%';
  host.style.right = 'auto';
  host.style.bottom = 'auto';
  host.style.transformOrigin = pl === 1 ? '0 50%' : pl === 3 ? '100% 50%' : 'center center';
  host.style.transform = pl === 1
    ? 'rotate(-28deg)'
    : pl === 2
      ? 'translateX(-50%)'
      : 'translateX(-100%) rotate(28deg)';
  const pitch = count > 1
    ? Math.min(faceUp ? 52 : FAN_BACK_PITCH, (stripW - FAN_BACK_W) / (count - 1))
    : 0;
  const margin = (pitch - FAN_BACK_W).toFixed(2) + 'px';

  cards.forEach((el, i) => {
    el.style.width = FAN_BACK_W + 'px';
    el.style.height = FAN_BACK_H + 'px';
    el.style.flex = '0 0 ' + FAN_BACK_W + 'px';
    // The right seat is row-reversed; preserve its outer-to-inner stacking.
    el.style.zIndex = String(10 + (pl === 3 ? count - 1 - i : i));
    el.style.marginLeft = pl === 3 || i === 0 ? '0px' : margin;
    el.style.marginRight = pl === 3 && i > 0 ? margin : '0px';
    el.style.transform = 'none';
  });
}

/* Bottom hand: centered in a fixed strip exactly as wide as seven cards at
   the normal pitch. Any cards beyond seven compress into that same strip. */
const HAND_GAP_MAX = 56;     // airy pitch for a short hand
const HAND_CW = 146;         // slightly smaller front cards
const HAND_SEVEN_CARDS = 7;
const HAND_STRIP = HAND_CW + (HAND_SEVEN_CARDS - 1) * HAND_GAP_MAX;

function layoutHand() {
  const h0 = document.getElementById('h-0');
  if (!h0) return;
  const cards = Array.from(h0.children);
  const n = cards.length;
  if (!n) return;

  /* Keep the card width consistent: only the overlap tightens beyond seven. */
  const cw = HAND_CW;
  const pitch = n > 1
    ? Math.min(HAND_GAP_MAX, (HAND_STRIP - cw) / (n - 1))
    : 0;
  const mid = (n - 1) / 2;

  /* a straight row, the way UNO! Mobile lays it out: no arc, no tilt —
     every card sits on the same baseline, evenly overlapped */
  cards.forEach((el, i) => {
    const d = i - mid;
    const x = d * pitch;
    el.style.setProperty('--cw', cw.toFixed(2) + 'px');
    el.style.setProperty('--hx', x.toFixed(1) + 'px');
    el.style.zIndex = String(10 + i);
  });

  h0.classList.toggle('compact', pitch < 50);
  h0.style.setProperty('--hand-w', (n > 1 ? (n - 1) * pitch + cw : cw).toFixed(1) + 'px');
  /* Crop the lower edge slightly past the stage bottom to keep the cards tucked in. */
  h0.style.setProperty('--bleed', (cw * 0.54).toFixed(1) + 'px');
}

/* ---------- hand layout + FLIP animation ---------- */
function snapshotHand() {
  const map = {};
  document.querySelectorAll('#h-0 .card').forEach(el => {
    if (el.dataset.cid) map[el.dataset.cid] = el.getBoundingClientRect();
  });
  return map;
}

function flipHand(before) {
  if (!before) return;
  const m = stageMetrics();
  document.querySelectorAll('#h-0 .card').forEach(el => {
    const r0 = before[el.dataset.cid];
    if (!r0) return;
    const r1 = el.getBoundingClientRect();
    const dx = (r0.left - r1.left) / m.scale;
    const dy = (r0.top - r1.top) / m.scale;
    if (Math.hypot(dx, dy) < 1.5) return;
    el.animate([
      { translate: dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px', rotate: '0deg', offset: 0 },
      { translate: '0px 0px', rotate: '0deg' }
    ], { duration: 320, easing: 'cubic-bezier(.22,.9,.3,1)' });
  });
}

/* the card that just arrived tips up out of the hand for a beat, so you
   actually register what you drew before it settles */
function peekCard(el) {
  if (!el) return;
  el.animate([
    { rotate: '0deg', translate: '0 0', scale: '1' },
    { rotate: '-7deg', translate: '0 -15px', scale: '1.06', offset: 0.30 },
    { rotate: '-7deg', translate: '0 -15px', scale: '1.06', offset: 0.58 },
    { rotate: '2.5deg', translate: '0 0', scale: '0.985', offset: 0.84 },
    { rotate: '0deg', translate: '0 0', scale: '1' }
  ], { duration: 340, easing: 'cubic-bezier(.22,.9,.3,2)' });
}

/* a dead card is dealt straight into the hand, no prompt */
function flyDrawToHand(done, cid) {
  const slot = (cid !== undefined && cid !== null)
    ? document.querySelector('#h-0 .card[data-cid="' + cid + '"]')
    : null;
  const last = slot || document.querySelector('#h-0 .card:last-child');
  const deckEl = document.querySelector('.deck-face');
  const layer = document.getElementById('fly-layer');
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    const el = layer && layer.querySelector('.flying-card[data-draw]');
    if (el) { if (el.__shadow) el.__shadow.remove(); el.remove(); }
    puff();
    if (last) {
      last.style.visibility = '';
      peekCard(last);
      /* next() rebuilds the hand, so let the peek finish first; if the player
         plays the card in the meantime the turn has already moved on */
      const turnAt = st.turn;
      setTimeout(() => { if (st.turn === turnAt && !st.over) done(); }, 340);
    } else {
      done();
    }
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

/* a bot pulling a card: a back spins out of the deck and tucks into their
   count badge, so you can see who drew and that the deck is being eaten */
function bumpCount(pl) {
  const b = document.getElementById('c-' + pl);
  if (!b) return;
  b.animate([
    { transform: 'scale(1)', color: 'inherit' },
    { transform: 'scale(1.55)', color: '#ffe27a', offset: 0.34 },
    { transform: 'scale(0.94)', offset: 0.72 },
    { transform: 'scale(1)', color: 'inherit' }
  ], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.4)' });
}

function flyDrawToSeat(pl, done) {
  const layer = document.getElementById('fly-layer');
  const deckEl = document.querySelector('.deck-face');
  const badge = document.getElementById('c-' + pl);
  let fired = false;
  const fin = () => { if (fired) return; fired = true; done && done(); };

  if (!layer || !deckEl || !badge) { fin(); return; }

  const from = toStage(deckEl.getBoundingClientRect());
  const to = toStage(badge.getBoundingClientRect());
  const cw = 88, ch = 137;

  const sx = from.x + from.w / 2 - cw / 2;
  const sy = from.y + from.h / 2 - ch / 2;
  const tx = to.x + to.w / 2 - cw / 2;
  const ty = to.y + to.h / 2 - ch / 2;
  const midX = sx + (tx - sx) * 0.5;
  const midY = sy + (ty - sy) * 0.5 - 68;

  const el = document.createElement('span');
  el.className = 'drawback flying-card';
  el.style.width = cw + 'px';
  el.style.height = ch + 'px';
  el.style.zIndex = '6';
  el.innerHTML = '<i class="deck-mark">C</i>';
  layer.appendChild(el);

  const deck = document.querySelector('.deck');
  if (deck) {
    deck.classList.add('drawing');
    setTimeout(() => deck.classList.remove('drawing'), 380);
  }

  const a = el.animate([
    { transform: `translate(${sx}px, ${sy}px) scale(.78) rotate(-6deg)`, opacity: 1, offset: 0 },
    { transform: `translate(${midX}px, ${midY}px) scale(.72) rotate(9deg)`, opacity: 1, offset: 0.5,
      easing: 'cubic-bezier(.3,.05,.3,1)' },
    { transform: `translate(${tx}px, ${ty}px) scale(.30) rotate(-4deg)`, opacity: 0.95, offset: 1 }
  ], { duration: 430, easing: 'linear' });

  a.onfinish = () => { el.remove(); bumpCount(pl); fin(); };
  setTimeout(() => { el.remove(); fin(); }, 560);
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

/* the felt sends a dash round the ring in the direction of play */
function ringSurge() {
  const g = document.querySelector('.ring-surge');
  if (!g) return;
  Array.prototype.forEach.call(g.querySelectorAll('path'), (p, i) => {
    let len = 0;
    try { len = p.getTotalLength(); } catch (e) { return; }
    p.style.strokeDasharray = (len * 0.17).toFixed(1) + ' ' + (len * 1.4).toFixed(1);
    p.animate([
      { strokeDashoffset: len, opacity: 0 },
      { strokeDashoffset: len * 0.72, opacity: 0.95, offset: 0.16 },
      { strokeDashoffset: 0, opacity: 0.95, offset: 0.82 },
      { strokeDashoffset: -len * 0.28, opacity: 0 }
    ], { duration: 620, delay: i * 70, fill: 'forwards', easing: 'cubic-bezier(.35,.05,.55,1)' });
  });
}

/* the round ends: the table throws a gold wave and the winner leaps */
function victoryPulse(w) {
  feltShock('#ffd447');

  const face = seatFace(w);
  if (face) {
    const halo = document.createElement('span');
    halo.className = 'seat-halo win';
    face.appendChild(halo);
    halo.animate([
      { transform: 'scale(.6)', opacity: 0 },
      { transform: 'scale(1.05)', opacity: 1, offset: 0.28 },
      { transform: 'scale(1.5)', opacity: 0 }
    ], { duration: 900, easing: 'cubic-bezier(.2,.7,.35,1)' });
    setTimeout(() => halo.remove(), 940);

    face.animate([
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(-15px) scale(1.13)', offset: 0.32 },
      { transform: 'translateY(0) scale(0.95)', offset: 0.62 },
      { transform: 'translateY(-7px) scale(1.05)', offset: 0.82 },
      { transform: 'translateY(0) scale(1)' }
    ], { duration: 820, delay: 90, easing: 'cubic-bezier(.3,.7,.4,1)' });
  }

  /* a handful of gold sparks off the pile */
  const layer = document.getElementById('fly-layer');
  const pile = document.getElementById('discard');
  if (layer && pile) {
    const to = toStage(pile.getBoundingClientRect());
    for (let i = 0; i < 14; i++) {
      const sp = document.createElement('span');
      sp.className = 'win-spark';
      sp.style.left = (to.x + to.w / 2) + 'px';
      sp.style.top = (to.y + to.h / 2) + 'px';
      layer.appendChild(sp);
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 90 + Math.random() * 110;
      sp.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * dist * 0.55}px), calc(-50% + ${Math.sin(ang) * dist * 0.55}px)) scale(1.1)`, opacity: 1, offset: 0.4 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist - 26}px)) scale(.35)`, opacity: 0 }
      ], { duration: 760 + Math.random() * 220, delay: 60 + i * 22, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.4,1)' });
      setTimeout(() => sp.remove(), 1200);
    }
  }
}

function countUp(el, to, dur, prefix) {
  if (!el) return;
  const pre = prefix || '';
  const start = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = pre + Math.round(to * e).toLocaleString();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function burstConfetti(n) {
  if (st.reduceMotion) return;
  const host = document.getElementById('res-confetti');
  if (!host) return;
  const palette = ['#ff4b3c', '#3f95f2', '#3fd06a', '#ffd733', '#ffffff', '#ffb347', '#b06be0'];
  for (let i = 0; i < n; i++) {
    const piece = document.createElement('span');
    const cardlet = i % 5 === 0;
    piece.className = 'cf' + (cardlet ? ' cardlet' : '');
    const col = palette[Math.floor(Math.random() * palette.length)];
    if (cardlet) piece.style.background = 'linear-gradient(160deg, ' + col + ', rgba(0,0,0,.28))';
    else piece.style.background = col;
    piece.style.left = (Math.random() * 100) + '%';
    if (!cardlet) {
      piece.style.width = (6 + Math.random() * 7) + 'px';
      piece.style.height = (10 + Math.random() * 12) + 'px';
    }
    host.appendChild(piece);
    const drift = (Math.random() * 260 - 130);
    const spin = (360 + Math.random() * 720) * (Math.random() < 0.5 ? -1 : 1);
    const dur = 2600 + Math.random() * 2600;
    const a = piece.animate([
      { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.06 },
      { transform: 'translate3d(' + (drift * 0.55).toFixed(0) + 'px, ' + ((STAGE_H + 240) * 0.55).toFixed(0) + 'px, 0) rotate(' + (spin * 0.55).toFixed(0) + 'deg)', opacity: 1, offset: 0.55 },
      { transform: 'translate3d(' + drift.toFixed(0) + 'px, ' + (STAGE_H + 240) + 'px, 0) rotate(' + spin.toFixed(0) + 'deg)', opacity: 0.9 }
    ], { duration: dur, delay: Math.random() * 900, easing: 'cubic-bezier(.25,.4,.55,1)', fill: 'both' });
    a.onfinish = () => piece.remove();
    setTimeout(() => piece.remove(), dur + 1100);
  }
}

/* ============================================================
   POWER PACK EFFECTS (v0.4.0)
   Effects for Power Pack action cards: skip, reverse, wild colour change
   ============================================================ */
const seatReactionTimers = Object.create(null);

/* Brief in-game reaction, anchored to a seat rather than a bot identity. */
function seatReaction(pl, message) {
  if (!message) return;
  if (st.reduceMotion) {
    const reducedOld = document.getElementById('seat-reaction-' + pl);
    if (reducedOld) reducedOld.remove();
    clearTimeout(seatReactionTimers[pl]);
    return;
  }
  const face = seatFace(pl);
  const layer = document.getElementById('fly-layer');
  if (!face || !layer) return;

  const id = 'seat-reaction-' + pl;
  const old = document.getElementById(id);
  if (old) old.remove();
  clearTimeout(seatReactionTimers[pl]);

  const r = toStage(face.getBoundingClientRect());
  const bubble = document.createElement('span');
  bubble.id = id;
  bubble.className = 'seat-reaction';
  bubble.textContent = message;
  bubble.setAttribute('aria-hidden', 'true');
  bubble.style.left = Math.max(100, Math.min(STAGE_W - 100, r.x + r.w / 2)) + 'px';
  bubble.style.top = Math.max(68, r.y - 8) + 'px';
  layer.appendChild(bubble);

  bubble.animate([
    { transform: 'translate(-50%,-92%) scale(.78)', opacity: 0 },
    { transform: 'translate(-50%,-100%) scale(1)', opacity: 1 }
  ], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' });

  seatReactionTimers[pl] = setTimeout(() => {
    const fade = bubble.animate([
      { transform: 'translate(-50%,-100%) scale(1)', opacity: 1 },
      { transform: 'translate(-50%,-112%) scale(.96)', opacity: 0 }
    ], { duration: 220, easing: 'ease-in', fill: 'forwards' });
    fade.onfinish = () => bubble.remove();
  }, 1180);
}

function seatHaloOnce(pl, ms) {
  const face = seatFace(pl);
  if (!face) return;
  const halo = document.createElement('span');
  halo.className = 'seat-halo';
  face.appendChild(halo);
  const a = halo.animate([
    { transform: 'scale(.84)', opacity: 0.95 },
    { transform: 'scale(1.18)', opacity: 0.45, offset: 0.55 },
    { transform: 'scale(1.3)', opacity: 0 }
  ], { duration: ms || 560, easing: 'cubic-bezier(.2,.7,.4,1)' });
  a.onfinish = () => halo.remove();
  setTimeout(() => halo.remove(), (ms || 560) + 90);
}

/* SKIP: the next seat loses its turn */
function powerSkipFx(skipped) {
  sfx('skip');
  haptic(15);
  seatHaloOnce(skipped, 520);
  const face = seatFace(skipped);
  const layer = document.getElementById('fly-layer');
  if (face && layer) {
    const r = toStage(face.getBoundingClientRect());
    const tag = document.createElement('span');
    tag.className = 'seat-stamp';
    tag.textContent = 'SKIPPED';
    tag.style.left = (r.x + r.w / 2) + 'px';
    tag.style.top = (r.y + r.h / 2) + 'px';
    layer.appendChild(tag);
    tag.animate([
      { transform: 'translate(-50%,-50%) rotate(-14deg) scale(1.7)', opacity: 0, offset: 0 },
      { transform: 'translate(-50%,-50%) rotate(-8deg) scale(1)', opacity: 1, offset: 0.24 },
      { transform: 'translate(-50%,-50%) rotate(-8deg) scale(1)', opacity: 1, offset: 0.78 },
      { transform: 'translate(-50%,-60%) rotate(-8deg) scale(.92)', opacity: 0 }
    ], { duration: 1150, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' });
    setTimeout(() => tag.remove(), 1220);
  }
  noteMove('SKIPPED ' + PLAYER_NAMES[skipped] + ' — turn jumps ahead', '#ffd447');
}

/* REVERSE: the arrows on the felt spin the other way */
function powerReverseFx() {
  sfx('revx');
  haptic(15);
  const ring = document.getElementById('ring');
  if (ring) {
    const to = st.dir < 0 ? -1 : 1;
    /* mirror the dial so the arrowheads point along the new play order */
    ring.classList.toggle('reverse', to < 0);
    ring.classList.remove('flip-pulse');
    void ring.offsetWidth;
    ring.classList.add('flip-pulse');
    setTimeout(() => ring.classList.remove('flip-pulse'), 950);
    ring.animate([
      { filter: 'brightness(1) drop-shadow(0 4px 6px rgba(24, 16, 0, .28))' },
      { filter: 'brightness(1.7) drop-shadow(0 0 28px rgba(120, 220, 255, .95))', offset: 0.34 },
      { filter: 'brightness(1) drop-shadow(0 4px 6px rgba(24, 16, 0, .28))' }
    ], { duration: 950, easing: 'ease-out' });
  }
  noteMove('Direction reversed — play order flipped', '#8fe6ff');
}

/* WILD: the colour has been chosen — the seat gets a halo and the ticker
   announces the new colour (the felt wash itself runs from render()) */
function wildColorFx(pl) {
  seatHaloOnce(pl, 520);
  noteMove(PLAYER_NAMES[pl] + ' changed the colour to ' + COLOR_NAMES[st.color], COLOR_HEX[st.color]);
}

/* ---------- Draw Two / Wild Draw Four (v0.5.0) ---------- */
function stampSeat(pl, text, extraClass) {
  const face = seatFace(pl);
  const layer = document.getElementById('fly-layer');
  if (!face || !layer) return;
  const r = toStage(face.getBoundingClientRect());
  const tag = document.createElement('span');
  tag.className = 'seat-stamp penalty-stamp' + (extraClass ? ' ' + extraClass : '');
  tag.textContent = text;
  tag.style.left = (r.x + r.w / 2) + 'px';
  tag.style.top = (r.y + r.h / 2) + 'px';
  layer.appendChild(tag);
  tag.animate([
    { transform: 'translate(-50%,-50%) rotate(-14deg) scale(1.8)', opacity: 0, offset: 0 },
    { transform: 'translate(-50%,-50%) rotate(-8deg) scale(1)', opacity: 1, offset: 0.22 },
    { transform: 'translate(-50%,-50%) rotate(-8deg) scale(1)', opacity: 1, offset: 0.78 },
    { transform: 'translate(-50%,-62%) rotate(-8deg) scale(.92)', opacity: 0 }
  ], { duration: 1150, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' });
  setTimeout(() => tag.remove(), 1220);
}

/* penaltyFx: the seat that got hit by +2 / +4 shows a stamp and the ticker
   explains what happened. The card flights come from applyDrawPenalty(). */
function penaltyFx(victim, n) {
  seatHaloOnce(victim, 560);
  stampSeat(victim, '+' + n);
  noteMove(victim === 0
    ? 'You draw ' + n + ' card' + (n > 1 ? 's' : '') + ' and lose your turn'
    : PLAYER_NAMES[victim] + ' draws ' + n + ' card' + (n > 1 ? 's' : '') + ' and misses a turn', '#ff8a6a');
  sfx('penalty');
  haptic(15);
}

/* ---------- Wild +4 challenge (v0.10.0) ---------- */
/* the victim chose to take the four cards: a quick "+4" stamp, no ruling */
function wild4TakeFx(victim) {
  seatHaloOnce(victim, 560);
  stampSeat(victim, '+4');
  noteMove(victim === 0 ? 'You took the 4 cards' : PLAYER_NAMES[victim] + ' takes the 4 cards', '#ffb26a');
  sfx('penalty');
  haptic(15);
}

/* the ruling: either the thrower was caught holding the colour on the table,
   or the challenge was a bluff call and the challenger pays six cards */
function wild4VerdictFx(info) {
  const by = info.by, victim = info.victim;
  const col = COLOR_NAMES[info.prevColor];
  const byName = PLAYER_NAMES[by];
  const vName = PLAYER_NAMES[victim];
  haptic([25, 40, 25]);
  if (info.hadColor) {
    /* caught: the thrower still held the colour that was on the table */
    sfx('busted');
    seatHaloOnce(by, 720);
    stampSeat(by, 'CAUGHT!', 'ruling');
    if (victim === 0) {
      noteMove('Caught! ' + byName + ' held ' + col + ' — draws 4', '#ffd447');
      toast('Challenge won! ' + byName + ' was still holding ' + col + ' — they draw 4.');
    } else if (by === 0) {
      noteMove(vName + ' challenged — you held ' + col, '#ffd447');
      toast(vName + ' challenged you — you were holding ' + col + '. You draw 4.');
    } else {
      noteMove(vName + ' challenged — ' + byName + ' held ' + col, '#ffd447');
    }
  } else {
    /* the bluff was legal: the challenger draws six */
    sfx('dud');
    seatHaloOnce(victim, 720);
    stampSeat(victim, '+6', 'ruling');
    if (victim === 0) {
      noteMove('No ' + col + ' in hand — you draw 6', '#ff8a6a');
      toast('Challenge failed — ' + byName + ' had no ' + col + ' card. You draw 6.');
    } else if (by === 0) {
      noteMove(vName + ' challenged and lost — draws 6', '#ff8a6a');
      toast(vName + ' challenged and lost — you were clean. They draw 6.');
    } else {
      noteMove(vName + ' challenged — no ' + col + ', draws 6', '#ff8a6a');
    }
  }
}


/* ============================================================
   TURN-RING COLOUR (v0.7.1)
   The dial takes the colour that is live on the pile: when a colour
   card is thrown or a colour is named, the arrows recolour and a
   ring pulse rolls off the dial. The felt itself stays green.
   ============================================================ */
const RING_COLOURS = {
  red:    { hi: '#ff8f7e', c1: '#e0141c', c2: '#98000d', ink: '#4d0005' },
  blue:   { hi: '#7ec2ff', c1: '#0f6fca', c2: '#03386e', ink: '#012042' },
  green:  { hi: '#8eeb97', c1: '#22a433', c2: '#0b6117', ink: '#05380c' },
  yellow: { hi: '#fff0a0', c1: '#f7c415', c2: '#bb8200', ink: '#5e3f00' },
  neutral:{ hi: '#ffe9b8', c1: '#ffc46a', c2: '#e8942c', ink: '#7d4408' }
};

function applyRingColour(col) {
  const ring = document.getElementById('ring');
  if (!ring) return;
  const c = RING_COLOURS[col] || RING_COLOURS.neutral;
  ring.style.setProperty('--ar-hi', c.hi);
  ring.style.setProperty('--ar-c1', c.c1);
  ring.style.setProperty('--ar-c2', c.c2);
  ring.style.setProperty('--ar-ink', c.ink);
  ring.setAttribute('data-color', RING_COLOURS[col] ? col : 'neutral');
}

function ringColourFx(col) {
  applyRingColour(col);
  const ring = document.getElementById('ring');
  if (!ring) return;
  ring.classList.remove('colour-pulse');
  void ring.offsetWidth;
  ring.classList.add('colour-pulse');
  clearTimeout(ring.__cpTo);
  ring.__cpTo = setTimeout(() => ring.classList.remove('colour-pulse'), 900);
}
