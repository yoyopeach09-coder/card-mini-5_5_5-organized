// ============================================================
//  skills/passive-aura.js — PASSIVE_AURA_TABLE + evaluateSoulSeal
//  Passive ที่ประเมินใหม่ทุกเทิร์นก่อนสกิลอื่น (Hunter's Aura) —
//  เรียกผ่าน SkillRegistry.runPassiveAura() ด้วย hasSkill(card, key) dispatch แบบ
//  เดียวกับ ARMOR_TABLE
//
//  evaluateSoulSeal ไม่ได้อยู่ใน PASSIVE_AURA_TABLE เพราะเป็นเงื่อนไขจาก
//  สกิลของ "ฝั่งตรงข้าม" (Chain of Torment บนศัตรู) ไม่ใช่ hasSkill(card,X)
//  ของตัวเอง — pattern การ dispatch ด้วย key เดียวจึงใช้ไม่ได้ ยังเป็น
//  ฟังก์ชันแยกที่ SkillRegistry.runPassiveAura() เรียกต่อจาก aura loop เสมอ
// ============================================================
import { hasSkill, SKILL, SKILL_SPEC } from '../../core/config.js';
import { getMyBoard, markDirty, addLog, addCombatStat } from '../../core/state.js';
import { tag } from '../../core/log-format.js';
import { emit, EV } from '../../core/events.js';

export const PASSIVE_AURA_TABLE = {
  [SKILL.HUNTER_AURA]: (ctx) => {
    const { card, idx, isPlayer, slots, pN } = ctx;
    const oBoard = getMyBoard(!isPlayer);
    const enemyCount = oBoard.filter(c => c && c.hp > 0).length;
    const tier = SKILL_SPEC.HUNTER_AURA.tiers.find(t => enemyCount >= t.enemies);
    const oldBonus = Math.max(0, Number(card.hunterAuraBonus || 0));
    const newBonus = tier ? Math.floor((card.baseATK || card.atk) * tier.atkPercent) : 0;
    if (newBonus === oldBonus) return;
    card.hunterAuraActive = newBonus > 0;
    card._displayATK = card.atk;
    card.atk = Math.max(0, Number(card.atk) - oldBonus + newBonus);
    card.hunterAuraBonus = newBonus;
    if (newBonus > oldBonus) addCombatStat(card, 'buffAtk', newBonus - oldBonus);
    emit(EV.FLOAT, {
      msg: newBonus > 0 ? `🎁 HUNTER ${tier.label}` : '🎁 HUNTER OFF',
      el: slots[idx],
      type: 'skill',
    });
    addLog(['🎁 ', pN, ' ', tag.skill("Hunter's Aura"), ' ', newBonus > 0 ? `ศัตรู ${enemyCount} ใบ → ATK ${tier.label}` : 'ปิดผล']);
    markDirty();
  },
};

// Chain of Torment: seals (blocks skills for 1 turn) any card carrying
// chainTurns > 0 while an enemy with SKILL.CHAIN_TORMENT is alive.
export function evaluateSoulSeal(card, idx, isPlayer, slots, pN) {
  const oppBoard  = getMyBoard(!isPlayer);
  const kaelOnOpp = oppBoard.some(c => c && c.hp > 0 && hasSkill(c, SKILL.CHAIN_TORMENT));
  const isSealed  = kaelOnOpp && (card.chainTurns || 0) > 0;
  card.soulSealed = !!isSealed;
  if (isSealed) {
    card.chainTurns = Math.max(0, (card.chainTurns || 0) - 1);
    emit(EV.FLOAT, { msg: '🔒 SEALED', el: slots[idx], type: 'skill' });
    addLog(['🔒 ', pN, ' ถูก ', tag.skill('Chain of Torment'), ' Seal — สกิลทั้งหมดถูกขัดขวาง 1 เทิร์น!']);
    markDirty(); emit(EV.FLUSH_BOARD);
  }
  return isSealed;
}
