import { SKILL } from '../../core/config.js';
import { rng } from '../../core/rng.js';

export const EVASION_TABLE = {
  [SKILL.DODGE]: () => rng.chance(50),
};
