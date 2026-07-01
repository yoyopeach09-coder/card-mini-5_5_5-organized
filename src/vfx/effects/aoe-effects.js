// ============================================================
//  aoe-effects.js — Blood Nova / Immortal Tyrant AOE VFX
// ============================================================
import { sleep, sd } from '../../core/config.js';
import { showFloat } from '../float-engine.js';
import { getEffectRect } from '../dom-utils.js';

export async function triggerBloodNovaEffect(cSlot, tSlots, tBoard, dmg, isPlayer, cCard) {


  const ov = document.createElement('div'); ov.className = 'battle-vfx blood-nova-overlay'; document.body.appendChild(ov);
  const tt = document.createElement('div'); tt.className = 'battle-vfx blood-nova-title';
  tt.innerHTML = `<span class="title-main">💀 BLOOD NOVA</span><span class="title-sub">— CRIMSON FRENZY —</span>`;
  document.body.appendChild(tt);

  const cr = getEffectRect(cSlot), cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
  for (let w = 0; w < 3; w++) {
    const wv = document.createElement('div'); wv.className = 'battle-vfx blood-shockwave';
    wv.style.cssText = `left:${cx}px;top:${cy}px;animation-delay:${w * 0.15}s`;
    document.body.appendChild(wv); setTimeout(() => wv.remove(), 1400);
  }
  await sleep(500);

  for (let i = 0; i < tBoard.length; i++) {
    if (!tBoard[i]) continue;
    const s  = tSlots[i];
    const fl = document.createElement('div'); fl.className = 'battle-vfx blood-hit-flash'; s.style.position = 'relative'; s.appendChild(fl);
    const st = document.createElement('div'); st.className = 'battle-vfx blood-stain';     s.appendChild(st);
    showFloat(`💀 ${dmg}`, s, 'dmg', i * 80);
    sd(() => fl?.remove(), 800); setTimeout(() => st?.remove(), 3000);
  }
  await sleep(300);
  sd(() => ov?.remove(), 400); sd(() => tt?.remove(), 500);
  await sleep(200);
}

// ── Immortal Tyrant AOE VFX ──────────────────────────────────
// Visual only: rule damage is resolved by skills/combat pipeline.

export async function triggerTyrantEffect(cSlot, tSlots, tBoard, dmg, isPlayer, cCard) {


  const ov = document.createElement('div'); ov.className = 'battle-vfx tyrant-overlay'; document.body.appendChild(ov);
  const tt = document.createElement('div'); tt.className = 'battle-vfx tyrant-title';
  tt.innerHTML = `<span class="title-main">IMMORTAL TYRANT</span><span class="title-sub">— Soul Dominion —</span><div class="title-souls">💀💀💀💀</div>`;
  document.body.appendChild(tt);
  await sleep(500);

  for (let i = 0; i < tBoard.length; i++) {
    if (!tBoard[i]) continue;
    const s  = tSlots[i];
    const fl = document.createElement('div'); fl.className = 'battle-vfx tyrant-hit-flash'; s.style.position = 'relative'; s.appendChild(fl);
    showFloat(`👑 ${dmg}`, s, 'skill', i * 80);
    sd(() => fl?.remove(), 1000);
  }
  await sleep(300);
  sd(() => ov?.remove(), 300); sd(() => tt?.remove(), 500);
  await sleep(200);
}
// ── Generic skill VFX helpers — DOM/VFX stays out of skill rules ─────
