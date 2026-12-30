# Ragged Crown

A side-view pixel-art escape-room adventure for the browser. Design: [docs/GDD.md](docs/GDD.md).

    npm install
    npm run dev      # play at http://localhost:5173 (add ?level=3 to start somewhere, or ?king for the last fight)
    npm run art      # rebuild every sprite sheet (Python with numpy, scipy and Pillow)
    npm test         # puzzle rules and movement
    npm run build    # type-check, tests and production build

Every push to `master` is built and put on GitHub Pages by `.github/workflows/pages.yml`.

To check a whole level, open the browser console on the dev server and run `await playthrough(2)`, with any place: 1 to 8 are the main rooms, 11 to 19 the passages between them. `playthrough(9)` is the throne again with the other ending, and 21 and 22 are the two last scenes.
It finishes the place with real key presses in a few seconds and reports where it got stuck, if it did, along with anyone or anything that ended up inside a wall.
`await checkSaves()` loads saves from all over every level and checks the hero lands somewhere sensible.
`checkMenus()` lists any menu that doesn't fit the current window size. None of them touch the saved game.

Each main room is two files in `src/levels`: the rules, hints and layout (`gaol.ts`), and the room itself (`GaolScene.ts`).
The passages are in `passages.ts` and `PassageScene.ts`, apart from the fight in `CourtScene.ts` and the Castle Wall in `wall.ts`, `Garrison.ts` and `WallScene.ts`. The Winding is a different maze every time: `maze.ts` lays it out, `winding.ts` furnishes it, `minder.ts` is what's after you, and `WindingScene.ts` puts it on screen. On the dev server, `?maze=317` opens a particular one. `order.ts` says what leads to what.
The two endings finish in `CellScene.ts` and `RoadScene.ts`.
What they share (movement, gear, prompts, saving) is in `Room.ts`. The king's music and the Storm Knight's are written out in `src/core/score.ts`.

Add `?techtest` to the address for the art and performance bench. There, A/D moves, Space attacks, R changes room.
Use `?techtest&room=cell&tier=plate` to try any outfit: rags, jerkin, studded, mail, runed, plate, aegis, dawn.
