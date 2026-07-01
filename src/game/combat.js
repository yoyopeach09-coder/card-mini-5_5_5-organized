// ============================================================
//  combat.js — applyDamage · executeAttack
//  ขึ้นกับ: config.js · state.js · events.js · skills.js
//
//  ห้าม import จาก ui/* หรือ vfx/* — ทุก VFX/UI sync ผ่าน emit() เท่านั้น
//  vfx-handlers.js เป็นจุดเดียวที่รับ event แล้วเรียก ui.js / vfx.js จริง
//
//  หมายเหตุ: skills.js เรียก applyDamage/applyHeroDamage แบบ sync ใน
//  DEATH_TABLE ได้ เพราะ combat.js inject ฟังก์ชันกลับเข้าไปผ่าน
//  injectApplyDamage() ท้ายไฟล์นี้ (ดูรายละเอียดที่ comment หัวไฟล์
//  skills.js) — ตัด circular skills.js ↔ combat.js
// ============================================================
import { sleep, hasSkill, SKILL, SKILL_SPEC } from '../core/config.js';
import { gs, dom, getMyBoard, markDirty, addLog, addCombatStat } from '../core/state.js';
import { emit, EV } from '../core/events.js';
import { rng } from '../core/rng.js';
import { SkillRegistry, injectApplyDamage } from './skills.js';

const LOA_IMPACT_MS = 175;
const LOA_RECOIL_MS = 175;

function getGuardedWrathBonus(attacker) {
  if (!attacker?.guardedWrathReady) return 0;
  return Math.max(0, Math.floor(Number(attacker.guardedWrathBonus || SKILL_SPEC.STUN.guardedWrathBonus || 200)));
}

function addGuardedWrathDamage(attacker, dmg, slotEl, aName) {
  const bonus = getGuardedWrathBonus(attacker);
  if (bonus <= 0) return { dmg, bonus: 0 };
  emit(EV.FLOAT, { msg: `⚔️ WRATH +${bonus}`, el: slotEl, type: 'skill' });
  addLog(`⚔️ ${aName} <span class="log-skill">Guarded Wrath</span> +${bonus} ดาเมจ`);
  return { dmg: Math.max(0, Math.floor(dmg + bonus)), bonus };
}

function consumeGuardedWrath(attacker, bonus) {
  if (bonus <= 0 || !attacker?.guardedWrathReady) return;
  attacker.guardedWrathReady = false;
  attacker.guardedWrathBonus = 0;
  markDirty();
}

function hasOtherLivingAlly(board, protectedCard) {
  return board.some(card => card && card !== protectedCard && card.hp > 0);
}

function blocksNormalTarget(defender, targetBoard, skipSkills) {
  return !skipSkills
    && defender
    && hasSkill(defender, SKILL.RIFT_ANCHOR)
    && hasOtherLivingAlly(targetBoard, defender);
}

// ── applyDamage ───────────────────────────────────────────────
// Rule pipeline กลางสำหรับ card damage: clamp, reduction, effective stats, triggers.
export function applyDamage(target, rawDmg, targetEl, isTargetPlayer, sourceType = 'normal', attackerCard = null) {
  if (!target || isNaN(rawDmg)) return 0;
  let dmg = Math.max(0, Math.floor(rawDmg));
  const tN = `<span class="${isTargetPlayer ? 'log-player' : 'log-enemy'}">${target.name}</span>`;

  // Physical Shield กันเฉพาะ normal attack ตามกฎเดิม
  if (target.physShield && sourceType === 'normal') {
    addCombatStat(target, 'shieldBlocked', dmg);
    target.physShield = false;
    emit(EV.FLOAT, { msg: 'BLOCKED!', el: targetEl, type: 'skill' });
    addLog(`🛡️ ${tN} ใช้โล่ Physical Shield ป้องกันดาเมจกายภาพ!`);
    markDirty(); emit(EV.FLUSH_BOARD);
    return 0;
  }

  // Immortal Shield blocks any one incoming card damage packet.
  if ((target.immortalShieldHits || 0) > 0 && dmg > 0) {
    addCombatStat(target, 'shieldBlocked', dmg);
    target.immortalShieldHits = Math.max(0, Number(target.immortalShieldHits || 0) - 1);
    emit(EV.FLOAT, { msg: 'IMMORTAL BLOCK!', el: targetEl, type: 'skill' });
    addLog(`👑 ${tN} ใช้ Immortal Shield ป้องกันดาเมจ 1 hit!`);
    markDirty(); emit(EV.FLUSH_BOARD);
    return 0;
  }

  // Corrupt amplify +20%
  if ((target.corruptTurns || 0) > 0 && dmg > 0) {
    dmg = Math.floor(dmg * SKILL_SPEC.STATUS_CORRUPT.dmgMultiplier);
    emit(EV.FLOAT, { msg: '🌌 CORRUPT +20%', el: targetEl, type: 'skill' });
  }

  // Skill-based reduction/cap. Grave Domain now lives here as all-damage self reduction.
  dmg = SkillRegistry.applyArmor(target, dmg, sourceType, targetEl);

  // Immortal cap happens after all reductions so it protects the final packet.
  if ((target.immortalTurns || 0) > 0 && target.hp - dmg <= 0) {
    dmg = Math.max(0, target.hp - 1);
    if (target.hp <= 1) {
      emit(EV.FLOAT, { msg: 'IMMORTAL!', el: targetEl, type: 'skill' });
      return 0;
    }
  }

  const beforeHP = target.hp;
  const effective = Math.max(0, Math.min(dmg, target.hp));
  target._displayHP = target.hp;
  target.hp -= effective;

  addCombatStat(attackerCard, 'dmg', effective);
  addCombatStat(target, 'taken', effective);
  if (beforeHP > 0 && target.hp <= 0 && attackerCard && attackerCard !== target && !target._killCredited) {
    target._killCredited = true;
    addCombatStat(attackerCard, 'kills', 1);
  }

  if (effective > 0 && !['tyrant', 'blood_nova'].includes(sourceType)) {
    emit(EV.FLOAT, { msg: `-${effective}`, el: targetEl, type: 'dmg' });
    // 'normal' already gets the full claw+flash+shake treatment via EV.IMPACT
    // in executeAttack() right before applyDamage() is called; 'tyrant' and
    // 'blood_nova' have their own dedicated AOE VFX (see aoe-effects.js) that
    // already flashes each target. Everything else (splash, reflect, hellfire,
    // void_breath, airstrike, singularity, soul_nova, burn, ...) previously
    // only showed a floating damage number with zero hit feedback on the
    // target element - that's what EV.HIT_SHAKE was added for.
    if (sourceType !== 'normal') {
      emit(EV.HIT_SHAKE, { el: targetEl });
    }
  }

  SkillRegistry.onDamageTaken(target, dmg, effective, sourceType, targetEl, isTargetPlayer);
  markDirty();
  return effective;
}

export function applyHeroDamage(isTargetPlayer, rawDmg, targetEl, attackerCard = null, sourceType = 'hero') {
  const dmg = Math.max(0, Math.floor(rawDmg || 0));
  if (!dmg) return 0;
  if (isTargetPlayer) gs.playerHP = Math.max(0, gs.playerHP - dmg);
  else gs.enemyHP = Math.max(0, gs.enemyHP - dmg);
  addCombatStat(attackerCard, 'dmg', dmg);
  emit(EV.FLOAT, { msg: `-${dmg}`, el: targetEl, type: 'dmg' });
  return dmg;
}

// Inject into skills.js for sync DEATH_TABLE handlers
injectApplyDamage(applyDamage, applyHeroDamage);

// ── executeAttack ─────────────────────────────────────────────
export async function executeAttack(attacker, defender, idx, isPlayer, skipSkills = false) {
  if (!attacker || gs.isGameOver) return;

  const tHero  = isPlayer ? dom.enemyHeroEl    : dom.playerHeroEl;
  const tSlots = isPlayer ? dom.enemyBoardSlots : dom.playerBoardSlots;
  const aSlots = isPlayer ? dom.playerBoardSlots : dom.enemyBoardSlots;
  const tBoard = getMyBoard(!isPlayer);
  const anim   = isPlayer ? 'anim-loa-attack-up' : 'anim-loa-attack-down';
  const aName  = `<span class="${isPlayer ? 'log-player' : 'log-enemy'}">${attacker.name}</span>`;

  // ── Pre-attack skills ─────────────────────────────────────
  if (!skipSkills) {
    defender = await SkillRegistry.runPreAttack(attacker, defender, idx, isPlayer, aSlots, tSlots, aName);
  }

  // ── Attack count ──────────────────────────────────────────
  const bloodNovaReady = !skipSkills && hasSkill(attacker, SKILL.CRIMSON_FRENZY) && (attacker.bloodStacks || 0) >= 3;
  const bloodNovaTargets = tBoard.filter(c => c && c.hp > 0).length;
  const canBloodNova = bloodNovaReady && bloodNovaTargets >= 2;
  const attacks = (!skipSkills && hasSkill(attacker, SKILL.TWIN_SHOT) ? 2 : 1) + (canBloodNova ? 1 : 0);
  if (bloodNovaReady && !canBloodNova) {
    emit(EV.FLOAT, { msg: 'Need 2 targets', el: aSlots[idx], type: 'skill' });
    addLog(`🩸 ${aName} Blood Nova ไม่ทำงาน: ต้องมีการ์ดศัตรูอย่างน้อย 2 ใบ`);
  }

  // ── Attack loop ───────────────────────────────────────────
  for (let a = 0; a < attacks; a++) {
    if (attacker.hp <= 0 || gs.isGameOver) break;

    // Blood Nova strike (3rd hit)
    if (canBloodNova && a === attacks - 1 && (attacker.bloodStacks || 0) >= 3) {
      attacker.bloodStacks = 0;
      const cardEl = aSlots[idx].querySelector('.card');
      emit(EV.CARD_SWING, { slotEl: aSlots[idx], cardEl, animClass: anim });
      await sleep(LOA_IMPACT_MS);
      addLog(`🩸 ${aName} <span class="log-skill">💥 BLOOD NOVA!</span> <span class="log-dmg">${attacker.atk} AOE</span>`);
      await triggerBloodNovaStrike(aSlots[idx], tSlots, getMyBoard(!isPlayer), isPlayer, attacker);
      emit(EV.UPDATE_HERO_HP);
      await sleep(LOA_RECOIL_MS);
      emit(EV.CARD_UNSWING, { slotEl: aSlots[idx], cardEl, animClass: anim });
      continue;
    }

    if (!skipSkills) SkillRegistry.runPreSwing(attacker, idx, isPlayer, aSlots);

    const cardEl = aSlots[idx].querySelector('.card');
    emit(EV.CARD_SWING, { slotEl: aSlots[idx], cardEl, animClass: anim });
    await sleep(LOA_IMPACT_MS);

    if (defender?.hp <= 0) defender = null;

    // Shadow Protocol: assassination
    let shadowMult = 1;
    if (!skipSkills && hasSkill(attacker, SKILL.SHADOW_PROTOCOL) && attacker.shadowReady) {
      attacker.shadowReady = false;
      shadowMult = SKILL_SPEC.SHADOW_PROTOCOL.strikeMultiplier;
    }

    // Stealth pass-through
    if (defender && (defender.shadowTurns || 0) > 0) {
      emit(EV.FLOAT,  { msg: '👻 STEALTH', el: tSlots[idx], type: 'skill' });
      addLog(`👻 ${defender.name} ซ่อนตัว — ดาเมจทะลุฮีโร่`);
      emit(EV.IMPACT, { el: tHero });
      let pd = attacker.atk;
      if (shadowMult > 1) {
        pd = Math.floor(pd * shadowMult);
        emit(EV.FLOAT, { msg: '💥 SHADOW STRIKE!', el: aSlots[idx], type: 'skill' });
      }
      const wr = skipSkills ? { dmg: pd, bonus: 0 } : addGuardedWrathDamage(attacker, pd, aSlots[idx], aName);
      pd = wr.dmg;
      const actualHero = applyHeroDamage(!isPlayer, pd, tHero, attacker, 'stealth_pass');
      if (actualHero > 0) consumeGuardedWrath(attacker, wr.bonus);
      emit(EV.UPDATE_HERO_HP);
      await sleep(LOA_RECOIL_MS);
      emit(EV.CARD_UNSWING, { slotEl: aSlots[idx], cardEl, animClass: anim });
      await sleep(100);
      continue;
    }

    if (blocksNormalTarget(defender, tBoard, skipSkills)) {
      emit(EV.FLOAT, { msg: '🛡️ RIFT ANCHOR', el: tSlots[idx], type: 'skill' });
      addLog(`🛡️ ${defender.name} <span class="log-skill">Rift Anchor</span> — ยังมีเพื่อนบนสนาม จึงไม่ตกเป็นเป้าโจมตีธรรมดา`);

    } else if (defender) {
      let dmg = attacker.atk;

      if (shadowMult > 1) {
        dmg = Math.floor(dmg * shadowMult);
        emit(EV.FLOAT, { msg: '💥 SHADOW STRIKE!', el: aSlots[idx], type: 'skill' });
        addLog(`💥 ${aName} <span class="log-skill">Shadow Strike ×2.0</span> → <span class="log-dmg">${dmg}</span>`);
      }

      const isCrit = (shadowMult > 1) || rng.chance(attacker.critChance || 0);
      if (isCrit && shadowMult <= 1) {
        dmg = Math.floor(dmg * 2);
        emit(EV.FLOAT, { msg: 'CRITICAL!', el: aSlots[idx], type: 'skill' });
      }

      const wr = skipSkills ? { dmg, bonus: 0 } : addGuardedWrathDamage(attacker, dmg, aSlots[idx], aName);
      dmg = wr.dmg;

      const dName = `<span class="${!isPlayer ? 'log-player' : 'log-enemy'}">${defender.name}</span>`;
      const tEl   = tSlots[idx];

      if (hasSkill(defender, SKILL.DODGE) && rng.chance(50)) {
        emit(EV.FLOAT, { msg: 'Miss!', el: tEl, type: 'skill' });
        addLog(`💨 ${aName} ตีวืด!`);
      } else {
        emit(EV.IMPACT, { el: tEl });
        addLog(`⚔️ ${aName} → ${dName} ${isCrit ? '💥 คริ! ' : ''}(<span class="log-dmg">${dmg}</span>)`);
        const actual = applyDamage(defender, dmg, tEl, !isPlayer, 'normal', attacker);
        if (actual > 0) consumeGuardedWrath(attacker, wr.bonus);
        if (!skipSkills) SkillRegistry.runAttackerHit(attacker, defender, dmg, actual, idx, isPlayer, aSlots, tSlots, tHero, aName, dName);
        SkillRegistry.runDefenderHit(attacker, defender, dmg, actual, idx, isPlayer, aSlots, tSlots, aName, dName);
      }

    } else {
      // No defender — hit hero directly
      emit(EV.IMPACT, { el: tHero });
      let dmg = attacker.atk;
      if (shadowMult > 1) {
        dmg = Math.floor(dmg * shadowMult);
        emit(EV.FLOAT, { msg: '💥 SHADOW STRIKE!', el: aSlots[idx], type: 'skill' });
        addLog(`💥 ${aName} Shadow Strike ×2.0 ตรงฮีโร่!`);
      }
      const isCrit = (shadowMult > 1) || rng.chance(attacker.critChance || 0);
      if (isCrit && shadowMult <= 1) {
        dmg = Math.floor(dmg * 2);
        emit(EV.FLOAT, { msg: 'CRITICAL!', el: aSlots[idx], type: 'skill' });
      }
      const wr = skipSkills ? { dmg, bonus: 0 } : addGuardedWrathDamage(attacker, dmg, aSlots[idx], aName);
      dmg = wr.dmg;
      const actualHero = applyHeroDamage(!isPlayer, dmg, tHero, attacker, 'normal');
      if (actualHero > 0) consumeGuardedWrath(attacker, wr.bonus);
      addLog(`⚔️ ${aName} → ฮีโร่ ${isCrit ? '💥 คริ! ' : ''}(<span class="log-dmg">${dmg}</span>)`);
    }

    emit(EV.UPDATE_HERO_HP);
    await sleep(LOA_RECOIL_MS);
    emit(EV.CARD_UNSWING, { slotEl: aSlots[idx], cardEl, animClass: anim });
    await sleep(60);

    if (!skipSkills) await SkillRegistry.runPostAttack(attacker, idx, isPlayer, aSlots, aName);
  }
}

// ── Blood Nova rule + VFX wrapper ─────────────────────────────
async function triggerBloodNovaStrike(cSlot, tSlots, tBoard, isPlayer, attacker) {
  const dmg = Math.floor(attacker.atk * SKILL_SPEC.BLOOD_NOVA.aoeAtkMultiplier);
  // Visual sweep (see vfx-handlers.js → triggerBloodNovaEffect) totals ~1000ms
  // of awaited pacing internally; emit() is fire-and-forget so we mirror that
  // timing here to keep damage application in sync with the animation.
  emit(EV.BLOOD_NOVA, { cSlot, tSlots, tBoard, dmg, isPlayer, cCard: attacker });
  await sleep(1000);
  let total = 0;
  tBoard.forEach((target, i) => {
    if (!target || target.hp <= 0) return;
    total += applyDamage(target, dmg, tSlots[i], !isPlayer, 'blood_nova', attacker);
  });
  if (total > 0) {
    const hpGain  = Math.floor(total * SKILL_SPEC.BLOOD_NOVA.maxHpFromDamage);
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
  markDirty(); emit(EV.FLUSH_BOARD);
}
