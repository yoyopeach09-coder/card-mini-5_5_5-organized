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
- `styles/style.css` imports the base UI and VFX CSS layers.
- `src/vfx/vfx.js` re-exports the VFX helpers.
- `src/ui/ui.js` re-exports the UI renderers and panels.
- Game logic uses the event bus instead of importing UI or VFX modules directly.

