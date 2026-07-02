// ============================================================
//  skills/defender-hit.js — DEFENDER_HIT_TABLE
//  สกิลของผู้ป้องกันตอนโดนตี (Reflect, Blood Stack, Iron Sentinel) —
//  เรียกผ่าน SkillRegistry.runDefenderHit(). ctx._applyDamage ถูกฝัง _deps
//  มาจาก registry.js แล้ว ไม่ต้อง import deps.js ตรงนี้
// ============================================================
import { SKILL } from '../../core/config.js';
import { addLog } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';

export const DEFENDER_HIT_TABLE = {

  [SKILL.REFLECT]: (ctx) => {
    const { attacker, dmg, idx, isPlayer, aSlots, dName } = ctx;
    const { applyDamage } = ctx._applyDamage;
    if (dmg <= 0) return;
    addLog(['🛡️ ', dName, ' สะท้อน!']);
    applyDamage(attacker, Math.floor(dmg/2), aSlots[idx], isPlayer, 'reflect', ctx.defender);
  },

  [SKILL.CRIMSON_FRENZY]: (ctx) => {
    const { defender, actual, tSlots, idx, dName } = ctx;
    if (actual <= 0 || defender.hp <= 0) return;
    defender.bloodStacks = Math.min(3, (defender.bloodStacks || 0) + 1);
    emit(EV.FLOAT, { msg: `🩸 ${defender.bloodStacks}/3`, el: tSlots[idx], type: 'skill' });
    addLog(['🩸 ', dName, ` Blood Stack (${defender.bloodStacks}/3)`]);
  },

  [SKILL.IRON_SENTINEL]: () => {
    // Nerf: Iron Sentinel no longer counterstrikes. Damage cap + Battle Hardened remain active.
  },
};
