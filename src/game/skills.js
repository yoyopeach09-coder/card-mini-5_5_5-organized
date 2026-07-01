// ============================================================
//  skills.js — SkillRegistry: Single Source of Truth
//  ขึ้นกับ: config.js · state.js · events.js · deck.js · game-actions.js
//
//  ห้าม import จาก ui/* หรือ vfx/* โดยเด็ดขาด — ทุก VFX/UI sync ต้อง
//  emit() event แทน แล้วให้ vfx-handlers.js เป็นจุดเดียวที่เรียกจริง
//
//  หมายเหตุ circular deps: skills.js ต้องเรียก applyDamage/applyHeroDamage
//  (combat.js) และ checkDeaths (turn.js) แต่ห้าม import โมดูลเหล่านั้นแบบ
//  static/dynamic เพราะจะวนกลับมา import skills.js เอง (combat.js/turn.js
//  ทุกตัว import skills.js อยู่แล้ว)
//
//  วิธีแก้ (Dependency Injection แบบเดียวทั้งไฟล์ — ไม่ mix กับ dynamic
//  import): skills.js ประกาศ _deps เป็น registry ว่าง แล้ว export ฟังก์ชัน
//  inject* ให้ combat.js / turn.js เรียก "หลัง" module ของตัวเองโหลดเสร็จ
//  (บรรทัดท้ายไฟล์) เพื่อฝัง reference ของจริงเข้ามา จากนั้นโค้ดใน
//  skills.js ทั้งหมดเรียกผ่าน _deps.xxx() เท่านั้น
//
//  ส่วน entry-trigger สกิล (เช่น Devour the Weak ตอนการ์ดลงสนาม) ไม่ได้อยู่
//  ใน _deps อีกต่อไป — placeCardOnBoard() ใน game-actions.js เป็นจุดเดียว
//  ที่ยิง trigger เหล่านี้ให้อัตโนมัติ (ดู comment หัวไฟล์ game-actions.js)
//  skills.js แค่ await card._entryTriggerPromise เมื่อจำเป็นต้อง serialize
// ============================================================
import { sleep, hasSkill, SKILL, BOARD_SIZE, SKILL_SPEC } from '../core/config.js';
import { gs, dom, getMyBoard, markDirty, addLog, addCombatStat } from '../core/state.js';
import { emit, EV } from '../core/events.js';
import { getCombatStateDefaults, initCard } from '../data/deck.js';
import { applyCardHeal, applyCardBuff, summonCardFromHand, placeCardOnBoard } from './game-actions.js';

// ── ARMOR_TABLE ───────────────────────────────────────────────
const ARMOR_TABLE = {
  [SKILL.STONE_ARMOR]:    (dmg)      => Math.max(0, dmg - SKILL_SPEC.STONE_ARMOR.flatDamageReduction),
  [SKILL.CRIMSON_FRENZY]: (dmg)      => Math.min(dmg, 200),
  [SKILL.IRON_SENTINEL]:  (dmg, src) =>
    ['airstrike','echoes','tyrant'].includes(src) ? dmg : Math.min(dmg, SKILL_SPEC.IRON_SENTINEL.damageCap),
  [SKILL.GRAVE_DOMAIN]:   (dmg) => Math.floor(dmg * SKILL_SPEC.GRAVE_DOMAIN.selfDamageTakenMultiplier),
};

const TITAN_REACTIVE_SOURCE_TYPES = new Set(['normal', 'splash']);
function isTitanReactiveHit(sourceType, damageAfterReduction) {
  const dmgAfterBlock = Math.max(0, Math.floor(Number(damageAfterReduction || 0)));
  return TITAN_REACTIVE_SOURCE_TYPES.has(sourceType)
    && dmgAfterBlock >= SKILL_SPEC.REGEN.reactiveDamageMin
    && dmgAfterBlock <= SKILL_SPEC.REGEN.reactiveDamageMax;
}

// ── ON_DAMAGE_TAKEN_TABLE ─────────────────────────────────────
const ON_DAMAGE_TAKEN_TABLE = {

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
      addLog(`🔮 ${tN} Soul Fragment (${target.fragments}/${spec.fragmentsToAwaken})`);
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
        addLog(`👑 ${tN} <span class="log-skill">Immortal Tyrant!</span> <span class="log-dmg">ฟื้น ${actualHeal} + ATK+${atkBonus} + AOE ${tyrantDmg}</span>`);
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
    addLog(`⚒️ ${tN} <span class="log-skill">Tempered Resolve</span> after block damage ${effective}: +${atkGain} ATK / +${hpGain} Max HP`);
    emit(EV.FLOAT, { msg: `⚒️+${atkGain}ATK/+${hpGain}HP`, el: targetEl, type: 'skill' });
  },

  [SKILL.STUN]: (ctx) => {
    const { target, dmg, effective, sourceType, targetEl, tN } = ctx;
    if (!isTitanReactiveHit(sourceType, dmg) || target.hp <= 0 || target.guardedWrathReady) return;
    const bonus = SKILL_SPEC.STUN.guardedWrathBonus;
    target.guardedWrathReady = true;
    target.guardedWrathBonus = bonus;
    addLog(`⚔️ ${tN} <span class="log-skill">Guarded Wrath</span> after block damage ${effective}: ready (+${bonus})`);
    emit(EV.FLOAT, { msg: `⚔️ WRATH +${bonus}`, el: targetEl, type: 'skill', delayMS: 80 });
  },

  [SKILL.IRON_SENTINEL]: (ctx) => {
    const { target, dmg, sourceType, targetEl, tN } = ctx;
    if (dmg <= 0 || !['normal','splash','domain','burn'].includes(sourceType)) return;
    const beforeStacks = target.sentinelStacks || 0;
    target.sentinelStacks = Math.min(SKILL_SPEC.IRON_SENTINEL.maxStacks, beforeStacks + 1);
    target.atk = (target.baseATK || target.atk) + target.sentinelStacks * SKILL_SPEC.IRON_SENTINEL.atkPerHit;
    if (target.sentinelStacks > beforeStacks) addCombatStat(target, 'buffAtk', SKILL_SPEC.IRON_SENTINEL.atkPerHit);
    addLog(`🛡️ ${tN} Battle Hardened (${target.sentinelStacks}/${SKILL_SPEC.IRON_SENTINEL.maxStacks}) ATK→${target.atk}`);
    emit(EV.FLOAT, { msg: `⚔️+${SKILL_SPEC.IRON_SENTINEL.atkPerHit}(${target.sentinelStacks})`, el: targetEl, type: 'skill' });
  },
};

// ── ON_ALLY_DEATH_TABLE ───────────────────────────────────────
const ON_ALLY_DEATH_TABLE = {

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
    addLog(`🕳 ${observer.name} <span class="log-skill">Abyss Devour</span> ดูดวิญญาณ ${deadCard.name}: พวกเราทุกคนฮีล 10% + ATK+${atkBonus}`);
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
    addLog(`⚡ ${ally.name} <span class="log-skill">Power from the Fallen</span>: ATK+20% / Heal 20%`);
  },
};

// ── PRE_ATTACK_TABLE ──────────────────────────────────────────
const PRE_ATTACK_TABLE = {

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
    addLog(`⏳ ${aName} <span class="log-skill">Temporal Summon</span> ดึง ${sc.name} ลงสนาม!`);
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

// ── PRE_SWING_TABLE ───────────────────────────────────────────
const PRE_SWING_TABLE = {
  [SKILL.RAGE]: (ctx) => {
    ctx.attacker.atk = Number(ctx.attacker.atk) + 50;
    addCombatStat(ctx.attacker, 'buffAtk', 50);
    emit(EV.FLOAT, { msg: 'ATK +50', el: ctx.aSlots[ctx.idx], type: 'skill' });
    markDirty(); emit(EV.FLUSH_BOARD);
  },
};

// ── ATTACKER_HIT_TABLE ────────────────────────────────────────
const ATTACKER_HIT_TABLE = {

  [SKILL.SPLASH]: (ctx) => {
    const { attacker, dmg, idx, isPlayer, tSlots } = ctx;
    const { applyDamage } = ctx._applyDamage;
    const oBoard = getMyBoard(!isPlayer);
    const sp = Math.floor(dmg / 2);
    if (idx > 0 && oBoard[idx-1]) {
      emit(EV.IMPACT, { el: tSlots[idx-1] });
      applyDamage(oBoard[idx-1], sp, tSlots[idx-1], !isPlayer, 'splash', attacker);
    }
    if (idx < BOARD_SIZE-1 && oBoard[idx+1]) {
      emit(EV.IMPACT, { el: tSlots[idx+1] });
      applyDamage(oBoard[idx+1], sp, tSlots[idx+1], !isPlayer, 'splash', attacker);
    }
  },

  [SKILL.PIERCE]: (ctx) => {
    const { attacker, isPlayer, tHero } = ctx;
    const { applyHeroDamage } = ctx._applyDamage;
    emit(EV.IMPACT, { el: tHero });
    const p = Math.floor(attacker.atk / 2);
    applyHeroDamage?.(!isPlayer, p, tHero, attacker, 'pierce');
  },

};

// ── DEFENDER_HIT_TABLE ────────────────────────────────────────
const DEFENDER_HIT_TABLE = {

  [SKILL.REFLECT]: (ctx) => {
    const { attacker, dmg, idx, isPlayer, aSlots, dName } = ctx;
    const { applyDamage } = ctx._applyDamage;
    if (dmg <= 0) return;
    addLog(`🛡️ ${dName} สะท้อน!`);
    applyDamage(attacker, Math.floor(dmg/2), aSlots[idx], isPlayer, 'reflect', ctx.defender);
  },

  [SKILL.CRIMSON_FRENZY]: (ctx) => {
    const { defender, actual, tSlots, idx, dName } = ctx;
    if (actual <= 0 || defender.hp <= 0) return;
    defender.bloodStacks = Math.min(3, (defender.bloodStacks || 0) + 1);
    emit(EV.FLOAT, { msg: `🩸 ${defender.bloodStacks}/3`, el: tSlots[idx], type: 'skill' });
    addLog(`🩸 ${dName} Blood Stack (${defender.bloodStacks}/3)`);
  },

  [SKILL.IRON_SENTINEL]: () => {
    // Nerf: Iron Sentinel no longer counterstrikes. Damage cap + Battle Hardened remain active.
  },
};

// ── POST_ATTACK_TABLE ─────────────────────────────────────────
const POST_ATTACK_TABLE = {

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

    addLog(`💖 ${aName} <span class="log-skill">Restoration Pulse</span> ฟื้นฟู + บัฟ ATK ให้พันธมิตร HP ต่ำสุด ${targets.length} ตัว (${heal} HP / ATK+${atkBuff})`);
    emit(EV.UPDATE_HERO_HP); markDirty(); emit(EV.FLUSH_BOARD); await sleep(500);
  },
};

// ── TURN_START_TABLE ──────────────────────────────────────────
const TURN_START_TABLE = {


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

// ── TURN_END_TABLE ────────────────────────────────────────────
const TURN_END_TABLE = {

  [SKILL.GUILLOTINE]: async (ctx) => {
    const { card, idx, isPlayer, slots, pN } = ctx;
    const oppB = getMyBoard(!isPlayer);
    const oppS = ctx.oppSlots;
    const threshold = SKILL_SPEC.GUILLOTINE.hpThresholdPercent;
    const victims = oppB
      .map((c,i) => (c && c.hp>0 && (c.chainTurns||0)>0 && c.hp < c.maxHP*threshold) ? i : -1)
      .filter(x => x !== -1);
    if (!victims.length) return;
    const vi     = victims[Math.floor(Math.random()*victims.length)];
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

// ── DEATH_TABLE ───────────────────────────────────────────────
export const DEATH_TABLE = {

  [SKILL.ASHEN_REBIRTH]: (c, _b, _g, slots, i) => {
    if (c.hasRevived || c.unrevivable) return false;
    c.hasRevived = true; c.isDying = false;
    c._displayHP = c.hp;
    c.hp = Math.floor(c.maxHP * SKILL_SPEC.ASHEN_REBIRTH.reviveHpPercent);
    c.reviveBuffTurns = 0;
    addCombatStat(c, 'heal', c.hp);
    emit(EV.FLOAT, { msg: 'REBIRTH 100%!', el: slots[i], type: 'skill' });
    addLog(`🔥 <span class="log-player">${c.name}</span> คืนชีพ HP 100%!`);
    return true;
  },

  [SKILL.GRAVE_CONTRACT]: (c, board, grave, slots, i, isPlayer) => {
    if (c.graveContractUsed) return false;
    c.graveContractUsed = true;
    addLog(`📜 ${c.name} <span class="log-skill">Grave Contract</span>`);
    const healFlat = SKILL_SPEC.GRAVE_CONTRACT.healFlat;
    board.forEach((a, ai) => {
      if (!a || a === c || a.hp <= 0) return;
      const healed = applyCardHeal(a, healFlat, c);
      if (healed > 0) emit(EV.FLOAT, { msg: `+${healed}`, el: slots[ai], type: 'heal' });
      emit(EV.GRAVE_SEAL, { slotEl: slots[ai], order: ai });
    });
    let bi = -1, mx = -1;
    grave.forEach((g, gi) => {
      if (!g.unrevivable && (g.baseATK || g.atk) > mx) { mx = (g.baseATK || g.atk); bi = gi; }
    });
    if (bi !== -1) {
      const rv = grave.splice(bi, 1)[0];
      rv.hp = rv.maxHP;
      rv.atk = rv.baseATK || rv.atk;
      rv.isSummoned = true;
      Object.assign(rv, getCombatStateDefaults(rv), { burnTurns:0, corruptTurns:0 });
      rv._initialized = true;
      const em = board.indexOf(null);
      if (em !== -1) {
        placeCardOnBoard(rv, board, em);
        addCombatStat(c, 'heal', rv.maxHP);
        emit(EV.FLOAT, { msg: 'REVIVED!', el: slots[em], type: 'skill' });
        addLog(`✨ ชุบชีวิต ${rv.name}`);
      }
    }
    return false;
  },

  [SKILL.ECHOES]: () => {
    // New spec: Echoes is alive passive observer, handled by SkillRegistry.onAnyDeath().
    return false;
  },

  [SKILL.CATACLYSM]: (c, board, grave, slots, i, isPlayer) => {
    const oBoard  = isPlayer ? gs.enemyBoard      : gs.playerBoard;
    const oSlots  = isPlayer ? dom.enemyBoardSlots : dom.playerBoardSlots;
    const cataDmg = Math.floor((c.baseATK||c.atk) * 2.0);
    addLog(`☄️ ${c.name} <span class="log-skill">Cataclysm Singularity!</span> <span class="log-dmg">AOE ${cataDmg} + Decay MaxHP -20%</span>`);
    emit(EV.CATACLYSM_START, { sourceSlot: slots?.[i] });
    const { applyDamage } = _deps;
    oBoard.forEach((e, idx) => {
      if (!e || e.hp <= 0) return;
      emit(EV.CATACLYSM_HIT, { slotEl: oSlots[idx] });
      applyDamage(e, cataDmg, oSlots[idx], isPlayer, 'singularity', c);
      const decay = Math.floor(e.maxHP*0.2);
      addCombatStat(e, 'maxHpLost', decay);
      e.maxHP = Math.max(1, e.maxHP-decay); e.hp = Math.min(e.hp, e.maxHP);
      emit(EV.FLOAT, { msg: `💀 MaxHP -${decay}`, el: oSlots[idx], type: 'skill', delayMS: idx*100 });
    });
    markDirty(); emit(EV.FLUSH_BOARD); emit(EV.UPDATE_HERO_HP);
    return false;
  },

  [SKILL.FINAL_JUDGEMENT]: (c, board, grave, slots, i, isPlayer) => {
    const oBoard = isPlayer ? gs.enemyBoard      : gs.playerBoard;
    const oSlots = isPlayer ? dom.enemyBoardSlots : dom.playerBoardSlots;
    let maxAtk = -1, maxIdx = -1;
    oBoard.forEach((e,idx) => { if (e && e.hp>0 && e.atk>maxAtk) { maxAtk=e.atk; maxIdx=idx; } });
    if (maxIdx === -1) return false;
    const tgt  = oBoard[maxIdx];
    if (!tgt._killCredited) { tgt._killCredited = true; addCombatStat(c, 'kills', 1); }
    tgt._displayHP = tgt.hp;
    tgt.hp = 0;
    tgt.isDying = true;
    tgt.unrevivable = true;
    tgt.immortalTurns = 0;
    tgt.physShield = false;
    const tSlot  = oSlots[maxIdx];
    emit(EV.FINAL_JUDGEMENT, { slotEl: tSlot });
    emit(EV.FLOAT, { msg: '🌀 VOIDED!', el: tSlot, type: 'skill' });
    emit(EV.FLOAT, { msg: '❌ UNREVIVABLE', el: tSlot, type: 'dmg', delayMS: 300 });
    addLog(`⚰️ ${c.name} <span class="log-skill">Final Judgement</span> ดูด ${tgt.name} หายไปในหลุมดำมิติ! (ชุบไม่ได้)`);
    return false;
  },
};

// ── _deps — Dependency Injection registry ──────────────────────
// เก็บ reference ของฟังก์ชันจาก combat.js / turn.js / ai.js ที่ skills.js
// ต้องเรียกใช้ (ทั้งแบบ sync ใน DEATH_TABLE และแบบ async ใน TURN_START_TABLE
// / PRE_ATTACK_TABLE) โดยไม่ import โมดูลเหล่านั้นตรง ๆ เพื่อตัด circular
// import. แต่ละโมดูลจะเรียก inject* ของตัวเองที่บรรทัดท้ายไฟล์ หลังโหลดเสร็จ
const _deps = { applyDamage: null, applyHeroDamage: null, checkDeaths: null };
export function injectApplyDamage(fn, heroFn = null) { _deps.applyDamage = fn; if (heroFn) _deps.applyHeroDamage = heroFn; }
export function injectCheckDeaths(fn) { _deps.checkDeaths = fn; }

// ── SkillRegistry — Public API ────────────────────────────────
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