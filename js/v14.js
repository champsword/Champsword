(function () {
  var COLORS = ['red', 'blue', 'green', 'yellow', 'wild'];
  var HANDS = ['#h-0', '#h-1', '#h-2', '#h-3', '#discard'];
  var frame = 0;

  function detectColor(el) {
    var match = String(el.className || '').match(/(?:^|\s)c-(red|blue|green|yellow|wild)(?=\s|$)/i);
    return match ? match[1].toLowerCase() : '';
  }

  function skinFrontCard(el) {
    if (!el || el.nodeType !== 1 || !el.classList.contains('card')) return;
    var color = detectColor(el);
    if (!color) return;

    el.classList.add('cw-skin-card');
    COLORS.forEach(function (name) {
      el.classList.toggle('cw-skin-' + name, name === color);
    });
  }

  function skinCardBacks() {
    ['#h-1', '#h-2', '#h-3'].forEach(function (selector) {
      var hand = document.querySelector(selector);
      if (hand) Array.from(hand.children).forEach(function (card) {
        card.classList.add('cw-skin-back');
      });
    });
    var deckFace = document.querySelector('.deck-face');
    if (deckFace) deckFace.classList.add('cw-skin-back');
  }

  function run() {
    document.querySelectorAll('#h-0 > .card, #discard > .card').forEach(skinFrontCard);
    skinCardBacks();
    if (typeof refreshCosmeticBacks === 'function') refreshCosmeticBacks();
    if (typeof refreshCosmeticBacks === 'function') refreshCosmeticBacks();
  }

  function scheduleRun() {
    if (frame) return;
    frame = window.requestAnimationFrame(function () {
      frame = 0;
      run();
    });
  }

  function init() {
    run();
    window.addEventListener('resize', scheduleRun, { passive: true });

    if (!('MutationObserver' in window)) return;
    observer = new MutationObserver(scheduleRun);
    HANDS.forEach(function (selector) {
      var el = document.querySelector(selector);
      if (el) observer.observe(el, { childList: true });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
