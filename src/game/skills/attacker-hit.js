// ============================================================
//  skills/attacker-hit.js — ATTACKER_HIT_TABLE
//  สกิลของผู้โจมตีตอนตีโดน (Splash, Pierce) — เรียกผ่าน
//  SkillRegistry.runAttackerHit(). ctx._applyDamage ถูกฝัง _deps มาจาก
//  registry.js แล้ว ไม่ต้อง import deps.js ตรงนี้
// ============================================================
import { SKILL, BOARD_SIZE } from '../../core/config.js';
import { getMyBoard } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';

export const ATTACKER_HIT_TABLE = {

  [SKILL.SPLASH]: (ctx) => {
    const { attacker, dmg, idx, isPlayer, tSlots } = ctx;
    const { applyDamage } = ctx._applyDamage;
    const oBoard = getMyBoard(!isPlayer);
    const sp = Math.floor(dmg / 2);
    if (idx > 0 && oBoard[idx-1]) {
      emit(EV.IMPACT, { el: tSlots[idx-1] });
      applyDamage(oBoard[idx-1], sp, tSlots[idx-1], !isPlayer, 'splash', attacker);
    }
    if (idx < BOARD_SIZE-1 && oBoard[idx+1]) {
      emit(EV.IMPACT, { el: tSlots[idx+1] });
      applyDamage(oBoard[idx+1], sp, tSlots[idx+1], !isPlayer, 'splash', attacker);
    }
  },

  [SKILL.PIERCE]: (ctx) => {
    const { attacker, isPlayer, tHero } = ctx;
    const { applyHeroDamage } = ctx._applyDamage;
    emit(EV.IMPACT, { el: tHero });
    const p = Math.floor(attacker.atk / 2);
    applyHeroDamage?.(!isPlayer, p, tHero, attacker, 'pierce');
  },

};
