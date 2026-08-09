# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JS Tetris. No dependencies, no build step, no package.json, no test suite. Three files: `index.html`, `style.css`, `game.js`.

## Running

Open `index.html` directly in a browser, or serve statically:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
npx serve .
```

There is no lint, build, or test command — verify changes by opening the page and playing.

## Architecture

Everything lives in `game.js` as top-level state and functions (no classes, no modules).

- **Board model**: `board` is a `ROWS × COLS` matrix; each cell is `0` (empty) or a color index `1–7` identifying which piece locked there.
- **Pieces**: `PIECES` defines each of the 7 tetrominoes as a square matrix of color indices. `current` and `next` are `{ type, shape, x, y }`. Rotation (`rotateCW`) transposes + reverses rows; `tryRotate` applies it with wall-kick offsets `[0, -1, 1, -2, 2]`, tried in order, keeping the first that doesn't collide.
- **Collision** (`collide`): the single source of truth for whether a shape can occupy a position — checks board bounds and existing locked cells. All movement (arrow keys, rotation, soft/hard drop, ghost projection) routes through it.
- **Game loop** (`loop`): driven by `requestAnimationFrame`, accumulates elapsed time in `dropAccum` and advances the piece one row (or locks it via `lockPiece`) once `dropAccum >= dropInterval`.
- **Locking a piece**: `lockPiece` → `merge` (writes shape into `board`) → `clearLines` (scans bottom-up, splices full rows, unshifts empty ones, updates score/level/`dropInterval`) → `spawn` (promotes `next` to `current`, generates a new `next`, calls `endGame` if the new piece immediately collides).
- **Scoring**: `LINE_SCORES = [0, 100, 300, 500, 800]` indexed by lines cleared at once, multiplied by `level`. Hard drop adds 2 points/row dropped; soft drop adds 1 point/row. Level increments every 10 lines; `dropInterval = max(100, 1000 - (level-1) * 90)`.
- **Rendering** (`draw`/`drawNext`/`drawBlock`): canvas 2D, redrawn every frame — no dirty-rect optimization. Ghost piece is the same shape drawn at `ghostY()` (projected landing row) with `globalAlpha = 0.2`.
- **Input**: a single `keydown` listener switches on `e.code`; movement/rotation calls are no-ops when they'd collide, since they check `collide` before mutating state.

### Tunable constants (top of `game.js`)

`COLS`, `ROWS`, `BLOCK` (px per cell), `COLORS`, `LINE_SCORES`, initial `dropInterval`. If `COLS`/`ROWS`/`BLOCK` change, update the `<canvas id="board">` `width`/`height` in `index.html` to match (`COLS×BLOCK` by `ROWS×BLOCK`).
