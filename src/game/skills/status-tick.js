// ============================================================
//  skills/status-tick.js — STATUS_TICK_TABLE
//  Per-turn status timers ticked once per card at the start of its turn,
//  before passive aura / turn-start skills (Immortal countdown, Ashen
//  Rebirth atk-loss decay, Corrupt countdown, Burn DOT, Soul Burn DOT,
//  Shadow Protocol stealth) — called through SkillRegistry.runStatusTick()
//
//  Unlike other tables (ARMOR_TABLE, ON_DAMAGE_TAKEN_TABLE etc.) that dispatch
//  with hasSkill(card, key): the entries here are "status timer" counters
//  that are tracked via card fields directly rather than the owner's skill id,
//  so each entry checks the corresponding ctx.card state instead of hasSkill.
//  SkillRegistry.runStatusTick() runs each entry in order (same order as
//  original turn.js), and stops early if the card dies mid-way — except
//  shadowStealth, which is gated on the owner's own skill id
//  (SKILL.SHADOW_PROTOCOL) and therefore includes its own hasSkill guard.
// ============================================================
import { hasSkill, SKILL, SKILL_SPEC } from '../../core/config.js';
import { getMyBoard, markDirty, addLog, addCombatStat } from '../../core/state.js';
import { tag } from '../../core/log-format.js';
import { emit, EV } from '../../core/events.js';
import { _deps } from './deps.js';

export const STATUS_TICK_TABLE = {
  immortal: (ctx) => {
    const { card } = ctx;
    if (card.immortalTurns > 0) card.immortalTurns--;
  },

  reviveBuff: (ctx) => {
    const { card } = ctx;
    if (card.reviveBuffTurns > 0) {
      card.reviveBuffTurns--;
      if (!card.reviveBuffTurns) card.atk -= Math.floor(card.baseATK * SKILL_SPEC.ASHEN_REBIRTH.atkLossPercent);
    }
  },

  corrupt: (ctx) => {
    const { card } = ctx;
    if ((card.corruptTurns || 0) > 0) { card.corruptTurns--; markDirty(); }
  },

  // Burn damage goes through central damage pipeline via _deps (injected
  // by combat.js) to avoid a circular import back into combat.js.
  burn: async (ctx) => {
    const { card, idx, isPlayer, slots, pN } = ctx;
    if ((card.burnTurns || 0) <= 0) return;
    const { applyDamage, checkDeaths } = _deps;
    const bd = Math.floor((card.maxHP || card.hp) * SKILL_SPEC.STATUS_BURN.dmgPercent);
    card.burnTurns--;
    const actual = applyDamage(card, bd, slots[idx], isPlayer, 'burn');
    addLog(['🔥 ', pN, ` ไฟไหม้! -${actual} (${card.burnTurns} เทิร์นที่เหลือ)`]);
    if (card.hp <= 0) {
      await checkDeaths();
      ctx.card = getMyBoard(isPlayer)[idx];
    }
  },

  soulBurn: async (ctx) => {
    const { card, idx, isPlayer, slots, pN } = ctx;
    if ((card.soulBurnTurns || 0) <= 0) return;
    const decay = Math.floor(card.maxHP * SKILL_SPEC.STATUS_SOUL_BURN.decayPercent);
    card.maxHP = Math.max(1, card.maxHP - decay);
    card.hp = Math.min(card.hp, card.maxHP);
    card.soulBurnTurns--;
    addCombatStat(card, 'maxHpLost', decay);
    emit(EV.FLOAT, { msg: `🔥 Soul Burn -${decay}`, el: slots[idx], type: 'dmg' });
    addLog(['🔥 ', pN, ' ', tag.skill('Soul Burn'), `: MaxHP-${decay} (${card.soulBurnTurns} เทิร์นที่เหลือ)`]);
    markDirty(); emit(EV.FLUSH_BOARD);
    if (card.hp <= 0) {
      const { checkDeaths } = _deps;
      await checkDeaths();
      ctx.card = getMyBoard(isPlayer)[idx];
    }
  },

  // Shadow Protocol: tick stealth — the one entry actually gated on the
  // owner's own skill id, so it carries its own hasSkill guard.
  shadowStealth: (ctx) => {
    const { card, idx, slots, pN } = ctx;
    if (!hasSkill(card, SKILL.SHADOW_PROTOCOL) || (card.shadowTurns || 0) <= 0) return;
    card.shadowTurns--;
    if (card.shadowTurns > 0) {
      emit(EV.FLOAT, { msg: `👻 STEALTH(${card.shadowTurns})`, el: slots[idx], type: 'skill' });
      addLog(['👻 ', pN, ` ซ่อนตัว (${card.shadowTurns} เทิร์น)`]);
      ctx.isInStealth = true;
    } else {
      card.shadowReady = true;
      emit(EV.FLOAT, { msg: '💥 SHADOW BREAK!', el: slots[idx], type: 'skill' });
      addLog(['💥 ', pN, ' ออกซ่อน! โจมตีถัดไป x2.0']);
    }
    markDirty(); emit(EV.FLUSH_BOARD);
  },
};
