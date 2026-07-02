// ============================================================
//  tools/regression.mjs - Headless deterministic battle regression harness
//
//  เป้าหมาย: จับ "พฤติกรรมเกมเพลย์ปัจจุบัน" ไว้เป็น baseline ก่อนแก้
//  src/game/** หรือ src/core/** แล้วใช้เทียบทุกครั้งหลังแก้ เพื่อยืนยัน
//  ว่าไม่มีผลลัพธ์เปลี่ยนไปโดยไม่ตั้งใจ (regression safety net)
//
//  วิธีทำงาน: ขับเคลื่อนเกมจริงทั้งหมด (buildDeck -> startOfBattlePhase ->
//  autoPlayCards + endTurn วนจนจบ) โดยไม่โหลด ui/* หรือ vfx/* เลย —
//  core/game ไม่ผูกกับ DOM อยู่แล้วตามสเปกโปรเจกต์ จึงรันใน Node ได้
//  และผลลัพธ์จะ deterministic 100% เพราะ seed มาจาก core/rng.js
//
//  หมายเหตุเหตุ: gs.isGameOver ตอนนี้ถูกตัดสินโดย core เอง
//  (src/game/match.js checkMatchOver(), เรียกจาก combat.js/turn.js)
//  ไม่ใช่ ui/panels/hero-hp.js แบบเดิมแล้ว — harness นี้จึงเช็ก gs.isGameOver
//  ได้ถูกต้องครบถ้วน ทั้งกรณี HP หมด และหมดไพ่ทั้งเด็ค/มือ/บอร์ด
//  (ก่อนหน้านี้ harness เช็กแค่ playerHP/enemyHP <= 0 เพราะ gs.isGameOver
//  ไม่เคยถูก set ในโหมด headless เลย)
//
//  Usage:
//    node tools/regression.mjs --record   # (re)write baseline snapshot
//    node tools/regression.mjs            # run and compare to baseline
// ============================================================

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { gs, dom, resetGameState } from '../src/core/state.js';
import { cfg, cloneCard } from '../src/core/config.js';
import { rng } from '../src/core/rng.js';
import { clearAllHandlers } from '../src/core/events.js';
import { buildDeck } from '../src/data/deck.js';
import { startOfBattlePhase } from '../src/game/ai.js';
import { endTurn } from '../src/game/turn-control.js';
import { autoPlayCards } from '../src/game/auto-play.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASELINE_PATH = join(__dirname, 'regression-baseline.json');

// Seed ชุดคงที่ เพื่อให้ครอบคลุมหลายรูปเกม
const SEEDS = [1, 2, 3, 7, 42, 1234, 99999, 20260701];
const MAX_TURNS = 60;

cfg.gameSpeed = 1_000_000; // ทำให้ sleep() ในโค้ดเกมแทบเป็น 0

function boardSnapshot(board) {
  return board.map(c => c ? {
    name: c.name, hp: c.hp, maxHP: c.maxHP, atk: c.atk, waitTime: c.waitTime,
    shadowTurns: c.shadowTurns, chainTurns: c.chainTurns, soulSealed: c.soulSealed,
    hunterAuraActive: c.hunterAuraActive, hunterAuraBonus: c.hunterAuraBonus,
    sentinelStacks: c.sentinelStacks, bloodStacks: c.bloodStacks,
    fragments: c.fragments, airstrikeCharge: c.airstrikeCharge,
    devourStacks: c.devourStacks, corruptTurns: c.corruptTurns,
  } : null);
}

function graveSnapshot(grave) {
  return grave.map(c => c.name).sort();
}

async function runBattle(seed) {
  clearAllHandlers();
  resetGameState();
  dom.playerBoardSlots = new Array(7).fill(null);
  dom.enemyBoardSlots = new Array(7).fill(null);
  dom.playerHeroEl = null;
  dom.enemyHeroEl = null;
  dom.endTurnBtn = null;
  dom.handZone = null;
  dom.enemyHandZone = null;

  rng.setSeed(seed);

  gs.playerDeck = buildDeck(true);
  gs.enemyDeck = buildDeck(false);
  for (let i = 0; i < 3; i++) {
    if (gs.playerDeck.length) gs.hand.push(cloneCard(gs.playerDeck.splice(0, 1)[0]));
    if (gs.enemyDeck.length) gs.enemyHand.push(cloneCard(gs.enemyDeck.splice(0, 1)[0]));
  }

  await startOfBattlePhase();

  let turns = 0;
  while (!gs.isGameOver && turns < MAX_TURNS) {
    await autoPlayCards();
    if (gs.isGameOver) break;
    await endTurn();
    turns++;
  }

  return {
    seed,
    turns,
    isGameOver: gs.isGameOver,
    playerHP: gs.playerHP,
    enemyHP: gs.enemyHP,
    playerBoard: boardSnapshot(gs.playerBoard),
    enemyBoard: boardSnapshot(gs.enemyBoard),
    playerGraveyard: graveSnapshot(gs.playerGraveyard),
    enemyGraveyard: graveSnapshot(gs.enemyGraveyard),
    combatStats: gs.combatStats,
  };
}

async function runAll() {
  const results = [];
  for (const seed of SEEDS) results.push(await runBattle(seed));
  return results;
}

function main() {
  const record = process.argv.includes('--record');
  runAll().then(results => {
    const json = JSON.stringify(results, null, 2);

    if (record) {
      writeFileSync(BASELINE_PATH, `${json}\n`);
      console.log(`[regression] baseline recorded -> ${BASELINE_PATH} (${SEEDS.length} seeds)`);
      return;
    }

    if (!existsSync(BASELINE_PATH)) {
      console.error(`[regression] missing baseline at ${BASELINE_PATH}; run "node tools/regression.mjs --record" first`);
      process.exitCode = 1;
      return;
    }

    const baseline = readFileSync(BASELINE_PATH, 'utf8');
    if (baseline.trim() === json.trim()) {
      console.log(`[regression] PASS - ${SEEDS.length} seeded battles match baseline`);
      return;
    }

    console.error('[regression] FAIL - output differs from baseline');
    const before = JSON.parse(baseline);
    for (let i = 0; i < results.length; i++) {
      const a = JSON.stringify(before[i]);
      const b = JSON.stringify(results[i]);
      if (a !== b) {
        console.error(`  seed ${results[i].seed}:`);
        console.error(`    before: ${a}`);
        console.error(`    after:  ${b}`);
      }
    }
    process.exitCode = 1;
  }).catch(err => {
    console.error('[regression] harness crashed:', err);
    process.exitCode = 1;
  });
}

main();
