// ============================================================
//  card-view.js — card HTML + status/stat color helpers
// ============================================================

const STAT_COLORS = Object.freeze({
  neutral: '#eee',
  atkUp:   '#4fc3ff',
  hpUp:    '#4cff4c',
  down:    '#ff4c4c',
});

function getOriginalATK(card) {
  return Number(card?.printedBaseATK ?? card?.baseATK ?? card?.atk ?? 0);
}

function getOriginalHP(card) {
  return Number(card?.printedBaseHP ?? card?.baseHP ?? card?.maxHP ?? card?.hp ?? 0);
}

export function getATKColor(card) {
  const base = getOriginalATK(card);
  const cur  = Number(card?.atk ?? base);
  return cur > base ? STAT_COLORS.atkUp : cur < base ? STAT_COLORS.down : STAT_COLORS.neutral;
}

export function getHPColor(card) {
  const base = getOriginalHP(card);
  const cur  = Number(card?.hp ?? base);
  return cur > base ? STAT_COLORS.hpUp : cur < base ? STAT_COLORS.down : STAT_COLORS.neutral;
}

export function applyStatColors(root, card) {
  const atkEl = root?.querySelector?.('.card-atk-val');
  if (atkEl?.parentElement) atkEl.parentElement.style.color = getATKColor(card);
  const hpEl = root?.querySelector?.('.card-hp-val');
  if (hpEl?.parentElement) hpEl.parentElement.style.color = getHPColor(card);
}

export function cardRenderSig(c) {
  return `${c.hp}|${c.atk}|${c.burnTurns|0}|${c.shadowTurns|0}` +
    `|${c.airstrikeCharge|0}|${c.sentinelStacks|0}|${c.bloodStacks|0}` +
    `|${c.domainTurns|0}|${c.immortalTurns|0}|${c.fragments|0}` +
    `|${c.corruptTurns|0}|${+(c.physShield||0)}|${c.immortalShieldHits|0}|${c.reviveBuffTurns|0}|${c.critChance|0}` +
    `|${c.soulBurnTurns|0}|${c.chainTurns|0}|${+(c.soulSealed||0)}|${+(c.guardedWrathReady||0)}|${c.guardedWrathBonus|0}`;
}

export function buildStatusHTML(card) {
  const si = (cond, style, title, txt) =>
    cond ? `<div class="status-icon" style="${style}" title="${title}">${txt}</div>` : '';
  return [
    si(card.domainTurns    > 0, 'background:#8a2be2;',                                       'Grave Domain',   '🪦'),
    si(card.immortalTurns  > 0, 'background:#ffff00;color:#000;',                            'Immortal',       '👑'),
    si(card.fragments      > 0, 'background:#ff0000;',                                       'Soul Fragments', card.fragments),
    si(card.critChance     > 0, 'background:#ff4500;',                                       'Crit Up',        '💥'),
    si(card.bloodStacks    > 0, 'background:#8b0000;border-color:#ff4c4c;',                  'Blood Stacks',   `🩸${card.bloodStacks}`),
    si((card.shadowTurns   ||0)>0,'background:#0a0a2e;border-color:#00f5ff;color:#00f5ff;',  'Shadow',         `👻${card.shadowTurns}`),
    si((card.airstrikeCharge||0)>0,'background:#2a1500;border-color:#ff6600;color:#ff6600;', 'Airstrike',      `🚀${card.airstrikeCharge}`),
    si((card.sentinelStacks||0)>0,'background:#0a2a0a;border-color:#00ff88;color:#00ff88;',  'Battle Hardened',`🛡️${card.sentinelStacks}`),
    si((card.burnTurns     ||0)>0,'background:#2a0a00;border-color:#ff4500;color:#ff6600;',  'Burn',           `🔥${card.burnTurns}`),
    si(card.physShield,           'background:#e0e0e0;border-color:#fff;color:#000;',         'Physical Shield','🛡️'),
    si((card.immortalShieldHits||0)>0,'background:#fff3a0;border-color:#fff;color:#000;',       'Immortal Shield',`👑${card.immortalShieldHits}`),
    si(card.guardedWrathReady,     'background:#3a2600;border-color:#ffcc33;color:#ffd966;',    'Guarded Wrath', `⚔️+${card.guardedWrathBonus || 200}`),
    si((card.corruptTurns  ||0)>0,'background:#1a0030;border-color:#9b00ff;color:#cc66ff;',  'Corrupt',        `🌌${card.corruptTurns}`),
    si((card.soulBurnTurns ||0)>0,'background:#3a0800;border-color:#ff2200;color:#ff6633;',  'Soul Burn',      `🔥${card.soulBurnTurns}`),
    si((card.chainTurns    ||0)>0,'background:#1a0a00;border-color:#ff9900;color:#ffd27a;',  'Chain Mark',     `⛓️${card.chainTurns}`),
    si(card.soulSealed,           'background:#1a0a00;border-color:#ff0000;color:#ff4444;',  'Sealed',         '⛓️'),
  ].join('');
}

export function createCardHTML(card, ctx) {
  const isEH = ctx === 'enemyHand', isG = ctx === 'grave', isB = ctx === 'board';
  const statusHTML = (!isEH && !isG) ? buildStatusHTML(card) : '';
  let eb = card.domainTurns > 0 ? 'domain-active' : (card.immortalTurns > 0 ? 'immortal-active' : '');
  if ((card.shadowTurns  || 0) > 0) eb  = 'shadow-stealth';
  if ((card.corruptTurns || 0) > 0) eb += ' corrupt-active';
  const ac = getATKColor(card);
  const hc = getHPColor(card);
  const filt = isEH ? 'filter:brightness(0.6);' : (isG ? 'filter:grayscale(100%) opacity(70%);' : '');

  return `
    ${isB ? '' : `<div class="wait-time ${card.waitTime <= 0 ? 'ready' : ''}">${card.waitTime <= 0 ? '🔥 0' : '⏱️ ' + card.waitTime}</div>`}
    <div class="card-stars">${'⭐'.repeat(card.stars || 0)}</div>
    <div class="status-icons">${statusHTML}</div>
    <div class="card ${card.isUR ? 'card-ur' : ''} ${eb}" style="width:100%;height:100%;border:none;margin:0;position:static;">
      <div class="card-image-bg" style="background-image:url('${card.image}');${filt}${(card.shadowTurns||0)>0?'opacity:.4;':''}"></div>
      <div class="card-data-overlay" style="${isB ? 'background:rgba(0,0,0,.85);padding-top:5px;' : ''}">
        ${isB ? '' : `<div style="font-size:.8rem">${card.name}</div>`}
        ${isG ? `<div style="font-size:.7rem;color:#aaa;margin-top:3px">💀 วิญญาณ</div>` : !isEH ? `
          <div style="font-size:.7rem;text-align:left;padding:${isB?'4px':'2px'};margin-top:${isB?'0':'5px'}">
            <div style="color:${ac};font-weight:bold;display:flex;justify-content:space-between"><span>⚔️ATK</span><span class="card-atk-val">${card.atk}</span></div>
            <hr style="border:0;border-top:1px solid #777;margin:3px 0">
            <div style="color:${hc};font-weight:bold;display:flex;justify-content:space-between"><span>❤️HP</span><span class="card-hp-val">${card.hp}</span></div>
          </div>` : ''}
      </div>
    </div>`;
}
