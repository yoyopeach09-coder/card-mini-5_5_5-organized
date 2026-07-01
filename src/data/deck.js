// ============================================================
//  deck.js — Card Initialisation & Deck Builder
//  ขึ้นกับ: config.js · state.js · cards.js
// ============================================================
import { cloneCard, hasSkill, SKILL } from '../core/config.js';
import { gs, ensureCombatStats } from '../core/state.js';
import { cardDB } from './cards.js';

// ── getCombatStateDefaults ────────────────────────────────────
// Single source of truth สำหรับ combat state fields ทั้งหมด
// ใช้ทั้งใน initCard() และ revival code
export function getCombatStateDefaults(c) {
  return {
    bloodStacks: 0, hasRevived: false, reviveBuffTurns: 0,
    domainTurns: 0, domainUsed: false, fragments: 0,
    hpLostAccum: 0, immortalTurns: 0, critChance: 0,
    isSummoned: !!c.isSummoned, echoesUsed: false, graveContractUsed: false,
    burnTurns: c.burnTurns ?? 0, isDying: false,
    shadowTurns:      hasSkill(c, SKILL.SHADOW_PROTOCOL) ? 2 : 0,
    shadowReady:      false,
    airstrikeCharge:  0,
    sentinelStacks:   0,
    physShield:       false,
    immortalShieldHits: 0,
    unrevivable:      false,
    corruptTurns:     0,
    devourStacks:     0,
    tyrantEntryDone:  false,
    hunterAuraActive: false,
    hunterAuraBonus:  0,
    guardedWrathReady: false,
    guardedWrathBonus: 0,
    soulBurnTurns:    0,
    chainTurns:       0,
    soulSealed:       false,
    _killCredited:    false,
    _displayHP:  c.hp,
    _displayATK: c.atk,
  };
}

// ── initCard ──────────────────────────────────────────────────
export function initCard(c) {
  if (!c) return;

  // printedBase* = ค่าหน้าการ์ดเดิม ใช้สำหรับ UI เทียบสีบัฟ/ดีบัฟเท่านั้น
  // แยกจาก baseATK/baseHP เพราะบางสกิลปรับ base เพื่อใช้คำนวณเกมเพลย์ต่อ
  c.printedBaseHP  = c.printedBaseHP  ?? c.baseHP  ?? c.hp;
  c.printedBaseATK = c.printedBaseATK ?? c.baseATK ?? c.atk;

  if (c._initialized) {
    ensureCombatStats(c);
    return;
  }
  Object.assign(c, {
    baseHP: c.hp, maxHP: c.hp, baseATK: c.atk,
    printedBaseHP: c.printedBaseHP, printedBaseATK: c.printedBaseATK,
    baseWait: c.waitTime,
    ...getCombatStateDefaults(c),
    _initialized: true,
  });
  if (!c.uid) { c.uid = ++gs.cardUidCounter; c.owner = 'Unknown'; }
  ensureCombatStats(c);
}

// ── buildDeck ─────────────────────────────────────────────────
function makeDeckCard(c, isPlayer) {
  const nc = cloneCard(c);
  nc.printedBaseHP  = nc.hp;
  nc.printedBaseATK = nc.atk;
  nc.uid   = ++gs.cardUidCounter;
  nc.owner = isPlayer ? 'พีช' : 'บอส';
  return nc;
}

export function buildDeck(isPlayer) {
  const d = [];
  const counts = {};
  const forcedChronovex = cardDB.find(c => hasSkill(c, SKILL.RIFT_DEPLOY));
  const randomTarget = forcedChronovex ? 9 : 10;

  if (forcedChronovex) counts[forcedChronovex.id] = 1;

  while (d.length < randomTarget) {
    const c = cardDB[Math.floor(Math.random() * cardDB.length)];
    if (forcedChronovex && c.id === forcedChronovex.id) continue;
    counts[c.id] = counts[c.id] || 0;
    if (c.stars === 6 && counts[c.id] >= 1) continue;
    if (c.stars === 5 && counts[c.id] >= 2) continue;
    if (c.stars  <  5 && counts[c.id] >= 3) continue;
    d.push(makeDeckCard(c, isPlayer));
    counts[c.id]++;
  }

  if (forcedChronovex) {
    const insertAt = Math.floor(Math.random() * (d.length + 1));
    d.splice(insertAt, 0, makeDeckCard(forcedChronovex, isPlayer));
  }

  return d;
}
