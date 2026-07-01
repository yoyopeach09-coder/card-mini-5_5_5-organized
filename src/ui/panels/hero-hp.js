// ============================================================
//  hero-hp.js — hero HP animation + game-over UI handoff
// ============================================================
import { sd } from '../../core/config.js';
import { gs, dom, addLog } from '../../core/state.js';
import { renderStatsUI } from './stats-panel.js';

let _pHPDisplay = -1, _eHPDisplay = -1;
const _hpTimers = new WeakMap();

export function resetHPDisplays() { _pHPDisplay = -1; _eHPDisplay = -1; }

export function animateHP(el, fromVal, toVal, prefix = 'HP: ') {
  if (!el) return;
  if (_hpTimers.has(el)) clearInterval(_hpTimers.get(el));
  el.classList.remove('hp-hit', 'hp-heal');
  void el.offsetWidth;
  el.classList.add(toVal < fromVal ? 'hp-hit' : 'hp-heal');
  sd(() => el.classList.remove('hp-hit', 'hp-heal'), 350);
  let current = fromVal;
  const timer = setInterval(() => {
    const remaining = Math.abs(toVal - current);
    const step = Math.max(1, Math.round(remaining * 0.2));
    current += (toVal > current ? 1 : -1) * step;
    if ((toVal > fromVal && current >= toVal) || (toVal < fromVal && current <= toVal)) current = toVal;
    el.innerText = `${prefix}${current}`;
    if (current === toVal) { clearInterval(timer); _hpTimers.delete(el); }
  }, 16);
  _hpTimers.set(el, timer);
}

export function updateHeroHP() {
  if (!dom.playerHeroText) return;
  if (gs.playerHP !== _pHPDisplay) { animateHP(dom.playerHeroText, _pHPDisplay, gs.playerHP); _pHPDisplay = gs.playerHP; }
  if (gs.enemyHP  !== _eHPDisplay) { animateHP(dom.enemyHeroText,  _eHPDisplay, gs.enemyHP);  _eHPDisplay = gs.enemyHP; }

  const pOut = !gs.playerDeck.length && !gs.hand.length && gs.playerBoard.every(c => !c);
  const eOut = !gs.enemyDeck.length  && !gs.enemyHand.length && gs.enemyBoard.every(c => !c);

  if ((gs.playerHP <= 0 || pOut) && !gs.isGameOver) {
    gs.isGameOver = true;
    const r = pOut ? 'ไพ่หมด!' : 'HP หมด!';
    addLog(`💀 <span class='log-player'>พีช</span> แพ้ (${r})`);
    setTimeout(() => { alert(`แพ้: ${r}`); renderStatsUI(); dom.statsContainer.style.display = 'flex'; }, 500);
  } else if ((gs.enemyHP <= 0 || eOut) && !gs.isGameOver) {
    gs.isGameOver = true;
    const r = eOut ? 'ไพ่หมด!' : 'HP หมด!';
    addLog(`🎉 <span class='log-player'>พีช</span> ชนะ (${r})`);
    setTimeout(() => { alert(`ชนะ: ${r}`); renderStatsUI(); dom.statsContainer.style.display = 'flex'; }, 500);
  }
}
