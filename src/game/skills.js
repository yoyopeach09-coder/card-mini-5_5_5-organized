// ============================================================
//  skills.js — facade for src/game/skills/*
//  ขึ้นกับ: config.js · state.js · events.js · deck.js · game-actions.js
//  (ผ่านโมดูลย่อยใน skills/)
//
//  ห้าม import จาก ui/* หรือ vfx/* โดยเด็ดขาด — ทุก VFX/UI sync ต้อง
//  emit() event แทน แล้วให้ vfx-handlers.js เป็นจุดเดียวที่เรียกจริง
//
//  หมายเหตุ circular deps: skills/* ต้องเรียก applyDamage/applyHeroDamage
//  (combat.js) และ checkDeaths (turn.js) แต่ห้าม import โมดูลเหล่านั้นแบบ
//  static/dynamic เพราะจะวนกลับมา import skills.js เอง (combat.js/turn.js
//  ทุกตัว import skills.js อยู่แล้ว)
//
//  วิธีแก้ (Dependency Injection ผ่าน skills/deps.js — ไม่ mix กับ dynamic
//  import): skills/deps.js ประกาศ _deps เป็น registry ว่าง แล้ว export
//  ฟังก์ชัน inject* ให้ combat.js / turn.js เรียก "หลัง" module ของตัวเอง
//  โหลดเสร็จ (บรรทัดท้ายไฟล์) เพื่อฝัง reference ของจริงเข้ามา จากนั้นโค้ด
//  ในตารางสกิลทั้งหมดเรียกผ่าน _deps.xxx() เท่านั้น
//
//  ส่วน entry-trigger สกิล (เช่น Devour the Weak ตอนการ์ดลงสนาม) ไม่ได้อยู่
//  ใน _deps อีกต่อไป — placeCardOnBoard() ใน game-actions.js เป็นจุดเดียว
//  ที่ยิง trigger เหล่านี้ให้อัตโนมัติ (ดู comment หัวไฟล์ game-actions.js)
//  skills/* แค่ await card._entryTriggerPromise เมื่อจำเป็นต้อง serialize
//
//  ── Split pass: skills.js เดิม (728 บรรทัด) แตกออกเป็นไฟล์ตาม hook-table
//  ใน src/game/skills/ (armor, on-damage-taken, on-ally-death, pre-attack,
//  pre-swing, attacker-hit, defender-hit, post-attack, turn-start,
//  turn-end, death, registry, deps) ไฟล์นี้คงเหลือไว้เป็น facade เพื่อให้
//  import path เดิม ('./skills.js' จาก combat.js/turn.js/ai.js ฯลฯ) ใช้งาน
//  ได้เหมือนเดิมโดยไม่ต้องแก้ import ที่อื่น ── ดูรูปแบบเดียวกันที่ใช้กับ
//  vfx.js และ ui.js ในหมายเหตุ README.md ของโปรเจกต์
// ============================================================

export { SkillRegistry } from './skills/registry.js';
export { DEATH_TABLE } from './skills/death.js';
export { injectApplyDamage, injectCheckDeaths } from './skills/deps.js';
