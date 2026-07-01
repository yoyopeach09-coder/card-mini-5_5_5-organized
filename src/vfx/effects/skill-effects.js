// ============================================================
//  skill-effects.js — skill-specific VFX helpers
// ============================================================
import { sleep, sd } from '../../core/config.js';
import { getEffectRect } from '../dom-utils.js';

export function playBuffAura(slotEl, className = 'buff-aura', ms = 700) {
  if (!slotEl) return;
  slotEl.style.position = 'relative';
  const el = document.createElement('div');
  el.className = className;
  slotEl.appendChild(el);
  sd(() => el.remove(), ms);
}

export function playDevourOrb(fromSlot, toSlot, options = {}) {
  const { delay = 0, buffText = 'SOUL FED' } = typeof options === 'number'
    ? { delay: options, buffText: 'SOUL FED' }
    : (options || {});

  const sRect = getEffectRect(fromSlot);
  const dRect = getEffectRect(toSlot);
  if (!sRect || !dRect) return;

  const sx = sRect.left + sRect.width / 2;
  const sy = sRect.top  + sRect.height / 2;
  const dx = dRect.left + dRect.width / 2;
  const dy = dRect.top  + dRect.height / 2;
  const travelX = dx - sx;
  const travelY = dy - sy;
  const angle = Math.atan2(travelY, travelX) * 180 / Math.PI;
  const distance = Math.max(24, Math.hypot(travelX, travelY));

  // Intentionally keep the dead-card origin clean so the death dissolve VFX stays readable.
  // No large source burst/ring/mist here.
  const siphonStyle = [
    `left:${sx}px`,
    `top:${sy}px`,
    `width:${distance}px`,
    `transform:rotate(${angle}deg)`,
    `--ds-angle:${angle}deg`,
    `animation-delay:${delay}s`,
  ].join(';');
  ['devour-siphon-glow', 'devour-siphon-core'].forEach((klass) => {
    const beam = document.createElement('div');
    beam.className = `battle-vfx devour-siphon ${klass}`;
    beam.style.cssText = siphonStyle;
    document.body.appendChild(beam);
    sd(() => beam.remove(), delay * 1000 + 820);
  });

  const orb = document.createElement('div');
  orb.className = 'battle-vfx devour-orb';
  const orbSize = 26;
  orb.style.cssText = [
    `width:${orbSize}px`,`height:${orbSize}px`,
    `left:${sx - orbSize/2}px`, `top:${sy - orbSize/2}px`,
    `--do-tx:${travelX}px`, `--do-ty:${travelY}px`,
    `--do-delay:${delay}s`,`--do-dur:0.78s`,
  ].join(';');
  document.body.appendChild(orb);
  sd(() => orb.remove(), delay * 1000 + 820);

  const wispCount = 5;
  for (let i = 0; i < wispCount; i++) {
    const mote = document.createElement('div');
    mote.className = 'battle-vfx devour-wisp';
    const moteSize = 7 + i * 2;
    mote.style.cssText = [
      `width:${moteSize}px`, `height:${moteSize}px`,
      `left:${sx - moteSize/2}px`, `top:${sy - moteSize/2}px`,
      `--dw-tx:${travelX}px`, `--dw-ty:${travelY}px`,
      `--dw-offset-x:${(Math.random() - 0.5) * 54}px`,
      `--dw-offset-y:${(Math.random() - 0.5) * 42}px`,
      `--dw-delay:${delay + i * 0.035}s`,
      `--dw-dur:${0.82 + i * 0.04}s`,
    ].join(';');
    document.body.appendChild(mote);
    sd(() => mote.remove(), delay * 1000 + 980 + i * 40);
  }

  if (toSlot) {
    toSlot.style.position = 'relative';
    const flash = document.createElement('div');
    flash.className = 'battle-vfx devour-absorb-flash';
    flash.style.animationDelay = `${delay + 0.12}s`;
    toSlot.appendChild(flash);
    sd(() => flash.remove(), delay * 1000 + 760);

    const ring = document.createElement('div');
    ring.className = 'battle-vfx devour-absorb-ring';
    ring.style.animationDelay = `${delay + 0.14}s`;
    toSlot.appendChild(ring);
    sd(() => ring.remove(), delay * 1000 + 860);

    const stamp = document.createElement('div');
    stamp.className = 'battle-vfx devour-buff-stamp';
    stamp.textContent = String(buffText || 'SOUL FED');
    stamp.style.animationDelay = `${delay + 0.18}s`;
    toSlot.appendChild(stamp);
    sd(() => stamp.remove(), delay * 1000 + 980);
  }
}

export function playTemporalSummonVFX(sourceSlot, destinationSlot) {
  const sr = getEffectRect(sourceSlot), dr = getEffectRect(destinationSlot);
  if (!sr || !dr) return;
  const sx = sr.left + sr.width/2, sy = sr.top + sr.height/2;
  const dx = dr.left + dr.width/2, dy = dr.top + dr.height/2;
  const len = Math.hypot(dx-sx, dy-sy);
  const ang = Math.atan2(dy-sy, dx-sx) * 180 / Math.PI;
  const beam = document.createElement('div'); beam.className = 'battle-vfx temporal-beam';
  beam.style.cssText = `left:${sx}px;top:${sy}px;height:${len}px;transform:rotate(${ang-90}deg);--tb-dur:0.65s;`;
  document.body.appendChild(beam); sd(() => beam.remove(), 750);
  const gears = ['⚙️','⏳','🔵'];
  for (let g = 0; g < 4; g++) {
    const p = document.createElement('div'); p.className = 'battle-vfx temporal-gear';
    p.textContent = gears[g % gears.length];
    const ox = (Math.random()-0.5)*70, oy = -(30+Math.random()*40);
    p.style.cssText = `left:${dx+(Math.random()-0.5)*30}px;top:${dy}px;--gx:${ox}px;--gy:${oy}px;--gear-delay:${g*0.07}s;--gear-dur:${1.0+Math.random()*0.3}s;`;
    document.body.appendChild(p); sd(() => p.remove(), 1500);
  }
  playBuffAura(destinationSlot, 'battle-vfx shield-burst', 1300);
}

export async function playFireBreathVFX(sourceSlot, isPlayer) {
  if (!sourceSlot) return;
  const fb = document.createElement('div');
  fb.className = `fireball anim-fireball-${isPlayer ? 'up' : 'down'}`;
  sourceSlot.appendChild(fb);
  await sleep(400);
  fb.remove();
}

export function playRestorationVFX(sourceSlot, targetSlot) {
  const sr = getEffectRect(sourceSlot), dr = getEffectRect(targetSlot);
  if (!sr || !dr) return;
  const sx = sr.left+sr.width/2, sy = sr.top+sr.height/2;
  const dx = dr.left+dr.width/2, dy = dr.top+dr.height/2;
  [0,0.15,0.30].forEach(delay => {
    const ring = document.createElement('div'); ring.className = 'battle-vfx restore-ring';
    ring.style.cssText = `left:${sx}px;top:${sy}px;--rr-delay:${delay}s;--rr-dur:0.9s;`;
    document.body.appendChild(ring); sd(() => ring.remove(), 1100);
  });
  if (sourceSlot !== targetSlot) {
    const len = Math.hypot(dx-sx, dy-sy);
    const ang = Math.atan2(dy-sy, dx-sx)*180/Math.PI;
    const beam = document.createElement('div'); beam.className = 'battle-vfx restore-beam';
    beam.style.cssText = `left:${sx}px;top:${sy}px;width:${len}px;transform:rotate(${ang}deg);--rb-dur:0.55s;`;
    document.body.appendChild(beam); sd(() => beam.remove(), 700);
  }
  for (let h = 0; h < 5; h++) {
    const p = document.createElement('div'); p.className = 'battle-vfx heart-particle';
    p.textContent = h%2===0 ? '💖' : '✨';
    const ox = (Math.random()-0.5)*60, oy = -(55+Math.random()*50);
    p.style.cssText = `left:${dx+(Math.random()-0.5)*30}px;top:${dy}px;--hx:${ox}px;--hy:${oy}px;--hp-delay:${h*0.09}s;--hp-dur:${1.0+Math.random()*0.3}s;`;
    document.body.appendChild(p); sd(() => p.remove(), 1600);
  }
}

export function playHellfireBrandStartVFX() {
  const ov  = document.createElement('div'); ov.className  = 'battle-vfx hellfire-overlay'; document.body.appendChild(ov);
  const ttl = document.createElement('div'); ttl.className = 'battle-vfx hellfire-title';
  ttl.innerHTML = `<span class="hft-main">🔥 HELLFIRE BRAND</span><span class="hft-sub">— Chain Mark —</span>`;
  document.body.appendChild(ttl); sd(() => ov.remove(), 1800); sd(() => ttl.remove(), 2000);
}

export function playHellfireHitVFX(slotEl) {
  if (!slotEl) return;
  const fl = document.createElement('div'); fl.className = 'battle-vfx hellfire-hit-flash';
  slotEl.style.position = 'relative'; slotEl.appendChild(fl); sd(() => fl.remove(), 800);
}

export function playVoidBreathStartVFX(sourceSlot) {
  const ov  = document.createElement('div'); ov.className  = 'void-overlay battle-vfx'; document.body.appendChild(ov);
  const ttl = document.createElement('div'); ttl.className = 'void-breath-title battle-vfx';
  ttl.innerHTML = `<span class="vt-main">🌌 VOID BREATH</span><span class="vt-sub">— Devour Growth —</span>`;
  document.body.appendChild(ttl); sd(() => ov.remove(), 2100); sd(() => ttl.remove(), 2300);
  const sr = getEffectRect(sourceSlot); if (!sr) return;
  const cx = sr.left+sr.width/2, cy = sr.top+sr.height/2;
  [0,0.18,0.36].forEach((d,ii) => {
    const sw = document.createElement('div'); sw.className = 'void-shockwave battle-vfx';
    sw.style.cssText = `left:${cx}px;top:${cy}px;--vs-delay:${d}s;--vs-dur:${1.1+ii*0.1}s;`;
    document.body.appendChild(sw); sd(() => sw.remove(), (1.6+d)*1000);
  });
}

export function playVoidHitVFX(slotEl) {
  if (!slotEl) return;
  const fl = document.createElement('div'); fl.className = 'void-hit-flash battle-vfx';
  slotEl.style.position = 'relative'; slotEl.appendChild(fl); sd(() => fl.remove(), 900);
}

export function playAirstrikeVFX() {
  const fl = document.createElement('div'); fl.className = 'airstrike-flash battle-vfx';
  document.body.appendChild(fl); sd(() => fl.remove(), 1500);
  const ttl = document.createElement('div'); ttl.className = 'battle-vfx';
  ttl.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:99995;pointer-events:none;text-align:center;animation:bloodTitleAnim 2s ease-out forwards';
  ttl.innerHTML = `<span style="display:block;font-size:3.5rem;font-weight:900;font-family:Georgia,serif;color:#fff;text-shadow:0 0 20px #ff6600,0 0 50px #ff3300,4px 4px 0 #661100;-webkit-text-stroke:2px #ff4400">🚀 AIRSTRIKE OMEGA</span>`;
  document.body.appendChild(ttl); sd(() => ttl.remove(), 2000);
}

export function playGuillotineVFX() {
  const ov = document.createElement('div'); ov.className = 'battle-vfx guillotine-overlay'; document.body.appendChild(ov);
  const ttl = document.createElement('div'); ttl.className = 'battle-vfx guillotine-title';
  ttl.innerHTML = `<span class="glt-main">🪓 ABYSSAL GUILLOTINE</span><span class="glt-sub">— Soul Exiled —</span>`;
  document.body.appendChild(ttl); sd(() => ov.remove(), 1800); sd(() => ttl.remove(), 2100);
}

export function playHarvestAuraVFX() {
  const hv = document.createElement('div'); hv.className = 'battle-vfx harvest-aura';
  document.body.appendChild(hv); sd(() => hv.remove(), 1600);
}

export function playGraveSealVFX(slotEl, order = 0) {
  if (!slotEl || !slotEl.isConnected) return;

  const seal = document.createElement('div');
  seal.className = 'battle-vfx grave-seal';
  if (getComputedStyle(slotEl).position === 'static') slotEl.style.position = 'relative';
  slotEl.appendChild(seal);
  sd(() => seal.remove(), 1000);

  // Use a fresh viewport rect here instead of the shared VFX cache. Grave Contract can
  // fire during death cleanup/board redraw, so cached slot rects can make the skull
  // appear to jump from the wrong place.
  const sr = slotEl.getBoundingClientRect();
  if (!sr || sr.width <= 0 || sr.height <= 0) return;

  const sk = document.createElement('div');
  sk.className = 'battle-vfx grave-skull-pop';
  sk.style.cssText = `left:${sr.left + sr.width / 2 - 16}px;top:${sr.top - 12}px;--sk-delay:${Math.max(0, order) * 0.1}s;`;
  sk.textContent = '💀';
  document.body.appendChild(sk);
  sd(() => sk.remove(), 1200);
}

export function playCataclysmStartVFX(sourceSlot) {
  const ov  = document.createElement('div');
  ov.className  = 'battle-vfx singularity-overlay';
  document.body.appendChild(ov);
  sd(() => ov.remove(), 2000);

  const ttl = document.createElement('div');
  ttl.className = 'battle-vfx singularity-title';
  ttl.innerHTML = `<span class="st-main">☄️ CATACLYSM SINGULARITY</span><span class="st-sub">void collapse</span>`;
  document.body.appendChild(ttl);
  sd(() => ttl.remove(), 1800);

  const sRect = sourceSlot?.getBoundingClientRect?.();
  if (!sRect) return;
  const cx = sRect.left + sRect.width / 2;
  const cy = sRect.top + sRect.height / 2;
  const sz = Math.max(86, Math.min(118, sRect.width * 1.05));

  const core = document.createElement('div');
  core.className = 'battle-vfx singularity-core';
  core.style.cssText = `width:${sz}px;height:${sz}px;left:${cx - sz / 2}px;top:${cy - sz / 2}px;`;
  document.body.appendChild(core);
  sd(() => core.remove(), 1850);

  [0, 0.12].forEach((d, ii) => {
    const ring = document.createElement('div');
    ring.className = 'battle-vfx singularity-ring';
    ring.style.cssText = `left:${cx}px;top:${cy}px;--sr-delay:${d}s;--sr-dur:${0.85 + ii * 0.12}s;`;
    document.body.appendChild(ring);
    sd(() => ring.remove(), 1400 + d * 1000);
  });
}

export function playCataclysmHitVFX(slotEl) {
  if (!slotEl) return;
  const fl = document.createElement('div');
  fl.className = 'battle-vfx singularity-decay-flash';
  slotEl.style.position = 'relative';
  slotEl.appendChild(fl);
  sd(() => fl.remove(), 900);
}

export function playFinalJudgementVFX(slotEl) {
  if (!slotEl) return;
  slotEl.style.position = 'relative';
  const cardEl = slotEl.querySelector('.card');
  const fjOv = document.createElement('div'); fjOv.className = 'battle-vfx fj-overlay'; document.body.appendChild(fjOv); sd(() => fjOv.remove(), 1900);
  const fjTtl = document.createElement('div'); fjTtl.className = 'battle-vfx fj-title';
  fjTtl.innerHTML = `<span class="fjt-main">⚰️ FINAL JUDGEMENT</span><span class="fjt-sub">— Void Sentence —</span>`;
  document.body.appendChild(fjTtl); sd(() => fjTtl.remove(), 2300);
  const vortex = document.createElement('div'); vortex.className = 'blackhole-vortex'; slotEl.appendChild(vortex);
  const particles = document.createElement('div'); particles.className = 'blackhole-particles'; slotEl.appendChild(particles);
  if (cardEl) cardEl.classList.add('anim-sucked-in');
  sd(() => { vortex.remove(); particles.remove(); if (cardEl) cardEl.classList.remove('anim-sucked-in'); }, 1500);
}

export function playDevouredVFX(victimName) {
  const ov2  = document.createElement('div'); ov2.className  = 'battle-vfx tyrant-overlay'; document.body.appendChild(ov2);
  const dtEl = document.createElement('div'); dtEl.className = 'battle-vfx devour-title';   document.body.appendChild(dtEl);
  dtEl.innerHTML = `<span class="title-main">💀 DEVOURED</span><span class="title-sub">${victimName} — Consumed</span><div class="title-skulls">💀⚔️💀</div>`;
  sd(() => ov2.remove(), 2100); sd(() => dtEl.remove(), 2300);
}

export function playDevourBuffVFX(slotEl) {
  if (!slotEl) return;
  const au = document.createElement('div'); au.className = 'buff-aura';
  slotEl.appendChild(au);
  sd(() => au.remove(), 700);
}

export function playRiftWarpVFX(slotEl) {
  if (!slotEl) return;
  const slotRect = getEffectRect(slotEl);
  if (!slotRect) return;
  const cx = slotRect.left + slotRect.width  / 2;
  const cy = slotRect.top  + slotRect.height / 2;
  const ov = document.createElement('div'); ov.className = 'battle-vfx rift-overlay'; document.body.appendChild(ov);
  sd(() => ov.remove(), 2000);
  const sz = 140;
  const portal = document.createElement('div'); portal.className = 'battle-vfx rift-portal';
  portal.style.cssText = `width:${sz}px;height:${sz}px;left:${cx-sz/2}px;top:${cy-sz/2}px;`;
  document.body.appendChild(portal); sd(() => portal.remove(), 1900);
  [0,0.18,0.36].forEach((delay, idx) => {
    const ring = document.createElement('div'); ring.className = 'battle-vfx rift-ring';
    ring.style.cssText = `left:${cx}px;top:${cy}px;--ring-delay:${delay}s;--ring-dur:${1.1+idx*0.1}s;`;
    document.body.appendChild(ring); setTimeout(() => ring.remove(), (1.5+delay)*1000);
  });
  const ttl = document.createElement('div'); ttl.className = 'battle-vfx rift-title';
  ttl.innerHTML = `<span class="rt-main">🌀 RIFT WARP</span><span class="rt-sub">Chronovex · Deployed</span>`;
  document.body.appendChild(ttl); sd(() => ttl.remove(), 2200);
}
