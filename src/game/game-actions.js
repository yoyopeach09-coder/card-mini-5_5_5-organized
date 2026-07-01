// ============================================================
//  game-actions.js — Shared mutation helpers for cards/boards
//  ขึ้นกับ: config.js · state.js · deck.js
//
//  เป้าหมาย: UI/AI/Skill เรียก action เดียวกัน ไม่ mutate board/hand
//  คนละทางแบบกระจัดกระจาย
//
//  Entry-trigger registry: สกิลที่ทำงานตอนการ์ดลงสนาม (เช่น Devour the
//  Weak) เดิมกระจายเช็ค hasSkill(...)+เรียก trigger เองอยู่ 4 ที่ (skills.js,
//  auto-play.js, turn-control.js, detail-modal.js) ตอนนี้รวมเป็นจุดเดียว
//  ที่ placeCardOnBoard(): ทุกทางที่การ์ดลงบอร์ด (เล่นจากมือ/summon/ชุบ)
//  ผ่านฟังก์ชันนี้เสมอ แล้ว placeCardOnBoard() จะไล่เรียก handler ที่
//  ลงทะเบียนไว้ให้เอง ผู้ที่ implement trigger จริง (เช่น triggerDevourEntry
//  ใน ai.js) แค่เรียก registerEntryTrigger() ตอนโหลด module ของตัวเอง —
//  game-actions.js ไม่ import ai.js ตรง ๆ เพื่อตัด circular (ai.js → skills.js
//  → game-actions.js อยู่แล้ว)
// ============================================================
import { BOARD_SIZE } from '../core/config.js';
import { gs, getMyBoard, markDirty, addCombatStat } from '../core/state.js';
import { initCard } from '../data/deck.js';

// handler signature: (card, slotIndex, isPlayer, board) => void | Promise<void>
const _entryTriggerHandlers = [];
export function registerEntryTrigger(handler) { _entryTriggerHandlers.push(handler); }

async function runEntryTriggers(card, board, slotIndex) {
  if (!_entryTriggerHandlers.length) return;
  const isPlayer = board === gs.playerBoard;
  for (const handler of _entryTriggerHandlers) {
    await handler(card, slotIndex, isPlayer, board);
  }
}

export const getHand = isPlayer => isPlayer ? gs.hand : gs.enemyHand;
export const firstEmptySlot = board => board.findIndex(c => !c);

export function getOwnerRefs(isPlayer) {
  return {
    hand: getHand(isPlayer),
    board: getMyBoard(isPlayer),
    graveyard: isPlayer ? gs.playerGraveyard : gs.enemyGraveyard,
    ownerName: isPlayer ? 'พีช' : 'บอส',
  };
}

export function clampCardHP(card) {
  if (!card) return null;
  card.maxHP = Math.max(1, Math.floor(card.maxHP || card.hp || 1));
  card.hp = Math.max(0, Math.min(Math.floor(card.hp || 0), card.maxHP));
  return card;
}

export function applyCardHeal(card, amount, sourceCard = card, { cap = true } = {}) {
  if (!card || amount <= 0) return 0;
  const before = card.hp;
  card._displayHP = card.hp;
  card.hp = cap ? Math.min(card.maxHP, card.hp + amount) : card.hp + amount;
  const actual = Math.max(0, card.hp - before);
  if (actual > 0) addCombatStat(sourceCard, 'heal', actual);
  markDirty();
  return actual;
}

export function applyCardBuff(card, { atk = 0, maxHP = 0, hp = 0 } = {}, sourceCard = card) {
  if (!card) return card;
  if (atk) {
    card._displayATK = card.atk;
    card.baseATK = (card.baseATK || card.atk) + atk;
    card.atk = Number(card.atk) + atk;
    if (atk > 0) addCombatStat(sourceCard, 'buffAtk', atk);
  }
  if (maxHP) {
    card._displayHP = card.hp;
    card.maxHP = Math.max(1, (card.maxHP || card.hp || 1) + maxHP);
    card.hp = Math.min(card.maxHP, card.hp + maxHP);
    if (maxHP > 0) addCombatStat(sourceCard, 'buffHP', maxHP);
  }
  if (hp) {
    card._displayHP = card.hp;
    card.hp += hp;
  }
  clampCardHP(card);
  markDirty();
  return card;
}

export function placeCardOnBoard(card, board, slotIndex, { init = true, summoned = false } = {}) {
  if (!card || !board || slotIndex < 0 || slotIndex >= BOARD_SIZE || board[slotIndex]) return null;
  if (summoned) { card.isSummoned = true; card.waitTime = 0; }
  board[slotIndex] = card;
  if (init) initCard(card);
  markDirty();
  // จุดเดียวที่ยิง entry-trigger สกิล (Devour the Weak ฯลฯ) — deferred ไป
  // 1 microtask เพื่อให้โค้ด sync ที่ผู้เรียกเขียนต่อจาก placeCardOnBoard()
  // ทันที (เช่น emit VFX / addLog ของสกิลที่ทำให้การ์ดลงสนาม) ได้รันก่อนเสมอ
  // ไม่ว่าจะเรียกจากจุดไหนก็ตาม ผู้เรียกที่ต้อง serialize ต่อ (เช่น รอ
  // ก่อนเปิดปุ่ม End Turn) await card._entryTriggerPromise ได้ ส่วนผู้เรียก
  // จาก context sync (เช่น DEATH_TABLE) ปล่อยเป็น fire-and-forget ได้เลย
  card._entryTriggerPromise = Promise.resolve().then(() => runEntryTriggers(card, board, slotIndex));
  return card;
}

export function playCardFromHand(isPlayer, handIndex, slotIndex = null) {
  const hand = getHand(isPlayer);
  const board = getMyBoard(isPlayer);
  const targetSlot = slotIndex ?? firstEmptySlot(board);
  if (targetSlot === -1 || targetSlot == null || !hand[handIndex]) return null;
  const [card] = hand.splice(handIndex, 1);
  return placeCardOnBoard(card, board, targetSlot, { init: true });
}

export function summonCardFromHand(isPlayer, handIndex, slotIndex = null) {
  const hand = getHand(isPlayer);
  const board = getMyBoard(isPlayer);
  const targetSlot = slotIndex ?? firstEmptySlot(board);
  if (targetSlot === -1 || targetSlot == null || !hand[handIndex]) return null;
  const [card] = hand.splice(handIndex, 1);
  return placeCardOnBoard(card, board, targetSlot, { init: true, summoned: true });
}
