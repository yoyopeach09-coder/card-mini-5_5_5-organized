// ============================================================
//  skills/pre-attack.js — PRE_ATTACK_TABLE
//  สกิลที่ทำงานก่อนโจมตี (Temporal Summon, Fire Breath) — เรียกผ่าน
//  SkillRegistry.runPreAttack()
// ============================================================
import { sleep, SKILL } from '../../core/config.js';
import { gs, dom, markDirty, addLog } from '../../core/state.js';
import { tag } from '../../core/log-format.js';
import { emit, EV } from '../../core/events.js';
import { summonCardFromHand } from '../game-actions.js';
import { _deps } from './deps.js';

export const PRE_ATTACK_TABLE = {

  [SKILL.TEMPORAL_SUMMON]: async (ctx) => {
    const { idx, isPlayer, aSlots, aName } = ctx;
    const hand = isPlayer ? gs.hand : gs.enemyHand;
    const board = isPlayer ? gs.playerBoard : gs.enemyBoard;
    const emptySlot = board.indexOf(null);
    if (emptySlot === -1 || !hand.length) return;
    let maxW = -1, maxIdx = -1;
    hand.forEach((c, i) => { if (c.waitTime > maxW) { maxW = c.waitTime; maxIdx = i; } });
    if (maxIdx === -1) return;
    const sc = summonCardFromHand(isPlayer, maxIdx, emptySlot);
    if (!sc) return;
    sc.physShield = true;
    emit(EV.TEMPORAL_SUMMON, { sourceSlot: aSlots[idx], destinationSlot: aSlots[emptySlot] });
    emit(EV.FLOAT, { msg: '⏳ TEMPORAL SUMMON!', el: aSlots[idx], type: 'skill' });
    emit(EV.FLOAT, { msg: '🛡️ SHIELD', el: aSlots[emptySlot], type: 'skill' });
    addLog(['⏳ ', aName, ' ', tag.skill('Temporal Summon'), ` ดึง ${sc.name} ลงสนาม!`]);
    if (isPlayer) emit(EV.RENDER_HAND); else emit(EV.RENDER_ENEMY_HAND);
    markDirty(); emit(EV.FLUSH_BOARD); await sleep(250);
    await sc._entryTriggerPromise;
    await sleep(350);
  },

  [SKILL.FIRE_BREATH]: async (ctx) => {
    const { attacker, idx, isPlayer, aSlots, tSlots } = ctx;
    const { applyDamage, applyHeroDamage } = _deps;
    const tHero = isPlayer ? dom.enemyHeroEl : dom.playerHeroEl;
    // playFireBreathVFX itself awaits sleep(400) before cleanup; emit() is
    // fire-and-forget so we mirror that pacing here explicitly.
    emit(EV.FIRE_BREATH, { sourceSlot: aSlots[idx], isPlayer });
    await sleep(400);
    const def = ctx.defender;
    if (def && def.hp > 0 && !(def.shadowTurns || 0)) {
      applyDamage(def, 100, tSlots[idx], !isPlayer, 'skill', attacker);
    } else {
      applyHeroDamage(!isPlayer, 100, tHero, attacker, 'skill');
    }
    emit(EV.UPDATE_HERO_HP);
    if (ctx.defender?.hp <= 0) ctx.defender = null;
    await sleep(400);
  },
};
