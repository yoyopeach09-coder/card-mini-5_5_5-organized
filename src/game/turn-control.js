// ============================================================
//  turn-control.js — endTurn (Player + Enemy turn orchestration)
//  ขึ้นกับ: config.js · state.js · events.js · deck.js · turn.js
//  ห้าม import จาก ui/* — ทุก UI sync ผ่าน emit() เท่านั้น
// ============================================================
import { sleep, cloneCard, HAND_LIMIT } from '../core/config.js';
import { gs, dom, addLog, markDirty } from '../core/state.js';
import { tag } from '../core/log-format.js';
import { emit, EV } from '../core/events.js';
import { playCardFromHand } from './game-actions.js';
import { processTurnPhase } from './turn.js';

export async function endTurn() {
  if (gs.isGameOver || dom.endTurnBtn?.disabled) return;
  if (dom.endTurnBtn) dom.endTurnBtn.disabled = true;

  // ── Player turn ───────────────────────────────────────────
  addLog(['--- เทิร์น ', tag.player('พีช'), ' ---']);
  await processTurnPhase(true);
  if (gs.isGameOver) return;

  // ── Enemy turn ────────────────────────────────────────────
  addLog(['--- เทิร์น ', tag.enemy('บอส'), ' ---']);

  gs.enemyHand.forEach(c => { if (c.waitTime > 0) c.waitTime--; });
  if (gs.enemyDeck.length && gs.enemyHand.length < HAND_LIMIT)
    gs.enemyHand.push(cloneCard(gs.enemyDeck.splice(0, 1)[0]));
  emit(EV.RENDER_ENEMY_HAND); emit(EV.UPDATE_DECK_COUNT);

  const toPlay = gs.enemyHand.filter(c => c.waitTime <= 0);
  for (const c of toPlay) {
    const e = gs.enemyBoard.indexOf(null);
    if (e !== -1) {
      const placed = playCardFromHand(false, gs.enemyHand.indexOf(c), e);
      addLog(['👉 ', tag.enemy('บอส'), ` ลงการ์ด ${c.name}`]);
      markDirty(); emit(EV.FLUSH_BOARD); emit(EV.RENDER_ENEMY_HAND);
      if (placed) await placed._entryTriggerPromise;
    }
  }
  markDirty(); emit(EV.FLUSH_BOARD); emit(EV.RENDER_ENEMY_HAND); await sleep(600);

  await processTurnPhase(false);
  if (gs.isGameOver) return;

  // ── Tick player hand + draw ────────────────────────────────
  gs.hand.forEach(c => { if (c.waitTime > 0) c.waitTime--; });
  if (gs.playerDeck.length && gs.hand.length < HAND_LIMIT)
    gs.hand.push(cloneCard(gs.playerDeck.splice(0, 1)[0]));
  emit(EV.RENDER_HAND); emit(EV.UPDATE_DECK_COUNT);

  if (dom.endTurnBtn) dom.endTurnBtn.disabled = false;
}