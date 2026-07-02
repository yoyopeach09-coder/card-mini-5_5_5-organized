// ============================================================
//  vfx-handlers.js — Single subscriber for UI + VFX events
//  ขึ้นกับ: events.js · vfx.js · ui.js · config.js
//
//  กติกาโครงสร้าง: src/game/* ห้าม import จาก src/ui/* หรือ src/vfx/*
//  โดยเด็ดขาด — ทุกจุดที่ game logic ต้องการ sync UI (flushBoard,
//  renderHand, ...) หรือเล่น VFX (playFireBreathVFX, triggerTyrantEffect, ...)
//  ต้อง emit() event แทน แล้วไฟล์นี้เป็นไฟล์เดียวที่ subscribe และเรียก
//  ฟังก์ชันจริงจาก ui/ui.js กับ vfx/vfx.js
//
//  subscribe ใน setupVFXHandlers() ซึ่งเรียกครั้งเดียวตอน boot
//  initGame() ไม่ต้อง clear เพราะ handler ไม่ได้ hold state เกม
// ============================================================
import { on, EV } from '../core/events.js';
import {
  showFloat, shatterCard, triggerBloodNovaEffect, triggerTyrantEffect,
  playDevouredVFX, playDevourBuffVFX, playRiftWarpVFX,
  playBuffAura, playDevourOrb, playTemporalSummonVFX, playFireBreathVFX,
  playRestorationVFX, playHellfireBrandStartVFX, playHellfireHitVFX,
  playVoidBreathStartVFX, playVoidHitVFX, playAirstrikeVFX,
  playGuillotineVFX, playHarvestAuraVFX, playGraveSealVFX,
  playCataclysmStartVFX, playCataclysmHitVFX, playFinalJudgementVFX,
} from './vfx.js';
import {
  flushBoard, updateHeroHP, updateGrave,
  renderHand, renderEnemyHand, updateDeckCount, updateAutoPlayButton,
} from '../ui/ui.js';
import { renderStatsUI } from '../ui/panels/stats-panel.js';
import { renderLogParts } from '../ui/renderers/log-renderer.js';
import { sd } from '../core/config.js';
import { dom } from '../core/state.js';

const LOG_MAX = 150;

// ── setupVFXHandlers ──────────────────────────────────────────
// เรียกครั้งเดียวตอน DOMContentLoaded ใน main.js
export function setupVFXHandlers() {

  // ── UI sync events (no payload) ──────────────────────────────
  // เดิม game/* เรียก flushBoard()/updateHeroHP()/... ตรง ๆ จาก ui/ui.js
  // ตอนนี้ game/* emit() เท่านั้น แล้วมารวมศูนย์ที่นี่ที่เดียว
  on(EV.FLUSH_BOARD,       () => flushBoard());
  on(EV.UPDATE_HERO_HP,    () => updateHeroHP());
  on(EV.UPDATE_GRAVE,      () => updateGrave());
  on(EV.RENDER_HAND,       () => renderHand());
  on(EV.RENDER_ENEMY_HAND, () => renderEnemyHand());
  on(EV.UPDATE_DECK_COUNT, () => updateDeckCount());

  on(EV.GAME_OVER, ({ winner, reason }) => {
    setTimeout(() => {
      alert(`${winner === 'player' ? 'ชนะ' : 'แพ้'}: ${reason}`);
      renderStatsUI();
      if (dom.statsContainer) dom.statsContainer.style.display = 'flex';
    }, 500);
  });

  on(EV.HAND_TWINKLE, ({ isPlayer, active }) => {
    const hz = isPlayer ? dom.handZone : dom.enemyHandZone;
    hz?.classList.toggle('anim-hand-twinkle', !!active);
  });

  // float: { msg, el, type='dmg', delayMS=0 }
  on(EV.FLOAT, ({ msg, el, type = 'dmg', delayMS = 0 }) => {
    showFloat(msg, el, type, delayMS);
  });

  // impact claw: { el }  — slash + flash on target slot
  on(EV.IMPACT, ({ el }) => {
    if (!el) return;
    el.style.position = 'relative';
    const w = el.offsetWidth  || 100;
    const h = el.offsetHeight || 140;
    const flash = document.createElement('div');
    flash.className = 'slash-impact-flash';
    el.appendChild(flash); sd(() => flash.remove(), 320);
    [{ rot: -38, ox: -28, oy: -8 },
     { rot: -22, ox: -20, oy:  4 },
     { rot:  -8, ox: -14, oy: 14 }]
      .forEach((def, si) => {
        const slash = document.createElement('div');
        slash.className = 'claw-slash';
        slash.style.cssText =
          `left:${w / 2 + def.ox}px;top:${h / 2 + def.oy}px;` +
          `--slash-rot:${def.rot}deg;animation-delay:${si * 18}ms;`;
        el.appendChild(slash);
        setTimeout(() => slash.remove(), 420);
      });
    el.classList.add('hit-shake');
    sd(() => el.classList.remove('hit-shake'), 240);
  });

  // hit-shake only (no claw): { el }
  on(EV.HIT_SHAKE, ({ el }) => {
    if (!el) return;
    el.classList.add('hit-shake');
    sd(() => el.classList.remove('hit-shake'), 240);
  });

  // card attack swing: { slotEl, animClass, zIndex='600' }
  // cardEl is resolved here, not passed in — combat.js (core) must not call querySelector.
  on(EV.CARD_SWING, ({ slotEl, animClass }) => {
    const cardEl = slotEl?.querySelector('.card');
    if (!cardEl) return;
    slotEl.style.zIndex = '600';
    cardEl.classList.remove(animClass);
    void cardEl.offsetWidth;   // reflow to restart animation
    cardEl.classList.add(animClass);
  });

  // card unswing (recoil done): { slotEl, animClass }
  on(EV.CARD_UNSWING, ({ slotEl, animClass }) => {
    const cardEl = slotEl?.querySelector('.card');
    cardEl?.classList.remove(animClass);
    slotEl.style.zIndex = '';
  });

  // shatter: { slotEl }
  on(EV.SHATTER, ({ slotEl }) => {
    shatterCard(slotEl);
    if (slotEl) slotEl.innerHTML = '';
  });

  // blood nova AOE: { cSlot, tSlots, tBoard, dmg, isPlayer, cCard }
  on(EV.BLOOD_NOVA, (data) => {
    triggerBloodNovaEffect(
      data.cSlot, data.tSlots, data.tBoard,
      data.dmg, data.isPlayer, data.cCard
    );
  });

  // tyrant AOE: { cSlot, tSlots, tBoard, dmg, isPlayer, cCard }
  on(EV.TYRANT_AOE, (data) => {
    triggerTyrantEffect(
      data.cSlot, data.tSlots, data.tBoard,
      data.dmg, data.isPlayer, data.cCard
    );
  });

  on(EV.RIFT_WARP, ({ slotEl }) => {
    playRiftWarpVFX(slotEl);
  });

  on(EV.DEVOUR_TITLE, ({ victimName }) => {
    playDevouredVFX(victimName);
  });

  on(EV.DEVOUR_BUFF, ({ slotEl }) => {
    playDevourBuffVFX(slotEl);
  });

  // ── Skill VFX (moved out of game/skills.js + game/combat.js) ───

  // buff aura: { slotEl, className='buff-aura', ms=700 }
  on(EV.BUFF_AURA, ({ slotEl, className, ms }) => {
    playBuffAura(slotEl, className, ms);
  });

  // devour orb: { fromSlot, toSlot, delay=0, buffText='SOUL FED' }
  on(EV.DEVOUR_ORB, ({ fromSlot, toSlot, delay, buffText }) => {
    playDevourOrb(fromSlot, toSlot, { delay, buffText });
  });

  on(EV.TEMPORAL_SUMMON, ({ sourceSlot, destinationSlot }) => {
    playTemporalSummonVFX(sourceSlot, destinationSlot);
  });

  on(EV.FIRE_BREATH, ({ sourceSlot, isPlayer }) => {
    playFireBreathVFX(sourceSlot, isPlayer);
  });

  on(EV.RESTORATION, ({ sourceSlot, targetSlot }) => {
    playRestorationVFX(sourceSlot, targetSlot);
  });

  on(EV.HELLFIRE_START, () => {
    playHellfireBrandStartVFX();
  });

  on(EV.HELLFIRE_HIT, ({ slotEl }) => {
    playHellfireHitVFX(slotEl);
  });

  on(EV.VOID_BREATH_START, ({ sourceSlot }) => {
    playVoidBreathStartVFX(sourceSlot);
  });

  on(EV.VOID_HIT, ({ slotEl }) => {
    playVoidHitVFX(slotEl);
  });

  on(EV.AIRSTRIKE, () => {
    playAirstrikeVFX();
  });

  on(EV.GUILLOTINE, () => {
    playGuillotineVFX();
  });

  on(EV.HARVEST_AURA, () => {
    playHarvestAuraVFX();
  });

  on(EV.GRAVE_SEAL, ({ slotEl, order }) => {
    playGraveSealVFX(slotEl, order);
  });

  on(EV.CATACLYSM_START, ({ sourceSlot }) => {
    playCataclysmStartVFX(sourceSlot);
  });

  on(EV.CATACLYSM_HIT, ({ slotEl }) => {
    playCataclysmHitVFX(slotEl);
  });

  on(EV.FINAL_JUDGEMENT, ({ slotEl }) => {
    playFinalJudgementVFX(slotEl);
  });

  on(EV.LOG_ADD, ({ parts }) => {
    if (!dom.logContent) return;
    const e = document.createElement('div');
    e.className = 'log-entry';
    const time = new Date().toLocaleTimeString('th-TH', { hour12: false });
    e.innerHTML = `<span class="log-time">[${time}]</span> ${renderLogParts(parts)}`;
    dom.logContent.appendChild(e);
    if (dom.logContent.children.length > LOG_MAX) dom.logContent.removeChild(dom.logContent.firstChild);
    dom.logContent.scrollTop = dom.logContent.scrollHeight;
  });

  on(EV.AUTO_PLAY_CHANGED, ({ isAutoPlay }) => {
    updateAutoPlayButton(isAutoPlay);
  });
}
