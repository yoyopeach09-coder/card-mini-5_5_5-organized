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
import { sleep, hasSkill, BOARD_SIZE } from '../core/config.js';
import { gs, dom, getMyBoard, markDirty, addLog } from '../core/state.js';
import { tag, actorTag } from '../core/log-format.js';
import { emit, EV } from '../core/events.js';
import { SkillRegistry, DEATH_TABLE, injectCheckDeaths } from './skills.js';
import { applyDamage, executeAttack } from './combat.js';
import { initCard } from '../data/deck.js';
import { checkMatchOver } from './match.js';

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
        addLog(['💀 ', actorTag(deadCard.name, deadIsPlayer), ' ตาย']);

        SkillRegistry.onAnyDeath(deadCard, i, deadSlots);
        SkillRegistry.onEnemyDeath(deadCard, i, deadSlots, oBoard, oSlots);

        emit(EV.SHATTER, { slotEl: deadSlots[i] });
        await sleep(200);
        grave.push(deadCard); board[i] = null; changed = true; loop = true;
      }
    }
  }

  if (changed) {
    checkMatchOver();
    emit(EV.UPDATE_HERO_HP); emit(EV.UPDATE_GRAVE); markDirty(); emit(EV.FLUSH_BOARD);
  }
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
    addLog(['➡️ ', tag.muted('กระดานเลื่อน...')]);
    markDirty(); emit(EV.FLUSH_BOARD); await sleep(250);
  }
}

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
