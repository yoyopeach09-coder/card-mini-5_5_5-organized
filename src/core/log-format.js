// ============================================================
//  log-format.js — Semantic battle-log segments
//  ขึ้นกับ: (nothing)
//
//  Skills/game logic ต้องการ "บอกว่าเกิดอะไรขึ้น" (ใครเป็นคนทำ, ชื่อสกิล,
//  ดาเมจเท่าไหร่ ...) ไม่ใช่ "ตัดสินใจว่าจะเขียน HTML/CSS class อะไร"
//  ฟังก์ชันใน tag{} ด้านล่างคืน plain data object {kind, text} เท่านั้น —
//  ไม่มี HTML ปนอยู่เลย
//
//  addLog() (core/state.js) รับ array ของ string ธรรมดา (ข้อความไม่มีสไตล์)
//  ปนกับ segment เหล่านี้ได้ เช่น:
//    addLog([`⏳ `, tag.player(pName), ` ดึง `, tag.skill('Temporal Summon'), ` ลงสนาม!`]);
//
//  การแปลง segment -> <span class="log-x"> จริง ๆ อยู่ที่
//  ui/renderers/log-renderer.js เท่านั้น (renderer เป็นคนตัดสิน presentation)
// ============================================================

export const LOG_KIND = Object.freeze({
  PLAYER: 'player',
  ENEMY:  'enemy',
  SKILL:  'skill',
  DMG:    'dmg',
  MUTED:  'muted',
});

const seg = (kind) => (text) => ({ kind, text: String(text) });

export const tag = Object.freeze({
  player: seg(LOG_KIND.PLAYER),
  enemy:  seg(LOG_KIND.ENEMY),
  skill:  seg(LOG_KIND.SKILL),
  dmg:    seg(LOG_KIND.DMG),
  muted:  seg(LOG_KIND.MUTED),
});

// เดิมหลายไฟล์เขียน `isPlayer ? 'log-player' : 'log-enemy'` inline ซ้ำ ๆ
// กัน 10+ จุด — รวมไว้ที่เดียว: "ชื่อการ์ด/ฮีโร่ ถูกลงสีตามฝั่งเจ้าของ"
export const actorTag = (name, isPlayer) =>
  isPlayer ? tag.player(name) : tag.enemy(name);
