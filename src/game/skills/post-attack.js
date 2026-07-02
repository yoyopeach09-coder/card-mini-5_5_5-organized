// ============================================================
//  skills/post-attack.js — POST_ATTACK_TABLE
//  สกิลที่ทำงานหลังโจมตีจบ (Restoration Pulse) — เรียกผ่าน
//  SkillRegistry.runPostAttack()
// ============================================================
import { sleep, SKILL, SKILL_SPEC } from '../../core/config.js';
import { gs, dom, markDirty, addLog } from '../../core/state.js';
import { tag } from '../../core/log-format.js';
import { emit, EV } from '../../core/events.js';
import { applyCardHeal, applyCardBuff } from '../game-actions.js';

export const POST_ATTACK_TABLE = {

  [SKILL.RESTORATION]: async (ctx) => {
    const { attacker, idx, isPlayer, aSlots, aName } = ctx;
    if (attacker.hp <= 0) return;
    const tb = isPlayer ? gs.playerBoard      : gs.enemyBoard;
    const ts = isPlayer ? dom.playerBoardSlots : dom.enemyBoardSlots;
    const spec = SKILL_SPEC.RESTORATION;
    const targets = tb
      .map((card, i) => ({ card, i }))
      .filter(({ card }) => card && card.hp > 0)
      .sort((a, b) => (a.card.hp - b.card.hp) || (a.i - b.i))
      .slice(0, spec.targetCount);
    if (!targets.length) return;

    const heal = Math.floor(attacker.atk * spec.healAtkMultiplier);
    const atkBuff = Math.floor(attacker.atk * spec.atkBuffMultiplier);
    targets.forEach(({ card, i }, order) => {
      const actualHeal = applyCardHeal(card, heal, attacker);
      applyCardBuff(card, { atk: atkBuff }, attacker);
      emit(EV.RESTORATION, { sourceSlot: aSlots[idx], targetSlot: ts[i] });
      emit(EV.FLOAT, { msg: `💖 +${actualHeal}`, el: ts[i], type: 'heal', delayMS: order * 70 });
      emit(EV.FLOAT, { msg: `ATK+${atkBuff}`, el: ts[i], type: 'skill', delayMS: 120 + order * 70 });
    });

    addLog(['💖 ', aName, ' ', tag.skill('Restoration Pulse'), ` ฟื้นฟู + บัฟ ATK ให้พันธมิตร HP ต่ำสุด ${targets.length} ตัว (${heal} HP / ATK+${atkBuff})`]);
    emit(EV.UPDATE_HERO_HP); markDirty(); emit(EV.FLUSH_BOARD); await sleep(500);
  },
};
