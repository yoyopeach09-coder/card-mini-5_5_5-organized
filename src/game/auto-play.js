// ============================================================
//  auto-play.js - Auto Play Mode (Player AI)
//  ขึ้นกับ: config.js · state.js · events.js · deck.js · turn-control.js
//  ห้าม import จาก ui/* — ทุก UI sync ผ่าน emit() เท่านั้น
// ============================================================
import { sleep } from '../core/config.js';
import { gs, dom, markDirty, addLog } from '../core/state.js';
import { tag } from '../core/log-format.js';
import { emit, EV } from '../core/events.js';
import { playCardFromHand } from './game-actions.js';
import { endTurn } from './turn-control.js';

// internal state (not export let — ES exports are read-only from outside)
const _ap = { isAutoPlay: false, autoLoopLock: false };

export const getAutoPlay = () => _ap.isAutoPlay;
export function resetAutoPlay() {
  _ap.isAutoPlay = false;
  _ap.autoLoopLock = false;
}

const AUTO_THINK_MS = 600;

// autoPlayCards
export async function autoPlayCards() {
  const emptySlots = () => gs.playerBoard.reduce((a, c, i) => (!c ? [...a, i] : a), []);

  const ready = [...gs.hand]
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.waitTime <= 0)
    .sort((a, b) => (b.c.stars - a.c.stars) || (b.c.atk - a.c.atk));

  if (!ready.length) return;

  for (const { c } of ready) {
    const slots = emptySlots();
    if (!slots.length) break;
    const cur = gs.hand.indexOf(c);
    if (cur === -1) continue;
    const slot = slots[0];
    addLog(['🤖 ', tag.player('AUTO'), ' ลงการ์ด ', tag.player(c.name), ` (${c.stars}★ ATK:${c.atk})`]);
    const placed = playCardFromHand(true, cur, slot);
    markDirty(); emit(EV.FLUSH_BOARD); emit(EV.RENDER_HAND);
    if (placed) {
      await placed._entryTriggerPromise;
      if (gs.isGameOver) return;
    }
    await sleep(AUTO_THINK_MS * 0.5);
  }
  markDirty(); emit(EV.FLUSH_BOARD);
}

// autoPlayLoop
async function autoPlayLoop() {
  if (_ap.autoLoopLock) return;
  _ap.autoLoopLock = true;

  while (_ap.isAutoPlay && !gs.isGameOver) {
    if (dom.endTurnBtn?.disabled) { await sleep(150); continue; }
    await sleep(AUTO_THINK_MS);
    if (!_ap.isAutoPlay || gs.isGameOver) break;
    await autoPlayCards();
    if (!_ap.isAutoPlay || gs.isGameOver) break;
    await sleep(AUTO_THINK_MS * 0.5);
    if (!_ap.isAutoPlay || gs.isGameOver) break;
    await endTurn();
  }

  _ap.autoLoopLock = false;
  if (gs.isGameOver) setAutoPlay(false);
}

// setAutoPlay
export function setAutoPlay(on) {
  _ap.isAutoPlay = on;
  emit(EV.AUTO_PLAY_CHANGED, { isAutoPlay: _ap.isAutoPlay });
  if (on && !_ap.autoLoopLock) autoPlayLoop();
}
