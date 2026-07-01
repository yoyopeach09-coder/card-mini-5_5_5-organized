// ============================================================
//  skills/shadow-strike.js — SHADOW_STRIKE_TABLE
//  ทำงานผ่าน SkillRegistry.resolveShadowStrike(): ตัดสินใจ once-per-swing
//  ว่า SHADOW_PROTOCOL จะ consume shadowReady และคืน strike multiplier หรือไม่
//
//  ย้ายจาก combat.js เดิม:
//    let shadowMult = 1;
//    if (!skipSkills && hasSkill(attacker, SKILL.SHADOW_PROTOCOL) && attacker.shadowReady) {
//      attacker.shadowReady = false;
//      shadowMult = SKILL_SPEC.SHADOW_PROTOCOL.strikeMultiplier;
//    }
//
//  เจตนา: extract only, ไม่ dedupe
// ============================================================
import { SKILL, SKILL_SPEC } from '../../core/config.js';
import { addLog } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';

export const SHADOW_STRIKE_TABLE = {
  [SKILL.SHADOW_PROTOCOL]: (attacker) => {
    if (!attacker.shadowReady) return 1;
    attacker.shadowReady = false;
    return SKILL_SPEC.SHADOW_PROTOCOL.strikeMultiplier;
  },
};

// Single implementation of "multiply dmg by shadowMult, float SHADOW STRIKE!,
// optionally log". shadowMult <= 1 is a no-op, matching the original guards.
export function applyShadowStrikeBoost(baseDmg, shadowMult, slotEl, logMsg) {
  if (shadowMult <= 1) return baseDmg;
  const dmg = Math.floor(baseDmg * shadowMult);
  emit(EV.FLOAT, { msg: '💥 SHADOW STRIKE!', el: slotEl, type: 'skill' });
  if (typeof logMsg === 'function') addLog(logMsg(dmg));
  return dmg;
}
