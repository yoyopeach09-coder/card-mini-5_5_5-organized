// ============================================================
//  vfx.js — facade for split VFX modules
// ============================================================
export { getEffectRect, cleanupAllEffects } from './dom-utils.js';
export { showFloat, updateFloats } from './float-engine.js';
export { shatterCard } from './effects/death-effects.js';
export { triggerBloodNovaEffect, triggerTyrantEffect } from './effects/aoe-effects.js';
export {
  playBuffAura, playDevourOrb, playTemporalSummonVFX, playFireBreathVFX,
  playRestorationVFX, playHellfireBrandStartVFX, playHellfireHitVFX,
  playVoidBreathStartVFX, playVoidHitVFX, playAirstrikeVFX,
  playGuillotineVFX, playHarvestAuraVFX, playGraveSealVFX,
  playCataclysmStartVFX, playCataclysmHitVFX, playFinalJudgementVFX,
  playDevouredVFX, playDevourBuffVFX, playRiftWarpVFX,
} from './effects/skill-effects.js';
