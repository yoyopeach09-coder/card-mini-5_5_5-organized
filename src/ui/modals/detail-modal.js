// ============================================================
//  detail-modal.js - card detail modal + player play action
// ============================================================
import { $ } from '../dom-utils.js';
import { gs, dom, markDirty, addLog } from '../../core/state.js';
import { tag } from '../../core/log-format.js';
import { flushBoard } from '../renderers/board-renderer.js';
import { renderHand } from '../renderers/hand-renderer.js';
import { getATKColor, getHPColor } from '../renderers/card-view.js';

// DI: injected from main.js so ui/* never imports game/*
let _playCardFromHand = null;
export function injectPlayCardFromHand(fn) {
  _playCardFromHand = fn;
}

export function openDetail(card, src, idx) {
  if (!card || !dom.detailModal) return;
  $('detail-card-name').innerText   = card.name;
  $('detail-card-stars').innerText  = '⭐'.repeat(card.stars || 0);
  $('detail-card-atk').innerText    = `⚔️ ${card.atk}`;
  $('detail-card-atk').style.color  = getATKColor(card);
  $('detail-card-hp').innerText     = `❤ ${card.hp}`;
  $('detail-card-hp').style.color   = getHPColor(card);
  $('detail-card-wait').innerText   = `⏳ ${card.waitTime}`;
  $('detail-card-image').style.backgroundImage = `url('${card.image}')`;
  $('detail-card-skills').innerHTML = card.skills?.length
    ? card.skills.map(s => `<div class="detail-skill-item"><div class="detail-skill-title">${s.name}</div><div class="detail-skill-desc">${s.desc}</div></div>`).join('')
    : `<div style="color:#aaa">ไม่มีทักษะ</div>`;

  if (src === 'playerHand' && card.waitTime <= 0 && !gs.isGameOver) {
    dom.detailPlayBtn.style.display = 'block';
    dom.detailPlayBtn.onclick = () => { playCard(idx); dom.detailModal.style.display = 'none'; };
  } else {
    dom.detailPlayBtn.style.display = 'none';
  }
  dom.detailModal.style.display = 'flex';
}

export function playCard(idx) {
  if (!_playCardFromHand) {
    console.error('[detail-modal] playCardFromHand not injected; call injectPlayCardFromHand() at boot');
    return;
  }
  const e = gs.playerBoard.indexOf(null);
  if (e === -1) { alert('สนามเต็มแล้ว!'); return; }
  const cardName = gs.hand[idx]?.name;
  const placed = _playCardFromHand(true, idx, e);
  if (!placed) return;
  addLog(['👉 ', tag.player('พีช'), ' ลงการ์ด ', tag.player(cardName)]);
  markDirty(); flushBoard(); renderHand();

  if (dom.endTurnBtn) dom.endTurnBtn.disabled = true;
  placed._entryTriggerPromise.then(() => {
    if (!gs.isGameOver && dom.endTurnBtn) dom.endTurnBtn.disabled = false;
  });
}
