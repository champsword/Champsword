(function () {
  var COLORS = ['red', 'blue', 'green', 'yellow', 'wild'];

  var ACTION_SVGS = {
    skip: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#fff" stroke-width="3.2" style="filter:drop-shadow(0 3px 0 #111)"><circle cx="12" cy="12" r="8"/><line x1="6.5" y1="6.5" x2="17.5" y2="17.5"/></svg>',
    reverse: '<svg viewBox="0 0 24 24" width="36" height="36" fill="#fff" style="filter:drop-shadow(0 3px 0 #111)"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>',
    discard: '<svg viewBox="0 0 24 24" width="36" height="36" fill="#fff" style="filter:drop-shadow(0 3px 0 #111)"><path d="M12 3v12l-4-4-2 2 6 6 6-6-2-2-4 4V3z"/></svg>',
    plus2: '<svg viewBox="0 0 36 36" width="38" height="38" style="filter:drop-shadow(0 3px 0 #111)"><rect x="6" y="10" width="14" height="20" rx="3" fill="#fff" stroke="#111" stroke-width="2"/><rect x="15" y="5" width="14" height="20" rx="3" fill="#fff" stroke="#111" stroke-width="2"/></svg>',
    plus4: '<svg viewBox="0 0 40 40" width="40" height="40" style="filter:drop-shadow(0 3px 0 #111)"><rect x="5" y="13" width="12" height="17" rx="2.5" fill="#ff3b3b" stroke="#fff" stroke-width="1.8"/><rect x="11" y="9" width="12" height="17" rx="2.5" fill="#2998ff" stroke="#fff" stroke-width="1.8"/><rect x="17" y="14" width="12" height="17" rx="2.5" fill="#ffe033" stroke="#fff" stroke-width="1.8"/><rect x="22" y="7" width="12" height="17" rx="2.5" fill="#32d74b" stroke="#fff" stroke-width="1.8"/></svg>',
    wild: '<svg viewBox="0 0 32 32" width="38" height="38" style="filter:drop-shadow(0 3px 0 #111)"><path d="M16 3 A13 13 0 0 1 29 16 L16 16 Z" fill="#ff3b3b"/><path d="M29 16 A13 13 0 0 1 16 29 L16 16 Z" fill="#2998ff"/><path d="M16 29 A13 13 0 0 1 3 16 L16 16 Z" fill="#ffe033"/><path d="M3 16 A13 13 0 0 1 16 3 L16 16 Z" fill="#32d74b"/><circle cx="16" cy="16" r="13" fill="none" stroke="#fff" stroke-width="2.2"/></svg>'
  };

  function detectColor(el) {
    var cls = (el.className || '').toLowerCase();
    var attr = (el.getAttribute('data-color') || el.getAttribute('data-c') || '').toLowerCase();
    for (var i = 0; i < COLORS.length; i++) {
      var c = COLORS[i];
      if (attr.indexOf(c) !== -1 || cls.indexOf(' ' + c) !== -1 || cls.endsWith(c) || cls.indexOf('c-' + c) !== -1) return c;
    }
    var bg = getComputedStyle(el).backgroundColor;
    var m = bg.match(/\d+/g);
    if (m && m.length >= 3) {
      var r = Number(m[0]), g = Number(m[1]), b = Number(m[2]);
      if (r > 180 && g < 90 && b < 90) return 'red';
      if (b > 170 && r < 90) return 'blue';
      if (g > 150 && r < 110) return 'green';
      if (r > 190 && g > 160 && b < 90) return 'yellow';
    }
    return 'wild';
  }

  function detectCardFace(el) {
    var cls = (el.className || '').toLowerCase();
    var html = (el.innerHTML || '').toLowerCase();
    var raw = (el.textContent || '').trim().replace(/\s+/g, '');
    if (raw.indexOf('+4') !== -1 || cls.indexOf('wild4') !== -1 || cls.indexOf('plus4') !== -1) return { corner: '+4', center: ACTION_SVGS.plus4, forceColor: 'wild' };
    if (raw.indexOf('+2') !== -1 || cls.indexOf('plus2') !== -1 || cls.indexOf('draw2') !== -1) return { corner: '+2', center: ACTION_SVGS.plus2 };
    if (cls.indexOf('rev') !== -1 || html.indexOf('reverse') !== -1 || raw.indexOf('↺') !== -1) return { corner: '↺', center: ACTION_SVGS.reverse };
    if (cls.indexOf('skip') !== -1 || html.indexOf('skip') !== -1 || raw.indexOf('⊘') !== -1) return { corner: '⊘', center: ACTION_SVGS.skip };
    if (cls.indexOf('disc') !== -1 || html.indexOf('arrow-down') !== -1 || html.indexOf('m12 3v12') !== -1 || raw.indexOf('↓') !== -1) return { corner: '↓', center: ACTION_SVGS.discard };
    if (cls.indexOf('wild') !== -1 || (!raw && !el.querySelector('svg'))) return { corner: 'W', center: ACTION_SVGS.wild, forceColor: 'wild' };
    var match = raw.match(/[A-I]/i);
    if (match) { var letter = match[0].toUpperCase(); return { corner: letter, center: letter }; }
    if (el.querySelector('svg')) return { corner: 'W', center: ACTION_SVGS.wild, forceColor: 'wild' };
    return null;
  }

  function skinFrontCard(el) {
    if (!el || el.nodeType !== 1 || el.dataset.cwSkinned === '1') return;
    var face = detectCardFace(el);
    if (!face) return;
    var color = face.forceColor || detectColor(el);
    el.dataset.cwSkinned = '1';
    el.classList.add('cw-skin-card', 'cw-skin-' + color);
    Array.from(el.children).forEach(function (child) {
      if (!child.classList.contains('cw-skin-layer')) { child.style.opacity = '0'; child.style.pointerEvents = 'none'; }
    });
    var layer = document.createElement('div');
    layer.className = 'cw-skin-layer';
    layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2;';
    layer.innerHTML = '<span class="cw-skin-corner cw-skin-tl">' + face.corner + '</span><div class="cw-skin-oval"><span class="cw-skin-watermark">C</span><span class="cw-skin-center">' + face.center + '</span></div><span class="cw-skin-corner cw-skin-br">' + face.corner + '</span>';
    el.appendChild(layer);
  }

  // Exact working bottom hand layout (100% untouched)
  function layoutBottomHand() {
    var bot = document.querySelector('#h-0');
    if (!bot) return;
    bot.style.cssText = 'position:fixed!important;bottom:0px!important;top:auto!important;left:50%!important;right:auto!important;width:auto!important;height:auto!important;max-width:54vw!important;display:flex!important;flex-direction:row!important;align-items:flex-end!important;justify-content:center!important;transform:translateX(-50%)!important;z-index:40!important;';
    var cards = Array.from(bot.children), n = cards.length;
    if (n === 0) return;
    var w = Math.min(Math.max(window.innerWidth * 0.064, 62), 88);
    var h = Math.min(Math.max(window.innerWidth * 0.106, 100), 146);
    var baseStep = w - 18;
    var sevenSpan = w + 6 * baseStep;
    var step = n <= 7 ? baseStep : Math.max(8, (sevenSpan - w) / (n - 1));
    var over = step - w;
    cards.forEach(function (c, i) {
      c.style.setProperty('position', 'relative', 'important');
      c.style.setProperty('left', 'auto', 'important');
      c.style.setProperty('top', '0px', 'important');
      c.style.setProperty('width', w + 'px', 'important');
      c.style.setProperty('height', h + 'px', 'important');
      c.style.setProperty('flex-shrink', '0', 'important');
      c.style.setProperty('margin-left', i === 0 ? '0px' : over + 'px', 'important');
      if (!c.matches(':hover')) c.style.setProperty('transform', 'none', 'important');
    });
  }

  // Exact same constant 7-card lock from brooooo. 02 (#h-1), applied to all 3 opponents (#h-1, #h-2, #h-3)
  function lockOpponentsLikeBro() {
    ['#h-1', '#h-2', '#h-3'].forEach(function (id) {
      var hand = document.querySelector(id);
      if (!hand) return;
      var cards = Array.from(hand.children), n = cards.length;
      if (n === 0) return;

      if (!hand.dataset.cwSevenSpan && cards.length >= 2) {
        var cw = cards[0].offsetWidth;
        var mLeft = parseFloat(getComputedStyle(cards[1]).marginLeft);
        if (cw > 20 && !isNaN(mLeft) && mLeft < 0) {
          var step = Math.max(12, cw + mLeft);
          hand.dataset.cwCardW = String(cw);
          hand.dataset.cwSevenSpan = String(cw + 6 * step);
        }
      }

      if (n <= 7) {
        cards.forEach(function (c) {
          if (c.dataset.cwLocked === '1') {
            c.style.removeProperty('margin-left');
            delete c.dataset.cwLocked;
            delete c.dataset.cwMargin;
          }
        });
        return;
      }

      var cardW = parseFloat(hand.dataset.cwCardW) || 58;
      var sevenSpan = parseFloat(hand.dataset.cwSevenSpan) || (cardW + 6 * 28);
      var compressedStep = Math.max(4, (sevenSpan - cardW) / (n - 1));
      var targetMargin = Math.round(compressedStep - cardW) + 'px';

      cards.forEach(function (c, i) {
        if (i === 0) {
          if (c.dataset.cwLocked === '1') {
            c.style.removeProperty('margin-left');
            delete c.dataset.cwLocked;
          }
        } else if (c.dataset.cwMargin !== targetMargin) {
          c.style.setProperty('margin-left', targetMargin, 'important');
          c.dataset.cwLocked = '1';
          c.dataset.cwMargin = targetMargin;
        }
      });
    });
  }

  var isRunning = false;
  function run() {
    if (isRunning) return;
    isRunning = true;
    try {
      document.querySelectorAll('#h-0 > *, #discard > *').forEach(skinFrontCard);
      layoutBottomHand();
      lockOpponentsLikeBro();
    } finally {
      isRunning = false;
    }
  }

  function init() {
    run();
    window.addEventListener('resize', function () {
      ['#h-1', '#h-2', '#h-3'].forEach(function (id) {
        var el = document.querySelector(id);
        if (el) delete el.dataset.cwSevenSpan;
      });
      run();
    });

    var obs = new MutationObserver(function () {
      requestAnimationFrame(run);
    });
    ['#h-0', '#h-1', '#h-2', '#h-3', '#discard'].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el) obs.observe(el, { childList: true });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
