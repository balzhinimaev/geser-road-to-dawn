# Гэсэр — Дорога к рассвету

A buildless pixel-art browser platformer inspired by the Buryat epic. Chapter one, **Лес падающих деревьев**, combines precise traversal, linked puzzles and three lost travelers to rescue. Erdem, Nara, the storyline, mechanisms and artwork are original adaptation choices. The journey opens in map mode. The atlas and journal use the same objectives, with a quiet HUD and warm lighting during play.

## Run and progress

Serve `dist/` over HTTP. No dependency installation or build is required.

Browser progress uses `geser-dawn-save-v1` with **save format version 4**, accepting versions 1 through 3. It preserves partial rune states, completed mechanisms, crate positions and player progress. Older saves beyond newly introduced gates migrate to keep the route accessible.

If a moved crate occupies the checkpoint, recovery selects a nearby supported position for the player while preserving the crate and solved mechanisms.

## Controls

| Action | Keyboard |
| --- | --- |
| Open or close the map | M |
| Choose a location | Arrow keys, number keys 1–8 or tap |
| Move | A / D or Left / Right |
| Variable-height jump; second jump | Space / W / Up; hold for height |
| Catch an edge | Automatic while falling near a highlighted ledge |
| Climb from hanging | Space; inward movement is assisted until the lip clears |
| Let go / descend through a thin platform | S / Down |
| Sword | J or left mouse button on canvas |
| Bow; strike the bridge bell | K; hold to repeat |
| Dash | Shift / L; one per flight, restored by footing or a successful grip |
| Grapple | E; the selected reachable ring is highlighted |
| Talk, rescue, read a sign, activate a mechanism | F |
| Grab / release a nearby crate | F; move while holding it to reposition it |
| Journal, current objective and optional hints | H; opening it pauses the simulation |
| Retry the current checkpoint | R |
| Pause / close the current help panel | Esc / P |

Jump, dash and grapple release a held crate; F prioritizes release even beside another object. An accessible crate also takes priority over a nearby sign when grabbing it; NPCs and mechanisms retain their normal priority. Touch controls appear on coarse-pointer devices or through the pause menu. Interaction and drop buttons appear contextually; every hit area is at least 44 px. Portrait keeps a full-width 16:9 scene with controls in the surrounding space.

## Quiet interface and warm light

The live HUD contains health, embers, rescued travelers, journal and pause. Active mechanisms use a compact countdown. Sound and full controls stay in menus; a small F badge follows the nearby interactive object.

Signs open the journal on request. Its objective and local observations are readable while paused; explicit assistance requires **Показать подсказку**. Zones, checkpoints and unsolved rune turns stay quiet. Short notices mark major events such as rescues and completed mechanisms.

Sharp 480×270 pixel geometry is composited with smooth light on a separate 960×540 surface. Cached radial textures create warm fire, lantern and player halos, with ground reflections and retained green-blue forest tones.

## Chapter and challenges

The continuous 9,360-unit forest contains 42 terrain platforms, including six moving platforms and nine collapsing ledges. Thirteen camp checkpoints keep retries local. Six ordinary enemies occupy stable ground or flying patrols. Three diary pages reward harder routes.

- **Fallen cedars and ravine:** narrow lips, moving ferries, collapsing boards and a hook-assisted rise require planning the landing as well as the jump. Grips restore the airborne dash.
- **Linked cedar seal:** each dial advances its own symbol and its neighbor's symbol. Match the three-symbol pattern above the gate. Intermediate states persist, and further turns can reverse every action.
- **Counterweight bridge:** a nine-second winch raises the first and middle spans. An arrow striking the bronze bell switches the raised end to the final span while the middle remains available. The far-bank stop permanently secures all three spans.
- **Weight and grate:** a player or crate can press the plate, but the distant passage requires leaving weight behind. The matching weight marks on the crate, bronze plate and grate identify this mechanism. When the crate holds the plate, its mark and the plate rim glow gold; player-only pressure depresses the plate with a muted green color. Push the crate or use F to pull it into position, cross the timed fire vents and reach the far stop to secure the grate.
- **Final ascent:** moving lifts and narrow collapsing boards lead to Orgoli's arena. The first two travelers must be rescued before entry. The separate arena gate shows two human figures and the rescue count, distinguishing it from the weight-operated grate.
- **Orgoli:** F arms a nearby trap for 4.8 seconds. Bait a charge into it, move clear and attack during the stun. Successful traps alternate between sides, and each stun permits at most six damage. At half health or less, faster charges and alternating feints require watching his final facing direction. Elevated perches collapse.

Defeat Orgoli, rescue the third traveler and reach the pass. Falls and hazards cost one heart and return to the checkpoint; R retries with restored health. Camps save and heal. Saved puzzle states survive retries. Results record travelers, embers, play time and retries/falls.

## Story progression

Use the story gates in addition to the existing mechanism checks. Nara and the cliff edge open stage 2. The master and the seal open stage 3. Signal fires require an interaction on the island and later on the last cliff. At the bridge, the latch and second rescue are both required. At the grate, use the far latch. The tiger unlocks the pass on defeat. Only completing the last rescue and reaching the exit ends the chapter.

Node 24 runs the test suite with `node --test tests/*.mjs`. No dependencies are required. The journey tests use selected gameplay positions. They cover progression, not continuous traversal of every platform.

## Source

- `dist/game.js`: exported `Game`, fixed 1/120-second simulation, input, traversal, combat, mechanisms, save migration and UI state.
- `dist/world.js`: authored geometry, actor placement, linked puzzle definitions, hazard timing and journal text; each `createWorld()` call returns fresh data.
- `dist/renderer.js`: pixel drawing, cached scene assets, smooth full-resolution illumination and visible mechanism states.
- `dist/index.html`, `dist/style.css`: Russian UI, responsive controls, optional journal and menus.
- `dist/assets/`: original generated game artwork.
- `CONTRACT.md`: current runtime, rendering, UI and persistence contracts.

## Previously completed verification

The checks below describe verification performed during development. Temporary QA scripts and targeted browser entry pages are not included in this source export.

Route simulations use production **`Game.update()`**, actual input, collisions and hazard timing, with audio/DOM rendering stubbed. They cover the phased bridge, arrow/bell, far-bank stop, crate/plate, both vents and far grate stop. Bridge and weight routes finish at full health with no falls; permanent stops survive save/load. A 20-second no-input simulation at the crate approach checkpoint also retains full health and position.

The independent ten-check core suite passes: linked runes and partial saves, legacy migration, pressure release, crate handling/F priority, jump release, quiet notifications, journal pause/return/hints, boss feint progression and reset isolation. Static checks cover all 27 dial states and mechanism references.

A focused gate audit adds fourteen passing scenarios, including right-side grabbing beside the sign, player-only versus crate pressure, recovery when a crate covers the checkpoint, and a complete crossing at six initial fire phases. Browser input also completed the route from the original crate to the far stop with full health and no falls; reloading retained the stop. The separate arena gate was checked with zero rescued travelers and correctly blocked passage while displaying 0/2.

Browser inspection has verified the unobstructed playfield, soft lighting, H journal and its opt-in hints, a complete linked-seal solution using keyboard input, an arrow switching the bridge, and pushing/pulling/releasing the crate. A 390×844 embedded viewport checked the portrait layout and touch-control placement. Targeted scene starting positions were used for this QA and removed before publication; optional routes and physical phones have not been exhaustively checked.

Only chapter one is implemented. Later chapters from the story design are not present in this release.
