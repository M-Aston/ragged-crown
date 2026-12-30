# Ragged Crown: Game Design Document

*Working title. Version 0.6, one continuous castle with fifteen places and two endings, 26 December 2026.*

**One line:** a side-view pixel-art escape-room adventure where you wake in the lowest cell of a castle wearing rags, and climb out through one unbroken castle until you walk into the throne room in shining armour.

| | |
|---|---|
| Genre | Puzzle platformer / escape room with light combat |
| Platform | Desktop web browser (keyboard and mouse, gamepad). Touch is out of scope for v1 |
| Length | 8 main rooms joined by 9 passages, about 3 to 4 hours on a first run (target, to be playtested) |
| Session | No level screens. You walk from place to place, with an autosave after every solved step |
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

**What happened:** you were the king. Your crown had begun to wear *you*. You walked down through your own castle, left a piece of your armour in each place, built the puzzles to keep yourself out, and chained yourself in the deepest cell. The crown stayed on the throne, and something is still wearing it.

**The rule: show it, don't write it.** The story was rebuilt around things you see, not things you read:

- **He walks down while you walk up.** A gold ghost passes you in most passages, wearing the next thing you'll find. He takes it off, leaves it there and goes on down. You're climbing back through his last night.
- **His child.** A second ghost follows him and gets sent back. Seven small things the child dropped are hidden in the passages. They fill a row at the front of the journal and change the last scene.
- **The castle knows you first.** Every statue of the king has had its face or head broken off. Empty suits go down on one knee as you pass. A black pool shows you wearing the crown.
- **The Long Gallery** (before the throne) tells it in six windows that light as you walk, one note each: finding the crown, ruling well, the crown taking over while the town burns, taking it off, walking down through the castle, the cell.
- **After the king falls,** his ghost gets up from the throne, takes off the crown, sheds each outfit you've worn in turn, and stops exactly where you're standing.

**The choice (the Throne)** can't be made by accident. Putting the crown on means holding E for about three seconds while the room darkens, a shadow grows behind you and the child backs away. Letting go stops it. Breaking it takes three swings of the sword, and if you stand there unsure, the king's ghost shows you how.

| Ending | What you see |
|---|---|
| **Wear it** | The armour goes dark, you walk to the throne and sit, and years pass over the hall. Then the first room again: you, chained to the wall, with row after row of tallies. It has happened many times |
| **Break it** | The empty suits get up as people. You walk out of the gate into sunrise, dropping each outfit until you're back in rags, and the child runs to you. With all seven keepsakes there's one more moment |

Cutscenes can all be skipped. None has more than one short line in it.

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
3. **Finding it.** The new gear is something in the world that you pick up, are given or win. No popup.
4. **The way out.** One set piece that can only be beaten with the new gear.
5. **The passage.** The exit leads straight into a connecting place: quieter, wider, a little practice with what you just got, and a piece of the story.

## 4. Controls

| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move | A / D or arrows | Left stick |
| Jump | Space | A |
| Interact, pick up | E | X |
| Use gear (attack or verb) | Left mouse, aimed by cursor | Right trigger, aimed by right stick |
| Heavy or charged use | Hold left mouse | Hold right trigger |
| Swap gear | 1 to 7 or mouse wheel | Bumpers |
| Send echoes away, let go of the chain early | Right mouse or Q | B |
| Journal | Tab | Back |
| Listen (hint) | Hold H | Hold Y |

The chain never holds you. It comes off by itself when you stop pulling, and slips off anything that won't move.

**Feel targets:** 100 ms coyote time, 120 ms jump buffer, variable jump height, full run speed in under 100 ms, input answered on the next frame.

## 5. Progression

One new verb per main room, and clothes from all over. Clothes and gear are separate now: a tool goes in your hand, and armour is a moment of its own. "FX" is the ceiling for that point in the game, so the finale has somewhere to go.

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

### Where the clothes come from

| Clothes | Where | How |
|---|---|---|
| Rags | The Oubliette | You wake up in them |
| Leather jerkin | The Drains | Dug out of a laundry tub. A rat lives in it |
| Studded leather | The Drowned Cistern | Waiting with the iron boots |
| Chainmail | The Armoury | Handed over by a dead knight on one knee |
| Rune mail | The Sealed Library | It grows out of the gauntlet |
| Storm plate | The Rain Court | Won. The Storm Knight kneels and gives it back |
| Sun plate | The Mirror Keep | Raised out of the light |
| Dawnplate | The Throne | Beside the slab, once you've put your own sword back together |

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

Hints cost nothing. "Hold H" only shows after 50 seconds without progress and 7 seconds of standing still, and goes the moment you touch a key.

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
| 5. The grate | The floor grate unlocks but is too heavy | Hook it and *pull* while walking away | The grate screeches open. Drop into the Drains |

**The decoy:** the door never opens. Its slot can be looked through, and shows the guardroom of level 2 with the lantern on its hook.

**Little reactions:** kick the bucket, spin the skull, scare the rat, blow the straw about. Pulling the skeleton's arm makes it slump into a more comfortable position.

## 8. The rest of the castle

The order is Oubliette, *Drains*, Gaol Row, *Guard Stairs*, *The Winding*, Drowned Cistern, *Well House*, Under-Forge, *Armoury*, Sealed Library, *Rain Court*, Storm Chapel, *High Walk*, *Castle Wall*, Mirror Keep, *Long Gallery*, Throne. The nine in italics are passages. You always leave one place and enter the next wearing and holding the same things.

### The passages (built)

| Passage | What you do | What you see |
|---|---|---|
| **The Drains** | Pull a gate open, find a key and a coat in the laundry, climb out | He leaves his coat in the tub |
| **The Guard Stairs** | Burn webs, swing a ledge down with the chain | He sends the child back |
| **The Winding** | Find the way through a maze that's laid out afresh each time and moves its doors behind you. The scratched arrows lie, the chalk stars don't, and the lantern that shows the stars brings the Minder | Whose handwriting the arrows are in, and who's been leaving stars |
| **The Well House** | Stomp through a slab, burn roots, climb the shaft | The black pool. You're wearing the crown in it |
| **The Armoury** | Smash through walls, take the mail | A knight still kneeling. The suits salute once you have it on |
| **The Rain Court** | Leave an echo on a plate, then fight the Storm Knight | He gives the knight the plate and tells them to let nobody through |
| **The High Walk** | Drop a bridge with lightning, over the burnt town | The last goodbye |
| **The Castle Wall** | Get past archers and footmen, burn the flag that keeps them standing, push the Captain back along the wall, then pull him up | The people inside the armour, going home |
| **The Long Gallery** | Light a crystal with the shield, then just walk | The whole story in six windows |


### Level 2: Gaol Row (built)

1. **The lever.** Throw the chain between the bars and pull it. The gate opens.
2. **The guard.** Pass the table and he sends you back to the cell. He grumbles about supper, so ring the supper bell. He leaves.
3. **The lantern.** Pull it off its hook.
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
3. **The key.** Heat the bar, then hammer its three parts to match the drawing and the keyhole. Hit it in the wrong place and it snaps, and a fresh bar drops onto the anvil, so a mistake costs seconds and can never strand you. The finished key is held up, the lock lights, and the key sits in its own gold pocket beside the gear until it's used.
4. **The boiler.** Smash it to open the last gate, then run right and break two walls ahead of a wall of fire. No text says so: the fire fills the room behind you, rats bolt for the exit, pipes burst just ahead of it and the roar grows as it closes in. If it catches you, you restart by the boiler and broken walls stay broken.

### Level 5: The Sealed Library (built)

1. **The ladder.** Burn the web off its wheels, drag it under the gallery with the chain and climb.
2. **The Echo Gauntlet** is in a glass case. Smash it. The gauntlet records up to six seconds, then an echo repeats them until you send it away. You can have three.
3. **The plate** holds the first door open, but it shuts before you can get there. Leave an echo on it.
4. **The levers.** A book and a painting say moon and crown together. They're too far apart for one person.
5. **The shelves.** Each plate raises a shelf that carries the next plate. Three plates, three echoes.

### Level 6: The Storm Chapel (built)

1. **The lift** goes down while its plate is held and up when it's let go. Record yourself stepping on and off, then ride it.
2. **The Storm Spear** is held by a statue that lightning keeps hitting. Take it between strikes.
3. **The brass balls** open gates when lightning reaches them. For the second, drag a suit of armour into the gap so the bolt can jump.
4. **The hymn.** Ring four bells with lightning in the order on the hymn board.
5. **The steeple.** Climb while lightning strikes where you stand, about a second after a warning. Two more balls open the hatches. A hit knocks you off your ledge.

### Level 7: The Mirror Keep (built)

1. **The mirrors.** Burn the cloth off one, then turn all three so sunlight reaches the crystal. One hangs out of reach and turns with the chain. Only one of the 64 arrangements works.
2. **The Sun Aegis** turns light when you hold it up. Aim a beam at the crystal over the gate.
3. **The second gate** only stays open while its crystal is lit. Leave an echo there holding the shield.
4. **The portrait.** The king has your face, and the note is in your handwriting.
5. **The reflection.** It starts copying you late, then not at all. You stop and it doesn't; you back off and it stays. It goes dark, says you promised to stay down there, and breaks the glass from its side. You've seen all of that before it can hurt you, and its first throw is slow. Send four of its bolts back with the shield. After a defeat the lead-in is about two seconds.

### Level 8: The Throne (built)

Four seals in any order. A tablet by each shows the two pieces of gear it wants.

| Seal | Answer |
|---|---|
| Lantern and hammer | Heat the clasp and hit it twice before it cools |
| Gauntlet and spear | Charge two brass balls at once. Your echo does one |
| Boots and chain | Stomp the pedal, then pull the ring before its shutter drops |
| Lantern and shield | Burn the curtain and turn the sunlight onto the crystal |

**Then the sword.** Behind the four seals is his sword, in two pieces on a slab, and a tablet showing four of the things you're carrying in order. Heat it with the lantern, pull the tip in with the chain, weld it with three blows of the hammer, wake it with the spear. Everything you've carried goes into it, which is why the rest of your gear is gone afterwards, and the Dawnplate comes with it. A second door stays shut until it's done, so you can't reach the king without it.

Then the Hollow King (section 9), and the choice (section 2).

## 9. Combat

Combat is seasoning, about 15% of play. **Enemies are puzzle pieces with legs.** A Rust Knight is also a heavy metal object that conducts, sinks and can be pulled onto a pressure plate.

- Five hearts, generous checkpoints and no lives. A defeat costs under ten seconds.
- Hit feedback, in order: hit-stop (40 to 90 ms), white flash, knockback, particles, shake.
- **The Storm Knight** (the Rain Court) is armoured all over, so the hammer only counts while their spear is stuck in the ground. Jump the thrust and it sticks. They also leap, and call lightning down on marked spots. Four hits. They can't tell an echo from you. While they're guarded, blows ring off a blue ward ("Shielded") and their bar is grey. While the spear is stuck they turn gold, the spear crackles and the bar goes gold ("Vulnerable"). Their entrance: the rain drops away, lightning hits them with one huge iron note, and they get up over two bars of music that run straight into the fight. After a defeat it's one bar.
- **Your reflection** (level 7) waits until your shield is down before it throws. Four returned bolts beat it, and it gets faster each time.
- **Dawnbreaker** is one button. Tap to slash; keep holding from the first press and it charges for the big swing. A charge never costs you a slash first.
- **The Hollow King** (level 8) has six attacks, each with its own pose, its own mark on the floor and its own sound, and the music drops under the warning so you can hear it. He never does the same one twice running. **Charge:** jump it. **Leap:** jump the shockwaves. **Bolts:** knock them back. **Thorns:** spikes in rows, stand in the gaps. Halfway down he loses his temper once, your hearts refill, and two more join in. **Step:** he vanishes and two eyes open behind you. **The giant:** the shadow in the crown swings at a lit strip of floor, and he's open while it does. The giant always stands at the back of the hall, behind the pillars, so it never covers the fight.
- **His entrance** runs about 13 seconds, counted in bars with the music: the doors shut, the fires go out towards the throne, lightning shows who's in the chair, the empty suits kneel to him, he gets up, the shadow in the crown stands behind him, and everything lands on one blow. After a defeat it's about four seconds. Any of it can be skipped.

## 10. Effects and immersion

**Shake uses a trauma model.** Events add trauma from 0 to 1, the shake is trauma squared, and it decays in about half a second. Small hits stay subtle and big ones land hard.

| Event | Trauma | Hit-stop | Extras |
|---|---|---|---|
| Chain snaps taut | 0.25 | none | Dust from the ring |
| Hammer slam | 0.55 | 60 ms | Shockwave ring, debris |
| Lightning | 0.65 | 50 ms | One flash frame, forked arcs. A gate it opens crackles blue for half a second before it lifts |
| Dawnbreaker charged swing | 0.9 | 90 ms | Sunburst, bloom, slow motion, embers that settle on the floor |

**Always alive:** flickering lights, dust in light beams, drips, rats and a breathing idle animation. Props react to being walked past.

**Audio:** quiet ambience most of the time, so that music means something when it comes. Six pieces for six moments: the Storm Knight, the forge blast, the steeple, the reflection, the king, and the king once he's angry. The king's three pieces (his waking, the fight, and the fight once he's angry) and the Storm Knight's two (getting up, and the fight) are written out bar by bar in `src/core/score.ts` for choir, brass, strings and war drums. The knight has an anvil where the king has a choir. The king's fight is low, slow and minor, with no tune you could whistle and space between the blows, and it sits quieter than the knight's so his attacks can be heard over it. One six-note tune runs through all of it: slow in the gallery, note by note as the king's ghost sheds his armour, and warm on the road home. Room reverb changes by level. Every interactive material has its own sound.

## 11. HUD

The rule is **quiet until needed**.

- **Top left:** hearts, once there is something to lose them to.
- **In the world:** the prompt is the key and nothing else, floating over the thing it works on. "E", never "E: Press the crown". If a prompt needs a sentence, the object needs clearer art.
- **No boxes.** Speech is a few outlined words over whoever said it. Notes are torn paper, the journal is an open book, and menus are plain lettering.
- **Plain words.** Say it the way a person would, in as few words as possible. The hero says "Ow. My head." If a line only describes what's on screen, cut it.
- **Bottom right:** round gear medallions, with the one in hand in gold.
- **Bottom left:** what the thing in hand does, in two or three small words a line: "Swing", "Throw chain". Only what would work right now, so "Q Dismiss echo" is there only while there's an echo.
- **Top right:** the journal icon, with a gold dot when there's something in it you haven't read.
- **The journal** is one book for the whole castle and is kept in the save. The front has a map that draws itself as you climb, everything you've worn, and what the child dropped. After that there's a spread for each place: a sketch and a line or two in your own words. It opens where you are, and A and D turn the page.
- Text is drawn at screen resolution with a dark outline, so it stays readable over any effect. The HUD does not shake.

## 12. Art direction

- **Base resolution:** 480 x 270, scaled to fill the window. At sizes that aren't a whole multiple it's drawn at the next one up and eased down, so pixels stay even. The only bars left are on windows that aren't 16:9.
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

**All eight levels (same machine and day).** Script time for levels 5 to 8: 0.6 to 0.7 ms median, at most 2.0 ms 99th percentile and 38 draw calls, including both fights. This is script time only, so it isn't comparable with the two lines above. Taken by stepping the game by hand; integrated graphics are still untested.

**With the passages (same machine and day).** Whole frames in six of the new scenes, stepped by hand: 0.5 to 1.6 ms on average.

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
  levels/        one data file per main room, one for all the passages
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
| **4. Second half** (built 24 December 2026, waiting on a new-player test) | Levels 5 to 8 and both endings | Playable from start to finish |
| **5. One castle** (built 24 December 2026, waiting on a new-player test) | Seven passages, clothes found in the world, the Storm Knight, the story without words, both endings | Someone new can say who they were and what each ending meant |
| **6. Polish** | Balance, performance pass, accessibility, trailer moments | Every budget met |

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
