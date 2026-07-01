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
