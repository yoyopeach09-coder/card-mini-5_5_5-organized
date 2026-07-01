// ============================================================
//  skills/turn-end.js — TURN_END_TABLE
//  สกิลที่ทำงานตอนจบเทิร์นของการ์ด (Abyssal Guillotine → Soul Harvest) —
//  เรียกผ่าน SkillRegistry.runTurnEnd()
//
//  หมายเหตุ circular import: ไฟล์นี้ import SkillRegistry จาก
//  ./registry.js ในขณะที่ registry.js ก็ import TURN_END_TABLE จากไฟล์นี้
//  กลับไป — ปลอดภัยเพราะทั้งสองฝั่งอ้างถึงค่ากันแค่ "ข้างใน" ฟังก์ชัน async
//  ที่รันตอนเกมทำงานจริง (ไม่ได้ใช้ตอน module ประเมินค่าที่ top-level) จึง
//  ไม่ชน temporal-dead-zone ของ ES module live bindings เหมือน pattern เดิม
//  ที่ SkillRegistry เรียก TURN_END_TABLE (นิยามทีหลัง) อยู่แล้วในไฟล์เดียว
// ============================================================
import { sleep, hasSkill, SKILL, SKILL_SPEC } from '../../core/config.js';
import { getMyBoard, markDirty, addLog, addCombatStat } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';
import { rng } from '../../core/rng.js';
import { SkillRegistry } from './registry.js';

export const TURN_END_TABLE = {

  [SKILL.GUILLOTINE]: async (ctx) => {
    const { card, idx, isPlayer, slots, pN } = ctx;
    const oppB = getMyBoard(!isPlayer);
    const oppS = ctx.oppSlots;
    const threshold = SKILL_SPEC.GUILLOTINE.hpThresholdPercent;
    const victims = oppB
      .map((c,i) => (c && c.hp>0 && (c.chainTurns||0)>0 && c.hp < c.maxHP*threshold) ? i : -1)
      .filter(x => x !== -1);
    if (!victims.length) return;
    const vi     = rng.pick(victims);
    const victim = oppB[vi];
    emit(EV.GUILLOTINE);
    emit(EV.FLOAT, { msg: '🪓 EXILE!', el: oppS[vi], type: 'skill' });
    addLog(`🪓 ${pN} <span class="log-skill">Abyssal Guillotine</span> → ${victim.name} ถูก Exile! (ชุบไม่ได้)`);
    await sleep(400);
    if (!victim._killCredited) { victim._killCredited = true; addCombatStat(card, 'kills', 1); }
    victim.hp = 0; victim.isDying = true; victim.unrevivable = true;
    SkillRegistry.onAnyDeath(victim, vi, oppS);
    SkillRegistry.onEnemyDeath(victim, vi, oppS, getMyBoard(isPlayer), slots);
    emit(EV.SHATTER, { slotEl: oppS[vi] });
    if (oppS[vi]) oppS[vi].innerHTML = '';
    oppB[vi] = null;
    markDirty(); emit(EV.FLUSH_BOARD); emit(EV.UPDATE_HERO_HP); emit(EV.UPDATE_GRAVE);
    await sleep(300);
    ctx.card = getMyBoard(isPlayer)[idx];
    if (ctx.card && ctx.card.hp > 0 && hasSkill(ctx.card, SKILL.SOUL_HARVEST)) {
      const pc     = ctx.card;
      const prevHP = pc.hp;
      pc._displayHP  = pc.hp; pc._displayATK = pc.atk;
      const spec = SKILL_SPEC.SOUL_HARVEST;
      pc.maxHP       = Number(pc.maxHP || pc.hp) + spec.maxHpGainFlat;
      pc.hp          = pc.maxHP;
      pc.baseATK     = (pc.baseATK||pc.atk) + spec.atkGainFlat;
      pc.atk         = Number(pc.atk) + spec.atkGainFlat;
      addCombatStat(pc, 'buffAtk', spec.atkGainFlat);
      addCombatStat(pc, 'buffHP', spec.maxHpGainFlat);
      pc.immortalShieldHits = Math.max(Number(pc.immortalShieldHits || 0), spec.immortalShieldHits);
      addCombatStat(pc, 'heal', pc.maxHP - prevHP);
      emit(EV.HARVEST_AURA);
      emit(EV.FLOAT, { msg: '💀 SOUL HARVEST', el: slots[idx], type: 'skill' });
      emit(EV.FLOAT, { msg: `ATK/HP+${spec.atkGainFlat}`, el: slots[idx], type: 'skill' });
      emit(EV.FLOAT, { msg: '👑 IMMORTAL SHIELD', el: slots[idx], type: 'skill' });
      addLog(`💀 ${pN} <span class="log-skill">Soul Harvest</span> → HP เต็ม + ATK/HP+${spec.atkGainFlat} + โล่อมตะ 1 hit`);
      markDirty(); emit(EV.FLUSH_BOARD); await sleep(500);
    }
  },
};
