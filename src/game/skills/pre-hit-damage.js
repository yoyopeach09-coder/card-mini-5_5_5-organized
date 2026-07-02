// ============================================================
//  skills/pre-hit-damage.js — PRE_HIT_DAMAGE_TABLE
//  ทำงานผ่าน SkillRegistry.modifyDamagePreHit(): แก้ค่าดาเมจ "ก่อน" ที่
//  combat.js จะยิงมันเข้า applyDamage()/applyHeroDamage() จริง
//
//  — STUN (Guarded Wrath) —
//  ย้ายมาจาก combat.js เดิม (addGuardedWrathDamage/consumeGuardedWrath)
//  แบบ "ย้ายจุดเรียก" โดยไม่เปลี่ยน timing/ผลลัพธ์: คำนวณ bonus ตอน pre-hit
//  แล้วค่อย consume เมื่อ combat.js ยืนยันว่า damage ลงจริง (actual > 0)
// ============================================================
import { SKILL, SKILL_SPEC } from '../../core/config.js';
import { markDirty, addLog } from '../../core/state.js';
import { tag } from '../../core/log-format.js';
import { emit, EV } from '../../core/events.js';

function getGuardedWrathBonus(attacker) {
  if (!attacker?.guardedWrathReady) return 0;
  return Math.max(0, Math.floor(Number(attacker.guardedWrathBonus || SKILL_SPEC.STUN.guardedWrathBonus || 200)));
}

export const PRE_HIT_DAMAGE_TABLE = {
  [SKILL.STUN]: (ctx) => {
    const bonus = getGuardedWrathBonus(ctx.attacker);
    if (bonus <= 0) return;

    ctx.dmg = Math.max(0, Math.floor(ctx.dmg + bonus));
    emit(EV.FLOAT, { msg: `⚔️ WRATH +${bonus}`, el: ctx.slotEl, type: 'skill' });
    addLog(['⚔️ ', ctx.aName, ' ', tag.skill('Guarded Wrath'), ` +${bonus} ดาเมจ`]);

    ctx.pendingConsume.push(() => {
      ctx.attacker.guardedWrathReady = false;
      ctx.attacker.guardedWrathBonus = 0;
      markDirty();
    });
  },
};
