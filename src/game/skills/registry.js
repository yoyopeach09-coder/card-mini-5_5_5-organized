// ============================================================
//  skills/registry.js — SkillRegistry: Single Source of Truth
//  รวมทุก hook-table ของสกิลเข้าเป็น public API เดียว ตัวไฟล์นี้เป็นจุด
//  เดียวที่ import ทุก *_TABLE — ดูรายละเอียด dependency-injection /
//  circular-import ที่ skills.js (facade) และ skills/deps.js
// ============================================================
import { hasSkill, SKILL, SKILL_SPEC } from '../../core/config.js';
import { gs, dom, addLog } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';
import { applyCardBuff } from '../game-actions.js';
import { _deps } from './deps.js';

import { ARMOR_TABLE } from './armor.js';
import { EVASION_TABLE } from './evasion.js';
import { TARGET_GUARD_TABLE } from './target-guard.js';
import { PRE_HIT_DAMAGE_TABLE } from './pre-hit-damage.js';
import { MODIFY_ATTACK_COUNT_TABLE } from './attack-count.js';
import { evaluateBloodNovaReadiness, triggerBloodNovaStrike, hasEnoughBloodStacks } from './blood-nova.js';
import { SHADOW_STRIKE_TABLE, applyShadowStrikeBoost } from './shadow-strike.js';
import { STATUS_TICK_TABLE } from './status-tick.js';
import { PASSIVE_AURA_TABLE, evaluateSoulSeal } from './passive-aura.js';
import { ON_DAMAGE_TAKEN_TABLE } from './on-damage-taken.js';
import { ON_ALLY_DEATH_TABLE } from './on-ally-death.js';
import { PRE_ATTACK_TABLE } from './pre-attack.js';
import { PRE_SWING_TABLE } from './pre-swing.js';
import { ATTACKER_HIT_TABLE } from './attacker-hit.js';
import { DEFENDER_HIT_TABLE } from './defender-hit.js';
import { POST_ATTACK_TABLE } from './post-attack.js';
import { TURN_START_TABLE } from './turn-start.js';
import { TURN_END_TABLE } from './turn-end.js';

export const SkillRegistry = {

  applyArmor(target, dmg, sourceType, targetEl) {
    let cur = Math.max(0, Math.floor(dmg));
    for (const [key, fn] of Object.entries(ARMOR_TABLE)) {
      if (!hasSkill(target, key)) continue;
      const newDmg = Math.max(0, Math.floor(fn(cur, sourceType)));
      if (newDmg < cur) {
        const msg = key === SKILL.CRIMSON_FRENZY ? 'BLOOD ARMOR' : key === SKILL.GRAVE_DOMAIN ? '🪦 -35%' : '🛡️ SHIELD';
        emit(EV.FLOAT, { msg, el: targetEl, type: 'skill' });
      }
      cur = newDmg;
    }
    return cur;
  },

  resolveEvasion(defender) {
    if (!defender) return false;
    for (const [key, fn] of Object.entries(EVASION_TABLE)) {
      if (hasSkill(defender, key) && fn({ defender })) return true;
    }
    return false;
  },

  // Defender-side "attack fizzles entirely" guard (Rift Anchor). Unlike
  // resolveEvasion(), this genuinely respects skipSkills — see
  // skills/target-guard.js for why that asymmetry is intentional and
  // must be preserved.
  resolveTargetGuard(defender, targetBoard, skipSkills) {
    if (skipSkills || !defender) return false;
    for (const [key, fn] of Object.entries(TARGET_GUARD_TABLE)) {
      if (hasSkill(defender, key) && fn({ defender, targetBoard })) return true;
    }
    return false;
  },

  // Attack-count modifiers (currently: TWIN_SHOT). Computed once before
  // combat.js enters the attack loop, so it does not re-evaluate per swing.
  // skipSkills bypasses entirely, matching the original ternary guard.
  modifyAttackCount(attacker, baseAttacks, skipSkills) {
    if (skipSkills) return baseAttacks;
    let attacks = baseAttacks;
    for (const [key, fn] of Object.entries(MODIFY_ATTACK_COUNT_TABLE)) {
      if (hasSkill(attacker, key)) attacks = fn(attacks, attacker);
    }
    return attacks;
  },

  // Blood Nova (CRIMSON_FRENZY) readiness + target-count gate. Kept
  // separate from modifyAttackCount because it is not a pure "+1 attack"
  // modifier and also carries an on-hit AOE branch.
  evaluateBloodNova(attacker, tBoard, skipSkills) {
    return evaluateBloodNovaReadiness(attacker, tBoard, skipSkills);
  },

  triggerBloodNova(cSlot, tSlots, tBoard, isPlayer, attacker) {
    return triggerBloodNovaStrike(cSlot, tSlots, tBoard, isPlayer, attacker);
  },

  hasEnoughBloodStacks(attacker) {
    return hasEnoughBloodStacks(attacker);
  },

  // SHADOW_PROTOCOL readiness/consume, once per swing. The returned
  // multiplier is consumed by the duplicated branches in combat.js;
  // extraction only, no dedupe this round.
  resolveShadowStrike(attacker, skipSkills) {
    if (skipSkills) return 1;
    let mult = 1;
    for (const [key, fn] of Object.entries(SHADOW_STRIKE_TABLE)) {
      if (hasSkill(attacker, key)) mult = fn(attacker);
    }
    return mult;
  },

  applyShadowStrikeBoost(baseDmg, shadowMult, slotEl, logMsg) {
    return applyShadowStrikeBoost(baseDmg, shadowMult, slotEl, logMsg);
  },

  // Pre-hit damage modifiers (currently: Guarded Wrath/STUN). Runs at all
  // 3 combat.js damage sites (stealth pass-through / hit defender / hit
  // hero) BEFORE applyDamage()/applyHeroDamage() is called. Returns the
  // modified dmg plus a consume() closure.
  modifyDamagePreHit(attacker, dmg, slotEl, aName) {
    const ctx = { attacker, dmg, slotEl, aName, pendingConsume: [] };
    for (const [key, fn] of Object.entries(PRE_HIT_DAMAGE_TABLE)) {
      if (hasSkill(attacker, key)) fn(ctx);
    }
    return { dmg: ctx.dmg, consume: () => ctx.pendingConsume.forEach(fn => fn()) };
  },

  // Per-turn status timers (immortal/reviveBuff/corrupt/burn/soulBurn/
  // shadowStealth) run once per card at the start of its turn, before
  // passive auras and turn-start skills. See skills/status-tick.js.
  async runStatusTick(card, idx, isPlayer, slots) {
    const pN  = `<span class="${isPlayer ? 'log-player' : 'log-enemy'}">${card.name}</span>`;
    const ctx = { card, idx, isPlayer, slots, pN, isInStealth: false };
    for (const fn of Object.values(STATUS_TICK_TABLE)) {
      if (!ctx.card || ctx.card.hp <= 0) break;
      await fn(ctx);
    }
    const cardAlive = !!ctx.card && ctx.card.hp > 0;
    return { isInStealth: cardAlive ? ctx.isInStealth : false, cardAlive };
  },

  // Passives re-evaluated every turn (Hunter's Aura) plus the Chain of
  // Torment seal check, which comes from the opponent's skill rather than
  // the card's own. See skills/passive-aura.js.
  runPassiveAura(card, idx, isPlayer, slots) {
    const pN = `<span class="${isPlayer ? 'log-player' : 'log-enemy'}">${card.name}</span>`;
    for (const [key, fn] of Object.entries(PASSIVE_AURA_TABLE)) {
      if (hasSkill(card, key)) fn({ card, idx, isPlayer, slots, pN });
    }
    const isSealed = evaluateSoulSeal(card, idx, isPlayer, slots, pN);
    return { isSealed };
  },

  onDamageTaken(target, dmg, effective, sourceType, targetEl, isTargetPlayer) {
    const tN  = `<span class="${isTargetPlayer ? 'log-player' : 'log-enemy'}">${target.name}</span>`;
    const ctx = { target, dmg, effective, sourceType, targetEl, isTargetPlayer, tN };
    for (const [key, fn] of Object.entries(ON_DAMAGE_TAKEN_TABLE)) {
      if (hasSkill(target, key)) fn(ctx);
    }
  },

  onAnyDeath(deadCard, deadIdx, deadSlots) {
    const groups = [
      { board: gs.playerBoard, slots: dom.playerBoardSlots },
      { board: gs.enemyBoard,  slots: dom.enemyBoardSlots  },
    ];
    groups.forEach(({ board, slots }) => {
      board.forEach((card, idx) => {
        if (!card || card.hp <= 0 || card === deadCard || !hasSkill(card, SKILL.ECHOES)) return;
        applyCardBuff(card, { atk: SKILL_SPEC.ECHOES.atkPerDeath, maxHP: SKILL_SPEC.ECHOES.maxHpPerDeath }, card);
        emit(EV.FLOAT, { msg: `🌌 +${SKILL_SPEC.ECHOES.atkPerDeath}ATK/+${SKILL_SPEC.ECHOES.maxHpPerDeath}HP`, el: slots[idx], type: 'skill' });
        addLog(`🌌 ${card.name} <span class="log-skill">Echoes of Oblivion</span> รับพลังจากการตายของ ${deadCard.name}`);
      });
    });
  },

  onEnemyDeath(deadCard, deadIdx, deadSlots, observerBoard, observerSlots) {
    observerBoard.forEach((observer, ai) => {
      if (!observer || observer === deadCard || observer.hp <= 0) return;
      for (const [key, fn] of Object.entries(ON_ALLY_DEATH_TABLE)) {
        if (hasSkill(observer, key)) fn(observer, ai, observerSlots, deadSlots, deadCard, deadIdx, observerBoard);
      }
    });
  },

  onAllyDeath(deadCard, deadIdx, deadSlots, observerBoard, observerSlots) {
    // Backward-compatible alias; actual semantics are enemy-death observer hooks.
    this.onEnemyDeath(deadCard, deadIdx, deadSlots, observerBoard, observerSlots);
  },

  async runPreAttack(attacker, defender, idx, isPlayer, aSlots, tSlots, aName) {
    const ctx = { attacker, defender, idx, isPlayer, aSlots, tSlots, aName };
    for (const [key, fn] of Object.entries(PRE_ATTACK_TABLE)) {
      if (hasSkill(attacker, key)) await fn(ctx);
    }
    return ctx.defender;
  },

  runPreSwing(attacker, idx, isPlayer, aSlots) {
    const ctx = { attacker, idx, isPlayer, aSlots };
    for (const [key, fn] of Object.entries(PRE_SWING_TABLE)) {
      if (hasSkill(attacker, key)) fn(ctx);
    }
  },

  runAttackerHit(attacker, defender, dmg, actual, idx, isPlayer, aSlots, tSlots, tHero, aName, dName) {
    const ctx = { attacker, defender, dmg, actual, idx, isPlayer, aSlots, tSlots, tHero, aName, dName, _applyDamage: _deps };
    for (const [key, fn] of Object.entries(ATTACKER_HIT_TABLE)) {
      if (hasSkill(attacker, key)) fn(ctx);
    }
  },

  runDefenderHit(attacker, defender, dmg, actual, idx, isPlayer, aSlots, tSlots, aName, dName) {
    const ctx = { attacker, defender, dmg, actual, idx, isPlayer, aSlots, tSlots, aName, dName, _applyDamage: _deps };
    for (const [key, fn] of Object.entries(DEFENDER_HIT_TABLE)) {
      if (hasSkill(defender, key)) fn(ctx);
    }
  },

  async runPostAttack(attacker, idx, isPlayer, aSlots, aName) {
    const ctx = { attacker, idx, isPlayer, aSlots, aName };
    for (const [key, fn] of Object.entries(POST_ATTACK_TABLE)) {
      if (attacker.hp > 0 && hasSkill(attacker, key)) await fn(ctx);
    }
  },

  async runTurnStart(card, idx, isPlayer, isSealed, isInStealth) {
    const slots    = isPlayer ? dom.playerBoardSlots : dom.enemyBoardSlots;
    const oppSlots = isPlayer ? dom.enemyBoardSlots  : dom.playerBoardSlots;
    const pN       = `<span class="${isPlayer ? 'log-player' : 'log-enemy'}">${card.name}</span>`;
    const ctx      = { card, idx, isPlayer, slots, oppSlots, pN, isInStealth };
    for (const [key, fn] of Object.entries(TURN_START_TABLE)) {
      if (isSealed) continue;
      if (!ctx.card || ctx.card.hp <= 0) break;
      if (!hasSkill(ctx.card, key)) continue;
      await fn(ctx);
    }
    return ctx.card;
  },

  async runTurnEnd(card, idx, isPlayer) {
    const slots    = isPlayer ? dom.playerBoardSlots : dom.enemyBoardSlots;
    const oppSlots = isPlayer ? dom.enemyBoardSlots  : dom.playerBoardSlots;
    const pN       = `<span class="${isPlayer ? 'log-player' : 'log-enemy'}">${card.name}</span>`;
    const ctx      = { card, idx, isPlayer, slots, oppSlots, pN };
    for (const [key, fn] of Object.entries(TURN_END_TABLE)) {
      if (!ctx.card || ctx.card.hp <= 0) break;
      if (!hasSkill(ctx.card, key)) continue;
      await fn(ctx);
    }
  },
};
