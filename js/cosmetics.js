/* Coin-funded cosmetic unlocks. Card faces, dimensions and hand layout are unchanged. */
const CARD_BACKS = [
  { id: 'back-classic', name: 'Classic Crimson', price: 0, bg: 'linear-gradient(155deg, #2b2b2b 0%, #0d0d0d 100%)', oval: 'linear-gradient(160deg, #ff3b3b 0%, #b80000 100%)', gold: '#ffd86b' },
  { id: 'back-royal', name: 'Royal Gold', price: 700, bg: 'linear-gradient(145deg, #39446f 0%, #11162e 100%)', oval: 'linear-gradient(160deg, #f6c64d 0%, #aa6812 100%)', gold: '#fff0ae' },
  { id: 'back-ember', name: 'Ember Glow', price: 950, bg: 'linear-gradient(145deg, #692c19 0%, #1b0d13 100%)', oval: 'linear-gradient(160deg, #ff8848 0%, #b51c20 100%)', gold: '#ffdf91' },
  { id: 'back-forest', name: 'Forest Spark', price: 1200, bg: 'linear-gradient(145deg, #216441 0%, #092318 100%)', oval: 'linear-gradient(160deg, #6ee59a 0%, #12613c 100%)', gold: '#d0ffae' },
  { id: 'back-ocean', name: 'Ocean Crest', price: 1500, bg: 'linear-gradient(145deg, #146b91 0%, #092039 100%)', oval: 'linear-gradient(160deg, #56d9ef 0%, #1758a4 100%)', gold: '#c1f5ff' }
];

if (!st.cosmetics) st.cosmetics = { owned: ['back-classic'], equipped: 'back-classic' };

function selectedCardBack() {
  return CARD_BACKS.find((item) => item.id === st.cosmetics.equipped) || CARD_BACKS[0];
}

function refreshCosmeticBacks() {
  const item = selectedCardBack();
  document.querySelectorAll('#h-1, #h-2, #h-3, .deck-face').forEach((el) => {
    const isBack = el.classList.contains('cw-skin-back');
    el.classList.toggle('cosmetic-card-back', isBack);
    if (isBack) {
      el.style.setProperty('--cosmetic-back', item.bg);
      el.style.setProperty('--cosmetic-oval', item.oval);
      el.style.setProperty('--cosmetic-gold', item.gold);
      el.setAttribute('aria-label', item.name + ' card back');
    } else {
      el.style.removeProperty('--cosmetic-back');
      el.style.removeProperty('--cosmetic-oval');
      el.style.removeProperty('--cosmetic-gold');
      el.removeAttribute('aria-label');
    }
  });
}

function cosmeticCoinIcon() {
  return '<svg class="cos-coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#ffd447" stroke="#c98a15" stroke-width="2"/><path d="m12 5 1.8 4 4.2.5-3.2 2.8 1 4.2-3.8-2.2-3.8 2.2 1-4.2L6 9.5l4.2-.5z" fill="#fff3b8"/></svg>';
}

function cosmeticPreview(item) {
  return '<span class="cos-preview" style="--cosmetic-back:' + item.bg + ';--cosmetic-oval:' + item.oval + ';--cosmetic-gold:' + item.gold + '"><i>CHAMP</i></span>';
}

function openCosmeticsShop() {
  const renderShop = () => {
    const owned = new Set(st.cosmetics.owned);
    const rows = CARD_BACKS.map((item) => {
      const isOwned = owned.has(item.id);
      const isEquipped = st.cosmetics.equipped === item.id;
      const action = isEquipped ? 'EQUIPPED' : isOwned ? 'EQUIP' : item.price + ' COINS';
      return '<article class="cos-item' + (isEquipped ? ' equipped' : '') + '">' + cosmeticPreview(item) +
        '<div class="cos-copy"><b>' + item.name + '</b><small>' + (item.price ? 'Permanent card-back style' : 'Your starter style') + '</small></div>' +
        '<button type="button" class="cos-action' + (isEquipped ? ' selected' : '') + '" data-cosmetic="' + item.id + '" ' + (isEquipped ? 'disabled' : '') + '>' + action + '</button></article>';
    }).join('');
    return '<div class="cos-shop-head"><span>YOUR COINS</span><b>' + cosmeticCoinIcon() + st.coins.toLocaleString() + '</b></div>' +
      '<p class="cos-shop-note">Unlock a card back once, then equip it anytime. Purchases are saved on this device.</p><div class="cos-list">' + rows + '</div>';
  };
  const bindActions = () => document.querySelectorAll('[data-cosmetic]').forEach((button) => {
    button.onclick = () => {
      const item = CARD_BACKS.find((entry) => entry.id === button.getAttribute('data-cosmetic'));
      if (!item || st.cosmetics.equipped === item.id) return;
      const owned = new Set(st.cosmetics.owned);
      if (!owned.has(item.id)) {
        if (st.coins < item.price) { sfx('back'); toast('You need ' + (item.price - st.coins).toLocaleString() + ' more coins'); return; }
        st.coins -= item.price;
        owned.add(item.id);
        st.cosmetics.owned = Array.from(owned);
        sfx('coin'); haptic(16);
      } else sfx('click');
      st.cosmetics.equipped = item.id;
      writeSave(); refreshLobby(); refreshCosmeticBacks();
      modal('Card Back Shop', renderShop(), { ok: 'DONE' });
      bindActions();
    };
  });
  sfx('click');
  modal('Card Back Shop', renderShop(), { ok: 'DONE' });
  document.getElementById('modal').classList.add('cosmetics-open');
  bindActions();
}

document.addEventListener('DOMContentLoaded', () => {
  const button = document.getElementById('shop-btn');
  if (button) button.addEventListener('click', openCosmeticsShop);
  refreshCosmeticBacks();
});
