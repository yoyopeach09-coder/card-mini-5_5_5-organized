// ============================================================
//  skills/death.js — DEATH_TABLE
//  สกิลที่ทำงานตอนการ์ดตาย/ก่อนถูกฝัง (Ashen Rebirth, Grave Contract,
//  Echoes stub, Cataclysm Singularity, Final Judgement) — เรียกจาก
//  turn.js ตอนเช็คความตาย (checkDeaths), export ตรงจาก facade skills.js
// ============================================================
import { SKILL, SKILL_SPEC } from '../../core/config.js';
import { gs, dom, markDirty, addLog, addCombatStat } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';
import { getCombatStateDefaults } from '../../data/deck.js';
import { applyCardHeal, placeCardOnBoard } from '../game-actions.js';
import { _deps } from './deps.js';

export const DEATH_TABLE = {

  [SKILL.ASHEN_REBIRTH]: (c, _b, _g, slots, i) => {
    if (c.hasRevived || c.unrevivable) return false;
    c.hasRevived = true; c.isDying = false;
    c._displayHP = c.hp;
    c.hp = Math.floor(c.maxHP * SKILL_SPEC.ASHEN_REBIRTH.reviveHpPercent);
    c.reviveBuffTurns = 0;
    addCombatStat(c, 'heal', c.hp);
    emit(EV.FLOAT, { msg: 'REBIRTH 100%!', el: slots[i], type: 'skill' });
    addLog(`🔥 <span class="log-player">${c.name}</span> คืนชีพ HP 100%!`);
    return true;
  },

  [SKILL.GRAVE_CONTRACT]: (c, board, grave, slots, i, isPlayer) => {
    if (c.graveContractUsed) return false;
    c.graveContractUsed = true;
    addLog(`📜 ${c.name} <span class="log-skill">Grave Contract</span>`);
    const healFlat = SKILL_SPEC.GRAVE_CONTRACT.healFlat;
    board.forEach((a, ai) => {
      if (!a || a === c || a.hp <= 0) return;
      const healed = applyCardHeal(a, healFlat, c);
      if (healed > 0) emit(EV.FLOAT, { msg: `+${healed}`, el: slots[ai], type: 'heal' });
      emit(EV.GRAVE_SEAL, { slotEl: slots[ai], order: ai });
    });
    let bi = -1, mx = -1;
    grave.forEach((g, gi) => {
      if (!g.unrevivable && (g.baseATK || g.atk) > mx) { mx = (g.baseATK || g.atk); bi = gi; }
    });
    if (bi !== -1) {
      const rv = grave.splice(bi, 1)[0];
      rv.hp = rv.maxHP;
      rv.atk = rv.baseATK || rv.atk;
      rv.isSummoned = true;
      Object.assign(rv, getCombatStateDefaults(rv), { burnTurns:0, corruptTurns:0 });
      rv._initialized = true;
      const em = board.indexOf(null);
      if (em !== -1) {
        placeCardOnBoard(rv, board, em);
        addCombatStat(c, 'heal', rv.maxHP);
        emit(EV.FLOAT, { msg: 'REVIVED!', el: slots[em], type: 'skill' });
        addLog(`✨ ชุบชีวิต ${rv.name}`);
      }
    }
    return false;
  },

  [SKILL.ECHOES]: () => {
    // New spec: Echoes is alive passive observer, handled by SkillRegistry.onAnyDeath().
    return false;
  },

  [SKILL.CATACLYSM]: (c, board, grave, slots, i, isPlayer) => {
    const oBoard  = isPlayer ? gs.enemyBoard      : gs.playerBoard;
    const oSlots  = isPlayer ? dom.enemyBoardSlots : dom.playerBoardSlots;
    const cataDmg = Math.floor((c.baseATK||c.atk) * 2.0);
    addLog(`☄️ ${c.name} <span class="log-skill">Cataclysm Singularity!</span> <span class="log-dmg">AOE ${cataDmg} + Decay MaxHP -20%</span>`);
    emit(EV.CATACLYSM_START, { sourceSlot: slots?.[i] });
    const { applyDamage } = _deps;
    oBoard.forEach((e, idx) => {
      if (!e || e.hp <= 0) return;
      emit(EV.CATACLYSM_HIT, { slotEl: oSlots[idx] });
      applyDamage(e, cataDmg, oSlots[idx], isPlayer, 'singularity', c);
      const decay = Math.floor(e.maxHP*0.2);
      addCombatStat(e, 'maxHpLost', decay);
      e.maxHP = Math.max(1, e.maxHP-decay); e.hp = Math.min(e.hp, e.maxHP);
      emit(EV.FLOAT, { msg: `💀 MaxHP -${decay}`, el: oSlots[idx], type: 'skill', delayMS: idx*100 });
    });
    markDirty(); emit(EV.FLUSH_BOARD); emit(EV.UPDATE_HERO_HP);
    return false;
  },

  [SKILL.FINAL_JUDGEMENT]: (c, board, grave, slots, i, isPlayer) => {
    const oBoard = isPlayer ? gs.enemyBoard      : gs.playerBoard;
    const oSlots = isPlayer ? dom.enemyBoardSlots : dom.playerBoardSlots;
    let maxAtk = -1, maxIdx = -1;
    oBoard.forEach((e,idx) => { if (e && e.hp>0 && e.atk>maxAtk) { maxAtk=e.atk; maxIdx=idx; } });
    if (maxIdx === -1) return false;
    const tgt  = oBoard[maxIdx];
    if (!tgt._killCredited) { tgt._killCredited = true; addCombatStat(c, 'kills', 1); }
    tgt._displayHP = tgt.hp;
    tgt.hp = 0;
    tgt.isDying = true;
    tgt.unrevivable = true;
    tgt.immortalTurns = 0;
    tgt.physShield = false;
    const tSlot  = oSlots[maxIdx];
    emit(EV.FINAL_JUDGEMENT, { slotEl: tSlot });
    emit(EV.FLOAT, { msg: '🌀 VOIDED!', el: tSlot, type: 'skill' });
    emit(EV.FLOAT, { msg: '❌ UNREVIVABLE', el: tSlot, type: 'dmg', delayMS: 300 });
    addLog(`⚰️ ${c.name} <span class="log-skill">Final Judgement</span> ดูด ${tgt.name} หายไปในหลุมดำมิติ! (ชุบไม่ได้)`);
    return false;
  },
};
