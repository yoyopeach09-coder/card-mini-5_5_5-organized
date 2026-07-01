// ============================================================
//  skills/pre-swing.js — PRE_SWING_TABLE
//  สกิลที่ทำงานตอนเริ่มสวิง ก่อนคำนวณดาเมจ (Rage) — เรียกผ่าน
//  SkillRegistry.runPreSwing()
// ============================================================
import { SKILL } from '../../core/config.js';
import { addCombatStat, markDirty } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';

export const PRE_SWING_TABLE = {
  [SKILL.RAGE]: (ctx) => {
    ctx.attacker.atk = Number(ctx.attacker.atk) + 50;
    addCombatStat(ctx.attacker, 'buffAtk', 50);
    emit(EV.FLOAT, { msg: 'ATK +50', el: ctx.aSlots[ctx.idx], type: 'skill' });
    markDirty(); emit(EV.FLUSH_BOARD);
  },
};
