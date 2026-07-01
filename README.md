# card-mini-5_5_5-organized

Organized version of the Card Mini project.

## Project Layout

```text
index.html
styles/
  style.css
src/
  main.js
  core/
    config.js
    state.js
    events.js
  data/
    cards.js
    deck.js
  game/
    ai.js
    auto-play.js
    combat.js
    game-actions.js
    skills.js
    turn.js
    turn-control.js
  ui/
    ui.js
  vfx/
    vfx.js
    vfx-handlers.js
```

## Notes

- Presentation files are split behind stable facade files so old imports keep working.
- `styles/style.css` is a facade that imports:
  - `styles/base/base-layout.css`
  - `styles/vfx/core-battle-vfx.css`
  - `styles/ui/controls-stats-status.css`
  - `styles/vfx/combat-attack-vfx.css`
  - `styles/vfx/skill-vfx.css`
  - `styles/vfx/late-skill-and-patches.css`
- `src/vfx/vfx.js` is a facade that re-exports:
  - `dom-utils.js`
  - `float-engine.js`
  - `effects/death-effects.js`
  - `effects/aoe-effects.js`
  - `effects/skill-effects.js`
- `src/ui/ui.js` is a facade that re-exports:
  - `renderers/card-view.js`
  - `renderers/board-renderer.js`
  - `renderers/hand-renderer.js`
  - `panels/hero-hp.js`
  - `panels/stats-panel.js`
  - `panels/misc-panels.js`
  - `modals/detail-modal.js`

Facade files keep the old import paths working while the actual code is easier to maintain.

## Architecture

`src/game/*` no longer imports `src/ui/*` or `src/vfx/*` directly. Those
dependencies are handled by `core/events.js` and `src/vfx/vfx-handlers.js`
instead, with `main.js` acting as the composition root.

That same one-way rule now applies to the card detail modal:

- `src/ui/modals/detail-modal.js` no longer imports `game/game-actions.js`.
- `detail-modal.js` exports `injectPlayCardFromHand(fn)` and calls the injected
  function internally when the player presses Play.
- `src/main.js` imports the real `playCardFromHand()` from
  `game/game-actions.js` and wires it into the UI once during boot.
- `src/ui/ui.js` re-exports the injector so the boot sequence stays simple.

That keeps both layers decoupled. Only `main.js` sees both `ui/*` and `game/*`.

## Split pass: `src/game/skills.js`

`skills.js` (728 lines, 207 skill-hook functions across 11 tables) was the
one large file left over from the original split pass. It's now split the
same way as `vfx.js` / `ui.js`:

- `src/game/skills.js` is a facade that re-exports:
  - `SkillRegistry` from `skills/registry.js`
  - `DEATH_TABLE` from `skills/death.js`
  - `injectApplyDamage`, `injectCheckDeaths` from `skills/deps.js`
- `src/game/skills/` holds one file per hook-table:
  - `armor.js` (`ARMOR_TABLE`), `on-damage-taken.js` (`ON_DAMAGE_TAKEN_TABLE`),
    `on-ally-death.js` (`ON_ALLY_DEATH_TABLE`), `pre-attack.js`
    (`PRE_ATTACK_TABLE`), `pre-swing.js` (`PRE_SWING_TABLE`),
    `attacker-hit.js` (`ATTACKER_HIT_TABLE`), `defender-hit.js`
    (`DEFENDER_HIT_TABLE`), `post-attack.js` (`POST_ATTACK_TABLE`),
    `turn-start.js` (`TURN_START_TABLE`), `turn-end.js` (`TURN_END_TABLE`),
    `death.js` (`DEATH_TABLE`)
  - `deps.js` holds the `_deps` dependency-injection registry
    (`injectApplyDamage` / `injectCheckDeaths`) shared by every table that
    needs `applyDamage` / `applyHeroDamage` / `checkDeaths` without a
    circular import into `combat.js` / `turn.js`
  - `registry.js` composes all the tables above into `SkillRegistry`

`skills/turn-end.js` imports `SkillRegistry` from `skills/registry.js`,
which imports `TURN_END_TABLE` back from `turn-end.js` — a real circular
import, kept intentionally instead of adding another DI layer. It's safe
because both sides only touch the imported binding *inside* a function body
that runs later (when `Abyssal Guillotine` fires and calls
`SkillRegistry.onAnyDeath` / `onEnemyDeath`), never at module-evaluation
time — the same ordering guarantee the original single-file version relied
on when `TURN_END_TABLE` closures referenced `SkillRegistry`, defined later
in that file.

No gameplay behavior changed: same skill keys, same tables, same call
order — verified by diffing every `[SKILL.X]` key between the old file and
the new split, and by resolving the full ES module graph from
`skills.js`/`combat.js`/`turn.js`/`ai.js` end to end.
