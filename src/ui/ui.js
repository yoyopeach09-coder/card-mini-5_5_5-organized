// ============================================================
//  ui.js — facade for split UI modules
// ============================================================
export { buildStatusHTML, createCardHTML } from './renderers/card-view.js';
export { flushBoard, resetSlotCache, realRenderBoard } from './renderers/board-renderer.js';
export { renderHand, renderEnemyHand } from './renderers/hand-renderer.js';
export { updateDeckCount, updateGrave, updateAutoPlayButton } from './panels/misc-panels.js';
export { resetHPDisplays, animateHP, updateHeroHP } from './panels/hero-hp.js';
export { renderStatsUI } from './panels/stats-panel.js';
export { openDetail, playCard, injectPlayCardFromHand } from './modals/detail-modal.js';
