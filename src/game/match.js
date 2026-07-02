// ============================================================
//  match.js - checkMatchOver: win/lose resolution
//  ขึ้นกับ: core/state.js + core/events.js
//
//  ย้ายการตัดสิน gs.isGameOver ออกจาก src/ui/panels/hero-hp.js
//  มาไว้ใน core/game แทน เพื่อให้ gameplay outcome ถูกตัดสินใน core
//  และให้ UI แค่แสดงผลตาม event เท่านั้น
// ============================================================
import { gs, addLog } from '../core/state.js';
import { tag } from '../core/log-format.js';
import { emit, EV } from '../core/events.js';

export function checkMatchOver() {
  if (gs.isGameOver) return;

  const pOut = !gs.playerDeck.length && !gs.hand.length && gs.playerBoard.every(c => !c);
  const eOut = !gs.enemyDeck.length && !gs.enemyHand.length && gs.enemyBoard.every(c => !c);

  if (gs.playerHP <= 0 || pOut) {
    gs.isGameOver = true;
    const reason = pOut ? 'ไฟหมด!' : 'HP หมด!';
    addLog(['💀 ', tag.player('พีช'), ` แพ้ (${reason})`]);
    emit(EV.GAME_OVER, { winner: 'enemy', reason });
    return;
  }

  if (gs.enemyHP <= 0 || eOut) {
    gs.isGameOver = true;
    const reason = eOut ? 'ไฟหมด!' : 'HP หมด!';
    addLog(['🎉 ', tag.player('พีช'), ` ชนะ (${reason})`]);
    emit(EV.GAME_OVER, { winner: 'player', reason });
  }
}
