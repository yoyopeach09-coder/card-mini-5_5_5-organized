// ============================================================
//  skills/on-damage-taken.js — ON_DAMAGE_TAKEN_TABLE
//  สกิลที่ทำงานหลังโดนดาเมจแล้ว (Immortal Tyrant fragments, Tempered
//  Resolve, Guarded Wrath, Battle Hardened) — เรียกผ่าน
//  SkillRegistry.onDamageTaken()
// ============================================================
import { SKILL, SKILL_SPEC } from '../../core/config.js';
import { gs, dom, addLog, addCombatStat } from '../../core/state.js';
import { tag } from '../../core/log-format.js';
import { emit, EV } from '../../core/events.js';
import { applyCardHeal, applyCardBuff } from '../game-actions.js';
import { _deps } from './deps.js';

const TITAN_REACTIVE_SOURCE_TYPES = new Set(['normal', 'splash']);
function isTitanReactiveHit(sourceType, damageAfterReduction) {
  const dmgAfterBlock = Math.max(0, Math.floor(Number(damageAfterReduction || 0)));
  return TITAN_REACTIVE_SOURCE_TYPES.has(sourceType)
    && dmgAfterBlock >= SKILL_SPEC.REGEN.reactiveDamageMin
    && dmgAfterBlock <= SKILL_SPEC.REGEN.reactiveDamageMax;
}

export const ON_DAMAGE_TAKEN_TABLE = {

  [SKILL.IMMORTAL_TYRANT]: (ctx) => {
    const { target, effective, sourceType, targetEl, isTargetPlayer, tN } = ctx;
    const spec = SKILL_SPEC.IMMORTAL_TYRANT;
    const skip = ['tyrant','blood_nova','reflect','echoes','soul_nova','counterstrike'];
    if (effective <= 0 || skip.includes(sourceType)) return;
    target.hpLostAccum = (target.hpLostAccum || 0) + effective;
    const threshold = Math.max(1, target.maxHP * spec.fragmentThresholdHpPercent);
    while (target.hpLostAccum >= threshold) {
      target.fragments   = (target.fragments || 0) + 1;
      target.hpLostAccum -= threshold;
      emit(EV.FLOAT, { msg: `Fragment ${target.fragments}/${spec.fragmentsToAwaken}`, el: targetEl, type: 'skill' });
      addLog(['🔮 ', tN, ` Soul Fragment (${target.fragments}/${spec.fragmentsToAwaken})`]);
      if (target.fragments >= spec.fragmentsToAwaken) {
        target.fragments = 0; target.hpLostAccum = 0;
        const heal = Math.floor(target.maxHP * spec.healMaxHpPercent);
        const actualHeal = applyCardHeal(target, heal, target);
        const atkBonus = Math.floor((target.baseATK || target.atk) * spec.atkBuffPercent);
        applyCardBuff(target, { atk: atkBonus }, target);
        emit(EV.FLOAT, { msg: 'TYRANT AWOKEN!', el: targetEl, type: 'skill' });
        emit(EV.FLOAT, { msg: `+${actualHeal}`, el: targetEl, type: 'heal' });
        emit(EV.FLOAT, { msg: `ATK+${atkBonus}`, el: targetEl, type: 'skill', delayMS: 120 });
        const eb = isTargetPlayer ? gs.enemyBoard      : gs.playerBoard;
        const es = isTargetPlayer ? dom.enemyBoardSlots : dom.playerBoardSlots;
        const cs = isTargetPlayer
          ? dom.playerBoardSlots[gs.playerBoard.indexOf(target)]
          : dom.enemyBoardSlots[gs.enemyBoard.indexOf(target)];
        const tyrantDmg = Math.floor(target.atk * spec.aoeAtkMultiplier);
        addLog(['👑 ', tN, ' ', tag.skill('Immortal Tyrant!'), ' ', tag.dmg(`ฟื้น ${actualHeal} + ATK+${atkBonus} + AOE ${tyrantDmg}`)]);
        emit(EV.TYRANT_AOE, { cSlot: cs || targetEl, tSlots: es, tBoard: eb, dmg: tyrantDmg, isPlayer: isTargetPlayer, cCard: target });
        const { applyDamage } = _deps;
        eb.forEach((enemy, ei) => {
          if (enemy && enemy.hp > 0 && applyDamage) applyDamage(enemy, tyrantDmg, es[ei], !isTargetPlayer, 'tyrant', target);
        });
        break;
      }
    }
  },

  [SKILL.REGEN]: (ctx) => {
    const { target, dmg, effective, sourceType, targetEl, tN } = ctx;
    if (!isTitanReactiveHit(sourceType, dmg) || target.hp <= 0) return;
    const atkGain = SKILL_SPEC.REGEN.atkGainFlat;
    const hpGain  = SKILL_SPEC.REGEN.maxHpGainFlat;
    applyCardBuff(target, { atk: atkGain, maxHP: hpGain }, target);
    addLog(['⚒️ ', tN, ' ', tag.skill('Tempered Resolve'), ` after block damage ${effective}: +${atkGain} ATK / +${hpGain} Max HP`]);
    emit(EV.FLOAT, { msg: `⚒️+${atkGain}ATK/+${hpGain}HP`, el: targetEl, type: 'skill' });
  },

  [SKILL.STUN]: (ctx) => {
    const { target, dmg, effective, sourceType, targetEl, tN } = ctx;
    if (!isTitanReactiveHit(sourceType, dmg) || target.hp <= 0 || target.guardedWrathReady) return;
    const bonus = SKILL_SPEC.STUN.guardedWrathBonus;
    target.guardedWrathReady = true;
    target.guardedWrathBonus = bonus;
    addLog(['⚔️ ', tN, ' ', tag.skill('Guarded Wrath'), ` after block damage ${effective}: ready (+${bonus})`]);
    emit(EV.FLOAT, { msg: `⚔️ WRATH +${bonus}`, el: targetEl, type: 'skill', delayMS: 80 });
  },

  [SKILL.IRON_SENTINEL]: (ctx) => {
    const { target, dmg, sourceType, targetEl, tN } = ctx;
    if (dmg <= 0 || !['normal','splash','domain','burn'].includes(sourceType)) return;
    const beforeStacks = target.sentinelStacks || 0;
    target.sentinelStacks = Math.min(SKILL_SPEC.IRON_SENTINEL.maxStacks, beforeStacks + 1);
    target.atk = (target.baseATK || target.atk) + target.sentinelStacks * SKILL_SPEC.IRON_SENTINEL.atkPerHit;
    if (target.sentinelStacks > beforeStacks) addCombatStat(target, 'buffAtk', SKILL_SPEC.IRON_SENTINEL.atkPerHit);
    addLog(['🛡️ ', tN, ` Battle Hardened (${target.sentinelStacks}/${SKILL_SPEC.IRON_SENTINEL.maxStacks}) ATK→${target.atk}`]);
    emit(EV.FLOAT, { msg: `⚔️+${SKILL_SPEC.IRON_SENTINEL.atkPerHit}(${target.sentinelStacks})`, el: targetEl, type: 'skill' });
  },
};
