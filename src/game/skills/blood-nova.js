// ============================================================
//  skills/blood-nova.js — CRIMSON_FRENZY "Blood Nova" extraction
//  Readiness check + AOE strike moved out of combat.js, while keeping
//  the original timing and stat-conversion behavior intact.
// ============================================================
import { sleep, hasSkill, SKILL, SKILL_SPEC } from '../../core/config.js';
import { markDirty, addCombatStat, addLog } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';
import { _deps } from './deps.js';

export function hasEnoughBloodStacks(attacker) {
  return (attacker.bloodStacks || 0) >= 3;
}

export function evaluateBloodNovaReadiness(attacker, tBoard, skipSkills) {
  const ready = !skipSkills && hasSkill(attacker, SKILL.CRIMSON_FRENZY) && hasEnoughBloodStacks(attacker);
  const targets = tBoard.filter(c => c && c.hp > 0).length;
  const canTrigger = ready && targets >= 2;
  return { ready, targets, canTrigger };
}

export async function triggerBloodNovaStrike(cSlot, tSlots, tBoard, isPlayer, attacker) {
  const dmg = Math.floor(attacker.atk * SKILL_SPEC.BLOOD_NOVA.aoeAtkMultiplier);
  // Visual sweep (see vfx-handlers.js → triggerBloodNovaEffect) totals ~1000ms
  // of awaited pacing internally; emit() is fire-and-forget so we mirror that
  // timing here to keep damage application in sync with the animation.
  emit(EV.BLOOD_NOVA, { cSlot, tSlots, tBoard, dmg, isPlayer, cCard: attacker });
  await sleep(1000);
  let total = 0;
  tBoard.forEach((target, i) => {
    if (!target || target.hp <= 0) return;
    total += _deps.applyDamage(target, dmg, tSlots[i], !isPlayer, 'blood_nova', attacker);
  });
  if (total > 0) {
    const hpGain = Math.floor(total * SKILL_SPEC.BLOOD_NOVA.maxHpFromDamage);
    const atkGain = Math.floor(total * SKILL_SPEC.BLOOD_NOVA.atkFromDamage);
    attacker._displayHP = attacker.hp;
    attacker._displayATK = attacker.atk;
    attacker.maxHP += hpGain;
    attacker.hp += hpGain;
    attacker.baseATK = (attacker.baseATK || attacker.atk) + atkGain;
    attacker.atk = Number(attacker.atk) + atkGain;
    addCombatStat(attacker, 'buffHP', hpGain);
    addCombatStat(attacker, 'buffAtk', atkGain);
    emit(EV.FLOAT, { msg: `🩸 MaxHP+${hpGain}/ATK+${atkGain}`, el: cSlot, type: 'skill' });
    addLog(`🩸 ${attacker.name} Blood Nova ดูดพลังรวม ${total}: MaxHP+${hpGain} ATK+${atkGain}`);
  }
  markDirty();
  emit(EV.FLUSH_BOARD);
}
