// ============================================================
//  events.js - Game Event Bus
//  Nothing here is tied to any file. Consumers load whatever
//  they need and react in vfx-handlers.js / ui/.
//
//  Event types:
//    float      {msg, el, type, delayMS}   -> showFloat
//    impact     {el}                        -> spawnImpactClaw
//    shake      {el, cls, ms}               -> classList add/remove
//    card-anim  {slotEl, cardEl, cls}       -> attack swing animation
//    log-add    {parts}                     -> append battle-log entry
//               parts: Array<string | {kind,text}> — see core/log-format.js
//    auto-play-changed {isAutoPlay}         -> auto-play button ON/OFF style
//    game-over  {winner, reason}            -> alert + reveal stats panel
//    hand-twinkle {isPlayer, active}        -> hand-zone twinkle class on/off
//    shatter    {slotEl}                    -> shatterCard
//    hero-dmg   {isPlayer, amount}          -> hero HP deduct (non-visual)
//    hit-shake  {el}                        -> hit-shake class
//
//  UI-sync events (no payload unless noted):
//    flush-board        -> flushBoard()
//    update-hero-hp     -> updateHeroHP()
//    update-grave       -> updateGrave()
//    render-hand        -> renderHand()
//    render-enemy-hand  -> renderEnemyHand()
//    update-deck-count  -> updateDeckCount()
// ============================================================

const _handlers = new Map();   // eventName -> Set<fn>

export function on(event, fn) {
  if (!_handlers.has(event)) _handlers.set(event, new Set());
  _handlers.get(event).add(fn);
  return () => off(event, fn);
}

export function once(event, fn) {
  const wrapper = (data) => { fn(data); off(event, wrapper); };
  return on(event, wrapper);
}

export function off(event, fn) {
  _handlers.get(event)?.delete(fn);
}

export function emit(event, data) {
  _handlers.get(event)?.forEach(fn => {
    try { fn(data); }
    catch (e) { console.error(`[EventBus] ${event}:`, e); }
  });
}

export function clearAllHandlers() {
  _handlers.clear();
}

export const EV = Object.freeze({
  FLOAT:        'float',
  IMPACT:       'impact',
  HIT_SHAKE:    'hit-shake',
  CARD_SWING:   'card-swing',
  CARD_UNSWING: 'card-unswing',
  SHATTER:      'shatter',
  BLOOD_NOVA:   'blood-nova',
  TYRANT_AOE:   'tyrant-aoe',
  RIFT_WARP:    'rift-warp',
  DEVOUR_TITLE: 'devour-title',
  DEVOUR_BUFF:  'devour-buff',
  LOG_ADD:      'log-add',
  AUTO_PLAY_CHANGED: 'auto-play-changed',
  GAME_OVER:    'game-over',
  HAND_TWINKLE: 'hand-twinkle',

  // Skill VFX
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

  // UI sync
  FLUSH_BOARD:       'flush-board',
  UPDATE_HERO_HP:    'update-hero-hp',
  UPDATE_GRAVE:      'update-grave',
  RENDER_HAND:       'render-hand',
  RENDER_ENEMY_HAND: 'render-enemy-hand',
  UPDATE_DECK_COUNT: 'update-deck-count',
});
