# Geser: Road to Dawn — implementation contract

Current runtime contracts for the quiet UI, soft lighting and linked mechanisms.

## Runtime and coordinates

The application is buildless ES modules: `dist/index.html`, `style.css`, `game.js`, `world.js` and `renderer.js`. There are no external runtime dependencies. All visible UI text is Russian.

- Logical viewport: **960×540**. World: **9360×900**. Simulation step: **1/120 second**.
- Player collision box: **24×43**, with top-left `x,y`. Enemy, platform, gate and crate rectangles also use top-left coordinates. NPCs, checkpoints, signs, switches and decorations normally use bottom-center positions; bells additionally define their hit rectangle through `w,h`.
- Normal target speed is 245 units/s; holding a crate limits it to 135. Jump velocity is −530, gravity 1450 and terminal player fall speed 820. The second jump, variable jump height, automatic falling ledge grip and assisted climb are part of traversal.
- Dash travels at 620 units/s for .17 seconds and is available once per flight until footing or a grip restores it. Grapple selection uses a 330-unit reach and excludes closed gates between the player and anchor.
- Mandatory routes include narrow lips and hook-assisted movement. Falling below `world.height + 35` uses checkpoint recovery.

`game.js` owns simulation and mutable runtime state. `world.js` exports `createWorld()` with fresh authored data. `renderer.js` draws without changing gameplay state. DOM menus and HUD are owned by `index.html`, `style.css` and the Game UI methods.

## Campaign

`Atlas` opens at startup and pauses the simulation. The atlas can preview every stage but its enter handler checks the frontier. Closing the map resumes the previous position. Travel to an unlocked stage calls `Game.start` with that stage's camp and preserves all permanent objectives and collectibles. Boss fights disable travel. New runs require confirmation when progress exists.

`campaign.js` projects eight stages and their goals from the same save data used by the game. A level requires both goals. Previous areas remain accessible. The world enforces the route through Nara, the rescued master and seal, both beacon interactions, the permanent bridge latch and rescued keeper, the permanent grate latch and the original arena conditions.

## World and dynamic state

`createWorld()` returns dimensions/spawn/exit, terrain, actors, collectibles, checkpoints, hooks, signs, zones and story data, plus `puzzles`, `switches`, `gates`, `hazards`, `bossPosts`, `crates`, `plates` and `puzzleNotes`. Entity IDs stay stable and unique; mechanism references must resolve.

Platforms have `{id,x,y,w,h,type,oneWay?,grabbable?,motion?,crumble?,enabledBy?,phaseSwitch?,phase?}`. Motion is `{axis,range,period,phase}`; crumble is `{delay,reset}`. Reset adds `homeX/homeY`, `dx/dy`, `enabled`, `crumbleTimer` and `brokenTimer`. Disabled or broken platforms do not collide. Moving support carries the player. A hanging player has `ledge:{platform,side}`, where −1 is the left edge and +1 the right. `climbTimer/climbDir` assist ascent while retaining solid collision.

Every `resetWorld()` reconstructs runtime collections. Crates gain `kind:'crate'`, `isCrate`, home position, velocity, grounding and `grabbed`; plates gain `weight:null|'player'|'crate'`, `pressed` and `latched`. Weight is derived from the same contact test as pressure, with crates taking priority when both press the plate. `grabbedCrateId` resets. Earlier runtime objects must not leak into a new run.

### Linked mechanisms

| Mechanism | Current behavior |
| --- | --- |
| Cedar seal | `kind:'coupled'`; three integer `states` index `symbols`. Initial `[0,0,2]`, target `[0,1,2]`, affects `[[0,1],[1,2],[2,0]]`. A rune's `index` selects the two entries advanced modulo three. Visible symbols synchronize after every change. Matching the target opens the seal; intermediate states save after each activation. |
| Bridge winch | Nine-second `timer`, `mode:0|1`, optional permanent `latched`. Mode 0 enables the first and middle spans; mode 1 enables the middle and final spans. |
| Bridge bell | `kind:'bell'`, `target` points to the winch. A bow hit toggles mode only while the winch is active and unlatched. A 1.35-second hit cooldown prevents repeated arrows from immediately toggling it back. |
| Bridge stop | `kind:'latch'` targeting the winch. Latching enables all bridge spans and bypasses phase restrictions, including when activated after the temporary timer has expired. |
| Weight and plate | The 44×44 crate can be pushed or grabbed with F and pulled. Player or crate contact presses the plate. A released, supported crate can maintain pressure after the player leaves. |
| Grate stop | A far-side latch permanently latches the plate and keeps `gate-ash` open. Without pressure or a latch the gate closes, except while overlapping the player to avoid crushing them. |

F releases an already held crate before considering another nearby interaction. Otherwise it selects the closest valid NPC, mechanism, sign or crate, with priority over signs for nearby unlit beacons and grabbable crates. Jump, dash, grapple, damage and loss of valid ground contact release a held crate.

Gates use `{x,y,w,h,requires,open}`. `requirementMet()` recognizes solved puzzles, active/latched switches, pressed/latched plates and `rescues:2`. Story gates also check Nara, the two beacon flags, the secured crossing and the grate latch. The simulation adds the two-rescue arena gate. Vents use `{period,on,phase,warn}` with runtime `active/warning`; spikes remain active. `puzzleNotes` use `{id,title,fromX,toX,text,hint}` for contextual journal entries. Signs may reference a note ID.

## Boss contract

The boss has `idle`, `feint`, `windup`, `charge`, `stunned`, `recover` and `defeated` phases. It activates only with at least two rescues after arena entry. Ordinary wall impact does not cause vulnerability.

An armed post lasts 4.8 seconds. A correctly directed charge into it produces a 2.8-second stun with a maximum of six damage. After success, that post is spent until the opposite post succeeds. At half health or less, charges accelerate from 440 to 535 units/s; alternate attack cycles use a .48-second feint, retarget facing and then enter a .68-second windup. The chain must continue into charge and recovery.

## Rendering contract

`Renderer` exports `constructor(canvas,world)`, `resize()` and `render(game,dt)`. It reads Game state. Optional background/tiger assets have procedural fallbacks.

Geometry and sprites render to a **480×270** pixel buffer and upscale to the logical canvas with smoothing disabled. Soft illumination renders to a separate **960×540** surface with smoothing enabled, using cached radial light textures and screen compositing after the scene. Lights follow camera/local transforms and shake. Warm halos and ground reflections preserve readable edges and silhouettes. Rendering caches do not affect physics.

Visual states include linked symbols/target, bridge phases, bell, plate contact, latch, vent warnings and boss feint. Crate-supported pressure has a steady gold plate rim and a bright matching weight mark on the crate; player-only pressure uses a muted pressed state. The bronze plate differs from slotted fire grates. The arena gate uses two human figures and a rescue count. DOM supplies interface text.

## UI contract

Game modes are `map`, `title`, `playing`, `paused`, `dialogue`, `journal`, `dead` and `won`. Non-playing modes stop world simulation. Opening the journal captures its previous mode, closes its explicit hint and clears held input; H or close returns to that mode. Esc closes an open controls panel first, then the journal or pause as appropriate.

| Area | Required IDs / behavior |
| --- | --- |
| Scene/title | `gameShell`, `gameCanvas` at 960×540; `titleScreen`, `startBtn`, `continueBtn`, `controlsBtn`, `soundToggle`. |
| Live HUD | `hud`, `hearts`, `emberCount`, `rescueCount`, `journalBtn`, `pauseBtn`. One compact row; no persistent objective paragraph. |
| Compatibility/status | `objective` and `traversalStatus` remain visually hidden. `challengeStatus` is a compact active bridge/trap countdown and otherwise hidden. |
| Interaction | Dynamic `interactionPrompt` is a small F badge inside `gameShell`. It follows the object using the canvas rectangle relative to the shell, including portrait letterboxing. Its accessible label describes the action. |
| Notifications | `toast` shows only explicit major events: `essential:true`, at most 70 characters and two seconds. Ordinary instructional calls remain silent. `zoneToast`, `zoneTitle`, `zoneSubtitle` remain compatible; current zone changes are quiet. |
| Boss | `bossHud`, `bossBar`: thin centered bar, at most 240 px wide, moved below the main HUD in compact layouts. |
| Journal | `journalScreen`, `closeJournal`, `journalTitle`, `journalObjective`, `journalEntries`, `journalHintBtn`, `journalHint`. Hint is closed on every open and shown only on request. |
| Pause | `pauseScreen`, `resumeBtn`, `restartBtn`, `pauseJournalBtn`, `pauseControlsBtn`, `muteBtn`, `touchToggle`, `menuBtn`. Sound is in the pause panel. |
| Other panels | `dialogue` with `speaker`, `dialogueText`, `dialogueNext`; `deathScreen` with `retryBtn`; `winScreen` with `winStats`, `replayBtn`, `winMenuBtn`; `controlsScreen` with `closeControls`. |

Touch control actions remain `left`, `right`, `down`, `interact`, `hook`, `dash`, `shoot`, `attack`, `jump`. Every hit area is at least 44 px. Coarse pointers show touch controls automatically; `body.touch-enabled` enables them manually. `body.dataset.gameMode` controls visibility, `data-interaction="true"` shows F, and `data-hanging="true"` shows drop. Portrait keeps a full-width 16:9 scene inside a full-height shell; controls occupy surrounding space. Menus can scroll internally. `[hidden]` must enforce `display:none!important`.

Keyboard: A/D or arrows move, Space/W/Up jumps, S/Down releases a grip or drops through one-way support, J attacks, K shoots, Shift/L dashes, E grapples, F interacts, H toggles journal, R retries, Esc/P pauses. Help is available on request; it must not cover the live route automatically.

## Persistence

The storage key stays **`geser-dawn-save-v1`**. The writer emits **version 4**. The reader accepts versions 1 through 4.

Version 4 adds `trail` to the version 3 fields. The trail records the conversation with Nara, grounded milestones, the island and cliff beacons, the first trap, the ending and the furthest reachable camp. Legacy saves retain access to their known stages. The map counts the 30 collectible ember IDs separately from the combat bonus.

The save stores checkpoint, embers, rescued/collected/killed IDs, boss defeat, time, failures, solved/latched IDs, `puzzleStates`, `plateLatches` and crate positions. Load validates rune arrays and crate coordinates; solved seals restore target symbols. Temporary bridge timers, pressure and trap timers are not saved.

Checkpoint recovery resolves player/crate overlap locally: choose the nearest supported, unblocked side at the checkpoint height, or the crate top when needed. Preserve the crate position and all puzzle/latch state. Derived weight is recalculated after relocation.

Migration preserves version 2 solved/latch IDs. Version 1 progress beyond the old seal/bridge marks those mechanisms complete. Version 1 or 2 progress beyond x=5900 latches the newly introduced ash plate and synchronizes its far stop, so returning players can backtrack. New saves retain those migrated permanent states.

## Verification boundary

Route checks use production `Game.update()` at 120 Hz with real input, physics and hazards; audio/DOM rendering are stubbed. Coverage includes phased bridge/bell/stop and weight/plate/both vents/grate stop at six initial fire phases. State checks cover runes, saves/migration, pressure source, crate grab/release priority, checkpoint overlap recovery, journal, quiet notices, boss feint and reset isolation.

Browser inspection has checked the quiet playfield, smooth illumination and H journal. These checks do not constitute an exhaustive manual playthrough or device matrix.
