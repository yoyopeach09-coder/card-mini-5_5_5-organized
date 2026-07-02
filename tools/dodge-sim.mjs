import { gs, dom } from '../src/core/state.js';
import { on, EV, clearAllHandlers } from '../src/core/events.js';
import { rng } from '../src/core/rng.js';
import { cfg, SKILL } from '../src/core/config.js';
import { executeAttack } from '../src/game/combat.js';
import { renderLogParts } from '../src/ui/renderers/log-renderer.js';

const seed = Number(process.argv[2] || 12345);
const TRIALS = 500;

cfg.gameSpeed = 1_000_000;

dom.playerBoardSlots = new Array(7).fill({ tag: 'playerSlot' });
dom.enemyBoardSlots = new Array(7).fill({ tag: 'enemySlot' });
dom.playerHeroEl = { tag: 'playerHero' };
dom.enemyHeroEl = { tag: 'enemyHero' };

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
function record(s) {
  lines.push(s);
}

on(EV.LOG_ADD, ({ parts }) => record(`LOG  ${renderLogParts(parts)}`));
on(EV.FLOAT, ({ msg }) => record(`FLOAT ${msg}`));

async function run() {
  rng.setSeed(seed);

  for (let i = 0; i < TRIALS; i++) {
    gs.playerBoard = new Array(7).fill(null);
    gs.enemyBoard = new Array(7).fill(null);

    const attacker = freshCard({ uid: `atk-${i}`, name: 'Attacker', hp: 500, atk: 100 });
    const defender = freshCard({ uid: `def-${i}`, name: 'Defender', hp: 500, atk: 50, skills: [{ id: SKILL.DODGE }] });

    gs.playerBoard[0] = attacker;
    gs.enemyBoard[0] = defender;

    record(`--- trial ${i} (skipSkills=false) ---`);
    await executeAttack(attacker, defender, 0, true, false);
    record(`defender.hp=${defender.hp}`);
  }

  for (let i = 0; i < TRIALS; i++) {
    gs.playerBoard = new Array(7).fill(null);
    gs.enemyBoard = new Array(7).fill(null);

    const attacker = freshCard({ uid: `atk-sealed-${i}`, name: 'SealedAttacker', hp: 500, atk: 100 });
    const defender = freshCard({ uid: `def-sealed-${i}`, name: 'Defender', hp: 500, atk: 50, skills: [{ id: SKILL.DODGE }] });

    gs.playerBoard[0] = attacker;
    gs.enemyBoard[0] = defender;

    record(`--- trial ${i} (skipSkills=true) ---`);
    await executeAttack(attacker, defender, 0, true, true);
    record(`defender.hp=${defender.hp}`);
  }
}

run().then(() => {
  console.log(lines.join('\n'));
  clearAllHandlers();
});
