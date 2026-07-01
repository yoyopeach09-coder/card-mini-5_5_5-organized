// ============================================================
//  config.js - constants, pure helpers, and skill IDs
//  standalone ES module
// ============================================================

export const BOARD_SIZE = 7;
export const HAND_LIMIT  = 7;

// cfg.gameSpeed can be mutated through this shared object
export const cfg = { gameSpeed: 2 };

export const sleep = ms       => new Promise(r => setTimeout(r, ms / cfg.gameSpeed));
export const sd    = (fn, ms) => setTimeout(fn, ms / cfg.gameSpeed);
// NOTE: the old `$ = id => document.getElementById(id)` helper moved to
// ui/dom-utils.js. config.js is core and must not touch document.*.

export function cloneCard(c) {
  try   { return structuredClone(c); }
  catch { return { ...c, skills: c.skills ? c.skills.map(s => ({ ...s })) : [] }; }
}

export const hasSkill = (c, k) => c?.skills?.some(s => s.id === k);

// SKILL_SPEC - balance numbers live here instead of being duplicated in descriptions/handlers
export const SKILL_SPEC = Object.freeze({
  TEMPORAL_ACCEL: { handCooldownReduction: 1, allyAtkHpPercent: 0.10 },
  ASHEN_REBIRTH:  { reviveHpPercent: 1.00, atkLossPercent: 0.20 },
  GRAVE_DOMAIN:   { selfDamageTakenMultiplier: 0.65 },
  SOUL_RIP:       { cloneLimitPerGame: 2 },
  BLOOD_NOVA:     { aoeAtkMultiplier: 1.00, maxHpFromDamage: 0.08, atkFromDamage: 0.05 },
  ECHOES:         { atkPerDeath: 50, maxHpPerDeath: 100 },
  VOID_BREATH:    { aoeAtkMultiplier: 1.00, maxHpFromDamage: 0.30, atkFromDamage: 0.15 },
  ABYSS_DEVOUR:   { healMaxHpPercent: 0.10, atkBonus: 50 },
  SHADOW_PROTOCOL: { strikeMultiplier: 2.00 },
  RESTORATION:   { targetCount: 2, healAtkMultiplier: 1.50, atkBuffMultiplier: 1.50 },
  STONE_ARMOR:   { flatDamageReduction: 350 },
  REGEN:         { reactiveDamageMin: 0, reactiveDamageMax: 300, atkGainFlat: 50, maxHpGainFlat: 200 },
  STUN:          { reactiveDamageMin: 0, reactiveDamageMax: 300, guardedWrathBonus: 200 },
  AIRSTRIKE:     { chargeTurns: 3, aoeAtkMultiplier: 1.00, minTargets: 2 },
  IRON_SENTINEL: { damageCap: 150, atkPerHit: 50, maxStacks: 7 },
  IMMORTAL_TYRANT: { fragmentThresholdHpPercent: 0.20, fragmentsToAwaken: 4, healMaxHpPercent: 0.30, atkBuffPercent: 0.10, aoeAtkMultiplier: 2.00 },
  POWER_FALLEN: { atkBuffPercent: 0.20, healMaxHpPercent: 0.20 },
  HUNTER_AURA: { tiers: [{ enemies: 6, atkPercent: 0.50, label: '+50%' }, { enemies: 4, atkPercent: 0.30, label: '+30%' }, { enemies: 3, atkPercent: 0.20, label: '+20%' }] },
  HELLFIRE_BRAND: { targetCount: 3, atkMultiplier: 1.00, chainTurns: 1 },
  GUILLOTINE: { hpThresholdPercent: 0.25 },
  SOUL_HARVEST: { atkGainFlat: 300, maxHpGainFlat: 300, immortalShieldHits: 1 },
  DEVOUR_WEAK: { atkGainMultiplier: 2.0, hpGainMultiplier: 2.0 },
  GRAVE_CONTRACT: { healFlat: 500 },
  STATUS_CORRUPT: { dmgMultiplier: 1.20 },
  STATUS_BURN: { dmgPercent: 0.05 },
  STATUS_SOUL_BURN: { decayPercent: 0.10 },
});

// SKILL - single source of truth for skill ID strings
//
// These values are identity tokens, not display text.
// Use card.skills[].name in cards.js for UI labels.
// Keeping ids separate from display wording makes localization safe.
export const SKILL = Object.freeze({
  PIERCE:          "pierce",
  FIRE_BREATH:     "fire_breath",
  TWIN_SHOT:       "twin_shot",
  DODGE:           "dodge",
  SPLASH:          "splash",
  REFLECT:         "reflect",
  RAGE:            "rage",
  STONE_ARMOR:     "stone_armor",
  REGEN:           "regen",
  STUN:            "stun",
  TEMPORAL_SUMMON: "temporal_summon",
  RESTORATION:     "restoration",
  FINAL_JUDGEMENT: "final_judgement",
  RIFT_DEPLOY:     "rift_deploy",
  TEMPORAL_ACCEL:  "temporal_accel",
  GRAVE_CONTRACT:  "grave_contract",
  RIFT_ANCHOR:     "rift_anchor",
  SOUL_RIP:        "soul_rip",
  CRIMSON_FRENZY:  "crimson_frenzy",
  ECHOES:          "echoes",
  ASHEN_REBIRTH:   "ashen_rebirth",
  GRAVE_DOMAIN:    "grave_domain",
  IMMORTAL_TYRANT: "immortal_tyrant",
  SHADOW_PROTOCOL: "shadow_protocol",
  AIRSTRIKE:       "airstrike_omega",
  IRON_SENTINEL:   "iron_sentinel",
  DEVOUR_WEAK:     "devour_the_weak",
  POWER_FALLEN:    "power_from_the_fallen",
  HUNTER_AURA:     "hunter_aura",
  HELLFIRE_BRAND:  "hellfire_brand",
  CHAIN_TORMENT:   "chain_of_torment",
  GUILLOTINE:      "abyssal_guillotine",
  SOUL_HARVEST:    "soul_harvest",
  VOID_BREATH:     "void_breath",
  ABYSS_DEVOUR:    "abyss_devour",
  CATACLYSM:       "cataclysm_singularity",
});
