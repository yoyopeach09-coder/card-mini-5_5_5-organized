// ============================================================
//  skills/on-ally-death.js — ON_ALLY_DEATH_TABLE
//  สกิลที่เป็น observer ตอนมีการ์งฝั่งตรงข้ามตาย (Abyss Devour, Power from
//  the Fallen) — เรียกผ่าน SkillRegistry.onEnemyDeath()
// ============================================================
import { SKILL, SKILL_SPEC } from '../../core/config.js';
import { addLog, addCombatStat } from '../../core/state.js';
import { tag } from '../../core/log-format.js';
import { emit, EV } from '../../core/events.js';
import { applyCardHeal, applyCardBuff } from '../game-actions.js';

export const ON_ALLY_DEATH_TABLE = {

  [SKILL.ABYSS_DEVOUR]: (observer, observerIdx, observerSlots, deadSlots, deadCard, deadIdx, observerBoard) => {
    const healPct = SKILL_SPEC.ABYSS_DEVOUR.healMaxHpPercent;
    const atkBonus = SKILL_SPEC.ABYSS_DEVOUR.atkBonus;
    observerBoard.forEach((ally, ai) => {
      if (!ally || ally.hp <= 0) return;
      const healAmt = Math.floor((ally.maxHP || ally.hp) * healPct);
      applyCardHeal(ally, healAmt, observer);
      applyCardBuff(ally, { atk: atkBonus }, observer);
      emit(EV.DEVOUR_ORB, {
        fromSlot: deadSlots?.[deadIdx], toSlot: observerSlots[ai],
        delay: 0,
        buffText: `ATK +${atkBonus}`,
      });
    });
    addLog(['🕳 ', observer.name, ' ', tag.skill('Abyss Devour'), ` ดูดวิญญาณ ${deadCard.name}: พวกเราทุกคนฮีล 10% + ATK+${atkBonus}`]);
  },

  [SKILL.POWER_FALLEN]: (ally, allyIdx, allySlots) => {
    ally._displayATK = ally.atk;
    ally._displayHP  = ally.hp;
    const spec = SKILL_SPEC.POWER_FALLEN;
    const atkBonus = Math.floor(Number(ally.atk) * spec.atkBuffPercent);
    const healAmt  = Math.floor(ally.maxHP * spec.healMaxHpPercent);
    ally.atk = Number(ally.atk) + atkBonus;
    ally.hp  = Math.min(ally.maxHP, ally.hp + healAmt);
    addCombatStat(ally, 'buffAtk', atkBonus);
    addCombatStat(ally, 'heal', healAmt);
    emit(EV.FLOAT, { msg: `⚡ ATK+${atkBonus}/+${healAmt}HP`, el: allySlots[allyIdx], type: 'skill' });
    addLog(['⚡ ', ally.name, ' ', tag.skill('Power from the Fallen'), ': ATK+20% / Heal 20%']);
  },
};
