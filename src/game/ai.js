// ============================================================
//  ai.js — triggerDevourEntry · startOfBattlePhase
//  ห้าม import จาก ui/* — ทุก UI sync ผ่าน emit() เท่านั้น
//  หมายเหตุ: triggerDevourEntry ไม่ถูกเรียกตรง ๆ จากที่อื่นอีกต่อไป —
//  ลงทะเบียนเป็น entry-trigger handler กับ game-actions.js แทน ทุกครั้งที่
//  การ์ดลงบอร์ดผ่าน placeCardOnBoard() (เล่นจากมือ/summon/ชุบ/warp) ตัว
//  registry จะเรียก handler นี้ให้เองเป็นจุดเดียว (ดู comment หัวไฟล์
//  game-actions.js)
// ============================================================
import { sleep, hasSkill, SKILL, SKILL_SPEC, cloneCard } from '../core/config.js';
import { gs, dom, getMyBoard, markDirty, addLog, addCombatStat } from '../core/state.js';
import { emit, EV } from '../core/events.js';
import { applyDamage, executeAttack } from './combat.js';
import { checkDeaths } from './turn.js';
import { placeCardOnBoard, registerEntryTrigger } from './game-actions.js';

// ── triggerDevourEntry ────────────────────────────────────────
export async function triggerDevourEntry(card, slotIdx, isPlayer) {
  if (!hasSkill(card, SKILL.DEVOUR_WEAK) || card.tyrantEntryDone) return;
  card.tyrantEntryDone = true;

  const slots  = isPlayer ? dom.playerBoardSlots : dom.enemyBoardSlots;
  const oBoard = isPlayer ? gs.enemyBoard : gs.playerBoard;
  const pN     = `<span class="${isPlayer ? 'log-player' : 'log-enemy'}">${card.name}</span>`;

  let minAtk = Infinity, minIdx = -1;
  oBoard.forEach((c, idx) => { if (c && c.hp > 0 && c.atk < minAtk) { minAtk = c.atk; minIdx = idx; } });
  if (minIdx === -1) return;

  const victim  = oBoard[minIdx];
  const atkGain = Math.floor(victim.atk   * SKILL_SPEC.DEVOUR_WEAK.atkGainMultiplier);
  const hpGain  = Math.floor(victim.maxHP * SKILL_SPEC.DEVOUR_WEAK.hpGainMultiplier);
  addLog(`💀 ${pN} <span class="log-skill">Devour the Weak</span> → ${victim.name} (ATK ${victim.atk})`);

  emit(EV.DEVOUR_TITLE, { victimName: victim.name });
  await sleep(500);

  if (!victim._killCredited) { victim._killCredited = true; addCombatStat(card, 'kills', 1); }
  victim.hp = 0;
  await checkDeaths(); markDirty(); emit(EV.FLUSH_BOARD); await sleep(300);

  let latestCard = getMyBoard(isPlayer)[slotIdx];
  if (!latestCard || latestCard !== card || card.hp <= 0) return;

  card._displayATK = card.atk; card._displayHP = card.hp;
  card.atk    = Number(card.atk) + atkGain;
  card.maxHP += hpGain; card.hp = Math.min(card.maxHP, card.hp + hpGain);
  addCombatStat(card, 'heal', hpGain);
  addCombatStat(card, 'buffAtk', atkGain);
  addCombatStat(card, 'buffHP', hpGain);

  emit(EV.DEVOUR_BUFF, { slotEl: slots[slotIdx] });
  emit(EV.FLOAT, { msg: `💀 ATK+${atkGain}/HP+${hpGain}`, el: slots[slotIdx], type: 'skill' });
  addLog(`💀 ${pN} กลืนพลัง: ATK+${atkGain} HP+${hpGain}`);
  markDirty(); emit(EV.FLUSH_BOARD); await sleep(600);

  latestCard = getMyBoard(isPlayer)[slotIdx];
  if (latestCard && latestCard.hp > 0) {
    emit(EV.FLOAT, { msg: '⚡ INSTANT ATTACK!', el: slots[slotIdx], type: 'skill' });
    await executeAttack(latestCard, getMyBoard(!isPlayer)[slotIdx], slotIdx, isPlayer);
    await checkDeaths(); markDirty(); emit(EV.FLUSH_BOARD); await sleep(300);
  }
  emit(EV.UPDATE_HERO_HP);
}

// DI: ลงทะเบียน triggerDevourEntry เป็น entry-trigger handler กลางที่
// placeCardOnBoard() (game-actions.js) เรียกอัตโนมัติทุกครั้งที่การ์ดลงบอร์ด
registerEntryTrigger(triggerDevourEntry);

// ── startOfBattlePhase ────────────────────────────────────────
export async function startOfBattlePhase() {
  const processRift = async (deck, hnd, isPlayer) => {
    const board = getMyBoard(isPlayer);
    const slots = isPlayer ? dom.playerBoardSlots : dom.enemyBoardSlots;

    let ci = hnd.findIndex(c => hasSkill(c, SKILL.RIFT_DEPLOY)), di = deck.findIndex(c => hasSkill(c, SKILL.RIFT_DEPLOY)), cc = null;
    if (ci !== -1) cc = hnd.splice(ci, 1)[0];
    else if (di !== -1) cc = deck.splice(di, 1)[0];
    if (!cc || board.indexOf(null) === -1) return;

    const em = board.indexOf(null);
    placeCardOnBoard(cc, board, em);

    emit(EV.RIFT_WARP, { slotEl: slots[em] });

    addLog(`🌀 Chronovex วาร์ปลงสนาม!`);
    if (isPlayer) emit(EV.RENDER_HAND); else emit(EV.RENDER_ENEMY_HAND);
    markDirty(); emit(EV.FLUSH_BOARD); await sleep(800);
    await cc._entryTriggerPromise;

    // Haste Summon
    let bi = -1, mw = -1;
    deck.forEach((c, i) => { if (c.waitTime > mw) { mw = c.waitTime; bi = i; } });
    if (bi !== -1) {
      const sm  = cloneCard(deck.splice(bi, 1)[0]);
      sm.isSummoned = true;
      const ne = board.indexOf(null);
      if (ne !== -1) {
        placeCardOnBoard(sm, board, ne);
        emit(EV.FLOAT, { msg: 'HASTE SUMMON!', el: slots[ne], type: 'skill' });
        addLog(`✨ Chronovex อัญเชิญ ${sm.name}`);
        markDirty(); emit(EV.FLUSH_BOARD); emit(EV.UPDATE_DECK_COUNT); await sleep(500);
        await sm._entryTriggerPromise;
      }
    }
  };

  await processRift(gs.playerDeck, gs.hand, true);
  await processRift(gs.enemyDeck,  gs.enemyHand, false);
}