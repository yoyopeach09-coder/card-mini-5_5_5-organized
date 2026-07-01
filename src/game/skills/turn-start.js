// ============================================================
//  skills/turn-start.js — TURN_START_TABLE
//  สกิลที่ทำงานตอนเริ่มเทิร์นของการ์ด (Hellfire Brand, Temporal
//  Acceleration, Grave Domain, Soul Rip, Void Breath, Airstrike Omega) —
//  เรียกผ่าน SkillRegistry.runTurnStart()
// ============================================================
import { sleep, SKILL, SKILL_SPEC } from '../../core/config.js';
import { gs, dom, getMyBoard, markDirty, addLog } from '../../core/state.js';
import { emit, EV } from '../../core/events.js';
import { getCombatStateDefaults, initCard } from '../../data/deck.js';
import { applyCardBuff } from '../game-actions.js';
import { _deps } from './deps.js';

export const TURN_START_TABLE = {

  [SKILL.HELLFIRE_BRAND]: async (ctx) => {
    const { applyDamage, checkDeaths } = _deps;
    const { card, idx, isPlayer, slots, pN } = ctx;
    const oppB = getMyBoard(!isPlayer);
    const oppS = ctx.oppSlots;
    const alive = oppB.reduce((a,c,i) => (c && c.hp > 0 ? [...a,i] : a), []);
    if (!alive.length) return false;
    const spec = SKILL_SPEC.HELLFIRE_BRAND;
    const targets  = [...alive].sort(() => Math.random()-0.5).slice(0, spec.targetCount);
    const brandDmg = Math.floor(card.atk * spec.atkMultiplier);
    emit(EV.HELLFIRE_START);
    addLog(`🔥 ${pN} <span class="log-skill">Hellfire Brand!</span> เวทไฟ ${targets.length} เป้า (${brandDmg} each) + ⛓️`);
    await sleep(400);
    for (const ti of targets) {
      if (!oppB[ti] || oppB[ti].hp <= 0) continue;
      emit(EV.HELLFIRE_HIT, { slotEl: oppS[ti] });
      applyDamage(oppB[ti], brandDmg, oppS[ti], !isPlayer, 'hellfire', card);
      oppB[ti].chainTurns = Math.max(spec.chainTurns, (oppB[ti].chainTurns || 0));
      emit(EV.FLOAT, { msg: '⛓️ CHAIN', el: oppS[ti], type: 'skill', delayMS: ti*80 });
      addLog(`⛓️ ${pN} Chain Mark → ${oppB[ti].name} (${oppB[ti].chainTurns} เทิร์น)`);
      await sleep(120);
    }
    markDirty(); emit(EV.FLUSH_BOARD); emit(EV.UPDATE_HERO_HP); await sleep(400);
    await checkDeaths();
    ctx.card = getMyBoard(ctx.isPlayer)[ctx.idx];
    return true;
  },

  [SKILL.TEMPORAL_ACCEL]: async (ctx) => {
    const { card, idx, isPlayer, slots, pN } = ctx;
    const spec = SKILL_SPEC.TEMPORAL_ACCEL;
    addLog(`⏳ ${pN} <span class="log-skill">Temporal Acceleration</span>`);
    emit(EV.FLOAT, { msg: '⏳ TIME ACCEL!', el: slots[idx], type: 'skill' });
    await sleep(250);
    const th = isPlayer ? gs.hand : gs.enemyHand;
    const hz = isPlayer ? dom.handZone : dom.enemyHandZone;
    th.forEach(c => { c.waitTime = Math.max(0, c.waitTime - spec.handCooldownReduction); });
    if (hz) {
      hz.classList.add('anim-hand-twinkle');
      emit(EV.FLOAT, { msg: `CD -${spec.handCooldownReduction}`, el: slots[idx], type: 'heal' });
      if (isPlayer) emit(EV.RENDER_HAND); else emit(EV.RENDER_ENEMY_HAND);
      await sleep(500); hz.classList.remove('anim-hand-twinkle');
    }
    const myBoard = getMyBoard(isPlayer);
    for (let ai = 0; ai < myBoard.length; ai++) {
      const ally = myBoard[ai]; if (!ally || ai === idx) continue;
      emit(EV.BUFF_AURA, { slotEl: slots[ai], className: 'buff-aura', ms: 300 });
      const hb = Math.floor(ally.maxHP * spec.allyAtkHpPercent);
      const ab = Math.floor((ally.baseATK || ally.atk) * spec.allyAtkHpPercent);
      applyCardBuff(ally, { maxHP: hb, atk: ab }, card);
      emit(EV.FLOAT, { msg: `ATK+${ab}/HP+${hb}`, el: slots[ai], type: 'skill' });
      await sleep(120);
    }
    markDirty(); emit(EV.FLUSH_BOARD);
    return true;
  },

  [SKILL.GRAVE_DOMAIN]: async (_ctx) => {
    // New spec: passive self damage reduction is handled by applyArmor().
    return false;
  },

  [SKILL.SOUL_RIP]: async (ctx) => {
    const { card, idx, isPlayer, slots, pN } = ctx;
    const myBoard = getMyBoard(isPlayer);
    const ve = getMyBoard(!isPlayer).filter(Boolean);
    const es = myBoard.reduce((a,c,ii) => (!c ? [...a,ii] : a), []);
    const sideKey = isPlayer ? 'player' : 'enemy';
    gs.soulRipClones ||= { player: 0, enemy: 0 };
    const cloneLimit = SKILL_SPEC.SOUL_RIP.cloneLimitPerGame;
    if ((gs.soulRipClones[sideKey] || 0) >= cloneLimit) {
      emit(EV.FLOAT, { msg: 'Clone limit', el: slots[idx], type: 'skill' });
      addLog(`💀 ${pN} Soul Rip ถูกจำกัด: สร้างโคลนครบ ${cloneLimit} ตัวต่อเกมแล้ว`);
      return false;
    }
    if (!ve.length || !es.length) return false;
    const tgt = ve[Math.floor(Math.random()*ve.length)];
    const cln = {
      uid:     ++gs.cardUidCounter, owner: isPlayer ? 'พีช' : 'บอส',
      name:    'Shadow of ' + tgt.name.replace(/Shadow of /g,''),
      hp:      Math.floor((tgt.maxHP  ||tgt.hp)  * 0.5),
      maxHP:   Math.floor((tgt.maxHP  ||tgt.hp)  * 0.5),
      baseHP:  Math.floor((tgt.maxHP  ||tgt.hp)  * 0.5),
      atk:     Math.floor((tgt.baseATK||tgt.atk) * 1.5),
      baseATK: Math.floor((tgt.baseATK||tgt.atk) * 1.5),
      stars: 0, image: tgt.image,
      skills: [{ name:'💥 Soul Nova', desc:'โคลนระเบิดเป้าเดี่ยว' }],
      parentATK: card.atk, isClone: true,
      waitTime: 0, baseWait: 0, isSummoned: true, _initialized: true,
    };
    Object.assign(cln, getCombatStateDefaults(cln), { burnTurns:0, corruptTurns:0 });
    myBoard[es[0]] = cln; initCard(cln);
    gs.soulRipClones[sideKey] = (gs.soulRipClones[sideKey] || 0) + 1;
    emit(EV.FLOAT, { msg: `Summon ${gs.soulRipClones[sideKey]}/${cloneLimit}`, el: slots[es[0]], type: 'skill' });
    addLog(`💀 ${pN} Soul Rip → ${cln.name}`);
    return true;
  },

  [SKILL.VOID_BREATH]: async (ctx) => {
    const { applyDamage, checkDeaths } = _deps;
    const { card, idx, isPlayer, slots, oppSlots, pN } = ctx;
    if (card.hp <= 0) return false;
    const vbDmg = Math.floor(card.atk * SKILL_SPEC.VOID_BREATH.aoeAtkMultiplier);
    const oppB  = getMyBoard(!isPlayer);
    if (!oppB.some(c => c && c.hp > 0)) return false;
    addLog(`🌌 ${pN} <span class="log-skill">Void Breath!</span> <span class="log-dmg">AOE ${vbDmg}</span>`);
    emit(EV.VOID_BREATH_START, { sourceSlot: slots[idx] });
    await sleep(400);
    let total = 0;
    for (let ai = 0; ai < oppB.length; ai++) {
      if (!oppB[ai] || oppB[ai].hp <= 0) continue;
      emit(EV.VOID_HIT, { slotEl: oppSlots[ai] });
      total += applyDamage(oppB[ai], vbDmg, oppSlots[ai], !isPlayer, 'void_breath', card);
      await sleep(80);
    }
    if (total > 0) {
      const hpGain = Math.floor(total * SKILL_SPEC.VOID_BREATH.maxHpFromDamage);
      const atkGain = Math.floor(total * SKILL_SPEC.VOID_BREATH.atkFromDamage);
      applyCardBuff(card, { maxHP: hpGain, atk: atkGain }, card);
      emit(EV.FLOAT, { msg: `🌌 MaxHP+${hpGain}/ATK+${atkGain}`, el: slots[idx], type: 'skill' });
      addLog(`🌌 ${pN} ดูด Void Damage รวม ${total}: MaxHP+${hpGain} ATK+${atkGain}`);
    }
    markDirty(); emit(EV.FLUSH_BOARD); emit(EV.UPDATE_HERO_HP); await sleep(500);
    await checkDeaths();
    ctx.card = getMyBoard(ctx.isPlayer)[ctx.idx];
    return true;
  },

  [SKILL.AIRSTRIKE]: async (ctx) => {
    const { applyDamage, checkDeaths } = _deps;
    const { card, idx, isPlayer, slots, oppSlots, pN } = ctx;
    if (ctx.isInStealth) return false;
    card.airstrikeCharge = Math.min(SKILL_SPEC.AIRSTRIKE.chargeTurns, (card.airstrikeCharge || 0) + 1);
    emit(EV.FLOAT, { msg: `🚀 ${card.airstrikeCharge}/${SKILL_SPEC.AIRSTRIKE.chargeTurns}`, el: slots[idx], type: 'skill' }); markDirty(); emit(EV.FLUSH_BOARD);
    if (card.airstrikeCharge < SKILL_SPEC.AIRSTRIKE.chargeTurns) return true;

    const tb = getMyBoard(!isPlayer);
    const targetCount = tb.filter(c => c && c.hp > 0).length;
    if (targetCount < SKILL_SPEC.AIRSTRIKE.minTargets) {
      emit(EV.FLOAT, { msg: 'Need 2 targets', el: slots[idx], type: 'skill' });
      addLog(`🚀 ${pN} <span class="log-skill">Airstrike Omega</span> ไม่ทำงาน: ต้องมีการ์ดศัตรูอย่างน้อย ${SKILL_SPEC.AIRSTRIKE.minTargets} ใบ`);
      return true;
    }

    card.airstrikeCharge = 0;
    const aoeDmg = Math.floor(card.atk * SKILL_SPEC.AIRSTRIKE.aoeAtkMultiplier);
    emit(EV.AIRSTRIKE);
    addLog(`🚀 ${pN} <span class="log-skill">Airstrike Omega!</span> <span class="log-dmg">${aoeDmg} AOE ทะลุเกราะ</span>`);
    await sleep(400);
    for (let ai = 0; ai < tb.length; ai++) {
      if (!tb[ai]) continue;
      applyDamage(tb[ai], aoeDmg, oppSlots[ai], !isPlayer, 'airstrike', card);
      await sleep(100);
    }
    markDirty(); emit(EV.FLUSH_BOARD); emit(EV.UPDATE_HERO_HP); await sleep(500);
    await checkDeaths();
    ctx.card = getMyBoard(ctx.isPlayer)[ctx.idx];
    return true;
  },
};
