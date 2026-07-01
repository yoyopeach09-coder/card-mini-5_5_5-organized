// ============================================================
//  state.js — gs (Game State) · dom (DOM Refs) · Log · Helpers
//  ขึ้นกับ: config.js
// ============================================================
import { BOARD_SIZE } from './config.js';

// ── gs — mutable game state object ──────────────────────────
// ทุก module import { gs } แล้ว mutate ผ่าน gs.xxx = yyy ได้ตรง
export const gs = {
  playerHP:        50000,
  enemyHP:         100000,
  isGameOver:      false,
  cardUidCounter:  0,
  combatStats:     {},
  soulRipClones:   { player: 0, enemy: 0 },
  playerDeck:      [],
  enemyDeck:       [],
  hand:            [],
  enemyHand:       [],
  playerBoard:     Array(BOARD_SIZE).fill(null),
  enemyBoard:      Array(BOARD_SIZE).fill(null),
  playerGraveyard: [],
  enemyGraveyard:  [],
  boardDirty:      false,
};

// ── dom — DOM references (assigned in main.js DOMContentLoaded) ─
export const dom = {
  handZone:         null,
  enemyHandZone:    null,
  playerBoardSlots: null,
  enemyBoardSlots:  null,
  playerHeroText:   null,
  enemyHeroText:    null,
  playerHeroEl:     null,
  enemyHeroEl:      null,
  endTurnBtn:       null,
  logContent:       null,
  logToggle:        null,
  logContainer:     null,
  statsBtn:         null,
  statsContainer:   null,
  battlefieldEl:    null,
  detailModal:      null,
  detailClose:      null,
  detailPlayBtn:    null,
  graveBtn:         null,
  graveModal:       null,
  closeModal:       null,
  graveList:        null,
};

// ── resetGameState ────────────────────────────────────────────
// เรียกใน initGame() ก่อนเริ่มเกมใหม่ทุกครั้ง
export function resetGameState() {
  gs.playerHP        = 50000;
  gs.enemyHP         = 100000;
  gs.isGameOver      = false;
  gs.cardUidCounter  = 0;
  gs.combatStats     = {};
  gs.soulRipClones   = { player: 0, enemy: 0 };
  gs.playerDeck      = [];
  gs.enemyDeck       = [];
  gs.hand            = [];
  gs.enemyHand       = [];
  gs.playerBoard     = Array(BOARD_SIZE).fill(null);
  gs.enemyBoard      = Array(BOARD_SIZE).fill(null);
  gs.playerGraveyard = [];
  gs.enemyGraveyard  = [];
  gs.boardDirty      = false;
}


// ── Combat stats helpers ─────────────────────────────────────
export function createCombatStats(card = {}) {
  return {
    name: card.name || '',
    owner: card.owner || '',
    isClone: !!card.isClone,
    dmg: 0,
    taken: 0,
    heal: 0,
    buffAtk: 0,
    buffHP: 0,
    hpLoss: 0,
    maxHpLost: 0,
    shieldBlocked: 0,
    kills: 0,
  };
}

export function ensureCombatStats(card) {
  if (!card?.uid) return null;
  const defaults = createCombatStats(card);
  if (!gs.combatStats[card.uid]) gs.combatStats[card.uid] = defaults;
  else gs.combatStats[card.uid] = { ...defaults, ...gs.combatStats[card.uid], name: card.name || gs.combatStats[card.uid].name, owner: card.owner || gs.combatStats[card.uid].owner, isClone: !!card.isClone };
  return gs.combatStats[card.uid];
}

export function addCombatStat(card, field, amount = 1) {
  const stat = ensureCombatStats(card);
  const value = Math.floor(Number(amount) || 0);
  if (!stat || !field || value <= 0) return 0;
  stat[field] = Math.floor(Number(stat[field] || 0) + value);
  return value;
}

// ── Board helpers ─────────────────────────────────────────────
export const getMyBoard = p => p ? gs.playerBoard : gs.enemyBoard;
export const markDirty  = () => { gs.boardDirty = true; };

// ── Log ───────────────────────────────────────────────────────
const LOG_MAX = 150;

export function addLog(msg) {
  if (!dom.logContent) return;
  const e = document.createElement('div');
  e.className = 'log-entry';
  e.innerHTML = `<span class="log-time">[${new Date().toLocaleTimeString('th-TH', { hour12: false })}]</span> ${msg}`;
  dom.logContent.appendChild(e);
  if (dom.logContent.children.length > LOG_MAX) dom.logContent.removeChild(dom.logContent.firstChild);
  dom.logContent.scrollTop = dom.logContent.scrollHeight;
}