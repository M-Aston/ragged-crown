# Ragged Crown: Game Design Document

*Working title. Version 0.1, pre-production, 24 December 2026.*

**One line:** a side-view pixel-art escape-room adventure where you wake in the lowest cell of a castle wearing rags, and climb out one puzzle room at a time until you walk into the throne room in shining armour.

| | |
|---|---|
| Genre | Puzzle platformer / escape room with light combat |
| Platform | Desktop web browser (keyboard and mouse, gamepad). Touch is out of scope for v1 |
| Length | 8 levels, about 2.5 to 3.5 hours on a first run (target, to be playtested) |
| Session | One level is 15 to 25 minutes, with an autosave after every solved puzzle |
| Tone | Rustic medieval that turns into high fantasy as you climb. Dry humour, never grim |
| Tech | Phaser 4.3, TypeScript, Vite |

---

## 1. Pillars

Every feature has to serve at least one of these. If it serves none, cut it.

1. **Gear is a verb.** Every reward is something you *do*, not a stat. The chain pulls, the hammer smashes, the spear conducts. Each one opens new puzzles and is also your weapon.
2. **You can see how far you've come.** Rags to radiant plate, on the sprite, in every frame. The effects grow with it: level 1 has dust, level 8 has sunbursts.
3. **The room is the puzzle.** Clues live in the world: scratches, drips, shadows, sounds. No abstract minigame popups.
4. **Everything answers back.** Poke anything and it reacts. Buckets clank, chains rattle, rats scatter, torches gutter as you run past.

## 2. Story

You wake chained in the oubliette under Castle Vorn, with no memory and a tally of days on the wall in **your own handwriting**.

On the way up you find pieces of a magnificent suit of armour hidden in absurdly well-guarded places. It always fits.

**The twist (level 7):** you were the king. Your crown had begun to wear *you*. You broke the armour into pieces, built the puzzles to keep yourself out, and locked yourself in the deepest cell. Your body went to prison. The crown stayed on the throne, and something is still wearing it.

**The ending (level 8)** is a choice the player makes with a verb, not a menu: put the crown on, or use the hammer from level 4.

The story is told through the environment and short inscriptions. No cutscene runs longer than 15 seconds and all can be skipped.

## 3. Core loop

```
 Look around  ->  Try things  ->  Work out the rule  ->  Solve
      ^                                                   |
      |                                                   v
 New room asks more  <-  Practise the verb safely  <-  Claim new gear
```

Each level follows the same four beats:

1. **Locked in.** Arrive with no way out. The exit is visible from the start.
2. **Three to five linked puzzles.** They reuse old verbs in new ways.
3. **The claim.** The new gear arrives with a full-screen moment, and the sprite changes for good.
4. **The way out.** One set piece that can only be beaten with the new gear.

## 4. Controls

| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move | A / D or arrows | Left stick |
| Jump | Space | A |
| Interact, pick up | E | X |
| Use gear (attack or verb) | Left mouse, aimed by cursor | Right trigger, aimed by right stick |
| Heavy or charged use | Hold left mouse | Hold right trigger |
| Swap gear | 1 to 7 or mouse wheel | Bumpers |
| Journal | Tab | Back |
| Listen (hint) | Hold H | Hold Y |

**Feel targets:** 100 ms coyote time, 120 ms jump buffer, variable jump height, full run speed in under 100 ms, input answered on the next frame.

## 5. Progression

One new look, one new verb and one effects step per level. "FX" is the ceiling for that point in the game, so the finale has somewhere to go.

| # | Level | You leave wearing | New gear and verb | Attack | FX |
|---|---|---|---|---|---|
| 1 | **The Oubliette** | Rags | **Broken Shackle**: *pull* | Chain whip | Dust, sparks |
| 2 | **Gaol Row** | Leather jerkin, boots | **Warden's Lantern**: *reveal* and *ignite* | Fire splash | Embers, warm light |
| 3 | **The Drowned Cistern** | Studded leather, iron boots | **Anchor Boots**: *sink* and *stomp* | Ground slam | Ripples, small shake |
| 4 | **The Under-Forge** | Chainmail, tabard | **Ember Hammer**: *smash* and *heat* | Heavy swing | Shockwave, medium shake, hit-stop |
| 5 | **The Sealed Library** | Mail and rune gauntlet | **Echo Gauntlet**: *repeat* (records 6 seconds, a ghost replays it) | Arcane burst | Afterimages, colour split |
| 6 | **The Storm Chapel** | Steel plate | **Storm Spear**: *conduct* | Chain lightning | Forked arcs, screen flash, big shake |
| 7 | **The Mirror Keep** | Plate, helm, cape | **Sun Aegis**: *reflect* | Beam parry | Light beams, bloom |
| 8 | **The Throne** | **Dawnplate** | **Dawnbreaker**: *all of them* | Sunburst greatsword | Everything |

### Why each verb earns its place

- **Pull** moves objects, yanks levers and swings from hooks.
- **Reveal / ignite** shows hidden ink, burns webs and ropes, and lights braziers in sequence.
- **Sink / stomp** lets you walk underwater, hold pressure plates and break weak floors.
- **Smash / heat** breaks walls, reshapes metal keys and boils water into steam lifts.
- **Repeat** lets you cooperate with yourself: the ghost holds the lever while you go through.
- **Conduct** powers old machines and links metal objects into circuits.
- **Reflect** redirects beams and freezes enemies with their own gaze.

Verbs combine. Water conducts, ghosts can carry the lantern, and hot metal can be pulled into shape by the chain. Level 8 is built entirely from combinations.

## 6. Puzzle rules

- **Two clues for every answer.** One visual and one in text or behaviour, so nobody is stuck on a single missed detail.
- **No pixel hunting.** Interactive objects catch the light, and react within 24 px.
- **Teach, test, twist.** Each verb is shown safely, then required, then subverted.
- **No dead ends.** No item can be lost, and a stuck physics object resets from its hook.
- **Wrong answers are entertaining.** They cause a reaction, not a "no" sound.
- **Colour is never the only signal.** Every colour also has a glyph and a sound.

**Hint ladder (hold H to listen).** The character hears a whisper. Each step waits for the player to ask again:

1. Where to look: a pale light swells over the right part of the room (in rooms wider than the screen, the camera drifts there too).
2. What matters: "The drip has been working on that iron for years."
3. What to do: plain instructions.

Hints cost nothing. The end-of-level card simply notes whether they were used.

## 7. Level 1 in full: The Oubliette

**Teaches:** move, jump, interact, observe, pull. **Target time:** 10 to 12 minutes. **Deaths:** impossible.

```
 ################################
 #      [window, shuttered]     #      C  chained start
 #          |            tally  #      S  skeleton cellmate
 #  ring                 marks  #      B  bucket under the drip
 #   |  drip                    #      D  iron door (a decoy)
 #   C   B    S   {4 stones}   D#      G  floor grate (the real exit)
 ##############[G]###############
```

| Step | What the player sees | What they do | What happens |
|---|---|---|---|
| 1. The chain | You can only walk five tiles before the chain snaps taut. The wall ring is weeping rust under a steady drip | Run to the end of the chain three times | Each yank shakes the camera more. The ring tears out. **You keep the chain** |
| 2. The window | A high shutter with a thin blue line of moonlight. A hook on its edge | Throw the chain and *pull* | The shutter swings open and moonlight crosses the room, dust hanging in the beam |
| 3. The tally | Moonlight falls on scratches that were invisible: one to four marks beside a crow, a moon, a key and a crown | Read them. The cellmate's note agrees: *"Crow wakes, moon sets, key turns, crown falls."* | The journal sketches what was seen, without solving it |
| 4. The stones | Four carved wall stones with the same symbols, in the wrong order | Press crow, moon, key, crown | Each sinks with a deep thunk. A wrong order pops them out in a puff of dust and startles a rat |
| 5. The grate | The floor grate unlocks but is too heavy | Hook it and *pull* while walking away | The grate screeches open. Drop into the dark. **Level complete** |

**The decoy:** the door never opens. Its slot can be looked through, and shows the guardroom of level 2 with the lantern on its hook.

**Little reactions:** kick the bucket, spin the skull, scare the rat, blow the straw about. Pulling the skeleton's arm makes it slump into a more comfortable position.

## 8. Levels 2 to 8

### Level 2: Gaol Row (built)

1. **The lever.** Throw the chain between the bars and pull it. The gate opens.
2. **The guard.** Pass the table and he sends you back to the cell. He grumbles about supper, so ring the supper bell. He leaves.
3. **The lantern.** Pull it off its hook. You take his coat as well.
4. **The web.** Burn it.
5. **The lamps.** Lantern light brings out ink on the guards' board: which of four cells should be lit. The sleeping prisoner in cell II is the second clue. The lantern lights a lamp and the chain puts one out.
6. **The bridge.** The guard comes back. Cross, burn the rope post, then pull the bar off the door. If he catches you, you restart at the portcullis.

### Level 3: The Drowned Cistern (built)

One tall room with three water levels. Without the boots you float.

1. **The first valve** is under roots. Burn them. It switches the water between middle and low.
2. **The crate.** With the water up, drag it over the plate with the chain, then drain the room to set it down. The grille opens.
3. **The Anchor Boots.** Hold S to sink, press S in the air to stomp.
4. **The second valve.** A float holds the tunnel gate open at the middle level. Sink, walk through and flood the room.
5. **The well.** Stomp on the cracked cap and ride the water up the shaft.

### Level 4: The Under-Forge (built)

1. **The hammer** is stuck in slag. Light the coals, pump the bellows with the chain, and pull it out while the slag is soft.
2. **The cracked wall.** Smash it.
3. **The key.** Heat the bar, then hammer its three parts to match the drawing and the keyhole. Pulling it with the chain straightens it, so a mistake costs seconds.
4. **The boiler.** Smash it to open the last gate, then run right and break two walls ahead of the blast. If it catches you, you restart by the boiler and broken walls stay broken.

### Levels 5 to 8 in brief

| Level | Centrepiece puzzle | Set-piece exit |
|---|---|---|
| 5 Sealed Library | Shelves that need two people. You are both of them | A duet with three ghosts of yourself |
| 6 Storm Chapel | Route lightning through bells, armour and puddles to play a hymn | Climb the steeple during the strike |
| 7 Mirror Keep | A beam through five rooms whose mirrors face the wrong way | Your reflection stops copying you |
| 8 The Throne | Four sealed doors, each needing two verbs together | The Hollow King, who wears your silhouette |

## 9. Combat

Combat is seasoning, about 15% of play. **Enemies are puzzle pieces with legs.** A Rust Knight is also a heavy metal object that conducts, sinks and can be pulled onto a pressure plate.

- Five hearts, generous checkpoints and no lives. A defeat costs under ten seconds.
- Hit feedback, in order: hit-stop (40 to 90 ms), white flash, knockback, particles, shake.
- **The Hollow King** fights with the verb you used last, so the fight is about choosing what to teach him.

## 10. Effects and immersion

**Shake uses a trauma model.** Events add trauma from 0 to 1, the shake is trauma squared, and it decays in about half a second. Small hits stay subtle and big ones land hard.

| Event | Trauma | Hit-stop | Extras |
|---|---|---|---|
| Chain snaps taut | 0.25 | none | Dust from the ring |
| Hammer slam | 0.55 | 60 ms | Shockwave ring, debris |
| Lightning | 0.65 | 50 ms | One flash frame, forked arcs |
| Dawnbreaker charged swing | 0.9 | 90 ms | Sunburst, bloom, slow motion, embers that settle on the floor |

**Always alive:** flickering lights, dust in light beams, drips, rats and a breathing idle animation. Props react to being walked past.

**Audio:** layered music that adds an instrument with every piece of gear. Room reverb changes by level. Every interactive material has its own sound.

## 11. HUD

The rule is **quiet until needed**.

- **Top left:** hearts, once there is something to lose them to.
- **In the world:** the prompt is the key and nothing else, floating over the thing it works on. "E", never "E: Press the crown". If a prompt needs a sentence, the object needs clearer art.
- **No boxes.** Speech is a few outlined words over whoever said it. Notes are torn paper, the journal is an open book, and menus are plain lettering.
- **Plain words.** Say it the way a person would, in as few words as possible. The hero says "Ow. My head." If a line only describes what's on screen, cut it.
- **Bottom right:** round gear medallions, with the one in hand in gold.
- **Top right:** the journal icon, which glints when a clue has been added.
- Text is drawn at screen resolution with a dark outline, so it stays readable over any effect. The HUD does not shake.

## 12. Art direction

- **Base resolution:** 480 x 270, scaled by whole numbers (4x is 1080p). Every pixel stays square.
- **Scale:** 16 px tiles, hero about 40 px tall. That is roughly two and a half tiles, so the hero reads more clearly than a Terraria character does.
- **Clarity rules:** dark outline on everything you can touch, none on backgrounds. Backgrounds stay in the darkest third of the value range. Key light comes from the top left.
- **Palette:** one shared palette. Cold stone against warm light; gold is reserved for reward and royalty.
- **Lighting:** every sprite and tile has a matching normal map, so torches really do shape the stone.
- **Pipeline:** art is generated by scripts in `tools/art` and written to `public/assets`. The hero is one rig, so a new outfit gets every animation at once. `npm run art` rebuilds everything.

The visual reference is the [Ragged Crown art board](https://claude.ai/artifact/6vr9KKd7PNdSFH9bzQ8QqK).

## 13. Technology

### Framework decision

| Option | For | Against | Verdict |
|---|---|---|---|
| **Phaser 4.3** | Per-pixel lights with normal maps, filters, particles, tilemaps, arcade physics, input, audio and whole-number pixel scaling are all built in | About 410 KB gzipped for the full build | **Chosen** |
| PixiJS 8 | Smaller, very fast renderer | Renderer only. Physics, tilemaps, cameras, audio and scenes would all be ours to build | Good, but slower to a game |
| Three.js | Superb effects | 3D engine, wrong tool for pixel-exact 2D | No |
| Godot or Unity web export | Full editors | Much larger downloads and slower starts | No |

TypeScript catches mistakes in puzzle data early. Vite gives instant reload. The HUD is drawn in a separate Phaser scene, so it is unaffected by shake and post effects.

### Performance budget

Target machine: a laptop with integrated graphics, at 1080p, in Chrome, Edge or Firefox.

| Budget | Limit |
|---|---|
| Frame rate | Steady 60 fps. 99th-percentile frame under 16.7 ms |
| Script time per frame | 4 ms |
| Draw calls | 80 |
| Lights on screen | 10 |
| Live particles | 600, from pre-filled pools |
| First download | 3 MB, playable in under 3 seconds on a 20 Mbit/s connection |
| Texture memory per level | 64 MB |

**First measurement (tech test, 24 December 2026).** The throne room with six moving or flickering lights, bloom, normal maps and the heaviest attack fired continuously: 240 fps (the monitor's limit), 0.7 ms median and 2.0 ms 99th-percentile script time, 25 draw calls. Code is 417 KB gzipped and all the art so far is about 0.75 MB. That was on a desktop Radeon RX 7700 XT, so **the integrated-graphics target is still untested**.

**Level 1 (same machine and day).** Script and GPU time together: 1.5 ms median idle, 1.6 ms median and 3.0 ms 99th percentile with constant sparks, dust and shake. At most 33 draw calls and 8 lights. Taken by stepping the game by hand; integrated graphics are still untested.

**Levels 1 to 4 (same machine and day).** Script and GPU time together: 1.3 to 1.5 ms median and at most 3.1 ms 99th percentile, including the flood and the corridor collapse. Taken by stepping the game by hand.

**How we stay inside it**

- Render at 480 x 270 and scale up. Lighting and filters cost about a sixteenth of what they would at 1080p.
- Atlases per level, loaded during the previous level's exit. Only the current outfit's sheet is kept in memory.
- No allocation in the update loop. Particles, projectiles and debris are pooled.
- Physics at a fixed 60 Hz step, so behaviour is identical on 60 and 144 Hz screens.
- Effects quality steps down by itself if frames run long: bloom first, then particle count, then light count. Never the puzzle-relevant visuals.

### Structure

```
docs/            this document
tools/art/       sprite generator (Python)
public/assets/   generated sheets, normal maps and JSON
src/
  core/          boot, saves, input, quality scaling
  fx/            trauma shake, hit-stop, particles, lightning
  entities/      player, enemies, interactive props
  puzzles/       small reusable state machines
  levels/        one data file per level
  ui/            HUD, journal, menus
```

**Puzzles are data.** A level file lists its objects, their states and "when X then Y" rules. Puzzles can then be tested without drawing anything, and an automated check can prove that every level is solvable.

## 14. Accessibility

- Sliders for shake and flash, both down to zero. The first launch follows the system's reduced-motion setting.
- All controls can be rebound. Every hold has a toggle option.
- Text size options, a high-contrast outline mode, and captions for sounds that carry a clue.
- Combat can be set to "story": enemies stun you instead of hurting you.

## 15. Milestones

| Stage | Contents | Done when |
|---|---|---|
| **0. Pre-production** | This document, art board, art pipeline, tech test | Direction agreed |
| **1. Vertical slice** (built 24 December 2026, waiting on a new-player test) | Level 1 complete, with sound, HUD, saves and hints | A new player escapes without help |
| **2. Verb kit** | All seven verbs in a grey-box test room | Every pair of verbs does something sensible |
| **3. First half** (built 24 December 2026, waiting on a new-player test) | Levels 2 to 4 | Playable from start to forge |
| **4. Second half** | Levels 5 to 8 and both endings | Playable from start to finish |
| **5. Polish** | Balance, performance pass, accessibility, trailer moments | Every budget met |

## 16. Risks

| Risk | Plan |
|---|---|
| Verb combinations create puzzle shortcuts | Allow the fun ones. The solvability check flags any that skip a gear pickup |
| Echo Gauntlet recording drifts out of sync | Record positions and events, not inputs |
| Eight outfits multiplied by many animations | One rig drives all of them. Already working in the pipeline |
| Effects hide the puzzle | Interactive objects always draw above effects |

## 17. Assumptions to confirm

These are my best guesses. Any of them can change cheaply now and expensively later.

1. Side view with platforming, rather than top-down.
2. Puzzles first, with light combat.
3. Desktop browser first, with no touch controls.
4. The amnesiac-king story and the name *Ragged Crown*.
