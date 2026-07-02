// ============================================================
//  tools/rift-anchor-sim.mjs — regression harness for RIFT_ANCHOR →
//  resolveTargetGuard
//
//  Unlike DODGE, RIFT_ANCHOR *is* gated by skipSkills in the current
//  code (`!skipSkills && ...` inside blocksNormalTarget) — the exact
//  opposite of DODGE's behavior. This harness specifically covers all
//  four combinations of (has-other-ally / no-other-ally) x
//  (skipSkills=false / true) so that asymmetry survives the refactor
//  byte-for-byte.
//
//  Usage: node tools/rift-anchor-sim.mjs <seed> > out.log
// ============================================================
import { gs, dom } from '../src/core/state.js';
import { on, EV, clearAllHandlers } from '../src/core/events.js';
import { rng } from '../src/core/rng.js';
import { cfg, SKILL } from '../src/core/config.js';
import { executeAttack } from '../src/game/combat.js';
import { renderLogParts } from '../src/ui/renderers/log-renderer.js';

const seed = Number(process.argv[2] || 12345);
const TRIALS = 200;

cfg.gameSpeed = 1_000_000;

dom.playerBoardSlots = new Array(7).fill({ tag: 'playerSlot' });
dom.enemyBoardSlots  = new Array(7).fill({ tag: 'enemySlot' });
dom.playerHeroEl     = { tag: 'playerHero' };
dom.enemyHeroEl      = { tag: 'enemyHero' };

function freshCard(overrides) {
  return {
    uid: overrides.uid,
    name: overrides.name,
    hp: overrides.hp,
    maxHP: overrides.hp,
    atk: overrides.atk,
    baseATK: overrides.atk,
    waitTime: 0,
    skills: overrides.skills || [],
    ...overrides,
  };
}

const lines = [];
function record(s) { lines.push(s); }
on(EV.LOG_ADD, ({ parts }) => record(`LOG   ${renderLogParts(parts)}`));
on(EV.FLOAT, ({ msg }) => record(`FLOAT ${msg}`));

async function runScenario(label, { withAlly, skipSkills }) {
  for (let i = 0; i < TRIALS; i++) {
    gs.playerBoard = new Array(7).fill(null);
    gs.enemyBoard = new Array(7).fill(null);

    const attacker = freshCard({ uid: `atk-${label}-${i}`, name: 'Attacker', hp: 500, atk: 100 });
    const defender = freshCard({ uid: `def-${label}-${i}`, name: 'Defender', hp: 500, atk: 50, skills: [{ id: SKILL.RIFT_ANCHOR }] });

    gs.playerBoard[0] = attacker;
    gs.enemyBoard[0] = defender;
    if (withAlly) {
      gs.enemyBoard[1] = freshCard({ uid: `ally-${label}-${i}`, name: 'Ally', hp: 100, atk: 10 });
    }

    record(`--- ${label} trial ${i} (withAlly=${withAlly}, skipSkills=${skipSkills}) ---`);
    await executeAttack(attacker, defender, 0, true, skipSkills);
    record(`defender.hp=${defender.hp}`);
  }
}

async function run() {
  rng.setSeed(seed);
  // Order matters for the diff: keep it fixed across before/after runs.
  await runScenario('guarded', { withAlly: true, skipSkills: false });
  await runScenario('no-ally', { withAlly: false, skipSkills: false });
  await runScenario('sealed-bypass', { withAlly: true, skipSkills: true });
  await runScenario('sealed-no-ally', { withAlly: false, skipSkills: true });
}

run().then(() => {
  console.log(lines.join('\n'));
  clearAllHandlers();
});
