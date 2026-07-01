// ============================================================
//  skills/armor.js — ARMOR_TABLE
//  สกิลลด/ตัดดาเมจก่อนโดน (Stone Armor, Blood Armor, Iron Sentinel cap,
//  Grave Domain self-damage reduction) — เรียกผ่าน SkillRegistry.applyArmor()
// ============================================================
import { SKILL, SKILL_SPEC } from '../../core/config.js';

export const ARMOR_TABLE = {
  [SKILL.STONE_ARMOR]:    (dmg)      => Math.max(0, dmg - SKILL_SPEC.STONE_ARMOR.flatDamageReduction),
  [SKILL.CRIMSON_FRENZY]: (dmg)      => Math.min(dmg, 200),
  [SKILL.IRON_SENTINEL]:  (dmg, src) =>
    ['airstrike','echoes','tyrant'].includes(src) ? dmg : Math.min(dmg, SKILL_SPEC.IRON_SENTINEL.damageCap),
  [SKILL.GRAVE_DOMAIN]:   (dmg) => Math.floor(dmg * SKILL_SPEC.GRAVE_DOMAIN.selfDamageTakenMultiplier),
};
