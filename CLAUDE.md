# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A single-level, Mario-style browser platformer built with Phaser 4 (Arcade Physics), TypeScript and Vite. There are no asset files: all art is drawn and all audio is synthesized in code at runtime.

## Commands

- `npm run dev`: Vite dev server. In dev, the Phaser game is exposed as `window.game`, so state can be inspected or changed from the browser console, e.g. `game.scene.getScene('game').hasFire = true`.
- `npm run typecheck`: `tsc --noEmit`. Vite does not typecheck, so the dev server will run code with type errors.
- `npm run build`: typecheck, then bundle to `dist/`. The chunk size warning is expected (it's Phaser).
- `npm run preview`: serve the built bundle.

There is no test suite or linter. Check gameplay changes by playing in the browser.

## Architecture

`src/main.ts` configures the game (800px wide, height taken from the level, gravity 1500) with one scene. `src/GameScene.ts` holds all gameplay; the other modules support it:

- `level1.ts`: the `Level` format, the level data, `TILE` (32px) and `buildTiles`, which expands a level into a tile index grid.
- `textures.ts`: draws every texture with Graphics.
- `sounds.ts`: the `SOUNDS` effect table, `playSound`, and the lower-level `playNote`.
- `music.ts`: the looping tune, scheduled slightly ahead on the audio clock using `playNote`.
- `transformation.ts`: the fire flower cutscene. Purely visual; gameplay changes happen in its callbacks.

### Scene state and lifecycle

`GameScene.state` is `playing | transforming | dead | gameover | won`. `update()` always moves enemies and fireballs, but player control and the pit/flag checks only run while `playing`. Overlap callbacks and input handlers check `state` themselves, so new ones must too.

Losing a life restarts the whole scene through `restart()`, which carries over only `lives` and the held movement keys. Phaser reuses the scene instance, so class field initializers don't run again: **any new per-run field must be reset in `init()`**.

During the transformation, physics is paused but scene tweens, timers and `update()` keep running.

### Level data

- Everything is in tile coordinates, row 0 at the top. `groundRow` is the top row of ground.
- Enemies are given by column only and always spawn at ground level, so don't place them over pits or inside stairs. They stay still until about to scroll on screen, and turn around at walls and ledges.
- With current tuning, a full jump rises about 4 tiles and covers under 6 tiles horizontally on level ground. Keep that in mind when placing platforms and pits, or when changing `JUMP_SPEED`, `RUN_SPEED` or gravity.
- `GameScene` uses the level through `import { level1 as level }`, and `main.ts` uses `level1.height`. There is no level selection yet.

### Things that must stay in sync

- The order of tiles drawn in the `tiles` texture and the `TILE_*` constants in `level1.ts`.
- `CHARGE_MS` in `transformation.ts` (900ms) and the burst at 0.9s in the `power` sound.
- `MELODY` and `BASS` in `music.ts` need the same number of steps. The parser accepts only natural notes with one-digit octaves (`A4`) and `.` for rests, not sharps or flats.
- Depth layers: player 1, HUD 10, transformation 14-17, end messages 20-21.

### Audio

Connect new audio to the Phaser sound manager's `destination`, not `context.destination`, so that mute (M) works. Both audio modules do nothing if Web Audio is unavailable. Pitches and volumes must be above 0 because `playNote` uses exponential ramps.

## Conventions

- Import Phaser as `import * as Phaser from 'phaser'`.
- Tuning values are named constants at the top of each file: speeds in px/s and gameplay times in ms, but audio times in seconds.
- `noUnusedLocals` and `noUnusedParameters` are on, so unused code fails the build. Prefix intentionally unused parameters with `_`.
- Use the `bodyOf(sprite)` helper in `GameScene.ts` to get a typed Arcade body.
- Comments are short and explain why, or give units.

## Controls

Move: arrows or A/D. Jump: Up, W or Space (hold to go higher). Shoot with fire power: F or X. Mute: M. Restart after winning or game over: Enter.
