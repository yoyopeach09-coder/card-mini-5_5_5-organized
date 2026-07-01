// ============================================================
//  skills/target-guard.js — TARGET_GUARD_TABLE
//  สกิลของ "ผู้ถูกโจมตี" ที่ทำให้การโจมตีธรรมดา "fizzle" ทั้งหมด (ไม่โดน
//  defender และไม่ redirect ไปที่ฮีโร่ด้วย) — Rift Anchor — เรียกผ่าน
//  SkillRegistry.resolveTargetGuard() ก่อนตัดสินใจว่าจะโจมตีอะไร
//
//  ที่มา: เดิมเป็น 2 ฟังก์ชัน local ใน combat.js —
//  hasOtherLivingAlly() + blocksNormalTarget() — ย้ายมารวมที่นี่
//
//  กติกาสำคัญที่ต้องคงไว้ (ตรงข้ามกับ evasion.js โดยเจตนา):
//  Rift Anchor ถูก gate ด้วย `skipSkills` จริง ๆ ในโค้ดเดิม
//  (`!skipSkills && hasSkill(defender, SKILL.RIFT_ANCHOR) && ...`)
//  ต่างจาก Dodge ที่ไม่ถูก gate เลย — นั่นคือถ้า attacker ถูกผนึก
//  (Chain of Torment, skipSkills=true) การป้องกันของ Rift Anchor จะ
//  "หายไป" และโดนตีตามปกติ ทั้งที่มีเพื่อนอยู่บนสนาม พฤติกรรมนี้
//  อาจดูไม่สมมาตรกับ Dodge แต่เป็นของเดิมในเกม — ห้ามแก้ให้เหมือนกัน
//  โดยไม่ได้นำค่าพารามิเตอร์ตรง ๆ ใน resolveTargetGuard() มาแทนที่
//  และจะซ้อนโค้ดนี้ในภายหลังถ้าต้อง refactor อีกครั้ง
// ============================================================
import { SKILL } from '../../core/config.js';

function hasOtherLivingAlly(board, protectedCard) {
  return board.some(card => card && card !== protectedCard && card.hp > 0);
}

export const TARGET_GUARD_TABLE = {
  [SKILL.RIFT_ANCHOR]: (ctx) => hasOtherLivingAlly(ctx.targetBoard, ctx.defender),
};
