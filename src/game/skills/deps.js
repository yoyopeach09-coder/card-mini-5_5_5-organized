// ============================================================
//  skills/deps.js — Dependency Injection registry
//  เก็บ reference ของฟังก์ชันจาก combat.js / turn.js ที่ตาราง skill
//  ต้องเรียกใช้ (applyDamage / applyHeroDamage / checkDeaths) โดยไม่ import
//  โมดูลเหล่านั้นตรง ๆ เพื่อตัด circular import (combat.js/turn.js ทุกตัว
//  import skills/registry.js อยู่แล้ว) — ดูคำอธิบายเต็มใน skills.js (facade)
// ============================================================
export const _deps = { applyDamage: null, applyHeroDamage: null, checkDeaths: null };

export function injectApplyDamage(fn, heroFn = null) {
  _deps.applyDamage = fn;
  if (heroFn) _deps.applyHeroDamage = heroFn;
}

export function injectCheckDeaths(fn) {
  _deps.checkDeaths = fn;
}
