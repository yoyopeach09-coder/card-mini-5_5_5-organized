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

export const SHADOW_STRIKE_TABLE = {
  [SKILL.SHADOW_PROTOCOL]: (attacker) => {
    if (!attacker.shadowReady) return 1;
    attacker.shadowReady = false;
    return SKILL_SPEC.SHADOW_PROTOCOL.strikeMultiplier;
  },
};
