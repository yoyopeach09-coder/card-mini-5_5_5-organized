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

## Split pass: `styles/vfx/late-skill-and-patches.css`

This file (313 lines) was a "patches" grab-bag mixing unrelated concerns:
Final Judgement blackhole VFX, card star/wait-time badges, the lightweight
death-dissolve effect, Kael'thuz skill overlays, the Auto Play button/
indicator, and a later stat-color/screen-shake patch. It's now split the
same way as `style.css` itself:

- `styles/vfx/late-skill-and-patches.css` is a facade that `@import`s, in
  this exact order:
  - `late-patches/final-judgement-blackhole.css`
  - `late-patches/card-badges.css`
  - `late-patches/death-dissolve.css`
  - `late-patches/kaelthuz-vfx.css`
  - `late-patches/auto-play-controls.css`
  - `late-patches/stat-color-patches.css`

**Import order matters here more than in the other splits**: `.card-stars`
is defined three separate times across this file (twice in `card-badges.css`,
once more in `stat-color-patches.css`), each one a later patch overriding
the previous one via normal CSS cascade. The split preserves all three
definitions, in the same relative order, across two files — do not
reorder the `@import` list above, and do not merge/dedupe the `.card-stars`
rules, or the final rendered card badge position will change.

Verified by stripping comments/whitespace from the original file and from
the six split files concatenated in `@import` order, then diffing the two
normalized strings — byte-for-byte identical. Also verified every
`@import` in the new facade chain resolves to a file that exists.

## Refactor pass: dead-code removal (P0) + regression harness (P1)

**Context:** ahead of any data-driven skill-engine refactor, two prep passes
were requested: (0) remove architectural landmines, (1) build a safety net
so future engine changes can be verified against real gameplay instead of
by inspection alone.

### P0 — removed dead, diverged duplicate logic in `src/game/turn.js`

`_tickBuffsAndDots()` and `_runPassiveSkills()` were defined in `turn.js` but
never called from anywhere in the module graph. They were an older, in-file
implementation of stealth tick, Hunter's Aura scaling, and Chain of Torment
sealing. Those behaviors already live in the real call path:
`SkillRegistry.runStatusTick()` -> `status-tick.js`, and
`SkillRegistry.runPassiveAura()` -> `passive-aura.js`.

The dead copies had diverged from the live versions, so any future edit could
easily land in the wrong copy and silently do nothing. Removed both functions
and the now-unused `SKILL`, `SKILL_SPEC`, and `addCombatStat` imports they
were the only consumers of. `turn.js` keeps the same call flow for
`checkDeaths`, `shiftBoards`, and `processTurnPhase`.

Verified with `node --check` and with the P1 harness below: seeded full battles
produce identical output before and after the removal.

### P1 — headless deterministic regression harness (`tools/regression.mjs`)

Added a Node-only harness that drives full battles through the real engine
(`buildDeck` -> `startOfBattlePhase` -> `autoPlayCards` + `endTurn` in a loop)
with no `ui/*` or `vfx/*` loaded. It is seeded via `core/rng.js`, so every run
is reproducible.

```bash
node tools/regression.mjs --record
node tools/regression.mjs
```

`tools/regression-baseline.json` is recorded with `--record` and then compared
byte-for-byte on normal runs. That gives us a quick regression signal for
future engine changes.

## Refactor pass: core decides game-over (P2a) + no DOM in core (P2b)

Two more findings from the P0/P1 pass, now fixed.

### P2a — win/lose decision moved from a UI renderer into core

`gs.isGameOver` used to be set only inside `src/ui/panels/hero-hp.js`
(`updateHeroHP()`), a renderer, whenever it happened to run. That is a
gameplay outcome being decided by a render function, which contradicts
"core decides all gameplay outcomes." It also meant `gs.isGameOver` was not
trustworthy from `src/game/**` unless UI had already run.

Added `src/game/match.js` (`checkMatchOver()`): it checks the same two
conditions as before, sets `gs.isGameOver`, writes the log entry, and emits
`EV.GAME_OVER` with `{ winner, reason }`. It is called from the two mutation
points that can actually finish a match: `combat.js` `applyHeroDamage()`
and `turn.js` `checkDeaths()`.

`hero-hp.js` now only animates the numbers; the alert and stats-panel reveal
moved into `vfx-handlers.js` as a pure reaction to `EV.GAME_OVER`.

### P2b — removed direct DOM calls from `src/game/**`

Three core files were touching the DOM directly:

- `turn.js` `checkDeaths()` and `skills/turn-end.js` (`GUILLOTINE`) were
  clearing the dead card slot with `innerHTML = ''` right after `EV.SHATTER`.
  That cleanup now lives in the `EV.SHATTER` subscriber in `vfx-handlers.js`
  immediately after `shatterCard(slotEl)`.
- `skills/turn-start.js` (`TEMPORAL_ACCEL`) was toggling
  `anim-hand-twinkle` directly on the hand-zone element. It now emits
  `EV.HAND_TWINKLE`, and `vfx-handlers.js` toggles the class.

Confirmed with `grep` over `src/game` and with the regression harness still
passing.
