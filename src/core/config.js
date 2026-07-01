// ============================================================
//  config.js — Constants · Pure Helpers · SKILL IDs
//  ไม่ขึ้นกับไฟล์ใด · ES Module
// ============================================================

export const BOARD_SIZE = 7;
export const HAND_LIMIT  = 7;

// cfg.gameSpeed — mutate ผ่าน object ได้จากทุก module
export const cfg = { gameSpeed: 2 };

export const sleep = ms       => new Promise(r => setTimeout(r, ms / cfg.gameSpeed));
export const sd    = (fn, ms) => setTimeout(fn, ms / cfg.gameSpeed);
export const $     = id       => document.getElementById(id);

export function cloneCard(c) {
  try   { return structuredClone(c); }
  catch { return { ...c, skills: c.skills ? c.skills.map(s => ({ ...s })) : [] }; }
}

export const hasSkill = (c, k) => c?.skills?.some(s => s.id === k || (!s.id && s.name?.includes(k)));

// SKILL_SPEC — balance numbers live here instead of being duplicated in descriptions/handlers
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

// SKILL — single source of truth สำหรับ skill ID strings
export const SKILL = Object.freeze({
  PIERCE:          "เจาะเกราะ",
  FIRE_BREATH:     "พ่นไฟ",
  TWIN_SHOT:       "ยิงแฝด",
  DODGE:           "หลบหลีก",
  SPLASH:          "ตีกระจาย",
  REFLECT:         "สะท้อน",
  RAGE:            "คลุ้มคลั่ง",
  STONE_ARMOR:     "Shield of Protection",
  REGEN:           "Tempered Resolve",
  STUN:            "Guarded Wrath",
  TEMPORAL_SUMMON: "Temporal Summon",
  RESTORATION:     "Restoration Pulse",
  FINAL_JUDGEMENT: "Final Judgement",
  RIFT_DEPLOY:     "Rift Deployment",
  TEMPORAL_ACCEL:  "Temporal Acceleration",
  GRAVE_CONTRACT:  "Grave Contract",
  RIFT_ANCHOR:     "Rift Anchor",
  SOUL_RIP:        "Soul Rip",
  CRIMSON_FRENZY:  "Crimson Frenzy",
  ECHOES:          "Echoes of Oblivion",
  ASHEN_REBIRTH:   "Ashen Rebirth",
  GRAVE_DOMAIN:    "Grave Domain",
  IMMORTAL_TYRANT: "Immortal Tyrant",
  SHADOW_PROTOCOL: "Shadow Protocol",
  AIRSTRIKE:       "Airstrike Omega",
  IRON_SENTINEL:   "Iron Sentinel",
  DEVOUR_WEAK:     "Devour the Weak",
  POWER_FALLEN:    "Power from the Fallen",
  HUNTER_AURA:     "Hunter's Aura",
  HELLFIRE_BRAND:  "Hellfire Brand",
  CHAIN_TORMENT:   "Chain of Torment",
  GUILLOTINE:      "Abyssal Guillotine",
  SOUL_HARVEST:    "Soul Harvest",
  VOID_BREATH:     "Void Breath",
  ABYSS_DEVOUR:    "Abyss Devour",
  CATACLYSM:       "Cataclysm Singularity",
});