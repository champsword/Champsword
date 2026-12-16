/* ============================================================
   CHAMPSWORD v0.3.0 — 08 · SHARE RESULT
   Canvas result card + Web Share / download / clipboard fallback
   ============================================================ */

const SHARE_URL = 'https://champsword.onrender.com/';

function shareTextFor(res) {
  const head = res.won ? 'I just won a round of Champsword' : 'Just finished a round of Champsword';
  const streak = res.won && res.streak >= 2 ? ' (' + res.streak + ' wins in a row)' : '';
  const coins = res.cg ? ' — +' + res.cg + ' coins' + (res.won && res.tg ? ', +' + res.tg + ' trophies' : '') : '';
  return head + streak + coins + '. Beat my score: ' + SHARE_URL;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawShareCard(res) {
  const S = 1080;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const x = c.getContext('2d');
  const won = !!res.won;

  // backdrop
  const bg = x.createLinearGradient(0, 0, 0, S);
  if (won) {
    bg.addColorStop(0, '#245c38');
    bg.addColorStop(0.55, '#0f2b1a');
    bg.addColorStop(1, '#06130b');
  } else {
    bg.addColorStop(0, '#273d62');
    bg.addColorStop(0.55, '#12203a');
    bg.addColorStop(1, '#070d18');
  }
  x.fillStyle = bg;
  x.fillRect(0, 0, S, S);

  // soft rays from the badge
  x.save();
  x.translate(S / 2, 250);
  for (let i = 0; i < 24; i++) {
    x.rotate((Math.PI * 2) / 24);
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(S * 1.3, -60);
    x.lineTo(S * 1.3, 60);
    x.closePath();
    x.fillStyle = won ? 'rgba(255,214,110,.075)' : 'rgba(130,170,255,.06)';
    x.fill();
  }
  x.restore();

  // vignette
  const vg = x.createRadialGradient(S / 2, S * 0.45, S * 0.2, S / 2, S * 0.45, S * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.55)');
  x.fillStyle = vg;
  x.fillRect(0, 0, S, S);

  // badge disc
  x.beginPath();
  x.arc(S / 2, 250, 96, 0, Math.PI * 2);
  x.fillStyle = won ? '#f2a922' : '#7794bd';
  x.fill();
  x.lineWidth = 10;
  x.strokeStyle = won ? '#fff2c0' : '#e6efff';
  x.stroke();
  // crown / card glyph
  x.save();
  x.translate(S / 2, 250);
  x.fillStyle = won ? '#fff3c0' : '#eef4ff';
  if (won) {
    x.beginPath();
    x.moveTo(-42, -26); x.lineTo(42, -26); x.lineTo(42, 8);
    x.arc(0, 8, 42, 0, Math.PI * 2);
    x.closePath();
    x.fill();
  } else {
    roundRect(x, -44, -56, 88, 112, 14);
    x.fill();
    x.fillStyle = '#2a3752';
    x.font = '700 54px Fredoka, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('C', 0, 4);
  }
  x.restore();

  // kicker
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.fillStyle = won ? 'rgba(255,226,140,.85)' : 'rgba(180,210,255,.85)';
  x.font = '800 26px Nunito, sans-serif';
  const kick = (won ? 'ROUND ' + res.round + ' WON' : (res.timeUp ? 'TIME UP' : 'ROUND ' + res.round + ' OVER'));
  drawTracked(x, kick, S / 2, 400, 6, won ? 'rgba(255,226,140,.85)' : 'rgba(180,210,255,.85)');

  // title
  x.font = '700 132px Fredoka, sans-serif';
  x.fillStyle = won ? '#ffe27a' : '#cfe2ff';
  x.shadowColor = 'rgba(0,0,0,.45)';
  x.shadowBlur = 0;
  x.shadowOffsetY = 8;
  x.fillText(won ? 'VICTORY!' : 'SO CLOSE!', S / 2, 545);
  x.shadowOffsetY = 0;

  // subtitle
  x.font = '800 36px Nunito, sans-serif';
  x.fillStyle = 'rgba(240,255,244,.9)';
  const sub = won
    ? 'You emptied your hand first.'
    : (res.timeUp ? 'The clock ran out with cards left.' : (PLAYER_NAMES[res.winner] || 'A rival') + ' took this round.');
  x.fillText(sub, S / 2, 600);

  // reward pills
  const pills = [];
  pills.push({ label: '+' + res.cg + ' COINS', color: '#ffd447', text: '#3d2200' });
  if (won && res.tg) pills.push({ label: '+' + res.tg + ' TROPHIES', color: '#ffb347', text: '#3d2200' });
  const pw = (won ? 300 : 330);
  const gap = 22;
  const totalW = pills.length * pw + (pills.length - 1) * gap;
  let px = S / 2 - totalW / 2;
  pills.forEach(p => {
    roundRect(x, px, 646, pw, 78, 39);
    x.fillStyle = p.color;
    x.fill();
    x.fillStyle = p.text;
    x.font = '700 34px Fredoka, sans-serif';
    x.fillText(p.label, px + pw / 2, 698);
    px += pw + gap;
  });

  // extra line
  x.font = '800 28px Nunito, sans-serif';
  x.fillStyle = won ? 'rgba(255,230,166,.92)' : 'rgba(200,220,250,.8)';
  const extra = won && res.streak >= 2
    ? res.streak + ' wins in a row'
    : (won ? 'Win streak: ' + res.streak : 'Win rate ' + Math.round((st.stats.wins / Math.max(1, st.stats.games)) * 100) + '%');
  x.fillText(extra, S / 2, 782);

  // brand footer
  x.fillStyle = 'rgba(255,255,255,.14)';
  x.fillRect(110, 862, S - 220, 2);
  x.fillStyle = '#ffffff';
  x.font = '700 60px Fredoka, sans-serif';
  x.fillText('CHAMPSWORD', S / 2, 946);
  x.font = '800 26px Nunito, sans-serif';
  x.fillStyle = 'rgba(220,250,230,.7)';
  x.fillText('LETTER UNO  ·  PLAY FREE IN YOUR BROWSER', S / 2, 992);
  x.fillStyle = 'rgba(255,216,130,.85)';
  x.fillText('champsword.onrender.com', S / 2, 1040);

  return c;
}

function drawTracked(ctx, text, cx, y, spacing, fill) {
  const chars = text.split('');
  let total = 0;
  chars.forEach(ch => { total += ctx.measureText(ch).width + spacing; });
  total -= spacing;
  let x = cx - total / 2;
  ctx.fillStyle = fill;
  chars.forEach(ch => {
    ctx.fillText(ch, x + ctx.measureText(ch).width / 2, y);
    x += ctx.measureText(ch).width + spacing;
  });
}

async function shareResult() {
  const res = st.lastResult;
  if (!res) { toast('Finish a round to share it'); return; }
  sfx('click');
  const text = shareTextFor(res);
  try { await document.fonts.ready; } catch (e) {}

  let canvas;
  try { canvas = drawShareCard(res); } catch (e) { canvas = null; }

  const fallback = async (blob) => {
    let saved = false;
    if (blob) {
      try {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'champsword-result.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        saved = true;
      } catch (e) {}
    }
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch (e) {}
    toast(saved && copied ? 'Result card saved · share text copied' : saved ? 'Result card saved' : copied ? 'Share text copied' : 'Could not share on this device');
    haptic(15);
  };

  const toBlobThen = (cb) => {
    if (!canvas) { cb(null); return; }
    try { canvas.toBlob(b => cb(b), 'image/png'); } catch (e) { cb(null); }
  };

  toBlobThen(async (blob) => {
    try {
      if (blob && navigator.share) {
        const file = new File([blob], 'champsword-result.png', { type: 'image/png' });
        const payload = { title: 'Champsword result', text: text };
        if (navigator.canShare && navigator.canShare({ files: [file] })) payload.files = [file];
        await navigator.share(payload);
        return;
      }
    } catch (e) {
      if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) return;
    }
    fallback(blob);
  });
}
