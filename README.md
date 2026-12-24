# Ragged Crown

A side-view pixel-art escape-room adventure for the browser. Design: [docs/GDD.md](docs/GDD.md).

    npm install
    npm run dev      # play at http://localhost:5173 (add ?level=3 to start on a level)
    npm run art      # rebuild every sprite sheet (Python with numpy, scipy and Pillow)
    npm test         # puzzle rules and movement
    npm run build    # type-check, tests and production build

To check a whole level, open the browser console on the dev server and run `await playthrough(2)`, with any level from 1 to 4.
It finishes the level with real key presses in a few seconds and reports where it got stuck, if it did.
`await checkSaves()` loads saves from all over every level and checks the hero lands somewhere sensible.
`checkMenus()` lists any menu that doesn't fit the current window size. The first two erase the saved game.

Each level is two files in `src/levels`: the rules, hints and layout (`gaol.ts`), and the room itself (`GaolScene.ts`).
What they share (movement, gear, prompts, saving) is in `Room.ts`.

Add `?techtest` to the address for the art and performance bench. There, A/D moves, Space attacks, R changes room.
Use `?techtest&room=cell&tier=plate` to try any outfit: rags, jerkin, studded, mail, runed, plate, aegis, dawn.
