// ============================================================
//  events.js — Game Event Bus
//  ไม่ขึ้นกับไฟล์ใด · โหลดได้ทุกที่
//
//  แนวคิด: Logic emit event → vfx-handlers.js (และ subscriber อื่น) react
//  ทำให้ src/game/* ไม่ import จาก src/ui/* หรือ src/vfx/* เลย
//  — ทุกจุดที่ game logic ต้องการ sync UI หรือเล่น VFX ต้อง emit() เท่านั้น
//  — vfx-handlers.js เป็นจุดเดียวที่ subscribe แล้วเรียกฟังก์ชันจริงใน ui/ · vfx/
//
//  Event types:
//    float      {msg, el, type, delayMS}   → showFloat
//    impact     {el}                        → spawnImpactClaw
//    shake      {el, cls, ms}               → classList add/remove
//    card-anim  {slotEl, cardEl, cls}        → attack swing animation
//    shatter    {slotEl}                    → shatterCard
//    hero-dmg   {isPlayer, amount}          → hero HP deduct (non-visual)
//    hit-shake  {el}                        → hit-shake class
//
//  UI-sync events (no payload unless noted) — เดิมเคยเรียก ui.js ตรง ๆ จาก game/*:
//    flush-board        → flushBoard()
//    update-hero-hp      → updateHeroHP()
//    update-grave        → updateGrave()
//    render-hand         → renderHand()
//    render-enemy-hand   → renderEnemyHand()
//    update-deck-count   → updateDeckCount()
// ============================================================

const _handlers = new Map();   // eventName → Set<fn>

// ── subscribe ─────────────────────────────────────────────────
export function on(event, fn) {
  if (!_handlers.has(event)) _handlers.set(event, new Set());
  _handlers.get(event).add(fn);
  return () => off(event, fn);   // returns unsubscribe fn
}

// ── subscribe once ────────────────────────────────────────────
export function once(event, fn) {
  const wrapper = (data) => { fn(data); off(event, wrapper); };
  return on(event, wrapper);
}

// ── unsubscribe ───────────────────────────────────────────────
export function off(event, fn) {
  _handlers.get(event)?.delete(fn);
}

// ── emit ──────────────────────────────────────────────────────
export function emit(event, data) {
  _handlers.get(event)?.forEach(fn => {
    try { fn(data); }
    catch (e) { console.error(`[EventBus] ${event}:`, e); }
  });
}

// ── clearAll — เรียกตอน initGame ──────────────────────────────
export function clearAllHandlers() {
  _handlers.clear();
}

// ── EVENT_TYPE constants — ใช้แทน magic string ───────────────
export const EV = Object.freeze({
  FLOAT:        'float',
  IMPACT:       'impact',
  HIT_SHAKE:    'hit-shake',
  CARD_SWING:   'card-swing',
  CARD_UNSWING: 'card-unswing',
  SHATTER:      'shatter',
  SCREEN_SHAKE: 'screen-shake',
  BLOOD_NOVA:   'blood-nova',
  TYRANT_AOE:   'tyrant-aoe',
  RIFT_WARP:    'rift-warp',
  DEVOUR_TITLE: 'devour-title',
  DEVOUR_BUFF:  'devour-buff',

  // ── Skill VFX (formerly game/skills.js + game/combat.js calling vfx.js directly) ──
  BUFF_AURA:         'buff-aura',
  DEVOUR_ORB:        'devour-orb',
  TEMPORAL_SUMMON:   'temporal-summon',
  FIRE_BREATH:       'fire-breath',
  RESTORATION:       'restoration',
  HELLFIRE_START:    'hellfire-start',
  HELLFIRE_HIT:      'hellfire-hit',
  VOID_BREATH_START: 'void-breath-start',
  VOID_HIT:          'void-hit',
  AIRSTRIKE:         'airstrike',
  GUILLOTINE:        'guillotine',
  HARVEST_AURA:      'harvest-aura',
  GRAVE_SEAL:        'grave-seal',
  CATACLYSM_START:   'cataclysm-start',
  CATACLYSM_HIT:     'cataclysm-hit',
  FINAL_JUDGEMENT:   'final-judgement',

  // ── UI sync (formerly game/* importing ui/ui.js directly) — no payload ──
  FLUSH_BOARD:       'flush-board',
  UPDATE_HERO_HP:    'update-hero-hp',
  UPDATE_GRAVE:      'update-grave',
  RENDER_HAND:       'render-hand',
  RENDER_ENEMY_HAND: 'render-enemy-hand',
  UPDATE_DECK_COUNT: 'update-deck-count',
});