// ============================================================
//  misc-panels.js — deck/grave counters + auto-play button
// ============================================================
import { $ } from '../dom-utils.js';
import { gs } from '../../core/state.js';

export function updateDeckCount() {
  const p = $('player-deck-count'), e = $('enemy-deck-count');
  if (p) p.innerText = `🎴 กองการ์ดเรา: ${gs.playerDeck.length}`;
  if (e) e.innerText = `🎴 กองการ์ดศัตรู: ${gs.enemyDeck.length}`;
}

export function updateGrave() {
  const g = $('grave-count');
  if (g) g.innerText = gs.playerGraveyard.length;
}

export function updateAutoPlayButton(isAutoPlay) {
  const btn = $('auto-play-btn');
  if (!btn) return;
  if (isAutoPlay) {
    btn.innerHTML = '🤖 Auto <span style="color:#4cff4c;font-weight:900">ON</span>';
    btn.classList.add('active');
  } else {
    btn.innerHTML = '🤖 Auto <span style="color:#aaa">OFF</span>';
    btn.classList.remove('active');
  }
}
