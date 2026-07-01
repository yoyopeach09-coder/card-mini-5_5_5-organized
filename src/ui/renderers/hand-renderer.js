// ============================================================
//  hand-renderer.js — player/enemy hand rendering
// ============================================================
import { gs, dom } from '../../core/state.js';
import { createCardHTML } from './card-view.js';

export function renderHand() {
  if (!dom.handZone) return;
  const frag = document.createDocumentFragment();
  gs.hand.forEach((c, i) => {
    const el = document.createElement('div'); el.className = 'card';
    el.innerHTML = createCardHTML(c, 'playerHand');
    el.onclick = () => import('../modals/detail-modal.js').then(({ openDetail }) => openDetail(c, 'playerHand', i));
    if (c.waitTime > 0) el.style.opacity = '.7';
    frag.appendChild(el);
  });
  dom.handZone.innerHTML = ''; dom.handZone.appendChild(frag);
}

export function renderEnemyHand() {
  if (!dom.enemyHandZone) return;
  const frag = document.createDocumentFragment();
  gs.enemyHand.forEach((c, i) => {
    const el = document.createElement('div'); el.className = 'card';
    el.style.margin = '0 -10px';
    el.innerHTML = createCardHTML(c, 'enemyHand');
    el.onclick = () => import('../modals/detail-modal.js').then(({ openDetail }) => openDetail(c, 'enemyHand', i));
    frag.appendChild(el);
  });
  dom.enemyHandZone.innerHTML = ''; dom.enemyHandZone.appendChild(frag);
}
