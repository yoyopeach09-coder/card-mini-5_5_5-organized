// ============================================================
//  skills/attack-count.js — MODIFY_ATTACK_COUNT_TABLE
//  ทำงานผ่าน SkillRegistry.modifyAttackCount(): แก้จำนวนครั้งโจมตี
//  ก่อน combat.js จะเข้าลูป attack loop จริง
//
//  — TWIN_SHOT —
//  ย้ายจาก ternary เดิมใน combat.js:
//  `(!skipSkills && hasSkill(attacker, SKILL.TWIN_SHOT) ? 2 : 1)`
//  ให้เหลือเป็น base attacks = 1 แล้วบวก +1 ผ่าน hook
//
//  Blood Nova deliberately stays out of this table. It is not a pure
//  "+1 attack" modifier; it has a target-count gate, a distinct AOE
//  branch, and stat-conversion logic in triggerBloodNovaStrike().
// ============================================================
import { SKILL } from '../../core/config.js';

export const MODIFY_ATTACK_COUNT_TABLE = {
  [SKILL.TWIN_SHOT]: (attacks) => attacks + 1,
};
