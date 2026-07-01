// ============================================================
//  turn.js — checkDeaths · shiftBoards · processTurnPhase
//  ขึ้นกับ: config.js · state.js · events.js · skills.js · combat.js
//  หมายเหตุ: skills.js ต้องเรียก checkDeaths() แบบ sync/async ใน DEATH_TABLE
//  และ TURN_START_TABLE แต่ import skills.js → turn.js ตรง ๆ ไม่ได้ (วน)
//  จึง inject checkDeaths กลับเข้า skills.js ผ่าน injectCheckDeaths() ที่
//  ท้ายไฟล์นี้แทน (ดูรายละเอียดที่ comment หัวไฟล์ skills.js)
//
//  ห้าม import จาก ui/* — ทุก UI sync ผ่าน emit() เท่านั้น
// ============================================================
import { sleep, hasSkill, SKILL, BOARD_SIZE, SKILL_SPEC } from '../core/config.js';
import { gs, dom, getMyBoard, markDirty, addLog, addCombatStat } from '../core/state.js';
import { emit, EV } from '../core/events.js';
import { SkillRegistry, DEATH_TABLE, injectCheckDeaths } from './skills.js';
import { applyDamage, executeAttack } from './combat.js';
import { initCard } from '../data/deck.js';

// ── checkDeaths ───────────────────────────────────────────────
export async function checkDeaths() {
  let changed = false, loop = true;

  while (loop) {
    loop = false;

    // Phase 1: run DEATH_TABLE handlers (may revive cards)
    [gs.playerBoard, gs.enemyBoard].forEach((board, bIdx) => {
      const slots = bIdx === 0 ? dom.playerBoardSlots : dom.enemyBoardSlots;
      const grave = bIdx === 0 ? gs.playerGraveyard  : gs.enemyGraveyard;
      for (let i = 0; i < BOARD_SIZE; i++) {
        const c = board[i];
        if (!c || c.hp > 0 || c.isDying) continue;
        c.isDying = true;
        for (const [key, fn] of Object.entries(DEATH_TABLE)) {
          if (hasSkill(c, key)) {
            if (fn(c, board, grave, slots, i, bIdx === 0)) { c.isDying = false; break; }
          }
        }
      }
    });

    // Phase 2: actually remove dead cards
    for (let i = 0; i < BOARD_SIZE; i++) {
      for (const [board, grave, oBoard, oSlots, isP] of [
        [gs.enemyBoard,  gs.enemyGraveyard,  gs.playerBoard, dom.playerBoardSlots, false],
        [gs.playerBoard, gs.playerGraveyard, gs.enemyBoard,  dom.enemyBoardSlots,  true ],
      ]) {
        if (!board[i] || board[i].hp > 0) continue;

        const deadCard  = board[i];
        const deadSlots = board === gs.playerBoard ? dom.playerBoardSlots : dom.enemyBoardSlots;

        // Clone explosion
        if (deadCard.isClone) {
          const xd = Math.floor(deadCard.parentATK * 0.5);
          let ti = -1, mh = -1;
          oBoard.forEach((e, idx) => { if (e && e.hp > mh) { mh = e.hp; ti = idx; } });
          if (ti !== -1) {
            addLog(`💥 โคลนระเบิดใส่ ${oBoard[ti].name}`);
            applyDamage(oBoard[ti], xd, oSlots[ti], oBoard === gs.playerBoard, 'soul_nova', deadCard);
          }
        }

        const deadIsPlayer = board === gs.playerBoard;
        addLog(`💀 <span class="${deadIsPlayer ? 'log-player' : 'log-enemy'}">${deadCard.name}</span> ตาย`);

        SkillRegistry.onAnyDeath(deadCard, i, deadSlots);
        SkillRegistry.onEnemyDeath(deadCard, i, deadSlots, oBoard, oSlots);

        emit(EV.SHATTER, { slotEl: deadSlots[i] });
        if (deadSlots[i]) deadSlots[i].innerHTML = '';
        await sleep(200);
        grave.push(deadCard); board[i] = null; changed = true; loop = true;
      }
    }
  }

  if (changed) { emit(EV.UPDATE_HERO_HP); emit(EV.UPDATE_GRAVE); markDirty(); emit(EV.FLUSH_BOARD); }
}

// DI: ให้ skills.js เรียก checkDeaths ผ่าน _deps แทนการ dynamic import
// เพื่อตัด circular skills.js ↔ turn.js
injectCheckDeaths(checkDeaths);

// ── shiftBoards ───────────────────────────────────────────────
export async function shiftBoards() {
  const np = [...gs.playerBoard.filter(Boolean), ...Array(BOARD_SIZE).fill(null)].slice(0, BOARD_SIZE);
  const ne = [...gs.enemyBoard.filter(Boolean),  ...Array(BOARD_SIZE).fill(null)].slice(0, BOARD_SIZE);
  if (gs.playerBoard.some((c, i) => c !== np[i]) || gs.enemyBoard.some((c, i) => c !== ne[i])) {
    gs.playerBoard = np; gs.enemyBoard = ne;
    addLog(`➡️ <span style="color:#aaa">กระดานเลื่อน...</span>`);
    markDirty(); emit(EV.FLUSH_BOARD); await sleep(250);
  }
}

// ── _tickBuffsAndDots ─────────────────────────────────────────
async function _tickBuffsAndDots(pCard, idx, isPlayer, slots) {
  const pN = `<span class="${isPlayer ? 'log-player' : 'log-enemy'}">${pCard.name}</span>`;

  if (pCard.immortalTurns   > 0) pCard.immortalTurns--;
  if (pCard.reviveBuffTurns > 0) {
    pCard.reviveBuffTurns--;
    if (!pCard.reviveBuffTurns) pCard.atk -= Math.floor(pCard.baseATK * SKILL_SPEC.ASHEN_REBIRTH.atkLossPercent);
  }
  if ((pCard.corruptTurns||0) > 0) { pCard.corruptTurns--; markDirty(); }

  // Burn damage — goes through central damage pipeline.
  if ((pCard.burnTurns||0) > 0) {
    const bd = Math.floor((pCard.maxHP||pCard.hp) * SKILL_SPEC.STATUS_BURN.dmgPercent);
    pCard.burnTurns--;
    const actual = applyDamage(pCard, bd, slots[idx], isPlayer, 'burn');
    addLog(`🔥 ${pN} ไฟไหม้! -${actual} (${pCard.burnTurns} เทิร์นที่เหลือ)`);
    if (pCard.hp <= 0) {
      await checkDeaths();
      pCard = getMyBoard(isPlayer)[idx];
      if (!pCard) return { isInStealth: false, cardAlive: false };
    }
  }

  // Soul Burn tick
  if ((pCard.soulBurnTurns||0) > 0) {
    const decay = Math.floor(pCard.maxHP * SKILL_SPEC.STATUS_SOUL_BURN.decayPercent);
    pCard.maxHP         = Math.max(1, pCard.maxHP - decay);
    pCard.hp            = Math.min(pCard.hp, pCard.maxHP);
    pCard.soulBurnTurns--;
    addCombatStat(pCard, 'maxHpLost', decay);
    emit(EV.FLOAT, { msg: `🔥 Soul Burn -${decay}`, el: slots[idx], type: 'dmg' });
    addLog(`🔥 ${pN} <span class="log-skill">Soul Burn</span>: MaxHP-${decay} (${pCard.soulBurnTurns} เทิร์นที่เหลือ)`);
    markDirty(); emit(EV.FLUSH_BOARD);
    if (pCard.hp <= 0) {
      await checkDeaths();
      pCard = getMyBoard(isPlayer)[idx];
      if (!pCard) return { isInStealth: false, cardAlive: false };
    }
  }

  // Shadow Protocol: tick stealth
  let isInStealth = false;
  if (hasSkill(pCard, SKILL.SHADOW_PROTOCOL) && (pCard.shadowTurns||0) > 0) {
    pCard.shadowTurns--;
    if (pCard.shadowTurns > 0) {
      emit(EV.FLOAT, { msg: `👻 STEALTH(${pCard.shadowTurns})`, el: slots[idx], type: 'skill' });
      addLog(`👻 ${pN} ซ่อนตัว (${pCard.shadowTurns} เทิร์น)`);
      isInStealth = true;
    } else {
      pCard.shadowReady = true;
      emit(EV.FLOAT, { msg: '💥 SHADOW BREAK!', el: slots[idx], type: 'skill' });
      addLog(`💥 ${pN} ออกซ่อน! โจมตีถัดไป ×2.0`);
    }
    markDirty(); emit(EV.FLUSH_BOARD);
  }
  return { isInStealth, cardAlive: true };
}

// ── _runPassiveSkills ─────────────────────────────────────────
function _runPassiveSkills(pCard, idx, isPlayer, slots) {
  const pN = `<span class="${isPlayer ? 'log-player' : 'log-enemy'}">${pCard.name}</span>`;

  if (hasSkill(pCard, SKILL.HUNTER_AURA)) {
    const oBoard = getMyBoard(!isPlayer);
    const enemyCount = oBoard.filter(c => c && c.hp > 0).length;
    const tier = SKILL_SPEC.HUNTER_AURA.tiers.find(t => enemyCount >= t.enemies);
    const oldBonus = Math.max(0, Number(pCard.hunterAuraBonus || 0));
    const newBonus = tier ? Math.floor((pCard.baseATK || pCard.atk) * tier.atkPercent) : 0;
    if (newBonus !== oldBonus) {
      pCard.hunterAuraActive = newBonus > 0;
      pCard._displayATK = pCard.atk;
      pCard.atk = Math.max(0, Number(pCard.atk) - oldBonus + newBonus);
      pCard.hunterAuraBonus = newBonus;
      if (newBonus > oldBonus) addCombatStat(pCard, 'buffAtk', newBonus - oldBonus);
      emit(EV.FLOAT, {
        msg: newBonus > 0 ? `🦁 HUNTER ${tier.label}` : '🦁 HUNTER OFF',
        el: slots[idx],
        type: 'skill',
      });
      addLog(`🦁 ${pN} <span class="log-skill">Hunter's Aura</span> ${newBonus > 0 ? `ศัตรู ${enemyCount} ใบ → ATK ${tier.label}` : 'ปิดผล'}`);
      markDirty();
    }
  }

  const oppBoard  = getMyBoard(!isPlayer);
  const kaelOnOpp = oppBoard.some(c => c && c.hp > 0 && hasSkill(c, SKILL.CHAIN_TORMENT));
  const isSealed  = kaelOnOpp && (pCard.chainTurns||0) > 0;
  pCard.soulSealed = !!isSealed;
  if (isSealed) {
    pCard.chainTurns = Math.max(0, (pCard.chainTurns || 0) - 1);
    emit(EV.FLOAT, { msg: '⛓️ SEALED', el: slots[idx], type: 'skill' });
    addLog(`⛓️ ${pN} ถูก <span class="log-skill">Chain of Torment</span> Seal — สกิลทั้งหมดถูกยับยั้ง 1 เทิร์น!`);
    markDirty(); emit(EV.FLUSH_BOARD);
  }
  return { isSealed };
}

// ── processTurnPhase ──────────────────────────────────────────
export async function processTurnPhase(isPlayer) {
  getMyBoard(isPlayer).forEach(initCard);
  const slots = isPlayer ? dom.playerBoardSlots : dom.enemyBoardSlots;

  for (let i = 0; i < BOARD_SIZE; i++) {
    if (gs.isGameOver) return;

    let myBoard = getMyBoard(isPlayer);
    let pCard   = myBoard[i];
    if (!pCard || pCard.hp <= 0) continue;

    // 1. Tick buffs & DOTs
    const { isInStealth, cardAlive } = await SkillRegistry.runStatusTick(pCard, i, isPlayer, slots);
    if (!cardAlive) continue;
    myBoard = getMyBoard(isPlayer); pCard = myBoard[i];
    if (!pCard || pCard.hp <= 0) continue;

    // 2. Evaluate passives
    const { isSealed } = SkillRegistry.runPassiveAura(pCard, i, isPlayer, slots);

    // 3. Turn-start skills
    pCard = await SkillRegistry.runTurnStart(pCard, i, isPlayer, isSealed, isInStealth);
    myBoard = getMyBoard(isPlayer);
    if (!pCard || pCard.hp <= 0) continue;

    // 4. Attack phase
    if (!isInStealth) {
      await executeAttack(pCard, getMyBoard(!isPlayer)[i], i, isPlayer, isSealed);
      await checkDeaths(); markDirty(); emit(EV.FLUSH_BOARD); await sleep(300);
    }

    // 5. Turn-end skills
    myBoard = getMyBoard(isPlayer); pCard = myBoard[i];
    if (pCard && pCard.hp > 0 && !isSealed) {
      await SkillRegistry.runTurnEnd(pCard, i, isPlayer);
    }
  }

  if (!gs.isGameOver) await shiftBoards();
}
