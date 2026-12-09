# E2 World 2D

A top-down, Zelda-style version of the E2 island. Separate from the 3D game: its own folder, its own page, nothing in the main world loads it.

- Page: `2d/index.html` (would be served at /e2world/2d/).
- Same island: `map.json` is built from the 3D game's own terrain, trees and railway, and places, cars and the cast sit where they do in the main world.
- Cast art: `cast.webp`, cut from Dave's character sheet (10 characters, 4 poses each). Walking is animated in code.
- Everything else (terrain, trees, buildings, cars, boats, rooms) is drawn in code in `art.js`. Layout lives in `world.js`, the game in `game.js`.
- Farm animal sprites (chicken, cow, pig, sheep in `animals.webp`) are from the Cute Fantasy RPG pack by Kenmi (free version, non-commercial license, credit requested): https://kenmi-art.itch.io/cute-fantasy-rpg
- Music is the main game's theme (`../findyourisland.mp3`). Progress saves in the browser (`e2world2d`).
- No build step, no backend, no multiplayer yet.

Status: experiment on branch `e2-2d`. Not merged to main, not linked from the 3D game.
