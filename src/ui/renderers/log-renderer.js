// ============================================================
//  log-renderer.js — battle-log parts -> HTML
//  ขึ้นกับ: core/log-format.js
//
//  จุดเดียวในโปรเจกต์ที่รู้ว่า log "kind" (player/enemy/skill/dmg/muted)
//  แปลงเป็น CSS class ไหน (ดู styles/vfx/core-battle-vfx.css: .log-*)
//  เรียกจาก vfx/vfx-handlers.js ตอน subscribe EV.LOG_ADD
// ============================================================

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// parts: Array<string | {kind, text}> — ดู core/log-format.js
export function renderLogParts(parts) {
  if (!Array.isArray(parts)) parts = [parts];
  return parts.map(p => {
    if (p == null) return '';
    if (typeof p === 'string') return escapeHtml(p);
    return `<span class="log-${p.kind}">${escapeHtml(p.text)}</span>`;
  }).join('');
}
