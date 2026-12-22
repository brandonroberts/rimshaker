# Rimshaker

A 3D arcade basketball game that runs in the browser: full-court 3-on-3 with dunks, alley-oops, blocks, steals and a timed shot meter.

Three modes: a quick game, a five-game title run, and a 3-point contest.

## Controls

| Action | Touch | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Move | Left stick | WASD or arrows | Left stick |
| Sprint | Push the stick to the edge | Shift | RT |
| Shoot, or block and rebound on defence | Shoot | Space (hold and release) | X |
| Pass, or switch player on defence | Pass | E or J | A |
| Crossover or spin, or steal on defence | Move | F or K | B |
| Change camera | Pause menu | C | |
| Pause | Pause button | Esc or P | Start |

## Run it locally

There is no build step. Serve the folder and open it:

```sh
npx serve .
```

## How it is put together

Plain scripts on [three.js](https://threejs.org) r160, loaded from a CDN. Players, animation, textures and sound are all generated in code.

| File | What it does |
| --- | --- |
| `js/util.js` | Helpers, court dimensions, teams |
| `js/render.js` | Renderer, floor reflection, bloom, colour grade |
| `js/arena.js` | Floor, stands, crowd, lights, hoops, nets |
| `js/body.js` | Player meshes, painted textures, IK rig |
| `js/moves.js` | Procedural animation poses |
| `js/sim.js` | Rules, ball physics, player actions |
| `js/ai.js` | Computer players |
| `js/fx.js` | Particles, trails, markers, shot meter |
| `js/audio.js` | Synthesised sound |
| `js/ui.js` | Menus, score bug, input |
| `js/main.js` | Boot, camera, replays, frame loop |
