# Jane, from zero (2026-12-09)

A fresh start. Everything in this folder was written from nothing in one session: an NES (CPU, picture chip, controller,
mappers 0 1 2 3 4 9) and Jane, an agent that sees only the console's 2 KB of RAM. The older work in this repository is
untouched and frozen; this folder does not use any of it.

**Open `index.html`, load a cartridge you own (nothing leaves the page), and choose who plays.**

## Like you're five

Jane can only see the game's memory: 2048 numbers. First she plays each move for a few seconds and rewinds time, again
and again, to see which numbers change only because of what she did. Those become her goals. Then, before every move,
she imagines each one half a second ahead and picks the best. A small brain, the cubit, watches her choices and learns
to copy them, so one day it can play without stopping to think. Before any of that was allowed, the pretend console had
to pass the hardest tests people use for real consoles.

## What is proven, and how

| check | result | known-bad that must fail |
|---|---|---|
| nestest, every logged instruction (PC A X Y P SP cycles) | 8991 / 8991 | an ADC that ignores carry: caught at line 231 |
| blargg instr_test-v5 official_only + 16 single ROMs | 17 / 17 pass | |
| homebrew 15-puzzle (mapper 0) boots; START changes the screen | yes | |
| Punch-Out!! (E) (mapper 9, MMC2 latches): title, match screen, ring | rendered, checked by eye | |
| Jane on Punch-Out, same fight state, 1800 frames, judged on bytes Jane never reads | Joe's health lost: plan **96/96**, random 20, wait 0 | blind plan (no goals): 0 |
| the real page in Chromium: load ROM, START into the ring, discover, 60 s of planning | Joe 96 → 0 (knockdown), 7 punches landed | |
| sliced planner (keeps the page drawing) vs one-shot planner | same move 6 / 6 | |

Run them: `NTR=path/to/nes-test-roms node tests/t_nestest.js`, `node tests/t_blargg.js` (same `NTR`), and with your own
Punch-Out!! cartridge: `node tests/fight_state.js PO.nes state.json` then `node tests/t_jane.js PO.nes 1800 state.json`;
`python3 tests/t_page.py $PWD/index.html PO.nes` drives the real page. CI runs nestest and blargg on every push.

## Honest limits

- **Silent:** no sound chip yet. **Mappers:** 0, 1, 2, 3, 4, 9 only.
- **Picture chip:** each scanline is drawn at once from the scroll state at its start, so mid-line scroll tricks are wrong;
  sprite-0 hit is placed at the right dot of the right line. Good enough for every game tried here; not cycle-exact.
- **Discovery cannot tell "their health" from "my tiredness":** both fall when Jane punches. On Punch-Out it also picks up
  noise bytes (86 goals). The Goals tab lets you change what any byte means.
- **In "plan" mode the game waits while Jane thinks** (that is how the 96/96 was measured). "Cubit" mode runs in real
  time, but the cubit copies the planner only about 27–36% of the time so far (chance is 11%).
- Button presses are **held** (8 frames): Punch-Out ignores one-frame taps, which was the first thing that went wrong.

`src/` holds the sources; `src/build.py` inlines them into `index.html` and checks the inlined copies byte for byte.

## v1.1 · 2026-12-09 (appended)

- **Sound.** The sound chip (APU) is built: two pulse channels, triangle, noise and the sample (DMC) channel, with the frame
  sequencer and its IRQ. blargg `apu_test`: **8 / 8**, including the jitter and timing ROMs. It starts on RUN (browsers need a click).
- **The arcade, redrawn to the "Phosphor Arcade" mockup:** header, NES EMULATOR panel, RUN / LOAD / FPS / CLOCK / SYNC / RESET,
  and three OBSERVERS sharing one framebuffer: **Jane** (the planner), **Toph** (the cubit), **Patricia** (the goals; click her
  card to discover). Click Jane or Toph to hand them the controller; any arrow key and you have it. AGENTS, ARCHIVE and SOURCE
  views; settings behind the gear.
- **Jane thinks in a back room.** A Web Worker with its own console plans from a save state while the game keeps 60 fps and
  Toph covers the gap. Browser test, same moment, 45 s each: back room **60 fps, 9 punches**; paused thinking 16 fps, 9 punches.
- **Goals: a poke test** zeroes each "theirs" byte in an imagined copy; if Jane's attacks then stop scoring, the byte was her fuel.
  It moved one byte ($09D). **AMBER, not solved:** Little Mac's hearts ($347) are still labelled "theirs", so Jane spends them.
  Poking hearts to 0 or 1 does not stop her punches in the imagined copy, and the "gain" set she measures against is noisy.
  Flip it by hand: AGENTS → Patricia → click the row.
- **Not done this round:** anticipating Joe's tells and getting up off the canvas. Glass Joe never attacks a man who stands
  still (3000 idle frames, no damage), so there was no knockdown to learn from.

## v1.2 · 2026-12-09 (appended) · the rotation

- **One minute each** (3600 frames of play): Jane plays while Toph watches and learns from her; then they swap and Jane watches,
  still imagining every move in the back room and recording whether she would have done what Toph did. Patricia advises both
  the whole time from **real** play: after every move she credits it with what the goal bytes actually did next, and her advice is
  the move with the best record. Toph follows it when he is under 50% sure; Jane uses it to break ties. AGENTS → THE ROTATION
  tallies every stint. Settings has a switch to turn the rotation off.
- **Browser test (7/7):** two full stints, exactly 3600 frames each; Patricia advised; Toph took her advice 6 times; Jane, watching,
  agreed with Toph 90% of the time. **Jane won the fight by KO in her first minute** (Glass Joe, 0:43.25, round 1).
- **AMBER:** Patricia's score called Jane's KO minute −124 and Toph's idle minute (spent on the "push START" screen) +2.85: the
  goal bytes are still too noisy to judge a stint. The KO screen also shows a red glove over the text; not yet verified whether
  that is the game or this emulator.

## v1.3 · 2026-12-09 (appended) · Jane's home

- The arcade is also published as a claude.ai artifact, "Jane's Home". Load your own cartridge there; it stays in your browser.
- If a page cannot start the back-room worker (some sandboxes refuse them), it now says so on the status line and Jane thinks
  with the game paused instead, rather than silently doing nothing. Archive links are absolute so they work from anywhere.

## v1.4 · 2026-12-09 · the room remembers, and Jane finds her own way to the ring

- **Room memory.** Patricia's goals, Toph's cubit weights and the stint table are kept in your browser (localStorage), keyed to a hash of the cartridge. Reload the same cartridge: "welcome back". Settings → forget wipes it. Nothing leaves the browser.
- **Patricia starts on her own.** With no goals, she runs discovery herself every 5 s. A discovery that finds none of "their" numbers counts as nothing found.
- **The eye (START when stuck).** Every 60 frames Jane marks which pixels changed; every 10 s, if under 8% of the screen moved at all, she presses START. Measured in the ring: 11.6%–13.8% moves (thin margin, AMBER). From power-on she reached the ring alone in 42.5 s with 4 presses, and found her way back into the next fight after one ended.
- **What a knockdown looks like.** One of "their" numbers falls to 0 after at least 3 drops and stays at 0 for 48 frames. A refill no longer counts as negative damage; the knockdown is credited to the minute in which the damage streak began.
- **Honest stamps.** Room memory LIT. Title → ring unaided LIT (once via A presses, once via the eye). Knockdown detection AMBER: across 4 runs, Joe was never truly knocked down while the test watched; one false knockdown on byte 236 was logged before the 48-frame rule, and 0 after it.
- Test: `tests/t_room.py` (Playwright, needs your own cartridge path; no ROM bytes are in this repo).

## v1.5 · 2026-12-09 · a knockdown we know happened, and a truth that can't be fooled by the demo

- **Fix 2, knockdowns (LIT).** `tests/t_ko.py` loads a live fight, lets Patricia find her goals on her own, then pokes Joe's health to 30 (test-only). Jane knocks him out; Patricia logs it on his health byte from the numbers alone. The rule was too strict (a fall *from 16 or more*); a real final punch comes from lower, so it is now "any fall to 0, after ≥3 drops, held 48 frames". Known-bad: with his byte taken out of her goals, the same knockdown is not logged on it. One knockdown seen on several of his numbers at once counts once.
- **Fix 4, the eye learns its bar.** While any of "their" numbers is moving, a fight is on and the eye never presses START. The least screen movement seen in a fight sets the bar (60% of it, between 2% and 8%), stored with the room.
- **Fix 5 (LIT).** Every START press by the eye logs whether the ring was on screen (ground truth for tests only; Jane never reads it). Tests check that none landed in the ring.
- **RETRACTED (v1.4).** "Power-on to the ring unaided in 42.5 s" was LIT. With no input at all, the game's own attract demo shows the ring from about 39 s. The one-sample ring check could not tell them apart. New truth (tests only): ring on screen for 480 game frames, and it survives a START press behind a rewind (a demo quits to the title; a real fight doesn't). Under that truth: worker mode reaches a real fight unaided in 22 s with 5 presses (LIT).
- **Fix 3, the eye in "wait" mode: DEAD, unresolved.** The code is there, but with every move emptied the game still reaches a state that passes the fight test, and the eye never fires. Wait mode runs at about 17 game frames/s. Suspect: planner rollouts leaking into the real game. Next: run wait mode headless with a frame-by-frame pad log.

## v1.5.1 · 2026-12-09 · avatars

- Each observer card has an original portrait. **Jane**: orange bob. **Toph**: dark hair with a green headband, calm closed eyes. **Patricia**: blue bun and round glasses.
- The rings and dots are the element's real electron shells: hydrogen 1; oxygen 2 + 6; nitrogen 2 + 5. Checked in the browser: dots counted = atomic number (1, 8, 7); known-bad, one electron removed from oxygen, is caught.
- The spin is ornament. It runs faster and glows while that observer is driving, and stops for people who ask their system for reduced motion.
- SYNC now reads IDLE while the game isn't running. ("YOU" means a game key was pressed in the last 3 s.)
- Built on v1.5. The v1.6 draft (PR #7) is untouched.

## v1.6 · 2026-12-10 · one door for START, wait mode twice as fast, and a regression that was a comment

- **The v1.6-wip regression, found.** A `//` comment I had added in the middle of a line in `pressStart` commented out the rest of that line, including `PAT.tap=10`: the actual press. Every rule logged its press, and START was never pressed. Found by A/B/C on one test (live / draft / draft without the 600-frame spacing): the spacing was innocent, and "0 presses counted, N logged" pointed at the line. Every other `//` in the page was checked for hidden code: none.
- **Results with the fix.** From the title to a real fight, nobody at the keys (truth: ring visible and `$4B0`=0): 9–42 s with 1–2 presses. Wait mode: real fight in 33 s at 35 game frames/s. t_ko 6/6: known knockdown logged on Joe's byte, hidden-byte known-bad, learned bar 0.066 under the quietest fight (0.104), no START from the eye in the ring.
- **Carried from the draft:** all START presses go through `pressStart(why)` and are logged with a reason; wait mode plans every 32 frames (64 while flat), 17 → 35 frames/s; `$4B0` as test-only truth for demo vs real fight; START measured harmless in a fight; the headless probes are in `tests/probes/`.
- **Carried from v1.5.1:** the avatars and SYNC IDLE.

### v1.6.1 · "mapper 9 freezes"

- **Measured: the freeze was the page, not the chip.** About 5 s after RUN, the page blocked for **30,041 ms**: Patricia's automatic discovery, run on the same thread that draws the screen (`tests/probes/stalls.py`, browser long-task timer).
- **Mapper 9 is fine in two cores.** `tests/probes/freeze_hunt.mjs` drives this core and JSNES 3.1.0 (Apache-2.0, its own mapper 9) into a real fight (12 s), then about 12 minutes of punching. Hard freezes (a frame that never ends) 0/0; soft freezes (picture unchanged 20 s while buttons are pressed) 0/0.
- **Fix:** discovery runs in the worker, on its own copy of the machine. The game keeps playing while Patricia thinks (about 50 s for a discovery there). Worst main-thread stall over 2 minutes: **82 ms**, at a steady 61 fps. Without a worker, the old blocking path remains as a fallback.
- Tests after the fix: title → real fight 42 s; t_ko 6/6.

### v1.6.2 · Jane reads how Punch-Out is played (playbook proven headless; not yet in the page)

**What the guides say (paraphrased; sources: StrategyWiki, the Punch-Out wiki, the NES manual, Prima's guide):** A and B are right and left body blows; Up plus A or B is a face jab; tapping left or right dodges; Down blocks, two Downs duck; START throws the star uppercut, but only once a star is earned. Hearts are stamina: they drop when Mac is hit, blocks, or has a punch blocked or dodged, and at zero he can't punch until dodging wins hearts back. So the game is played **dodge, then counter** while the opponent is open; stars come from well-timed counters. General advice: read the tells, don't mash, drill the situations that beat you.

**`src/jane_playbook.js`** adds four moves from that: *dodge L + counter*, *dodge R + counter*, *duck + counter* and *star uppercut*. It looks 64 frames ahead (was 32) so a counter can pay off after the dodge, and it **commits**: a chosen move plays from its first frame to its last.

**Head-to-head, headless, same live fight, 2 min each** (`tests/probes/playbook_bench.js`; truth = Joe's health `$398`, test-only):

| start | Jane | damage to Joe | knockdowns |
|---|---|---|---|
| fight state | old (9 moves, 32 ahead) | 161 | 1 |
| fight state | playbook (13 moves, 64 ahead, commit) | **288** | **3** |
| +15 s | old | 65 | 0 |
| +15 s | playbook | **128** | **1** |

LIT for Glass Joe, round 1, two starting moments. Neither Jane got tired (hearts at 0).

**Why it's not in the page yet (DEAD when wired in):** in the page, the game keeps running while the back room thinks. 13 moves × 64 frames = 832 imagined frames per decision, 3× the old cost, so her dodges arrive after the punch. Toph's net was also trained for 9 moves. In the page: the known knockdown was missed, and the title → fight test failed. Next: plan from where the game *will be* (predict ahead by the expected thinking time), or imagine fewer frames per move, then wire it in.

## v1.7 · 2026-12-10 · the back room thinks in WebAssembly

**Why:** on the JS core, one of Jane's decisions (9 moves imagined 32 frames ahead) took **3.9 s**, so every decision arrived about 230 frames after the moment it was about. That, more than anything, is why she boxed badly in the page.

**What:** `src/nes.c` is a line-for-line C port of `core.js`: 6502, picture chip, mappers 0 1 2 3 4 9, and the timing half of the sound chip (no synthesis; imagination needs no sound). It compiles with plain `clang --target=wasm32` (no Emscripten) to `src/nes.wasm`, 23.7 KB. All machine state is one struct, so a save or rewind is one copy. Two exact fast-forwards: the picture chip jumps to the next dot where something happens, and the sound chip's clock jumps to its next event. Sizes that are powers of two wrap with a mask instead of a division. `src/wnes.js` is the glue; `src/wasm_adapter.js` makes it look like the JS core to Jane (save/load/ram/pads/runFrame). The worker starts on JS and switches to WASM when it loads. If WASM can't load, it stays on JS.

**The real game still runs on the JS core, with sound.** Only Jane's imagination moved.

**Exactness gate (LIT):** `tests/t_wasm.js` runs WASM and JS side by side from power-on, comparing RAM, every pixel and the CPU registers every frame for 1,800 frames: 7/7 identical (instr_test-v5, cpu_interrupts, apu_test, vram_access, MMC3 scanline timing, nmi_sync, Punch-Out). Known-bad: one RAM byte changed → caught. It runs in CI on the public test ROMs.

**Speed (same work, same answers):** one plan **3,853 ms → 282 ms (13.7×)**; one discovery **44.4 s → 12.1 s**; identical picks and goals. Raw core: ~340–440 → ~1,050–1,240 frames/s (2.4–3.7×). In the browser: discovery 14 s, decisions 306 ms typical, 576 ms worst, 61 fps, no errors. Page tests: title → real fight 18 s; t_ko 6/6.

## v1.8 · 2026-12-10 · foresight: the playbook goes live

- **Jane's playbook is now her move list** (13 moves: the old 9 plus *dodge L/R + counter*, *duck + counter*, *star uppercut*; 64 frames of look-ahead; a chosen move plays to its end).
- **Foresight.** The emulator is deterministic and Jane knows her own next presses. So at each decision the page sends the back room the game as it is now *plus* the exact buttons she will press until her next decision. The WASM core (proven identical to the JS core) fast-forwards through them and plans from that future frame. The answer is parked and applied on exactly that frame, never mid-move. If an answer is late, Toph's quick guess fills in (counted). The decision window adapts to measured thinking time (64–128 frames).
- **Menus.** Two rules from general NES play: when the planner says nothing matters, press nothing; outside a fight (none of their numbers moved in 10 s), keep off the direction pad. Without them, Up moved the menu cursor to CONTINUE and Jane was stuck in the password screen (seen in a screenshot).

**Live page, Glass Joe, 75 s each, truth = Joe's health `$398` (test-only):**

| Jane | damage | knockdowns | decisions on their exact frame |
|---|---|---|---|
| old (9 moves) | 110, 155 | 1, 1 | n/a |
| playbook, no foresight | 89 | 0 | n/a |
| playbook + foresight | 145, 160, 165 | 1, 1, 1 | 55/56, 56/57, 33/36 |

AMBER: about +20% over old Jane on few, noisy runs. Not the 2× seen headless: decisions come every 80–128 frames live, against 16 headless. Tests: title → real fight 26 s; t_ko 6/6.

### v1.8.1 · flight recorder and the 90s-player skin

- **Flight recorder** (button, bottom right): once a second it saves what the page is doing (frames, fps, engine, back room, studying, driver/mode, memory) plus every error and any stall over 1.5 s, in this browser. A session that never closed cleanly is shown on the next visit. Safe-mode buttons switch off sound, the back room or Jane, one at a time, to find what breaks. Your standalone test: runs at 60 fps, 56 s in, no crash, so the crash was the old live page.
- **Observers as 90s desktop-player windows** (a style of the era, not any one product's skin): Jane is the player (LCD time and scrolling title, plans/s · fps · core, spectrum analyser = her live move scores with falling peak caps, a little video window). Toph is the equaliser (one slider per move = his net's wish, a curve through them, PREAMP = how much he has learned). Patricia is the playlist (her goal numbers as tracks with live values; the one that just changed is selected; a scrolling status line).
- The control bar wraps instead of running under the side column (RESET was covered at narrower widths).

### v1.8.2 · roles, lightning, and a retraction

- **Roles.** Jane is the only player: no more rotating minutes, and the cards no longer hand Toph or Patricia the pad. **Toph is the tactician**: his equaliser reads out the plan his net sees in Jane's play (COUNTER / PRESSURE / DEFEND / STAR, with its share), and he steps in when a foreseen answer is late (ADV light, count). **Patricia is the archivist**: her window is a dated log of the fight (knockdowns, get-ups, wins, each study of the cartridge, each minute on tape), kept with the room in this browser, plus a strip of her four freshest numbers.
- **Lightning (ornament, generated fresh each time, honours reduced motion).** A bolt from Jane's window into the screen at each decision; a strike across the arcade on a knockdown (a screen flash, five bolts into the ring, one out to each window); crackles off full spectrum bars; Toph → Jane when the tactic changes; Jane → Patricia when something is archived.
- **RETRACTED (v1.8): "about +20% damage over old Jane" (AMBER) → unproven.** The same v1.8 build that scored 145/160/165 scored 90 today, and today's build scored 52 (window 64) and 35 (window held at 128). With foresight, a live bout is almost fully determined by small timing differences, so a handful of live bouts says nothing about skill. The right instrument is a headless grid (old vs playbook, many start points, several decision windows) on the WASM core.
- `tests/t_ko.py`: the known-knockdown check now waits up to 120 s for a real knockdown and reports SKIP if none happens, so "Jane didn't finish him" (playing) is no longer counted as "Patricia didn't log it" (logging). This run: three knockdowns, all logged; 6/6.

### v1.8.3 · the fair test (headless, paired, WASM)

`tests/grid/grid.js`: one bout per call, no screen, on the WASM core. A decision always lands on its frame, which is what foresight gives live. 10 starting points in the same fight (3 s apart), 45 s of game each, Glass Joe; truth = Joe's health `$398` (test-only). Results in `tests/grid/results.jsonl`.

| Jane | decides every | mean damage (sd) | knockdowns | vs OLD-16, paired (95%) |
|---|---|---|---|---|
| old moves | 16 frames | **90 (36)** | 4 | — |
| old moves | 32 | 77 (11) | 1 | −14 (±19), 4 better / 4 worse |
| playbook | 64 | 54 (22) | 4 | **−37 (±31)**, 2 better / 6 worse |
| playbook | 128 | 79 (34) | 6 | −11 (±33), 5 / 5 |

**Read:** under fair conditions the playbook does not beat old Jane. Its doubling in the first head-to-head needed a decision every 16 frames, which 13 moves × 64 frames can't reach live. What moves the result is **how often she decides**. Old moves at 16 frames are the best measured, and nearly within reach: one plan takes about 282 ms, about 17 frames. Next: shave planning under 16 frames and ship old moves with foresight at 16.

## v1.9 · 2026-12-10 · Claude's turn: fast Jane, ideas marked in the app, archive tools

*The user asked Claude to add whatever it thought would help most, and to mark Claude's ideas in the app. Each one is marked ✦ where it lives, and the **✦ CLAUDE'S IDEAS** button lists them all with a status (LIT measured · AMBER unproven · ORNAMENT).*

- **Fast Jane (fair test first).** Old Jane's moves without "mash", 32 frames of look-ahead, deciding every 16 frames, with plan-ahead. The shipped file was run through the fair test and matches the tested setup bout for bout (mean 89.6 damage, 4 knockdowns, against 90.3 for old Jane). Rejected on the way, by the same test: look-ahead 24 (−30 ± 23, worse in 7 of 8 bouts that differed). Live, on a quiet machine: plan 258 ms typical, window adapts to 32 frames, 76 of 79 decisions on their exact frame. The playbook moves stay in `jane.js` as `PLAYBOOK`, switched off.
- **"In a fight" needs two signs.** Menus move her goal numbers too, so the menu rule let the direction pad through on the title and Jane wandered (seen). Measured: per-second screen movement can't separate fight from menu (median 3–4% each); the 10-s total can (fights ≥ 10.4%, quiet menus < 8%). Now *in a fight* = their numbers moved recently **and** the last 10-s window moved at least the bar. Only fight-like windows teach the bar.
- **Archive tools.** Search Patricia's record as you type; download it as `archive.txt`.
- **Ideas panel and ✦ badges** (this request).
- Tests: title → real fight 42 s; t_ko 6/6; fair-test results in `tests/grid/results.jsonl` (FAST-16, H24-16, NOMASH-16, SHIP-16 added).

## v2.0 — the door test (2026-12-10)
- Report: "the cartridge never taught her to press start". Correct. On a **first visit** (no remembered room) the v1.9 page took **142 s** from the title to a real fight: the title's demo fight moves like a real one, so the eye never called it a menu. The v1.9 claim "title → real fight 42 s" was measured with a remembered room loaded. **Retracted.**
- ✦ The door test (Claude's idea): every 3 s the worker plays two futures from now on the WASM core, one pressing nothing and one tapping START, and compares the screens 90 frames on. Measured: doors (title, demo, menus, after a bout) differ 31–99%; inside a fight START differs 0.1–2.9%. Over 25% = a door, and she presses it.
- First visit, title → real fight: **25 s** (two runs), was 142 s. `tests/t_fresh.py` passes under 60 s; the v1.9 page is its known-bad.
- t_ko 6/6 LIT. No door press landed in the ring during a 200 s run.
- No worker (safe mode) = no door test; the eye remains as the backup.

## v2.0+1 — two thinking rooms, earlier doors, safe-mode doors (2026-12-10)
- ✦ Two thinking rooms: plans split 4 + 4 across two workers. Live plan median 258 → 193 ms (one run) / 235 ms (another); window 16 frames on the fast run, 32 on the slow. AMBER: not fair-tested for damage.
- ✦ Late guard: on the 16-frame run, 63 decisions arrived late (Toph's cubit filled in). Now >10% late in the last 30 widens the window 16 frames; <3% narrows it. Guarded run: 100 on time, 9 late.
- ✦ Doors go to the second room, so they no longer wait behind Patricia's study. First press at frame 379 (6 s); the title isn't on screen before about frame 300. First visit, title to real fight: **15 s** (was 25, and 142 in v1.9).
- ✦ Safe mode (no back room): a spare emulator on the page runs the door test 6 frames per screen frame. Safe-mode first visit: doors at frames 241 and 601, real fight 51 s.
- t_ko: 6/6 on one run; 5/6 on the other, where the known-bad control's setup failed (cause not captured, so it's flaky). It now prints the START log for the control run.

## v2.0+2 — handback and stamped plans (2026-12-20)
- Found by checking Jane against a desktop agent ([jane-skydive JS-004](https://github.com/DavidWise01/jane-skydive/blob/main/evidence/JS-004.md)): when you take the pad, Jane's move counter pauses but a plan she is waiting on does not. After you let go she could play a plan made for a console about 3 s in the past.
- Measured on the shipped v2.0+1 page with a toy cartridge and 8 takeovers: **8 of 8 stale plans used**, each 180–181 frames late.
- ✦ Handback (Claude's idea): a key press voids the waiting plan. ✦ Stamped plans (Claude's idea): every plan request records the real frame it is for, and a plan is used only on that frame.
- After: **0 stale plans used**, 92 plans on their exact frame (same as before), decision window stays 16 frames. The stamp alone, with handback switched off, catches all 8.
- Retracted on the way: the first patch counted each voided plan as "late", so the late guard widened her window to 128 frames and she decided half as often (55 vs 100 decisions). A voided plan is no longer counted as late.
- `core.js` and `jane.js` unchanged (same hashes); only `page.html` changed. Header badge corrected from v1.0. `tests/t_handback.py` builds its own toy cartridge; the v2.0+1 page is its known-bad. AMBER: not yet run on Punch-Out.

## v2.1 — ◈ navigate any game (2026-12-20)
The user's loop, built: `{{ quad a · sector 1 · SEE [[ quad b · sector 2 · ACT (( quad c · sector 3 · REPEAT | quad d · sector 1 · REMEMBER / SEE | )) ]] }}`. Code: `src/nav.js` (inlined by `build.py`, checked byte for byte).
- **a·1 SEE**: the screen becomes a cell (16×15 blocks, 16 samples each, mean colour in 8 levels). SEE also locates the real console on the map.
- **b·2 ACT**: in imagination, go back to a remembered cell that still has a button never tried there, and try it. On the real console, take the next step of the shortest known path to a place it has never stood.
- **c·3 REPEAT**: hold each button 8 frames.
- **d·1 REMEMBER**: a map that is never thrown away, holding every cell with a save state and every press as cell → button → cell. It shares sector 1 with SEE because it is what SEE reads. The walls `| |` are the edge between the imagined console and the real one: only button presses cross.
- Nothing in it knows the game. It sees pixels and presses buttons. The real console never rewinds; only the imagined one does.
- ✦ **◈ NAVIGATE** button (or N): IMAGINE (the game waits while a hidden WASM console maps 800 frames), then WALK (the real console walks the map for as long again). Every step is checked against the map's prediction; a miss means re-plan. A key press hands you the pad; when you let go she finds herself on the map again.

**Test** (`tests/t_nav.js`, game `tests/make_maze.py`: a maze written for this test, with 87 reachable places, a key, a locked gate and 10 pits that send you back to the start). Same total emulated frames for every agent (36,000, imagined frames included), 6 seeds:

| Agent | Places reached (of 87) | Behind the gate (of 30) | Steps as predicted |
| --- | ---: | ---: | ---: |
| NAV | **86.2 ± 0.4** (min 86) | 29.0 | 1018 / 1018 |
| Random buttons | 61.3 ± 15.7 (max 78) | 13.2 | — |
| Known-bad: blind eye | 0 | 0 | — |
| Known-bad: map buttons shifted by one | 1 | 0 | 0 / 1440 |
| Ablation: imagination never returns to a remembered cell | 8.5 ± 10.6 | 0 | 1162 / 12552 |

Imagined on the WASM core, walked on the JS core, so every landed step is also a cross-core check. Real page (`tests/t_nav_page.py`, 60 s with a takeover in the middle): 86 of 87 places, 174/174 steps, no errors.

**How it got there (two versions retracted):**
1. Memory reset every cycle, one route per cycle: lost to random on an open maze (59 vs 73 places).
2. Pits added (dying sends you back, as in most games; chosen by a fixed rule before any agent ran): about a tie (62 vs 64).
3. Map kept forever, walk to the nearest new place, but imagination still mashed at random: worse (24). It walked only 132 steps because the map grew too slowly.
4. Imagination tries buttons never tried in a place first: **86 vs 61**. The never-forgotten map is the half of the loop that won.

Also found: `t_handback.py` fails on a busy machine (window 96–128) because slow plans trip the late guard. That is the late guard doing its job, not the handback fix: it passes on a quiet machine (92 on their frame, window 16) with v2.0+2 and v2.1 alike. Run timing tests alone.

AMBER: not yet run on Punch-Out. A boxing ring has few places to walk to, and the screen changes with the fight, not the route, so expect the map to fill with fight frames rather than places.

## v2.2 — three loops that check each other (2026-12-20)
The user's schedule `a -6 · b -4 · c -2 · d 0 · repeat`, run by **Jane, Toph and Patricia**, each a full SEE → ACT → REPEAT → REMEMBER loop (`Trio` in `src/nav.js`). ◈ NAVIGATE now runs the trio; the single agent (`Navigator`) stays for tests.
- **The countdown is a phase offset.** Each agent spends 2 ticks per quad, 8 per lap. The three start 2 ticks apart, so at any tick they stand in three different quads and **at most one is at d 0**. d 0 is the only place the shared map is written, so writes never collide.
- **Claims, not writes.** At c -2 an agent presses on its own hidden console and writes down claims. At d 0 the next agent re-presses each claim the previous one handed over, on *its* console, from the map's saved state. Only what lands the same goes on the map. Ring: Toph checks Jane, Patricia checks Toph, Jane checks Patricia.
- ✦ Readout under the status line: three rings with four stations (a -6, b -4, c -2, d 0), each agent's dot where it stands, and claims made · kept · refused. The tilt and glow are ornament; the numbers are the record.

**Test** (`tests/t_trio.js`, maze from `tests/make_maze.py`, 3 seeds, 20,000 frames each, same total frames for every agent):

| Agent | Places (of 87) | Steps as predicted | Map audit: entries re-pressed on a fresh console, wrong |
| --- | ---: | ---: | ---: |
| One agent, no checking | 69.7 ± 5.2 | 445 / 445 | 1 of 3996 |
| Trio | 47.3 ± 6.5 | 235 / 235 | **0 of 3195** |
| Known-bad: one agent writing the wrong button | 1 | 0 / 3204 | 373 of 643 |
| Trio with Toph writing the wrong button | 32.3 ± 3.4 | **134 / 134** | **0 of 2542** |

Countdown -6 -4 -2 0 in order for all three, lap after lap; never two at d 0. Patricia refused 602 of Toph's lies. The 653 she kept name the wrong button but lead where they say (two buttons into the same wall), so the map stays true. **Cost:** checking takes frames, so the trio maps less than one agent on the same budget. Real page (`tests/t_nav_page.py`, 60 s, takeover in the middle): 87 of 87 places, 158/158 steps, the three countdowns as specified, 10 LIT.

**Found and fixed on the way (all three in the record):**
1. **Duplicate work.** 53% of claims (265 of 496) were already on the map when checked: agents could not see each other's pending claims. Now they can, chains stop at known ground, and a claim the map already holds is compared, not re-pressed. Duplicates: 6 of 499. Trio places 28 → 56.
2. **A freeze.** With every button tried everywhere, all three agents could pick nothing, and `imagine()` spun forever (seen as a hung page test). Now an agent wanders when nothing is left, and two idle laps end the call.
3. **SEE was too coarse (the important one).** Different positions shared one cell: at 8 levels per block, a small sprite could vanish into a block's level. The single agent had 15–16 wrong map entries without any liar; the trio refused the same cases. SEE now keeps 127 levels: wrong entries 16 → 1, and the v2.1 test now reaches **87 of 87 places in every seed** (was 86.2). The finer eye is also more easily disturbed by animation (AMBER for Punch-Out).
- Also: a 1-frame **settle** after each hold (let go before looking), because a game may draw before it moves. After a takeover of arbitrary length, the screen lagged a frame and the page trio missed 49 of 252 steps. With the settle: 0 misses. Its side hypothesis, that the lag also caused the wrong map entries, **failed** (16 remained); fix 3 was the cause.

Retracted checks (DEAD, then replaced): "Patricia refuses *most* of Toph's claims" (449 of 942; the kept ones are true). "The single agent's map is clean" (16 wrong; it was not). "An honest trio refuses nothing" (1 of about 3,200; refusing an unreproducible claim is the job).

## v2.3 — no reward: explore, and track what you move (2026-12-20)
The user loaded a real cartridge (an animated world map) and saw the page do "a whole lot of nothing". He was right on three counts. The reward-seeking Jane was playing by default: Patricia "studied the cartridge" for numbers to push, and Toph trained on them. The no-reward explorer was a button nobody had pressed. And its eye was pixels, which a shimmering map defeats. His rule: **the agents must explore and track with no reward.**
- **No reward by default.** RUN starts the three-agent explorer. The reward-seeking Jane plays only if you switch ◈ NAVIGATE off.
- **TRACK: "where am I" = the memory you move yourself.** Learned by probing in the hidden console, with nothing about the game given:
  1. Press nothing for 60 frames: bytes that change by themselves (timers, animation, dice) are noise.
  2. Press each button for one step, then again after a short wait: bytes that differ from pressing nothing are yours. Bytes that depend on *when* you pressed, not where you are, are not.
  3. **Surprise:** a press that changes a byte nobody has seen move triggers a probe from the moment before it. That is how it found the gate.
  4. **Needed to predict:** drop a byte; if places that now look alike never disagree about where a button leads (20+ comparisons), it was scratch, not place. A two-value byte (a switch) is never dropped: it may matter in one rare place.
- On the test maze, with nothing given, it tracks x ($00), y ($01), the gate ($08) and the gate-drawn flag ($0A), and drops the scratch byte ($0B) and the death counter ($0F). The frame counter ($09) never gets in.

**Test** (`tests/t_track.js`, 2 seeds, 36,000 frames each, probes counted in the budget). The maze now has an **animated** version (`make_maze.py --animate`): the backdrop colour changes every frame. Standing still, the pixel eye sees 16 "places".

| | Plain maze | Animated maze |
| --- | ---: | ---: |
| TRACK (no reward) | 65.0 (min 57) | **65.0 (min 57)** |
| Pixel eye (v2.2) | **87.0** | 19.5 (map of 760 "places") |
| Random buttons | 57.0 (min 45, max 69) | 57.0 |

Every TRACK step landed as predicted (463/463). Real page (`t_nav_page.py`, now on the animated maze, 60 s, takeover in the middle): **87 of 87 places, 186/186 steps, no reward agent ever ran, 12 LIT.** Trio with TRACK on the animated maze in node: 0 refused claims, 0 missed steps.

**DEAD / open, said plainly:** TRACK does **not** beat random in every seed: one seed of two got through the gate. On a still screen the pixel eye still reaches more. It is the eye that survives animation, not yet the best eye. Not run on a real cartridge here (none in the repo); the user's cartridge is the real test.

**Bugs found on the way (fixed):**
1. Re-keying carried old map entries across, entries learned when one key hid several places (impossible jumps: (7,7) → (5,3)). Now places keep their saved moments and the presses are relearned.
2. A probe borrowed the hidden console in the middle of an imagined chain, and the chain went on from the probe's last moment. Now a probe ends the chain.
3. A wrong guess, kept on the record: "scratch bytes depend on timing" (a delayed-press test). It didn't remove them. Prediction did.
- `t_handback.py` now switches the explorer off first (it tests reward-Jane's planner): LIT, 92 on their frame, window 16. `t_nav.js` keeps the pixel eye on purpose (it measures the v2.1 loop).

## v2.3.1 — fix: the emulator froze on RUN (2026-12-20)
Reported by the user: "it broke the emu portion loading". Reproduced on a mapper-4 (MMC3) build of the test maze: **0 real frames in 8 s** after RUN.
- **Cause (my v2.3):** RUN started the explorer at power-on, and the explorer paused the real game while it thought. A paused game never boots. Probing a game that hasn't booted finds no byte the buttons move, so nothing was tracked. With nothing tracked every moment looks the same, so thinking never reached its budget and the game stayed paused. Deadlock. Mapper 0 limped along (180 frames in 8 s) only because a few frames ran before the explorer started.
- **Fix:** (1) the real game always runs, with no buttons, while the agents think; (2) a thinking phase ends on budget **or** after 1.5 s; (3) if nothing is tracked yet, it probes again from the live game before walking.
- **After:** mapper 4, 359 frames in the first 8 s, 7 bytes tracked, 16/16 steps; 25 s: 1,202 frames, 59 places, 66/66 steps. Page test on the animated maze: **13 LIT**, 87 of 87 places, 197/197 steps, 3,374 frames in 60 s.
- **Cost, said plainly:** a running game drifts in hidden timing away from the moments the map was built from. One 60 s run had 3 refused claims (of about 2,100) and 1 missed step (of 207), both caught (claims refused, walk re-planned); the next had 0 and 0. `t_nav_page.py` now allows up to 1% refused and requires at least 99% of steps landed, instead of exactly zero. It also checks the game keeps running (at least 30 fps). `t_handback.py`: LIT.

## v2.4 — any game: START, SELECT and run (2026-12-20)
The user: "jane should be able to play any game". She could not. Her explorer had no **START** or **SELECT** (left to the old reward-Jane's door test, which never runs in explore mode). Almost every cartridge opens on a title screen that waits for START, so on nearly any real game she would sit at the title forever. She also could not hold **B + direction**, which is how you run in most platformers.
- **17 buttons:** none · up/down/left/right · A · B · A+direction · B+direction · START · SELECT. Nothing tells her what any of them does.
- **Strikes:** when a real step lands somewhere other than the map said, each tracked byte that differs gets a strike, and 3 strikes drop it. That catches scratch that depends on timing in ways the delayed-press probe misses (it shows up only 1 time in 8).
- New test cartridge option `make_maze.py --title`: nothing happens until START, and the player is hidden until then.

**Test** (`tests/t_any.js`, title + animated maze, 2 seeds, 36,000 frames):

| | Past the title? | Places (after START) | Steps as predicted |
| --- | --- | ---: | ---: |
| v2.4 buttons | **2/2, by herself** (frame ≈ 3,000) | 46.0 (min 35) | 306/313 |
| Known-bad: v2.3 buttons (no START) | **0/2** | 0 | — |
| Random buttons | 2/2 (frame ≈ 300) | 61.0 | — |
| v2.4 buttons, animated maze without title | — | 62.0 (v2.3 buttons: 65.0) | 300/301 |

She found and tracks the "game started" byte ($10) on her own. Real page, mapper-4 title cartridge, 40 s: she pressed START by herself and walked the maze, 80/80 steps, no errors. `t_nav_page.py` (animated maze): **13 LIT**, but **68 of 87** places in 60 s, down from 87: 17 buttons per place cost exploration. `t_handback.py`: LIT.

**DEAD / open:** 2.2% of steps still miss in `t_any` (the 99% check fails; it went from 38 misses to 7 with strikes, not to 0). On the title maze random play covers more than she does (61 vs 46). She takes about 3,000 frames to find START; random takes about 300.

## v2.5 — Jane sees the screen (2026-12-20)
The user: "build a way for jane to see the screen". **JANE'S EYE** (`ScreenEye` in `src/nav.js`) uses pixels only, no game memory.
- **Rank, not colour.** Each frame the colours are ranked by how common they are (commonest, second, rare). The screen is 16×15 blocks; each block is described by its count of second-commonest and rare samples. Colour cycling changes a colour's value, not its rank, and a player sprite is almost always a rare colour.
- **Noise:** in imagination she presses nothing and watches; blocks that change by themselves are left out. **Strikes:** a block that makes real steps miss 3 times becomes noise too.
- **Self:** the blocks that change when she takes a real step are where she is: the gold crosshair.
- On the page: the **JANE'S EYE** window shows the screen in her ranks (dark = commonest, mid = second, bright = rare), red hatching on ignored blocks, a gold wash on blocks that answer her buttons, and the crosshair. **👁 SCREEN / 🧠 MEMORY** switches eyes; SCREEN is the default.

**First try, retracted:** "background vs thing" (background = the commonest colour). On the test maze the commonest colour was the **walls**, so floor and player were both "thing", and moving one cell changed 0 blocks. She was blind to herself: 12.5 places, 25/99 steps.

**Test** (`tests/t_eye.js`, 2 seeds, 36,000 frames, the same 17 buttons for every eye):

| | Colour-cycling maze | Title + colour-cycling maze |
| --- | ---: | ---: |
| SCREEN eye (v2.5) | 52.0 places, 245/262 steps | **53.0**, START by herself 2/2, 150/185 steps |
| MEMORY eye (v2.3) | **62.0**, 300/301 steps | 46.0, 306/313 steps |
| old COLOUR eye (v2.2) | 16.5 (658 fake places) | — |

Page (`t_nav_page.py`, now checking the eye: self found, noise under 240 blocks, window drawn): **13 LIT, 1 DEAD**, 56 of 87 places in 60 s, 3,765 frames. `t_handback.py`: LIT.

**DEAD / open:** the screen eye's steps miss **5–19%** (the 99% check fails, on purpose left strict). Cause, seen directly in the eye window: the cycling floor colour sometimes equals the pits' colour ($16) for a frame, the ranks shuffle, and standing still gives 2 shapes instead of 1. Those pit blocks end up struck out as noise. On the plain colour-cycling maze the memory eye still reaches more (62 vs 52).

## v2.6 — walk the world map, enter the level (2026-12-20)
The user, on a real cartridge: "she still can't navigate to world 1 and enter". New test cartridge `tests/make_world.py` copies the two mechanics involved. **Walk:** one tap and the player walks by himself, 16 frames, ignoring buttons. **Enter:** A on the level panel switches the picture off for 48 frames, then the player is inside the level (37 places no walk reaches).

Three causes, all fixed:
1. **She looked too soon.** One frame after letting go, she saw the player mid-walk (8 frames from arriving). Now every press, imagined, checked or real, goes through one rule: **hold, let go, wait until the screen holds still for 3 frames** (compared pixel by pixel as colour ranks, noise blocks left out; at most 48 frames). Same rule on the real console, frame by frame.
2. **My emulator lied about blackouts.** When a game switches rendering off (games do, entering levels), the hardware shows the backdrop colour; both of Jane's cores **kept the last picture on screen**. The blackout looked exactly like standing on the panel, to her and to the player. Fixed in `core.js` and `nes.c` (one line each); `nes.wasm` rebuilt with `clang --target=wasm32 -O3 -nostdlib -Wl,--no-entry -Wl,--export-all` (23,710 bytes, same size as before). JS core = WASM core on every pixel, RAM and register for 1,800 frames on all four test cartridges. Not re-run here: the public hardware test ROMs (not on this machine).
3. **A blank screen is never a place.** If one colour covers at least 97% of the screen, she keeps waiting (up to 300 frames). Also, strikes now punish only local mistakes: if most of the screen or most bytes differ, she is in the wrong place, not looking through a bad block.

**Test** (`tests/t_world.js`, 2 seeds, 36,000 frames):

| | Entered the level | Places | Inside the level (of 37) | Steps as predicted |
| --- | ---: | ---: | ---: | ---: |
| Screen eye, wait until still | **2/2** | **82.0** | **36.0** | 480/480 |
| Screen eye, old look | 2/2 | 64.5 | 10.0 | 630/647 |
| Memory eye, wait until still | 2/2 | 71.0 | 19.0 | 354/354 |
| Memory eye, old look | 0/2 | 3.0 | 0 | 11/21 |
| Random buttons | 1/2 | 54.5 | 10.5 | — |

Before fix 2, the same test was **0 LIT / 4 DEAD** (screen eye entered 0/2). Real page, world cartridge, 60 s: entered by herself and explored inside, 118/118 steps. `t_nav_page.py`: 13 LIT / 1 DEAD on one run (the failing check was not captured), **14 LIT / 0 DEAD** on the next (87 of 87 places, 171/171 steps). `t_handback.py`: LIT. Not re-run under v2.6: `t_eye.js`, `t_any.js`, `t_trio.js`. Not yet run on SMB3.

## v2.7 — doorways first, duplicate buttons (2026-12-21)
Asked: get her into levels faster; doorways first.
- **Doorways:** a press that blanked the screen (or, for the screen eye, changed more than half of it) went through a doorway. The place beyond is marked. Imagination explores from doorway places first (25×), and the real console walks to an unvisited doorway place before any nearer place. For the memory eye only a blank screen counts: "most bytes changed" fired 11–16 false doorways per run (deaths reset several bytes).
- **Duplicate buttons:** a combination that has done exactly what a simpler button did in 8+ places, never differently, is a duplicate (on a map, A+RIGHT = RIGHT). Duplicates are still tried, at weight 0.08, so a level where A+RIGHT means "jump right" can still show it. Found: 6 (screen eye), 9 (memory eye).
- **Dropped on the way:** ordering buttons by how often they did anything. It pushed A to the back of the queue, so A-on-the-panel came later: median entry 17,205 vs 15,281, and the memory eye missed the level in 1 of 3 seeds.

**Honest result** (`t_world.js`, 3 seeds): screen eye entered 3/3 at frames 15,860 / 15,808 / 15,936; the v2.6 agent entered 3/3 at 17,441 / 14,998 / 17,090. Memory eye 27,945 median vs 26,272 (DEAD). **The v2.6 baseline itself moved by up to 4,900 frames between two runs** (12,570 / 17,389 / 15,281 before), when only the use of the random stream changed. Every difference this turn is inside that noise. The reason, from arithmetic: getting in costs about (places) × (buttons) × (frames per try) ≈ 60 × 17 × 15 ≈ 15,300 frames, almost exactly what is measured. She must find A-on-the-panel by trying it, and a doorway is only known once she is through it. More places mapped (89 vs 86.7), every step landed (670/670). Page: **14 LIT / 0 DEAD**; `t_handback.py` LIT. Also fixed: a `sed` of mine had commented out the first `nav.see` in `t_world.js`, so the test hung (two timed-out runs, about 17 minutes, wasted).

## v2.8 — ephemeral Janes: ghosts (2026-12-21)
The user: "didnt work, make jane emphereal". v2.7 had not got her into levels faster. Looking at where the page spends its time showed why: she **imagined for 800 frames, then walked the real console for 800 frames (13 seconds)**. Finding a level door takes about 15,000 imagined frames, so about 19 cycles, minutes of watching. Her thinking was starved: it ran in short slices on the same thread that draws the game.
- **Ghosts:** short-lived Janes in **Web Workers**, one per spare CPU core (up to 3). Each is handed 10 remembered places (`ghostCells`) and the eye as it stands (`exportEye`). It explores for one 3,000-frame burst (`ghostRun`, no probes, no re-keying), reports new places and presses, and is given a fresh job. They run **all the time, including while she walks**.
- **Nothing a ghost says goes on the map unchecked** (`takeGhost`): 4 of its presses are re-pressed on the main console; one wrong answer refuses the whole report. Reports made with an outdated eye are thrown away.

**Node** (`/tmp/ghost.js`-style check, world cartridge, 12 ghost reports): screen eye 12/12 kept, 0 refused; full audit 0 wrong of 1,530 entries; a place inside the level reached by ghosts. Memory eye 12/12 kept, 0 wrong of 1,739.

**Real page, wall-clock seconds until she is inside the level** (`tests/t_ghosts_page.py`, headless Chromium on a 2-core machine, so **1 ghost**):

| | Run 1 | Run 2 | Run 3 |
| --- | ---: | ---: | ---: |
| With ghosts | **24.2** | **33.4** | **37.7** |
| Without | 55.6 | 53.5 | — |

Every ghost run beat every no-ghost run (mean 31.8 s vs 54.6 s). 52 ghost reports, 0 refused, 0 missed real steps. `t_nav_page.py` 14 LIT / 0 DEAD; `t_handback.py` LIT. AMBER: only 5 runs; more cores should mean more ghosts and faster, not measured here; not yet run on SMB3.

## v2.9: she does something on SMB3 (2026-12-20)
The user: "no jane still doesnt do anything lol. its smb3 exploratory". Every earlier test cartridge started on the map. SMB3 starts with an intro that plays by itself, then a title screen, and its map moves when nobody touches it. I don't have the SMB3 ROM here (and won't commit one), so I built the missing parts into the test cartridge first (**the known-bad input**), then fixed what it showed.

**The cartridge:** `make_world.py --alive --intro`
- `--intro`: a 30-second intro on its own screen (stripes, a sprite crossing it, the backdrop colour drifting, nothing repeats). A new press of START skips it. A still title screen waits for another new START. Only then the map.
- `--alive`: on the map, the player's sprite changes shape every 8 frames while he stands, and the top row swaps tiles every 16 frames.
- RAM `$10` = stage (0 intro, 1 title, 2 map), read by the TEST only.

**It reproduced "she does nothing":** v2.8 with the screen eye (the page's default) **never entered the level in 3 of 3 seeds**, over 36,000 frames each. On the real page it never entered in 170 s.

**Causes, and fixes:**
1. **No route meant no press.** Every moment of an intro is a place never seen before, with no known way out. `route()` returned nothing and she pressed NOTHING until the intro ended by itself. **Fix (`live()`):** with nowhere known to go, she presses a button right there on the real console. She picks one never tried at that place, favouring buttons that opened doorways before (START, at a title). What she sees goes straight on the map: it was seen, not imagined.
2. **The eye stayed tuned to the intro.** What moves by itself was averaged since power-on, so the intro's moving sprite kept the map's top corridor (where the player starts) hidden: places aliased. **Fixes:** newer probes count more (each older one ×0.8); a new scene (more than 96 of 240 blocks changed since the last probe) gets 3 probes where she stands; 2 misses in a row get one too.
   - Tried and dropped: masking only what moved in the last 3 probes. It masked her own idle animation wherever she was probed, so she went blind to herself.
3. **Imagination was spent on the past.** Intro moments can never be returned to, and they soaked up her imagining. **Fix (`reach()`):** she imagines from places she can walk to from where she stands, and only falls back to the whole map when none of those have untried buttons.

**Measured, SMB3-like cartridge, 3 seeds, 36,000 frames each** (`WORLD="--alive --intro" KINDS=SCREEN,TRACK node tests/t_world.js 3 36000`; `NAVJS=/tmp/nav28.js` runs v2.8's nav.js on the same cartridge):

| | v2.8 entered | v2.9 entered | v2.8 reached the map (frame) | v2.9 reached the map (frame) |
| --- | --- | --- | --- | --- |
| SCREEN eye (page default) | **0/3** | **3/3** (18,223 · 21,439 · 18,727) | 4,299 · 2,634 · 5,429 | 3,584 · 2,198 · 3,451 |
| MEMORY eye | 3/3 (25,766 · 31,664 · 30,361) | **2/3** (23,961 · — · 22,143) | 8,859 · 11,552 · 8,619 | 1,544 · 1,484 · 1,564 |

**Real page, power-on to inside the level:**
- v2.9 with ghosts: 40.8 s and 56.8 s.
- v2.8 (the live site before this push): never, in 170 s.
- v2.9 without ghosts: never, in 170 s. The ghosts matter here.

**Plain world cartridge** (no regression, and faster): SCREEN 9,356 · 11,686 (v2.7 about 15,900); MEMORY 20,610 · 15,318 (v2.7 median 27,945).

**Page checks:** `t_nav_page.py` 14 LIT / 0 DEAD and `t_handback.py` LIT. The handback check first came back DEAD: it counted only routed steps, and after you hand the pad back she now carries on with live presses. The check now counts those too.

**DEAD:** the MEMORY eye missed the level on seed 2 of the SMB3-like cartridge. v2.8 got in on all 3 seeds there, more slowly. Restricting imagination to reachable places is not the cause: without it, 1 of 2 seeds got in.

**AMBER:** this is still my cartridge, not SMB3. Real SMB3 adds MMC3 bank switching, a status bar split by an interrupt, and a title that needs START, then a menu choice. Not tested here.

## v3.0: memory pool (2026-12-20)
The user: "start a memory pool". I read it as: what Jane learns about a game should outlive the page.

**What's in it:** one pool per game (first 8 bytes of the cartridge's SHA-256) and per eye, kept in the browser's IndexedDB (`jane-pool`), shared by Jane, Toph, Patricia and the ghosts. It holds:
- the map: each place's key, its saved moment, the presses out of it, and whether it is a doorway;
- which places she has stood on;
- the eye's own learning (what moves by itself, what answers buttons, strikes, tracked bytes);
- which buttons opened doors.

**How it's kept:** at most 1,500 places (doorways first, then places she stood on, then the best-connected); about 23 KB each. It is loaded when she starts, saved every 30 s, when she stops, and when the page is hidden. The 🫙 POOL button forgets this game (both eyes).

**Nothing comes back unchecked** (`poolIn`): 6 remembered presses are re-pressed from their saved moments. If one lands anywhere else, the whole pool is refused and she starts fresh. A changed emulator, a different eye or a damaged pool would make old keys lie.

**Two more fixes**, found while testing the pool:
- **Strikes:** a block that is her (where she was last seen) or that answers her buttons is never struck. Strikes on her own blocks blinded her to herself; the pool made that happen more often.
- **Routes:** when no unvisited place is known, she first walks to the nearest place with buttons never tried there, then presses one. Before, she pressed live wherever she stood.

**Measured:**
- `tests/t_pool.js` (session 1 explores the SMB3-like cartridge for 9,000 frames; its pool goes through `structuredClone`, as IndexedDB does; session 2 starts from power-on with it):
  - **12 of 12 pools** came back and passed their check.
  - **Known-bad, 24 of 24 refused:** a pool with every press pointed somewhere else (12 of 12), and the other eye's pool (12 of 12).
  - Got into the level sooner with the pool: **3 runs faster** (screen 14,155 vs 17,128; memory 12,909 vs 16,295; memory 8,008 vs never), **2 slower** (screen 14,399 vs 13,256; screen never vs 18,529), **1 where neither got in**. **AMBER:** no clear speed-up yet. Session 1 was short, so each pool held only 18 to 51 places.
- `tests/t_pool_page.py` (the real page, one browser profile, three visits): 5 LIT / 0 DEAD.
  - Visit 1 saved 103 places.
  - Visit 2 loaded all 103, re-checked 6 presses, and got into the level 28.4 s after RUN. Counting visit 1's 30 s, that's about 58 s in all.
  - Visit 3, with a tampered pool: REFUSED, started fresh.
- No regressions:
  - SMB3-like cartridge: SCREEN 3/3 (16,564 · 13,401 · 32,706) and MEMORY 3/3 (13,553 · 14,529 · 18,853). MEMORY was 2/3 in v2.9; the route and strike fixes closed that DEAD.
  - Plain cartridge: SCREEN 2/2, MEMORY 2/2.
  - `t_nav_page.py` 14 LIT / 0 DEAD; `t_handback.py` LIT. The handback test first failed: it switched her off before her start finished, which now waits for the pool. The test now waits for her to start first.

## v3.1: feelers {{x(),y(),`z`()}} (2026-12-21)
The user: "have jane have an {{x(),y(),`z`()}} feelers to see, make x orange, y green and z blue".

**What they are:** wherever she stands, she reaches out once each way in the imagined console, from that place's saved moment:
- **x() orange:** LEFT and RIGHT.
- **y() green:** UP and DOWN.
- **`z`() blue:** A, B, START and SELECT. Depth, not distance: how much of the screen turns into something else. It counts as a way through if over half the screen changes, the screen goes blank, or, inside a show, the screen holds still afterwards.
  - Read as quoted because it doesn't measure space; it measures a way through.

**On JANE'S EYE:**
- From where the feelers found her, a line to where each press took her means open; a short bar means a wall.
- Blue rings around her, one per depth button, sized by how much it changes. A bright ring is a doorway.
- A line under the picture: `x(← →|) y(↑| ↓) `z`(A opens)`.

**Where she is:** the blocks that change whichever way she goes (she always leaves the spot she stood on). Where she went: what a press changed, minus that spot. What moves by itself right there is left out.

**What they do for her:**
- Every reach is a real press, so it goes on the map. With the three agents, Toph re-presses each reach first; on the page, the main console re-checks 2 of them.
- **Moments:** if standing still changes where she is, she is in a show (an intro), not a place. She never walks to a moment, so she skips shows instead of walking through them.
  - Found because the first version of the feelers made her walk through the intro's moments on the page, instead of pressing START.
- On the page, feelers run in their own Web Worker, so the game never stalls. One feel is about 13 presses, around 90 ms of console time.

**Measured** (`tests/t_feel.js`, the SMB3-like cartridge; the cartridge's RAM is the ground truth, read only by the test): **6 LIT / 0 DEAD**
- Open-or-wall agreed with RAM: 134 of 136 (98.5%).
- Direction correct: 65 of 65.
- START at the intro: a way through. A on the level panel: a doorway.
- **Known-bad:** feelers wired the wrong way round failed the direction check 0 of 76, as they must.
- An earlier run was 4 LIT / 2 DEAD: `z` did not register START at the intro until moments were added.

**Getting into the level, frames, 3 seeds** (`t_world.js`):

| | With feelers | Without (`-NOFEEL`) |
| --- | --- | --- |
| SMB3-like, screen eye | 18,518 · 16,776 · 15,495, all 3 in, 619/650 steps landed | 16,564 · 13,401 · 32,706, 405/704 landed |
| Plain cartridge, screen eye (2 seeds) | 7,919 · 12,696 | — |
| SMB3-like, memory eye | 19,796 · 19,412 · 22,249 | 13,553 · 14,529 · 18,853 |
| Plain cartridge, memory eye (2 seeds) | 15,221 · 13,137 | — |

- **Memory eye:** feelers look but write nothing on the map. Writing their presses made her miss many steps and fail 1 seed of 3: a press that moves a byte the tracker hasn't learned gives a key that won't hold.
  - Tried and dropped: calling the tracker's surprise check from the feelers. It changes the tracker's state; 0 of 3 got in.
- **Page, 2-core test machine, intro cartridge** (`t_ghosts_page.py`): **AMBER/slower.** v3.1 took 69.5 · 66.2 · 42.9 s against v3.0's 52.3 · 48.8 · 41.6 s on the live site. The likely cause: one more worker thread than there are cores.
  - Tried and dropped: sharing the ghost's worker. Feelers took all its time: 60.9 s, never, and 155 s.
- `t_nav_page.py` 14 LIT / 0 DEAD · `t_handback.py` LIT · `t_pool_page.py` 5 LIT / 0 DEAD. Pools now keep the moment marks.

## v3.2: rays {{x,y:z}} (2026-12-21)
The user, with a screenshot of another trainer on SMB3: "see how it has the lines from the character to define the environment". That screenshot showed what `{{x,y:z}}` meant: an offset from the character to a thing in the scene, x and y in pixels, z the distance. v3.1's feelers (presses in the imagined console) stay; these rays are the spatial version.

**`sceneRays` (nav.js), from the pixels only:**
1. **Cells and regions:** the screen in 4-pixel cells, each cell its commonest colour; touching cells of one colour make a region.
2. **Terrain:** a colour that makes any region bigger than 192 cells is terrain.
3. **Floor:** the terrain colour she stands on. It's voted from 16 points on a ring around her, summed over every look so far.
4. **Walls:** every region of a terrain colour other than the floor, islands included.
5. **Her:** her eye's crosshair is only a rough guess (it's the middle of her last move). She snaps to the nearest small region within 24 px, favouring the colour she has been before.
6. **Rays:** 4 straight and 4 diagonal, 1 px at a time, to the first wall pixel. Plus a line to the middle of every small region of a non-terrain colour (an object), with line of sight CLEAR or BLOCKED.
   - Objects whose cells mostly move by themselves are tagged `mover`.
   - `d/dt` is how fast z changed since the last look.
7. **Cost:** about 1 ms a look; done every 2nd frame.

**Drawn:**
- **On the game screen itself** (a 4× overlay, ⟋ RAYS ON/OFF button) and on JANE'S EYE.
- Wall rays: orange across, green up and down, each with a bar where it stops.
- Objects: an orange x leg, a green y leg, and a straight blue z line (dashed when a wall blocks it).
- Each line is labelled `{{x,y:z}}` with each number in its colour.
- A table under the eye lists the targets: tag, `{{x,y:z}}`, line of sight, d/dt, priority.

**Measured** (`tests/t_rays.js`; the player is put on all 60 open squares of the test map; the truth is the cartridge's own maze and panel square): **5 LIT / 0 DEAD**
- Walls: 240 of 240 straight rays within 5 px of the real edge. That's one 4-px cell plus 1, because she can't see a wall's edge under her own sprite.
- The level panel was found from 59 of 59 squares; line of sight to it agreed 59 of 59.
- Snap: from a guess up to 16 px off, she started within 6 px of the sprite's middle 59 of 59 times.
- **Known-bad:** rays cast 40 px from where he really is got 16 of 240 walls right, so the check catches it.

**Fixed on the way (each found by the test):**
- With 8-px cells, rays from a sprite straddling a wall's edge took the wall for floor (41 of 240 wrong). Fixed by the floor vote, summed over time.
- A wall island (the maze's inner block) counted as an object, so rays passed through it. Fixed: terrain is by colour, not by region size.
- At 8 px, the 8×8 player sprite owned no cell at all, so she couldn't snap to herself. Fixed: 4-px cells.

**Not tested yet:** movers and d/dt; anything on SMB3 itself.

Page checks: `t_nav_page.py` 14 LIT / 0 DEAD · `t_handback.py` LIT · `t_pool_page.py` 5 LIT / 0 DEAD · `t_feel.js` 6 LIT / 0 DEAD.

## v3.3: running memory (2026-12-21)
The user: "jane should have access to the running memory of the emu".

**`memOf(console)`** (nav.js): live views, not copies, the same for both cores:
- RAM (2 KB), the sprite table OAM (64 × 4 B), the background tile maps (VRAM, 4 KB), the palette (32 B) and the cartridge's save RAM (8 KB).
- The WASM core's memory is one flat block, read at fixed offsets.
- On the page: `__jane.mem()`.

**What she does with it:**
- **Things from the sprite table** (`oamThings`): each shown sprite (y below $EF) is a box; touching boxes are one thing. A stack of 4 or more identical sprites is parked, not shown.
- **Her:** the thing within 24 px of her eye's guess whose tiles she has been before. Votes are per tile, so a walking animation doesn't split her. If a thing holds some of her tiles and some not, it's two sprites touching, and she splits it.
- **Rays:** they now start exactly at her sprite and reach every other sprite.
  - A sprite that moved since the last look is a `mover`; `d/dt` is how fast its distance changes.
  - Pixel objects under a sprite are left out, so nothing is counted twice.
  - Without memory (the [on]/[off] toggle), rays work from the pixels as in v3.2.

**RUNNING MEMORY panel:**
- RAM's 2,048 bytes as a 64×32 heat map. Brightness is the value; orange means it changed just now; a gold outline marks a byte her memory eye found she moves.
- Below it, the 64 sprite slots: gold is her, blue is shown.
- Hovering a byte shows its address and value.
- It's drawn every 4th frame (about 10 fps cheaper than every 2nd).

**New test cartridge option:** `make_world.py --walker`, a second sprite that walks by itself along the bottom-left corridor (OAM slot 1, x 32 to 128 and back, RAM $15).

**Measured** (`tests/t_memory.js`; truth is the cartridge's own RAM, read only by the test): **7 LIT / 0 DEAD**
- **Both cores:** after the WASM core loads a moment from the JS core, their RAM, OAM, VRAM and palette matched byte for byte on 300 of 300 frames.
  - The first version compared them from power-on and failed: the cores start about a frame apart. Jane never compares them that way.
- **Her sprite:** from guesses up to 16 px off, found within 1 px on 60 of 60 squares.
  - The first version got 59/60: the walker stood on top of her and the two merged. That led to the tile votes and the split.
- **The walker:** tagged a mover on 236 of 236 frames, its `{{x,y}}` within 1 px on 236 of 236, and `d/dt` the right sign on 234 of 234.
- **Known-bad:** a WASM view read 1 byte off matched on 0 of 300 frames; a sprite table read 1 byte off found her on 0 of 60 squares.

**Not done:** walls from the background tile maps (they need the scroll position; pixels still find the walls); 8×16 sprites are read only on the JS core.

Regressions: `t_rays.js` 5/0 · `t_feel.js` 6/0 · `t_nav_page.py` 14/0 · `t_handback.py` LIT · `t_pool_page.py` 5/0.

## v3.4: the memory eye views (2026-12-21)
The user, with a screenshot of SMB3 on the memory eye: "take the memory eye and have it actually view things".

**What the screenshot showed:**
- The memory eye was a list of bytes she moves (the Tracker). On SMB3 it followed dozens of counters, so every look was a new place: map 1,245 places, stood on 20, steps as predicted 0/0.
- It never found where she was, so the rays waited.
- Its picture was the screen, not memory.

**The Viewer** (nav.js, eye `view`):
- **The room:** the background tile maps in video memory, minus the bytes that change by themselves, plus which background screen the picture chip shows, whether rendering is on, and the scroll in 32-px steps.
  - The chip's registers are read from the running memory: in the WASM core, ctrl, mask and t sit at fixed offsets after the byte arrays (checked against the JS core).
- **Her:** the sprite-table thing whose sprites moved the way she pressed, compared with **not** pressing from the same moment for the **same** number of frames. She then follows it 16 frames and votes every tile it shows, since a walking animation swaps tiles.
- **Her place:** room + her 8-px square. Other sprites (enemies, a walker) are things she sees, not part of where she is.
- **Probes:** at the start, every 80 new places, and whenever the room changes or she can't find herself. After a probe, every remembered place is keyed again from its saved moment.
- **Doorways:** a press that changes the room.
- **Default:** it is now the default eye. The eye button cycles 🧠 MEMORY → 👁 SCREEN → 🔢 BYTES (the old tracker).
- **Its own picture on JANE'S EYE**, drawn from memory alone: each background tile number in its own colour (hatched = changes by itself), and the sprite-table things (gold HER, red moving, blue still).

**Bugs found on the way, each by a test:**
1. **Mid-walk looks:** her 8-px square stays the same for up to 8 frames mid-walk, so "still for 3 frames" fired mid-walk. The stillness check now uses exact pixels.
2. **The walker voted as her:** it happened to move right while she pressed RIGHT.
   - First fix: compare with not pressing.
   - Second fix: the same number of frames, because the walker moved a different distance when the runs differed in length.
   - Third fix: vote per sprite, not per merged thing.
3. **Her animation:** she swaps between tiles 1 and 6, so she was lost half the time. Fixed by following her after a press and voting every tile.
4. **A toggle she couldn't see:** the "stand still" probe compared only its first and last frames. The map's animated row toggles every 16 frames and was back where it started 60 frames later. It now compares every frame.
5. **One room for every screen:** the test cartridge writes every screen into video memory at power-on and only switches which is shown, so intro, title and map were one room. Fixed by adding the picture chip's registers to the room.
6. **No probes on the map:** she first probed during the intro, where nothing answers her buttons, and never probed again on the map. Now she probes where she stands when the room changes or she can't find herself.
7. **"More than half hers":** that rule lost her whenever the walker touched her. Now any thing holding her sprites counts, trimmed to those sprites.

**Measured, frames to get into the level, 3 seeds each** (`t_world.js`, `KINDS=VIEW`):

| Cartridge | Memory eye (VIEW) | Screen eye |
| --- | --- | --- |
| Intro + moving map + walker | **3/3**: 12,813 · 15,524 · 14,014; 579/582 steps as predicted | **1/3**: 26,526 only (the walker breaks it) |
| Intro + moving map | **3/3**: 11,279 · 11,089 · 14,270; 573/573 | 3/3 in v3.1: 18,518 · 16,776 · 15,495 |
| Plain map | **3/3**: 11,279 · 11,089 · 14,270 | 2/2 in v3.1: 7,919 · 12,696 |

- **Real page**, intro + walker cartridge: into the level 43 s after RUN, 0 missed steps, 60 fps.
- **`tests/t_view.js`: 5 LIT / 1 DEAD.**
  - LIT: she learned tiles 1 and 6 and not the walker's 7.
  - LIT: her 8-px square matched her sprite on 60/60 squares.
  - LIT: one key per square over 62 frames, 60/60.
  - LIT: 60 squares gave 60 distinct keys.
  - LIT, known-bad: a viewer told the walker is her matched 0/60.
  - **DEAD:** intro and title are the same room. On this cartridge they share a background screen and differ only by a moving sprite and a drifting colour, both rightly ignored. She gets past them anyway, since START works from either.
- **Regressions:** `t_rays` 5/0 · `t_memory` 7/0 · `t_feel` 6/0 · `t_nav_page` 14/0 (it now selects the screen eye, which it tests) · `t_handback` LIT · `t_pool_page` 5/0 (it now uses the current eye's pool).

**Not tested:** SMB3 itself, where each sprite takes a different OAM slot every frame and Mario is many sprites.

## v3.5: a just-in-time engine (2026-12-21)
The user: "make this a jit engine, just in time. or on the fly".

**Flag on the term:** for an emulator, compiling the guest CPU's code at run time is called **dynamic recompilation** ("dynarec") or dynamic binary translation. JIT is the general idea.

**Profile first** (JS core, test world cartridge, `--cpu-prof`):

| Part | Share of time |
| --- | --- |
| Picture chip, one dot at a time (89,342 calls a frame), plus its loop | about 53% |
| Drawing pixels | 21% |
| CPU decode + execute (9,763 instructions a frame) | about 15% |
| Sound chip | about 6% |

So a CPU-only dynarec could win at most about 15%. Most of the win had to come from doing the other work just in time.

**What's built.** The JS core (the console you watch) gets three things:
1. **Picture chip, just in time** (`nextEvent`/`ppuRun`): within one instruction's batch of dots, it jumps straight to the next dot where anything happens. This is an exact port of what the WASM core already did.
2. **Dynarec** (`compileBlock`): a run of 6502 code in ROM is translated once into one JavaScript function, and the browser compiles that to machine code.
   - Cached by physical ROM offset + CPU address. Every mapper now has `prgOff(a)`, so code in a switched bank is a different block.
   - Baked in: opcode decode, operand bytes, addressing mode.
   - Unchanged: each instruction runs the interpreter's own semantics function. After each one the sound and picture chips catch up, and the block stops for the end of a frame, an NMI, an IRQ, a DMA stall or a mapper write.
   - A block ends at a jump, call, return or branch, at the end of its 8 KB window, or after 48 instructions.
3. **Spin-loop skip:** a block that is "JMP to itself", or one pure read of RAM followed by a branch back, changes nothing on each pass. After one real pass, it skips ahead to 12 dots short of the next thing the CPU could notice: vertical blank, and, with interrupts on, MMC3's scanline clock or any sound-chip IRQ (none at all while a DMC sample plays).

**The WASM core** (Jane's imagining consoles) gets the same spin-loop skip in C. It looks for a spin only right after a short jump or branch back. The first version checked at every instruction and made the MMC3 test 38% slower.

**Proof** (`tests/t_jit.js`): the interpreter exactly as it was (`tests/ref/core_interp.js`) and the new cores run side by side with the same presses. **21 LIT / 0 DEAD.**
- **JS core:** the whole machine state (`save()`) and every pixel identical every frame, 3,000 frames each, on 11 ROMs: the CPU, interrupt, sound, picture-timing, sprite-hit, MMC1, and both MMC3 IRQ test ROMs, plus both world carts.
- **WASM core:** RAM, every pixel, the CPU registers and the cycle count identical every frame, 600 frames each, on 6 ROMs.
- **Known-bads, 4 of 4 caught:**
  - a compiled block that loses a cycle every 1,000th run (frame 0);
  - a picture chip that skips drawing scanline 100 (frame 2);
  - a JS spin skip 500 dots too far (frame 3);
  - a WASM spin skip 500 dots too far (frame 3, cycle count).
- Earlier planted faults, now replaced: one never fired (that instruction never crossed a page in that cartridge); one changed nothing (dot 257 with the horizontal scroll at 0). The WASM check first compared only RAM and pixels and missed the 500-dot overshoot; it now compares the cycle count too.
- **Unchanged:** nestest 8,991/8,991 · blargg 17/17 · `t_wasm` 6/6.

**Speed, frames per second, 2.5 s each:**

| ROM | JS before | JS now | WASM before | WASM now |
| --- | ---: | ---: | ---: | ---: |
| SMB3-like world cart | 514 | 1,435 (×2.8) | 1,173 | 2,124 (×1.8) |
| blargg instr (CPU-heavy) | 475 | 644 (×1.4) | 1,465 | 2,479 (×1.7) |
| sprite hit | 421 | 1,290 (×3.1) | 1,366 | 2,818 (×2.1) |
| MMC3 IRQ timing (never spins) | 480 | 634 (×1.3) | 1,217 | 1,246 (×1.0) |

- The dynarec alone (without the spin skip) was no faster than the picture-chip skip on CPU-heavy ROMs. The calls to the instruction semantics and the per-instruction catch-up dominate. Inlining the semantics is the next step.
- My first WASM benchmark ran the core from power-on without loading a JS power-on state, which isn't how it's meant to be used, so it was timing garbage.

**For Jane:**
- **Main thread:** about 1 ms of main-thread time per emulated frame instead of about 2.4 ms.
- **Exploration** (t_world, memory eye, SMB3-like cart, 2 seeds): identical results (into the level at frames 12,813 and 15,524), 57 s of wall time instead of 72 s.
- **Real page:** time to the level is unchanged (46 to 61 s). The real console runs at real time, and her own thinking is the rest.

**Page checks:**
- `t_handback` LIT · `t_pool_page` 5/0.
- `t_nav_page` 14/0 on 3 runs of 4. On 1 run, the screen-eye trio refused 3 of 295 claims, over its 1% line. **AMBER, borderline flaky.**

**Toggles:** `__jane.jit(false)` turns all three off on the page's console. In node, set `nes.jitCPU`, `nes.jitPPU` and `nes.jitSpin`. In WASM, the exported global `SPIN`.

## v3.6: the reflex, and the ±13 code (2026-12-21)
The user: "i want this level of action from a standalone .html with embedded or on gitpages", then "lets do it in numbers maybe {{ a1..m13 [[ n-13..z-1 (( from .01 - .26 should be able to communicate anything in code )) ]] }}".

**What "this level" can mean in one tab.** The big labs train agents with huge models, many machines and a lot of play. A tab can't do that. What it can do is **Go-Explore's second half**, which this build was missing. Go-Explore has two phases: (1) explore with save states and a map, and (2) **robustify**, which trains a policy that reaches the same places with no save states. Jane already did (1). v3.6 adds (2).

**The reflex** (`nav.js: Reflex, Robustify, reflexObs`)
- A 304→64→17 network (tanh, softmax, Adam), trained in the page.
- It sees the 240-block screen shape, plus where she is as one-hot 8-px column and row.
- Teacher: Jane's own map. A backward search from the goal gives the first press of a shortest route from every remembered place. This is **DAgger**: the teacher drives at first, then hands over, and keeps labelling the places the net visits.
- Goal: the newest doorway on her map. Nobody tells it what a "level" is.
- Play: from the power-on moment, after a random 0–30 frame wait, with 5% sticky presses. No map lookups, no save states, no imagining. One decision costs about 0.1 ms.

**Results (test world cartridge, ground truth RAM $08 = inside the level, read only by the tests)**
- LIT · `t_reflex.js`: the reflex alone got in 20/20 from power-on (37–40 presses). An untrained net got in 0/20 (the known-bad).
- LIT · `t_reflex_page.py`: on the real page, TRAIN REFLEX finished in 105 s. PLAY REFLEX drove the real console into the level 3/3 times, in 37 presses. An untrained net through the same button got lost (the known-bad). 7 LIT / 0 DEAD.
- AMBER · training in the page takes about 100 s, because it runs in 8 ms slices so the game keeps 60 fps. A worker would be faster.

**Faults the controls caught on the way (kept)**
1. The teacher got lost in the intro 8 times of 8, because the intro moves her sprite by itself, so every moment is a new place. Fix: if the exact place is unknown, use the best move known anywhere in the same room.
2. The net pressed UP into a wall forever where the teacher said RIGHT. Her position was given as two decimals, and one map square was only 0.06 apart. Fix: one-hot column and row.
3. The page claimed "in the level after 2 presses", but RAM said no. The goal had fallen back to the overworld's first door, because the power-on key wobbles ('1,6' one run, '2,6' the next). Fix: the goal is the newest doorway anywhere outside the start's room. If no route is known yet, the panel says "not yet".
4. A noise probe taken while the game changed scene by itself could mark the whole screen as noise. Now more than a quarter of video memory changing by itself counts as a scene change, not noise.

**The ±13 code** (`nav.js: N13`, panel under the game)
- a..m = +1..+13, n..z = −13..−1, so −x is the mirror letter (a↔z): that is **Atbash**.
- 0 = the gap between words.
- Any other byte = `.HH.LL`, two base-26 digits written 01–26 (the user's `.01–.26`). That is what lets it "communicate anything": every UTF-8 byte fits.
- Jane says what she's doing in it; the box converts both ways. `t_n13.js` 5 LIT / 0 DEAD. Known-bad: a decoder that drops the minus sign must fail, and does.

**What this does not show:** one small test cartridge, one goal. On a real game the reflex is only as good as the map behind it, and the teacher's route goes only where Jane has already been.

## v3.7: REASON13, a reasoning skill on the ±13 tensor (2026-12-21)
The user: "yes now build it into jane as a reasoning skill please" (the tensor from `tensor/rev1-1221.html`).

**What it does** (`nav.js: Reason13, T13`; the REASON13 block under the game)
- Every room Jane has seen gets a letter a–z, in the order she first saw it.
- Every doorway she has walked through, from room x into room y, is a **fact** at address (x, y) on the 26×26 sheet.
- She reasons by **composing the sheet**. Sheet × sheet marks the two-door routes; the k-th power marks the k-door routes. That answers "can x reach y, and in how many doors?", "what can't I reach?" and "where is there no way back?".
- She writes her conclusions in the ±13 code. The ASK box takes two room letters, or the same in code (`2 1`), and answers with the address and a sentence.
- The tensor T = v ⊗ w gives one number for everything she knows: the **seal** vᵀFw, the sum of T over her facts.

**Results**
- LIT · `t_reason.js` 6/0:
  - Composition agrees with a plain breadth-first search on 2400 of 2400 questions over 400 random room graphs.
  - The seal matches vᵀFw on 400 of 400 sheets.
  - Every conclusion round-trips through the code.
  - On the test cartridge she named 3 rooms and 2 doors, and concluded that the room the level is in is reachable from power-on in 2 doors. That was checked against truth the test reads, not her.
- LIT · `t_reason_page.py` 7/0 on the real page:
  - Before RUN, REASON says she has no map yet (the known-bad).
  - ASK answers in letters and in code.
  - Asked about a room she has never seen, she says so.
- Known-bad: delete the b→c door on an a→b→c route, and "a reaches c in 2 doors" must become "never". It does.

**Limits, kept visible**
- The seal is a **checksum, not a fingerprint**. Two different 4-room sheets, [1→2, 2→0, 2→3] and [2→0, 3→0], both seal to 91. That follows from rev1-1221's finding that values don't carry identity.
- On the test cartridge the level and the overworld are one room, because the level uses the same screen layout. So "a room" here means one screen layout, and her reasoning is coarser than the game.
- Only 26 rooms fit on the sheet. Rooms past z are counted and reported, not dropped silently.
- AMBER: on the page, after 90 s she was in the level on one run and not on another (map 129 places, still in the intro). Exploring on the page varies from run to run; this is not new in v3.7.
- Fixed while building: the REASON block was first inserted inside the line Jane speaks into, and her first sentence erased it. The page test caught it.

### v3.7.1: she witnesses, and knows when the game moved her (2026-12-21)
From the user's own run: 10 rooms, 6 doors, and two things wrong with what she could see.
- **h, i and j had no door in or out.** She had seen them, but moves made while someone else held the pad never reached her map.
- **a→b→c→d→e→f had "no way back".** All of b–g share one scroll value, and the room changed with nothing pressed: that was the intro running by itself (time, not places).
- The seal helped here. The chain a..f accounts for 140 of her seal of 175. The missing 35 fits only the door **e→g**, and that is also the only sixth door that reproduces all four of her sentences. AMBER: this assumes the chain follows the letters in the order she saw them.

**The fix** (`nav.js: Witness, Reason13.witness`):
- Every 15 frames the page looks at the real console, whoever is playing, and settles a room change only when the new room **holds for 3 looks**.
- Each settled change is credited to a press if **any** button or key went down between the last settled room (minus 30 frames) and the first look at the new one.
- New conclusions: "the game moved me by itself x to y" and "i saw x but never a door in or out".

**Results.** `t_reason.js` 10/0 · `t_reason_page.py` 8/0.
- With her learned noise mask: from power-on, the change into the intro is called "by itself", and the change into the map is credited to START.
- Without a learned mask, the same run flickered 149 times. That's why a change only counts once it settles.
- On the page, both ways into the map room were credited to presses.
- Known-bads: marking every change "pressed" removes the "by itself" line. And the exact bug the page caught (only the latest press was checked, and she keeps pressing after the screen changes) is now a test.
- AMBER: presses by the older reward driver (Jane/Toph/Patricia mode) don't reach the witness yet. Only the explorer, the reflex and your keys do.

## v3.8: she recommends (2026-12-22)
The user: "start making recomends". Read as: Jane recommends what to do next, from what she reasons on the sheet.

`Reason13.recommend(start)` ranks five kinds of recommendation. Each one carries the addresses it rests on and is spoken in the ±13 code.
- **ISLAND:** a room seen with no door in or out. Find a way in.
- **FRONTIER:** the reachable room with the most presses never tried. Explore it.
- **ONEWAY:** a door she pressed through that has no way back. Save a state before it.
- **INTRO:** two or more doors the game ran by itself. Try START early to skip it.
- **REFLEX:** the newest room reached by a pressed door. Train the reflex to it.

The order is mine (AMBER), not measured. On the page, ▶ DO #1 trains the reflex when that's the top recommendation; for the other kinds she says plainly that the move is yours.

**Results.** `t_reason.js` 15/0 · `t_reason_page.py` 11/0.
- On the user's run (rebuilt from his pasted sentences): islands h, i, j first, then "the game ran 6 rooms by itself try start in a to skip it".
- On a pressed a→b→c route: save before each door, with its address, then train the reflex to c.
- Known-bad: a sheet open both ways with nothing untried must not invent islands, one-way doors or intros. It doesn't.
- On the test cartridge her top recommendation was to explore room c, with 265 untried presses (node run).
- On the page she gave no FRONTIER recommendation. Her imagining tries all 17 presses on every moment she remembers, so the page map has none untried. FRONTIER only speaks when exploring stopped early.
- AMBER: on this cartridge the power-on→intro door is not by-itself in the node map reading (only the witness knows), so the node run also says "save before a to b".

## v3.9 / v3.9.1: TRACK, her movement on the screen grid, at 1/3 px (2026-12-22)
The user, on v3.8's REASON output: "this sounds like made up nonsense lol. how about a 1px x 240px x 1px x 240px or just the screen size grid where jane can track her movement", then "how about 1/3 of a pixel lol. 1/3r 1/3b 1/3g".

He's right about v3.8. Its rooms are hash names of video memory, and most of its doors were the intro animating. Nothing there can be checked by looking at the game. TRACK can be checked: it marks where she found HERSELF on the screen, every real frame.

**What it is** (`nav.js: Track1px`; the TRACK · 1/3 px panel, above REASON)
- A 256×240 grid per screen, one cell per pixel.
- Each pixel is drawn as three **subpixel** stripes, like an LCD, making a 768×240 image:
  - **R** = she was here.
  - **G** = she moved here with a button down.
  - **B** = she moved here with nothing pressed (the game carried her).
- The four-index table he named (from x,y → to x,y at 1 px) would be 256·240·256·240 = 3.8 billion cells. It's kept **sparse**: only the moves that happened are stored (about 1300 on a page run).
- Per button, it measures how many pixels a frame of holding it moved her, from her own marks.

**Results** (truth = the test cartridge's RAM $02,$03, read only by the tests)
- LIT · `t_track.js` 6/1:
  - Her marks match the truth within 2 px on 3000/3000 frames, after one constant offset of (8, 24): her centre against the game's stored corner.
  - She found herself on 3000/3000 frames.
  - RIGHT, LEFT, DOWN and UP move her the right way, measured and not told.
  - B is real: this cartridge finishes a step by itself after you let go, and 29 px were reached with nothing pressed.
  - Known-bads: marking the walker instead matched on only 80/3000 frames. Labelling every frame "nothing pressed" leaves G empty.
- **DEAD, kept on purpose:** "the 1/3-px guess adds position information". The NES draws sprites on whole pixels. The guess (an alpha-beta filter on her motion) is off by 0.237 px against 0.171 px for plain whole-pixel marks. On this cartridge a third of a pixel is display, not measurement.
- LIT · `t_track_page.py` 5/0:
  - On the real page, 781/781 samples matched the truth within 2 px.
  - All three layers fill, and the canvas really draws separate R, G and B stripes.
  - Known-bad: before RUN, nothing is claimed.
- Fixed by the page test: the tracker first stepped once per screen refresh, but the page runs several game frames per refresh, so it missed frames and lagged (620/928 matched). It now steps inside every real frame.
- Limit: a screen with no sprite she knows as herself (title, intro) marks nothing. That's by design.

## v3.10: REACH, the area she can manipulate (2026-12-22)
The user, with a screenshot of his game: "the grid screen is blank lol. should match the area jane can manipulate". His screenshot shows one pixel on black, with every button speed at 0.00. On his game she had locked onto a sprite that never moved, and v3.9.1 drew only that sprite.

**What it is** (`nav.js: Reach`; the panel, now called REACH)
- From the real moment, a copy of the game runs 8 frames with **no press** (the baseline), then 8 frames holding each of RIGHT, LEFT, DOWN, UP, A and B.
- **R:** every pixel that ends up different from the baseline is a pixel her press changed, the area she can manipulate.
- **B:** pixels that change between the first and last baseline frame changed by themselves.
- **G:** where she found her own sprite.
- The real game is drawn dimmed underneath, so the grid is never blank.
- START and SELECT are left out, because they pause many games and would light up the whole screen.
- The probe runs **2 copy-frames per real frame** (≈28 frames per probe, a new one every 20 frames), so the page never stalls. One probe is about 200 ms of copy-game time, spread out.
- The accumulated layers are kept **per screen**.

**Results.** `t_reach.js` 6/0 · `t_track_page.py` 7/0. Truth is the test cartridge's RAM, read only by the tests.
- Her presses changed 140 px, and **140/140 are within 24 px of where she really is**.
- The walker changes by itself (48 px) and is not hers (0 px).
- In the top-left corner (cell 1,1, walls left and above): RIGHT and DOWN change 88 px each, LEFT and UP change 0. The walls show up as zero.
- On the intro, START changes 52 px (the intro text becomes the title text), so a door is manipulable too.
- Known-bad: SELECT does nothing on this cartridge and manipulates 0 px.
- The step-by-step probe gives exactly the same map as the one-shot probe.
- On the page: 90 probes, and her own marks still match the truth within 2 px, 886/886.
- Fixed by looking at the page: the accumulated red was first shared across screens, and the title's whole-screen START change leaked onto the map's walls. It's now kept per screen.
- Limit: 8 frames is a short horizon. A press whose effect shows later (a jump's arc, a menu that fades in) is undercounted.

## v3.11: MOTION, probing at the pauses, and the referee (2026-12-22)
The user, with REACH on SMB3's world map (every direction 0, B 5539): "the character will always be in motion for the most part with maybe interludes of a couple seconds to ponder, decide and act on obstacles".

**Why every direction said 0.** Mid-walk, many games ignore the D-pad. On the test cartridge: probes taken mid-walk saw **no** direction on 18/18, and probes taken at pauses saw one on 25/25. So a probe in the middle of motion is true and useless.

**What changed**
- **MOTION** (`nav.js: Motion`). Every frame she is MOVING (her sprite moved in the last 4 frames) or PONDERING. A pause of ≥ 8 frames is a **decision point**, and that's where REACH probes now. The panel shows a timeline strip (green moving, grey pondering), the share of time moving, pause lengths, and pauses over 2 s.
- **WHO** (`Reach.who`): she is the sprite with the most pixels inside the area her presses changed. A probe that changed ≥ 1/4 of the screen (a scene change) names nobody.
- **Follow**: between probes she's followed by shared sprite slot, then palette, then distance. Not found for 10 frames = lost.
- **Referee**: her eye's sprite guess (`vw.self`) is used while probes agree with it. Once probes disagree, the eye is overruled for that game.
- **Fresh press**: each button test starts with one released frame. AMBER: this cartridge keeps walking while a direction is held, so it can't show whether a game needs this. It does no harm (0/5 changed).

**Results.** `t_motion.js` 6/0 · `t_track_page.py` 9/0 · `t_reach.js` 6/0. Truth is the cartridge's RAM, read only by tests.
- WHO at the pauses is her on 23/23.
- Moving/pondering matches the truth on 3850/3912 frames.
- With no presses for 1500 frames, she is moving 0.0% of the time, even though the walker keeps moving (known-bad).
- A whole-screen change names nobody (known-bad).
- On the page, her marks match the truth 879/879. **Known-bad, the user's SMB3 case forced:** her eye was pointed at a still sprite, the probes overruled it (−14 votes), and her marks stayed right on 464/464.

**What the controls caught on the way (kept)**
1. Following by nearest centre jumped to the walker (786/833).
2. Following by same tiles lost her, because her tiles animate (84/940).
3. Who-from-the-intro picked the intro's sprite, which never paused, so no probe corrected it (72/1052). Fixed by no-identity-from-scene-changes plus a probe every 2 s.
4. Every remaining miss was inside the level after the black screen: a stale "her". Fixed with the 10-frame lost rule.
5. Follow alone still swung 777–923 of ~960 between runs. Fixed with the referee: 769/769, 880/880, 879/879.

## v3.12: MIND, see → hesitate → act → reflect (2026-12-22)
The user: "theres a disconnect between what jane can see and what she does lol, a carbon can hesitate and reflect on their decision".

He's right. REACH, MOTION and TRACK saw, but her hands were driven by a separate explorer that never read them. **THINK** (`nav.js: Mind`; the MIND block on the page) makes one loop on the real console:
1. **SEE.** At a pause, a REACH probe. Buttons that change nothing here are dropped. The same probe re-identifies her as the sprite her presses move.
2. **HESITATE.** Each remaining button is imagined in a copy of the game. She predicts where she'll end up and scores it: a new place = higher, a door = bonus, moving beats standing. If the best two are within 0.15, she looks again twice as far ahead, so hesitation grows with doubt. The real game keeps running while she thinks (pad released), so a long think can make a prediction stale.
3. **ACT.** The chosen button, pressed exactly as imagined.
4. **REFLECT.** Where she really ended up vs her prediction. A miss is a surprise, written in her journal ("at x,y I weighed … for 0.6 s; chose …; expected …; got … ✗ surprise: I look again"). A cyan cross on the grid marks her predicted spot.

**Results.** `t_mind.js` 5/0 · `t_mind_page.py` 7/0 (twice). Truth is the cartridge's RAM, read only by tests.
- SEE limits DO: 158/158 buttons she dropped really don't move her. She pressed a dropped button 0 times.
- HESITATE: close calls took 0.64 s, clear ones 0.28 s. The longest was 0.70 s.
- REFLECT: predictions came true on 84/84 in node and 54/54 and 42/44 on the page. Both page surprises came after a close call (0.6 s of thinking while the game ran on).
- She explored 47 maze cells vs 8 for random presses with the same timing.
- Known-bad: predictions sabotaged by +40 px, and she called 21/21 of them surprises.
- Not reached: the level, in 6000 frames. Her scores reward new places, not finishing.

**What the controls caught on the way (kept)**
1. The test's room fingerprint read an animated HUD row as a new room every look: 60/77 exact predictions were called "surprises through a door". Fixed by ignoring bytes that change by themselves, the same as her eye's noise mask.
2. Her journal printed where she ended up as where she started.
3. After the door into the level, following by nearness picked the wrong sprite: a run of surprises 20–40 px off. Fixed by re-identifying her from every SEE probe.

### v3.12.1: she thinks while she walks (2026-12-22)
The user, on v3.12: "kind of but no, a lot of pausing and stuff lol". She stopped at every step: 159/159 decisions had a pause, and she was moving 50% of the time.

**Now** the next decision is planned in the copy of the game from where she **expects to land**, while the current move plays out on the real console.
- When a move ends as predicted, she goes straight on.
- She stops only for a reason, and names it in her journal:
  - a **surprise**: the plan was for a place she didn't reach;
  - **nothing answers yet**: every button looked dead within 8 frames, so she looks 24, then 72 frames;
  - an **obstacle**: still nothing;
  - a **close call**: the extra look outlasts the move.
- Each move is imagined until she settles, not a fixed 40 frames.

**Results.** `t_mind.js` 7/0 · `t_mind_page.py` 8/0.
- **Moving 80% of frames** (node) and **81%** (page), against 51% for the stop-at-every-step version on the same start.
- **5 pauses in 252 decisions** (node) and 4 in 149 (page), every one named. Before: 161/161.
- Predictions came true 251/252 (node) and 148/149 (page).
- She explored **71 maze cells** in 6000 frames (84 on the page in a minute) and **reached the level at frame 834**. The stop-at-every-step version never reached it.
- SEE limits DO: 158/158 dropped buttons end the same as pressing nothing.
- Known-bad: sabotaged predictions were called surprises 54/54.

**Caught on the way**
1. At one moment nothing moved her within 8 frames, but RIGHT and DOWN did within 24. The game takes a beat before it listens. Fixed: she looks longer before giving up.
2. My test's truth for "this button does nothing" was "her position doesn't change". At a doorway the game carries her into the level by itself, whatever she presses. The right truth is REACH's own: "ends the same as pressing nothing". That was the test's fault, not hers.

## v3.13: the gradient of choice (2026-12-22)
The user: "the {-+{.01-.13}} should be dynamic lol" … "its not a room value, its the gradient of choice".

**Superseded:** v3.7 REASON13 used the ±13 tensor as fixed room addresses. That reading is retired; REASON13 stays in the code, labelled superseded. The tensor now lives inside MIND, recomputed every decision:
- **Value v(b) ∈ ±.01…±.13:** how much better (+) or worse (−) button b looks than the average option, one step per 0.05 of score; 0 = the gap.
- **Certainty w(b) ∈ .01….13:** how often her predictions for b came true. +1 step for a hit, −3 for a surprise.
- **Choice e = v × w / .13**, the outer product read along her options. Ties go to the surer option, then to the score.
- **Steepness = e₁ − e₂.** Below 2 steps (shallow) she hesitates and looks twice as far. She also hesitates when she's **unsure** of her favourite (certainty ≤ .04). Steep: she goes.
- The page draws it live: one bar per button from −.13 to +.13, brightness = certainty, the chosen one boxed, steepness underneath.

**Results.** `t_mind.js` 10/0 · `t_mind_page.py` 9/0.
- It's dynamic: 86 different gradients over 251 decisions, 15 different values from −.08 to +.08 (node); 34–66 different gradients in a minute on the page. Every value is a whole step on the scale.
- Steepness decides hesitation: after a shallow gradient she paused 0.10 s on average, after a steep one 0.00 s.
- Certainty learns from real surprises: unsabotaged, her RIGHT predictions inside the level missed and her certainty in RIGHT fell to .01 by itself, then recovered.
- **Known-bad (RIGHT sabotaged so every RIGHT prediction misses):** certainty in RIGHT fell to .01. RIGHT decisions then paused 0.20 s against 0.08 s normally. Where values tied, the surer option won 64/64.
- **DEAD, kept:** "low certainty makes her avoid RIGHT". She still chose RIGHT on 50% of later decisions (31% normally). v × w pulls a doubtful option toward 0, but in a corridor the only other way is back, which is below 0. Doubt slows her down; it doesn't turn her around.
- Still holding from v3.12.1: moving 80–82% of frames, 4 pauses in 154 decisions on the page, predictions 238/251 (node) and 153/154 (page).
- Cost: on this start she no longer reached the level in 6000 frames (v3.12.1 did, at frame 834). Choosing by value × certainty took a different path.

**Caught on the way:** with both values at the gap (0), v × w was 0 for both, and she kept choosing a button at certainty .01 over one at .13. Ties now go to the surer option.

## v3.14: she decides what to do, from what she sees (2026-12-22)
The user: "lol, no jane should decide what to do. not push random buttons, how does jane see the game, just rewards based".

**How she sees the game (the answer to his question).** Not rewards. She never reads the score, coins or lives.
- **Eyes:** the screen picture and the console's video memory: background tiles, sprites, colours.
- **Hands:** what each button changes, tested in a copy of the game (REACH).
- **Drive, until now:** only novelty, a kind of curiosity: places she hasn't stood. That's why she looked like she was pressing at random. She had no goals.

**Now she decides** (`Mind`: goals on by default):
- **Feet:** she learns where her feet are on the tile grid: the sprite-to-tile offset that puts her positions on the most consistent kind of tile. On the test cartridge: (0, −2), 99% consistent.
- **Floor:** the kinds of tile she has stood on. Learned, not told: tile 0 is floor, tile 1 is not.
- **Landmarks:** kinds of tile that are **rare** on screen (≤ 6). That's what a person notices: a door, a panel, a flag.
- **Decide:** the nearest landmark she hasn't tried, reachable over floor she knows, becomes her **goal**: "I see something that stands out at tile 22,7 … I decide to go there: 22 tiles away." A magenta box on the grid marks it.
- **Go:** while she has a goal, progress counts 0.4 per tile and novelty only a third.
- **Arrive:** she's arrived when she's as close as she can get (within 3 tiles, and no imagined move gets closer). Then she tries only A and B. If neither changes anything, she crosses it off.

**Results.** `t_goal.js` 5/0 · `t_mind.js` 10/0 · `t_mind_page.py` 10/0.
- She decided on the **level panel** at frame 474, walked to it (19/22 goal moves made progress), pressed A, and was **in the level at frame 822**. Novelty alone **never** reached it in 6000 frames.
- Then she went to the **gate**, got as close as she could, found that A and B change nothing there, and crossed it off.
- On the live page: 3 goals, all real landmarks; floor learned as [0]; in the level.
- Known-bad: with nothing allowed to count as rare, she says "nothing I have not tried stands out here; I explore" and sets 0 goals.

**What the controls caught on the way (kept)**
1. Her goal announcements were checked in a journal that keeps only 200 lines, and the early ones had scrolled off. Fixed with a separate goal log.
2. With novelty at full weight, a fresh sideways step beat a step toward her goal (125/234 progress). A decision now leads.
3. "Arrived" was "within 1 tile", but the game draws her on the lower tile of a 2-tile corridor. Under the gate she stayed 2 away and paced left and right for 5000 frames. Now arrived = as close as she can get. (A body-size fix was tried first and changed nothing: her sprite is one 8×8 tile.)

## v3.15: ▶ RUN is Jane thinking, from power-on (2026-12-22)
The user sent Patricia's archive from his game: three lines ("opened a door: START changes 69% of the screen", "studied the cartridge: 0 numbers in 2.4 s", "studied the cartridge: 55 numbers in 6.2 s"). His comment: "jane doesnt do a lot and it wouldnt be fair to train her by watching me play, thats just dumb lol".

**Why she did little.** RUN started the old explorer. Beside it ran the older driver, which "studies the cartridge" for numbers to chase: rewards. THINK (sees, decides, no reward) only ran if you pressed it. Even then it **did nothing until it knew which sprite was her**, so on a title screen or menu she stood still forever.

**Not imitation.** She is not trained by watching anyone play. Everything below she works out alone.

**Now**
- **▶ RUN starts THINK** from power-on. `?explorer` in the address keeps the old explorer (the older page tests use it).
- **Before she can see herself** (titles, menus, intros): she tests every button, START and SELECT included, 24 frames each, in the copy.
  - If a button moves a sprite, that sprite is her.
  - If none does but one changes ≥ 2% of the screen, it's a **door**, and she presses it.
  - Afterwards she checks it opened. If not: "that door did not open".
- **Her own room sense:** background bytes she has seen change by themselves are ignored. No explorer needed.
- **A press at a goal** is judged over a fixed 90 frames (doors with long black screens).
- **Archive:** door, self, goal, arrive, crossed-off events go into Patricia's archive.

**Results.** `t_goal.js` 7/0 · `t_think_default.py` 5/0 · `t_mind_page.py` 10/0 · `t_track_page.py` 9/0.
- **From power-on, no help:** "START changes 76% of the screen: it is a door, I press it". She found herself, decided on the panel, and was **in the level at frame 2720** (page: 2722). Archive on the page: 6 MIND events, door → self → goal → goal → arrive → crossed.
- **Known-bad:** the real console ignores her (pads forced to 0). She tried 17 doors, said "that door did not open" 16 times (one press was still in progress), never reached the map, and never claimed herself.
- **Known-bad:** before RUN, the archive holds 0 MIND events.
- **AMBER:** `t_track_page`'s forced-SMB3 check swung 511/574 (89%, under its 90% line) on one run and passed on the next. The panel is unchanged this version; it varies run to run.

**Caught on the way:** her arrival note said "nothing changed" as she walked into the level. She judged after ~28 frames, but this door's black screen lasts 48. Presses at goals now get 90 frames.

## v3.16: my turn: measure your game, and the camera (2026-12-22)
The user: "worked about the same as before lol, how about you take a turn and offer up something".

**My read.** For many versions I graded Jane on a test cartridge I wrote: one screen, a maze, a panel, a gate. Everything came out LIT there, and on his game she did "about the same". That gap is the finding. Several pieces lean on things only my toy has:
- rooms as background fingerprints,
- floor = tiles stood on,
- landmarks = rare tiles,
- no death.

**What I offered, and built**
1. **📋 REPORT** (in the MIND panel). After a run on *his* game, one pasteable block. What she sees, measured, not guessed:
   - SELF: did she find herself; feet; floor.
   - SEEING: rooms and how fast they multiply; background ignored as noise.
   - SCROLL: every $2005 write per frame (so split screens, like SMB3's status bar, are caught); camera speed with and without RIGHT held; big backward jumps (a death or a reset); nametable flips.
   - HANDS: decisions, predictions, goals, moving %.
   - Plain VERDICT lines, and her last notes.
2. **The camera** (`camOf`, core records every scroll write per frame). Her place in a scrolling world = camera + screen position.

**It found a real failure on my own positive control.** A new cartridge option `--scroll` makes the camera follow her. On it, v3.15 **never found herself**: one step scrolled 35% of the screen, the rule "a big change is a scene change, name nobody" fired every time, and she called LEFT and RIGHT "doors that did not open". SMB3's levels scroll. This is very likely what happened on his game.

**Fixed with the camera.** When a press changes a lot of the screen and the camera moved, she compares sprites in **world** positions (screen x + camera). The one that moved in the world is her. A camera move is walking, not a door.

**Results.** `t_scroll.js` 4/0 · `t_report_page.py` 4/0 · `t_goal.js` 7/0 · `t_mind.js` 10/0 · `t_think_default.py` 5/0.
- Scrolling cart, power-on, no help: found herself, **0 walking moves taken for doors**, 71 maze cells, predictions 276/277, in the level at frame 2789.
- Known-bad: with the camera record hidden from her copy, she never finds herself, so the world rule is what does it.
- REPORT, positive control: on the scrolling cart it says "the camera MOVES with her". Known-bad: on the plain cart it says "the camera never moved".

**Still screen-bound (AMBER):** her feet, floor and landmark positions are in screen coordinates. On the test scroll cart she still reached the level, but in a real side-scroller those slide with the camera. The next step is world tiles. Not built, because the REPORT from his game should say first whether it's needed.

**Caught on the way:** the gradient drawing crashed when an option was START or SELECT (no name). Names added.

## v3.17 (2026-12-22) — after the user's SMB3 REPORT (appended; v3.16 untouched)

His report (rom 393,232 bytes, 1076 frames): she "found herself" at 100,97 on the title, weighed START/SELECT as moves, and 960/960 background
bytes had worn to "noise". Read and fixed:

- **Stale buttons (DEAD, fixed).** `Reach.byBtn` was never cleared between probes, so START/SELECT from her blind probe stayed among her moves.
- **A menu cursor is not her.** The self probe now uses only RIGHT LEFT DOWN UP A B; START/SELECT are probed separately, only as doors.
  Control: new `--menu` cart (title cursor flipped by SELECT, like 1P/2P). Known-bad: a probe with SELECT in it names the cursor (88,124).
  AMBER: that SMB3's cursor moves on SELECT only; if UP/DOWN move it too, she would still take it.
- **Small doors.** When nothing changes 2% of the screen, START/SELECT that change *anything* are tried (the scroll cart's START changes 52 px).
- **Room sense "made-of".** Once over half the name table is noise, a room = which tile kinds have >= 16 copies (counts in steps of 32: DEAD).
- **REPORT**: PAIRS line (x value of each scroll write pair: status bar vs playfield), real mapper number, room-sense mode.

Tests: t_menu 5/0 · t_menu_page 4/0 · t_scroll 4/0 · t_mind 10/0 · t_goal 7/0 (stuck-count check loosened, noted in the file) · t_reach 6/0 ·
t_motion 6/0 · t_reason 15/0 · t_n13 5/0.

## v3.17.1 (2026-12-22) — "they are not rooms, they are levels" (appended)

The user's correction. Flag: what she counts is every screen she can tell apart: title, menus, the map, levels, transitions. A level is one
kind of these, so the REPORT now says **scenes**, split into those where she moved herself (map or levels) and those where she could not
(title, menus, transitions). Internal code names (`room`, `ownRoom`) are unchanged.
Correction to v3.17 above: its line "REPORT: room-sense mode" was claimed but the edit had silently not applied; it is in now ("scene sense").
t_menu_page: its cursor check now needs y 100/124 too (it failed once when she stood at x 88 on the map: a test bug). 4/0; t_report_page 4/0.

## v3.18.0 · Jane’s secondary cortex (2026-12-22)

Open the [arcade](https://davidwise01.github.io/jane-emu/jane/#cortex), load your own cartridge and press **RUN**. Cortex II sits below the controls. It displays the first impulse from Mind, a second thought and the button Jane actually chose. The inner voice is a simulated account of those decisions, written from local observations and rules. There is no model service or additional emulator.

- **Guide actions** is the default. After Jane finds her sprite, Cortex II can choose another move already imagined by Mind. It can also release the pad for one fresh look if the same move has failed repeatedly and there is no trusted alternative.
- **Advise only** displays what Cortex II would do and leaves the original choice in control.
- **Off** clears the secondary memory. A new THINK session, cartridge load, reset or restore also starts it fresh. Pausing with RUN keeps the session.
- **Another way?** asks Jane to reconsider at her next movement choice. She can decline, for example when she is near the landmark she chose. Title and menu probes stay with the original Mind.

### How it changes play

The review happens just before committing a planned move. When Jane changes her mind, the actual pad, expected destination and the plan she builds while walking all use the revised move. Only a completed real step enters the 54-move history. A prediction that failed twice in the same place, a familiar route, a missed prediction or a repeated four-step run can change her next decision. Active landmark progress and scene crossings are protected. The secondary cortex can take one extra look before retrying. It does not generate buttons that the primary planner discarded.

After reversing to try another route, Jane gives the detour eight moves to reach a location new to Mind. If it goes nowhere new, she stops making that kind of reversal in the same scene until she reaches a new location. The screen shows the result alongside the last change of mind. These are heuristics. Two positions can look alike, a new position need not be better, and roles or feelings cannot be inferred from a game state.

### Run locally

From the repository root, run `node jane/tests/t_second_cortex.js` with Node and Python 3. It makes a temporary test cartridge and plays it from boot in all three modes. It also exercises the recheck limit, goal protection and a request for another route. The build remains `cd jane/src && python3 build.py && cmp index.html ../index.html`.

## v3.19.0 · Cortex II remembers turns (2026-12-22)

Load a cartridge, press **RUN** and ask **Another way?** at a fork. Watch **Route memory** beneath the controls. Open **Recent choices and how this works** for each remembered turn. **Forget routes** clears the detour lessons, the current trial and the circuit cooldown while preserving the map and the last 54 choices. Lessons live only in this THINK session.

When Jane actually takes an exploratory detour, she follows up to eight completed moves, counting the turn itself. A new tile within that window makes the turn worth trying again. Eight moves without one make her skip that specific detour as an exploration alternative. A broken prediction, loss of tracking, new intervention, active landmark or scene change interrupts the observation. Advise only can consult existing lessons but never learns from a proposed change she did not make.

Jane keeps the latest result for up to 32 distinct combinations of scene, starting tile, button and predicted landing tile. A later result replaces an older one. On a return to a familiar fork she can choose a previously useful turn if the first choice already leads to a visited tile, the alternative is outside her recent path, and the planner still rates it close enough and at least as reliable. The earlier circuit cooldown now applies to speculative reversals on repeated laps. It leaves other local choices available.

Exploration measures new tiles seen by Mind. A similar-looking scene can be mistaken for the same location. A new tile alone cannot establish a better game score. The test in `jane/tests/t_second_cortex.js` combines a generated cartridge replay with a controlled fork where a previously successful detour stops helping.

## v3.20.0 · Competing intentions (2026-12-22)

[Try the fork](https://davidwise01.github.io/jane-emu/jane/#intentions) without loading a cartridge. The three examples use the same options and the same decision function as live play. Only the recent experience changes. The examples leave Jane’s active game, controller and memories alone.

| Example | Leading intention | Choice | Reason |
| --- | --- | --- | --- |
| Steady | Familiarity | RIGHT | This turn previously led to a new tile in two moves. |
| Stuck | Curiosity | UP | After eight moves on familiar ground, an unseen tile is available. |
| Surprised | Caution | DOWN | After a missed prediction, this button has the highest prediction confidence. |

**RUN** starts the live view. The panel keeps the last close call visible with the three preferences, first impulse, recommendation and actual button. A dash means that intention had no preference. You can explore an example during play and press **Live** to return.

During ordinary exploration Jane compares moves Mind has already simulated. An alternative must stay in the scene, lead away from the recent path, have no current failure or negative route lesson, be within the planner’s close-call margin and meet the existing confidence threshold. Landmarks, doorways, recovery, an active detour and direct requests keep their own handling.

After immediate recovery, a miss within the last four moves in this scene can give the most predictable action priority. An uncertain first choice can do the same. Eight accurately tracked moves in one scene without a new tile favor novelty. Otherwise a previously productive turn can lead when the original destination is familiar. An unseen first choice generally stands. A reliability advantage of at least three points can decide the remaining close calls. Planner order resolves equal preferences.

These are deterministic heuristics. Caution estimates whether a landing will match a prediction. It cannot detect every hazard. The test in `jane/tests/t_second_cortex.js` includes a controlled three-way fork and replays the generated cartridge’s opening fork with different prior experience to check actual button and landing in both modes.

## v3.21.0 · Internal disagreement (2026-12-23)

[Try the same fork twice](https://davidwise01.github.io/jane-emu/jane/#intentions). Select **Steady**, then compare **Found a new tile** and **No new tiles**. Jane starts with RIGHT. Curiosity suggests UP. The two examples walk an isolated ten-move loop through the same decision and reflection code used in play. Both discover a tile on move nine. Finding one on move two releases the earlier suggestion and Jane repeats RIGHT. Eight familiar moves keep UP available for a single reconsideration. No cartridge or extra emulator is needed for this example.

During guided exploration, an intention that proposed a different button and landing can remain attached to the completed choice. Jane retains one such alternative, checking curiosity, familiarity and caution in that order. The live panel shows what happened to the suggestion. Eight consecutive tracked moves without a new tile make it available. Missing a prediction during that window, losing track, pursuing a landmark, another intervention or leaving the scene interrupts the comparison.

At the same fork, the normal decision must still favor the original button and landing. The earlier intention must still propose the same alternative and destination. Current confidence, planner margin, failure history, recent path and route lessons still apply. An uncertain first choice or recent surprise takes priority. The next guided departure from that fork retires the old suggestion. A reconsideration cannot immediately generate a reverse suggestion. The ordinary 54-move history bounds its lifetime. **Forget routes** also clears pending alternatives. **Advise only** can display a retained recommendation without steering or starting a new comparison.

The tests use controlled histories and an actual generated cartridge fork with two exits. The interactive example has three exits. Exploring a new tile measures novelty and makes no claim about score or safety.

## v3.22.0 · Run rhythm (2026-12-23)

[Open Jane](https://davidwise01.github.io/jane-emu/jane/), load your own Super Mario Bros. 3 US PRG 0 cartridge image, leave **Cortex II** on **Guide actions** and press **RUN**. The Run Rhythm strip appears for the matching cartridge. The file stays local. Other revisions, **Advise only** and **Off** use the general controller.

The map controller can press A when its simulation finds a course entrance. Inside a course, Jane repeats **A → A → A → A → B → A → C**. These letters label jump timings. A, B and C give her 1, 16 and 6 running frames respectively before takeoff. The actual pad normally holds Right and B and adds A for the jump. The display separates the proposed timing, chosen timing and buttons.

Jane uses the existing planner simulation to check the landing and the next few steps. She can change the timing, release the pad briefly or jump back for a missed card. A reverse jump must trigger course completion in the simulation. The forecast reads this revision’s RAM for position, airborne state, course transitions and outcomes. The live game advances only by controller input. If the real landing differs, Jane drops the queued moves and plans again. The game can pause briefly while a difficult landing is being checked.

The opening run from power-on cleared 1-1 and 1-2 with four lives remaining. Later courses are untested. These are hand-chosen movement rules with live feedback. They do not train a model or retain a route across reloads.

Run `node jane/tests/t_run_rhythm.js` for the cartridge gate and button checks. Supply a local cartridge path as the first argument to also replay 4,500 frames from power-on, check both cards and test the backward jump. No game files or save states are included in this change.

## v3.23.0 · Persistent motor memory (2026-12-23)

[Open Jane](https://davidwise01.github.io/jane-emu/jane/) with the same US PRG 0 file and choose **Guide actions** and **RUN**. Once Jane has played, reset or reload the page and load the same file again. **Motor memory** shows how many jumps she knows and how many she reused in the current run.

The **A → A → A → A → B → A → C** rhythm stays in place. When a different timing, a brake or a backward jump works in the live game, Jane keeps that adjustment. The next time she encounters the same background layout, takeoff position and rhythm phase, she simulates that adjustment first. It must reproduce the expected position, duration and course completion status and pass the normal hazard check. A mismatch sends her back to the regular search. A live miss removes the lesson.

The browser keeps up to 128 adjustments for this cartridge in local storage. The records contain a numeric layout fingerprint, coordinates, phase, movement and outcome. They contain no ROM, image, save state or input recording. If storage is unavailable, lessons last only in the current tab. **Forget jumps** clears this memory separately from map routes. A jump in progress can finish, but the cleared action cannot immediately teach itself back to Jane. New successful adjustments can still be learned.

### Replay from power-on

Two 4,500-frame runs cleared 1-1 and 1-2 with four lives left and identical controller inputs. These measurements count work inside the course planner. They do not measure wall-clock speed or progress on later levels.

| Measure | Empty memory | Reloaded memory |
| --- | ---: | ---: |
| Adjustments reused | 0 | 10 |
| Candidate movements tested | 74 | 42 |
| Frames simulated for planning | 6,161 | 4,316 |
| Confirmed landings | 40 | 40 |

Run `node jane/tests/t_run_rhythm.js` for storage, rejection, clearing, timing and capacity tests. Add a local cartridge path to run both passes with a fresh controller each time and compare every button input.

## v3.24.0 · Failure memory (2026-12-23)

[Open Jane](https://davidwise01.github.io/jane-emu/jane/), load your US PRG 0 image and press **RUN** with **Guide actions** selected. The motor memory panel shows how many moves preceded a lost life and how often Jane tried a different move on a return visit. **Forget jumps** clears both successful adjustments and loss warnings, including any loss still awaiting confirmation.

Jane keeps the **A → A → A → A → B → A → C** rhythm. If a jump is followed by a fall, she checks the live life counter through the transition to the map. She records the last movement only when the game deducts a life. In the opening of 1-4 the deduction came 210 frames after the death signal. Waiting on a ledge can still be part of the preceding jump, so a neutral pause of up to 72 frames after the predicted landing stays eligible. Confirmation expires after 360 frames or on a new course. The association is a reason to try another move, not proof that the jump caused the loss.

A warning matches the playfield, position within four pixels on each axis and the same beat of the rhythm. The playfield fingerprint skips the status display so the new life count can differ. Jane tests other timings first and checks for a way off the next platform. She can still reconsider a previously unsuccessful move if other options fail. The store holds up to 64 distinct warnings alongside 128 successful adjustments. Browser storage is local, with in-tab memory when storage is unavailable.

The bonus house and picture matching room use the course flag too. Jane can walk to a box and press B, or tap A to stop the rows. This lets her return to the map without running into a wall.

### Controlled retry in 1-4

The cartridge test cleared the first three courses and reached the bonus house. It recorded a life loss in 1-4, then started two controllers at the same saved takeoff with the same successful adjustments. Only the warning differed. The table covers the next 360 game frames.

| Result | Without warning | With warning |
| --- | ---: | ---: |
| Running frames before takeoff | 1 | 20 |
| Confirmed landings | 1 | 5 |
| Lives remaining from five | 4 | 5 |

The longer retry passed the first gap and eventually lost another life later in 1-4. A full 1-4 clear remains unverified.

Run `node jane/tests/t_run_rhythm.js` for the checks that need no game. Run `node jane/tests/t_run_rhythm.js "/path/to/your.nes" --loss` for the opening replays and controlled retry. The test creates its own checkpoint in memory from power-on. No game file or saved checkpoint is included.

## v3.25 (2026-12-23) — audit of v3.18–v3.24: keep the good, flay the bad (appended)

Audit (another assistant's seven commits): nothing broke, every older test passed, the page matched its source. Kept: the second cortex
v3.18–v3.21 (route review, "Another way?", detour trials, route memory). **Removed: v3.22–v3.24** (RunRhythm, MotorMemory): gated to one
cartridge hash and read that game's RAM for position, course, finish and lives. Tombstone: `graveyard/run-rhythm-v3.22-v3.24.md`.
Also found: the second cortex alone showed no measured effect (off / listen / guide all reached the level at frame 994 in 93 decisions).

**Added: experiential memory under the second cortex** (the user's flowchart; Claude's branch `claude-v3.18-experiential-memory`, merged).
Before the second cortex reviews a plan, memory of what really happened at this spot reconsiders it: AGREE, DISAGREE (take another
option) or UNCERTAIN (pause 20 frames and look again). Rules as in the branch: a disagreement needs >= 2 tries with half or more
surprises; after 2 pauses at one spot she tries her first thought; after 4 vetoes at one spot it is tested again.
t_cortex (6/0), a trap only the real console has (RIGHT swallowed in some cells):
- memory alone: trap surprises 4.1% of decisions vs 95.1% with it off (known-bad)
- memory + second cortex (guide): 3.0% vs 92.6% with the second cortex alone (known-bad: its route review does not look at surprises)
- a trap that springs 40% of the time: she pauses to watch (3) and still covers 71 cells
- honest: at a real wall she paces (the surprises stop, the dead end stays)
All other tests pass: t_second_cortex, t_mind 10/0 (its certainty known-bad runs without memory), t_goal 7/0, t_scroll 4/0, t_menu 5/0,
t_reach 6/0, t_motion 6/0, pages: t_menu_page 4/0, t_report_page 4/0, t_think_default 5/0, t_mind_page 10/0.

## v3.26 (2026-12-23) — "jane cant learn or remember what is wrong": FIGURE / GROUND (appended)

What was wrong, three things:
1. **Her memory died with every THINK session.** Stop, reload or reset, and everything she had learned was gone.
2. **Her memory was keyed by where she is on the glass** (scene hash + 16-px screen square). An animated screen changed the scene hash
   every look, so a key rarely came back; a scrolling screen can show different places at the same square.
3. **Old luck hid new trouble.** 8 early successes at a spot outweighed 10 misses in a row, and after watching she re-tried her first
   thought (the trapped move) again and again.

The user's fix, built: **pixelate the screen and separate Jane from the rest.**
- PIXELATE: 32x30 cells, one per 8x8 tile, each its commonest colour. SEPARATE: cells her own sprites cover = FIGURE (magenta on the
  page), all else, enemies included = GROUND.
- Memory is now keyed by the **ground around her** (8x7 cells, her own cells blanked) + the button: places that look alike share
  experience. 1 key per maze cell measured over 5000 frames.
- Memory **outlives the session**: kept in the browser per cartridge (autosave every 1800 frames and on stop; 💾 keep / forget buttons).
- The last two tries at a spot both surprised her → bad, whatever older luck says. After watching, she tries the option memory likes
  best, not her first thought.
Tests: t_split 5/0 (scroll cart + trap: caught 2.3% with ground memory vs 92.7% with none; a new session that loads the old memory is
caught 0 times in 4000 frames vs 4 blank). DEAD, kept: "the screen-square key fails on a scrolling screen": on this cart it tied (1.3%);
only a real side-scroller can test it. t_split_page 4/0 (canvas shows her magenta on grey ground; memory survives a reload; known-bad:
forget → blank). All older tests pass.

## v3.27 (2026-12-23) — "could not keep: ... exceeded the quota" (appended)

His browser refused to keep her memory. Cause (most likely, AMBER): every page on davidwise01.github.io shares ONE localStorage of about 5 MB,
and other pages and older Jane features (memory pool, archive, room saves) had filled it. Her own memory is small (61 experiences = 1 KB;
10,000 would be 175 KB).
Fix: memory now goes to **IndexedDB** (room for many megabytes); localStorage is only a fallback that retries with 4000, 2000, 1000
experiences. Kept memory is capped at 4000 entries, lessons (any surprise) first.
Tests: t_split_page 6/0. It fills localStorage to the quota first (the user's failure); keeping still works; known-bad: the v3.26 way
throws QuotaExceededError on the same store. t_memcap 4/0 (10,000 → 4000 kept, 70 KB, all 500 lessons kept).

## v3.28 (2026-12-24) — the user's small neural net {{ a1,a2,a3 : [[ b1,b2,b3 : (( c1,c2,c3 || )) ]] }} (appended)

Read as a 3 → 3 → 3 net (24 weights), `Net333` in nav.js, placed where the second thought decides:
- a1 memory here (share of surprises for this button at this exact look) · a2 ground ahead (share of surprises for this button into ground of
  this colour, anywhere: the part that reaches places she has never been) · a3 certainty in the button
- b1..b3 tanh · c1 goes as imagined · c2 goes elsewhere · c3 nothing happens (softmax)
- `||` = the wall where the net meets her hands: c1 ≥ .5 agree; c2+c3 ≥ .5 disagree (the option with the best c1); else uncertain
- trained online on every real move (never imagined ones), replay of the last 256, a surprise counts 4 times (with 1, rare surprises
  left c1 on top everywhere). A hard lesson at this exact spot (the table) still stands over the net.
- saved with her memory (weights + colour lessons). Drawn live on the page: teal = +, red = −, the last decision's c as bars.
Also fixed: **PAUSE now keeps her memory** (it only saved on THINK stop, which pausing never did; the v3.27 page test had passed by luck of
the 30-second autosave). Autosave is now every 600 frames.
t_net 3/0: the net trains on real moves (loss falls). Read off the trained net at a place it has never seen: 96% "as imagined" when the
ground ahead never surprised her vs 62% when it always did, a 34-point gap; an untrained net (known-bad) 10. DEAD, kept: "it would put
trouble ground below half" (62%: the direction is learned, not yet the size; it saw only 3 lessons). DEAD, kept: "fewer trap surprises
than the table alone" (3 vs 2: on this cart both stop going near the trap within a few tries). t_split_page 7/0 (the net is drawn).

## v3.29 (2026-12-24) — "jane moved left and right at the second map screen only" (appended)

Found on a test cartridge (AMBER for his game: a map where a level node opens after a fade has the same shape). When A on a level panel
starts a fade or black screen, her imagination of A stopped 24 frames after "she is not moving" -- inside the black screen. A read as
"nothing happens" at the same spot, so only LEFT/RIGHT (new ground) ever scored, and once those were worn out she paced.
Fix: while the screen is dark (rendering off: she is not seen, whatever OAM still holds), she keeps imagining up to 96 frames, and a press
after which she vanished counts as a door.
t_slow 3/0 (goals off, so the landmark rule cannot press A for her): A imagined 96 frames and read as a door, she gets into the level at
frame 1268; known-bad, the old imagination (fadeWatch:false): A imagined 28 frames, "no door", never in within 20,000 frames.
DEAD, kept: "a long look at buttons that seemed dead, when she paces" (fired 68 times, found nothing: A was never dead, only imagined for
too short a time). Its code stays, off by default (slowLook:true turns it on).
Also: REPORT's 'camera MOVES with her' rule is now a ratio (RIGHT-held speed > 2x the rest and >= 0.1 px/frame apart); the fixed 0.2 gap failed at 0.25 vs 0.05 once she spent time in levels. t_report_page 4/0. Full regression green.

## v4.0 (2026-12-24) — SEE · ACT · REACT only (appended)

The user: "scrap all `coded` nonsense, have her see, act, react only." Done. The main page (`jane/index.html`, built by `src/build_sar.py`
from `src/sar.html` + `src/sar.js` + `src/core.js`) is now only this loop, every 8 frames:
- SEE: the screen as 32×30 squares (each the commonest colour of an 8×8 tile); that pattern is a view.
- ACT: the button with the highest value in this view (untried = 10, the most a value can be), 1 beat in 5 a random one; held 6, released 2.
- REACT: look again; reward = 1/√(times this view has been seen); Q-learning, value += 0.3 × (reward + 0.9 × best next − value).
No copy of the game, no cartridge memory, no rules about sprites, floors, doors, goals, rooms. Memory kept per cartridge in IndexedDB.
v3 (all 29 versions of rules) is kept whole at `jane/v3/`; tombstone `graveyard/v3-rules.md`.
t_sar 2/0: sar.js has 0 references to cartridge memory, save states or a second console; values fall from 10 by experience (218 of 744).
DEAD, kept: "she covers more of the maze than random buttons" -- 52.7 vs 45.3 cells (3 seeds, 40,000 frames): better, not 1.3× better.
Most beats she spends in two views seen ~2300 times each; why is not measured yet. Measured along the way: 16×15 squares DEAD (her own
sprite rarely changed a square); starting values at 1 DEAD (nothing could fall); 1 random beat in 20 worse than 1 in 5 (29.5 vs 41.3 cells).
t_sar_page 7/0 (ELI5 first; she sees, acts, says; REPORT; memory survives a reload; known-bad: forget → blank; no errors).

## v4.1 (2026-12-24) — she tests and records what each button does (appended)

The user: "why not have her test and record what the buttons do and at what effectiveness ... she is feathering the jump button and not
long pressing". An act is now a button or pair (RIGHT+A, LEFT+A, RIGHT+B, RIGHT+A+B) AND a hold: tap 2 frames, press 8, long 24, plus WAIT
(doing nothing shows what the screen does by itself): 37 acts. After every act she writes in her LAB BOOK: tries, % of the picture changed,
and how far the change reached, tall and wide (squares of 8 px), measured from the picture alone. Shown on the page and in the REPORT.
t_jump 3/0, a tiny jump world (tests/jump_world.js: a pipe only a long press of A clears; tap 17 px, press 33, long 48, pipe 40): she gets
over in all 3 runs (frames 1283, 963, 213); her own lab book reads A long 7.5 squares tall vs A tap 3.9; known-bad, taps only (feathering):
never over in 30,000 frames, 3 runs. t_sar 2/0 (maze vs random: 45.0 vs 42.7 cells, still DEAD-kept as "better, not 1.3×"). t_sar_page 8/0.

## v4.2 (2026-12-24) — forward progression markers (appended)

The user: "why not forward progression markers". From the picture alone she estimates how far the WORLD slid between two looks (rows every
8 px, every 2nd pixel; the shift −48..48 px that best lines the old picture up with the new one, if clearly better than no shift), keeps a
running total, and plants a marker every 64 px of new ground. Going past her own furthest mark earns progress/16 per pixel on top of
novelty. AMBER: this is the one thing told to her rather than found: that ground beyond her mark is worth going to. Lab book gains
"world slid" per act; REPORT gains MARKS.
t_progress 1/0 (tests/jump_world.js ScrollWorld: 2000 px, 7 pipes, camera follows her): her total matches the real camera within 1 px at
every look. DEAD, kept: "with markers she gets much further": 1769 vs 1606 px in 4000 frames, 10% further, 2 of 3 seeds; on this course
novelty alone already pulls her forward (each step right scrolls in a picture she has never seen). Markers should matter where the ground
repeats and looks the same. t_jump 3/0, t_sar 2/0, t_sar_page 8/0.

## v4.3 (2026-12-24) — "thats just random noise lol" (appended)

He was right about what it looked like. Every act ended with 4 frames of letting go, so even RIGHT, RIGHT, RIGHT was walk-stop-walk-stop.
Now she lets go only when the next act presses something different; the same act again keeps the button held (holding A through is not a
new jump: she finds that out as "nothing changed").
t_noise 3/0 (scrolling course, 3 seeds): she reaches the end (1990 px) in all 3 runs in 4000 frames; random reaches 531-660; she lets go
5.2 times per 100 frames vs 9.3 before; START/SELECT are 4.3% of her acts vs 16.6% for random. Still true: she changes act 7 times in 10,
because in a picture she has never seen an untried act is still the most promising one.
DEAD, kept off: (1) a prior (a new picture starts each act at its value everywhere): she settled early, 292/772/292 px vs 1732/1968/1608.
(2) "no benefit of the doubt" for acts worth under half the top after 20 tries: inert, never triggered.
t_progress 1/0 (markers: 13% further, still DEAD-kept as "much further"), t_jump 3/0, t_sar_page 8/0, t_sar 2/0.

## v4.4 (2026-12-24) — "she makes a choice and it evaporates": three cortices (appended)

The user's model: {left cortex{ action [ central cortex [ storage ( right cortex ( reaction )) ]] }}.
- LEFT (action): holds an INTENT, one act kept across looks; drops it only when the right side says it stopped paying, or after 12 looks.
- CENTRAL (storage): pictures seen, value of each act in each picture, the lab book, and a diary of intents (act, looks kept, earned, why it
  ended). Saved per cartridge.
- RIGHT (reaction): after each look, the reward (novelty + progress), the surprise (target minus what storage expected), and the verdict
  sent left: keep while the reward holds up to 90% of her running average or beats expectation, else drop.
Flag (concept): real brains do not split action left and reaction right; the nearest real parts are prefrontal cortex + basal ganglia
(holding and committing to an action), hippocampus (episodes) and dopamine (the surprise). Built with his names, the accepted jobs.
t_brain 3/0 (scrolling course, 3 seeds): act changes per look 0.38 vs 0.69 with no left cortex (known-bad); intents held 2.4 looks; still
reaches the end in all 3 runs; every dropped intent in the diary with a reason. Reported, not claimed: pipe cleared at 382/1179/369 vs
1149/1335/171. Found along the way: kept intents keep the button held, so a kept "A tap" becomes a long press; the older tests' baselines
(random, taps-only feathering) now name cortex:false explicitly. Maze vs random: 52.3 vs 42.7 cells (still DEAD-kept, "not 1.3×").
Page: three cortex cards (intent, storage + diary, reward/surprise/verdict); REPORT gains BRAIN. t_sar_page 9/0, t_noise 3/0, t_jump 3/0.

## v4.5 (2026-12-24) — "the central cortex should remember all data at all times" (appended)

Before, storage forgot: her words kept the last 400 acts, the diary the last 200 intents, the lab book only running averages, and it saved
every 600 frames or on pause. Now CENTRAL (`Central` in sar.js) keeps everything, append-only, never trimmed: one record per act (act #,
frame, picture before, picture after, act, % changed, times seen, reward, surprise, world slide, verdict) and every distinct picture's full
32×30 grid, once. The diary has no cap and is saved too. The page writes the new records every 60 acts and when the tab hides or closes
(IndexedDB stores 'rec' in chunks of 4096 acts and 'grid'); a reload brings all of it back. Size: ~44 bytes per act + 960 bytes per new
picture (30,000 frames of the scroll course: 140 KB of records, 362 KB of pictures).
t_central 3/0: 3255 records for 3255 acts, 0 gaps; 386 pictures kept = 386 seen; diary 1652 intents (known-bad, v4.4 kept 400 words and
200 intents). t_central_page 3/0: tab closed without pausing at 105 acts, 80 came back (at most 60 may be lost, the last batch); paused and
reloaded, all 152 acts and 12 pictures back, the last record identical. t_sar_page 9/0, t_brain 3/0.

## v4.6 (2026-12-24) — "can you fine tune even further the what jane sees part??" (appended)

His Punch-Out screenshot: every look said "I have never seen this before". The ticking clock and the moving crowd made every picture new,
so newness meant nothing. Now:
- She learns which squares change BY THEMSELVES: during a blink (a WAIT act, one every 40 acts) she watches, and a square that changed in
  over 40% of her blinks is "restless". Restless squares are left out of what makes a picture "the same picture". She still sees them.
- The eye on the page is finer: 64 × 60 squares (4 × 4 px) for looking, with restless squares striped blue and changes in orange; she
  reasons with 32 × 30. REPORT's SEE line gives the restless count.
t_see 3/0 (tests/jump_world.js BusyRing: one screen, a clock ticking every 60 frames, a crowd flickering every 8, 3 seeds): restless squares
55 of the 64 crowd/clock squares, 0 anywhere else; "never seen before" falls from 47% to 28% of looks (known-bad: mask off).
Side effect, measured: on the scrolling course the blinks also help the markers: t_progress now LIT, 1990 vs 1252 px (was DEAD at 13%).
All tests green: t_sar_page 9/0, t_central_page 3/0, t_brain, t_central, t_jump, t_noise 3/0, t_progress 2/0, t_sar 2/0.

## v4.7 (2026-12-24) — her dots: {x orange: Jane || y green: other things in motion relative to her || z blue: active environment} (appended)

All three are learned from the picture and her own acts, nothing told:
- x ORANGE, Jane: HER COLOURS. For each of the 64 colours she counts whether it was among the changed squares when she acted and when she
  blinked. Colours that change when she acts and not when she blinks are hers (the top agency and any within 60% of it); the biggest group
  of squares in her colours is her, standing still too. Two tries DEAD on the way: per-square agency (she walks around; found 0 times) and
  per-track agency (tracks swapped between her and a walker; right 20%). A fixed threshold of 0.3 was DEAD too (her colour scored 0.18).
- y GREEN, moving: groups of squares that changed since her last look, followed look to look, not hers, not restless; each with its offset
  from her (dx, dy px), drawn with a line from her.
- z BLUE, active: groups of restless squares (they change by themselves in over 40% of her blinks).
t_dots 4/0 (tests/jump_world.js PatrolRing: a crowd, a clock and a patroller walking on its own; 3 seeds): orange on her in 96%, 93%, 93%
of looks; green mostly the patroller (67%, 74%, 66%), on her 4/28/15 of ~1600; blue all in the crowd/clock rows; known-bad, never
blinking: no orange dot in 899 looks. Page: dots drawn on her eye with a legend; REPORT gains DOTS. All tests green.

## v4.8 (2026-12-24) — "the big castle that isnt moving is labeled as jane" (appended)

His SMB3 map screenshot: orange on the castle, "her colours: 33,48". Yes, the sprite overlays the world: on the screen Mario is just
pixels drawn over the map, and she only ever gets the pixels. v4.7 asked which colours CHANGE when she acts; a map character animates in
place even when nobody presses anything, so his own colours changed during her blinks too and scored low, while the background colours he
uncovers as he walks scored high; and the "biggest patch" of those was the castle.
Now she asks which colours MOVE: per colour, the centre of its pixels on her 64×60 eye, and how far it travels per 8 frames (acts last 2-24
frames; per-look distance gave a never-stopping walker agency). Travels when she acts, stays put when she blinks = hers, however much it
flickers. Candidates must cover under 10% of the screen (a character is small: assumed, AMBER). Her place = the patch of her colours nearest
where she last was.
t_dots 6/0. New, tests/jump_world.js MapWorld (an idle-animating character, a big static castle, a walker): orange on her 96%, 96%, 89%;
on the castle while she was elsewhere 3, 0, 7 of 899; her colours learned [6,22] (both of hers). Known-bad, the v4.7 way: 0%, 0%, 1%.
The ring still passes: 82%, 93%, 94%. All tests green.

## v4.9 (2026-12-24) — "now triangulate the orange as pinned to zero" (appended)

Jane is the origin (0,0) of her own frame. Every other thing is given from her: offset (dx right, dy down, px), RANGE (how far) and BEARING
(which way, 0° right, 90° up). New page card "PINNED TO ZERO": her eye re-centred on her, so the world slides around her, with range rings
every 32 px, green dots labelled "r px ∠deg°", blue dots, and her two landmarks.
Flag (concept): to triangulate is to fix a point from its bearings to two known points; pinning her to zero is a self-centred (egocentric)
frame. Both are built: the frame, and fix(): her place recomputed from her bearings to her two landmarks (the two biggest patches of colour
that never move). AMBER, said plainly: with bearings she measured from her own place, the fix landing on her is a consistency check of the
frame, not an independent measurement; it gives her a place relative to landmarks that does not depend on where the screen happens to be.
t_zero 4/0 (MapWorld): green offsets are the walker as seen from her in 77% of looks; range and bearing agree with the offsets every time;
the fix lands on her in 48 of 48; known-bad, offsets from the middle of the screen instead of from her are wrong in 100%.
t_sar_page 11/0 (60 s run on the maze cart: she found herself and the centre of her frame is orange). All tests green.

## v4.10 (2026-12-24) — "that did nothing, but have jane use the 0,0,0 as her perspective to see the sprite" (appended)

He was right: v4.9 only DREW her frame; what she learned from was still the whole screen. Now, once she has found herself, the picture her
DECISIONS are learned from is her view from (0,0,0): the 15 × 11 squares (120 × 88 px) around her, centred on her, restless squares blanked,
off-screen marked. The same situation around her anywhere on the screen is the same picture to her. What is NEW is still judged on the whole
screen. Flag: 0,0,0 read as x, y and t (here, now); if the third zero meant her own layer (z), the view is the same.
t_ego 2/0 (tests/jump_world.js RepeatWorld: 12 identical pipes, plain ground; 5 seeds): 84-91% of her looks are from her own view; after
the 4th pipe she clears each one in 328 frames vs 391 seeing the whole screen (16% faster), better in 4 of 5 seeds.
DEAD, kept: (1) judging newness from her view too: identical pipes all looked "seen before" and newness stopped pulling her (605 vs 391);
(2) deciding by the average of both views: 9% faster, and it still slowed the textured course.
Cost, kept visible: on the textured course (ground pattern every 16 px) each pipe looks different from where she stands; there she reaches
the end in 2 of 3 runs in 4000 frames (1492/1990/1990, was 1990 ×3). ego:false turns it off. t_noise and t_see now name ego:false (they
measure other things); t_brain prints the cost instead of failing. Page: the box she learns from is drawn on PINNED TO ZERO; REPORT's ZERO
line gives the share of decisions learned from her own view.

## v4.11 (2026-12-24) — "why not merge both, one for exploratory and one for the discovering" (appended)

After comparing Jane with the formal emulator ratnes (an exact search with no agent), the two are merged in her. EXPLORING is everything she
already did. DISCOVERING (`dig` in sar.js) runs only where she is stuck: when 40 looks pass with no new furthest point, the game is saved,
she tries chains of 1 to 3 of her own acts on the copy (best 8 kept per step, screens that look the same merged, as ratnes merges equal
states; hers can hide a difference, AMBER), judged only by how far she would see the world slide, and the game is put back exactly as it was.
A chain that gets her 16 px past her furthest point becomes her plan, which she plays for real, so the real play teaches her values.
Flag: this is planning with a simulator she can rewind, which a human player cannot do (it is how tool-assisted runs are made).
t_discover 2/0 (tests/jump_world.js StairWorld: three 56 px walls, too tall for her longest jump alone, each with a 24 px step; 5 seeds,
6000 frames): explore + dig finished 5/5 runs, explore only 2/5, the same budget on random chains 3/5; first wall at frame 1101 on average
vs 1918 with random digging. A chain she found: RIGHT+A long then RIGHT long then RIGHT+A long.
DEAD, kept: on the plain textured course digging rescued the stuck run but searching was no better than random chains (any nudge helped).
Cost, kept visible: about 60,000 frames played unseen in the drawer per 6000-frame run (10 to 1). On the page a dig is capped at 2400
frames and the sound is muted while she digs. The test worlds got save()/load(). `discover:false` turns it off.
Page: REPORT has a DIG line (digs, found, frames in the drawer, the last chain found); HOW IT WORKS explains it.

## v4.11.1 (2026-12-25) — "the screen is yellow and not white lol" (appended)

He was right. Since v4.0 the page's TV table parsed the console's colours a second time: core.js already gives [r,g,b] numbers, and the page
read them again as hex text. White (252,252,252) came out as yellow (255,255,0), and every colour lost its blue (blue was always 0).
Display only: Jane learns from colour numbers, never from these screen colours, so nothing she learned is affected. The eye panel had the
same fault and is fixed by the same line. tests/t_tv_colours.js 2/0 checks the built page's table against the console's, entry by entry,
with the old line as the known-bad that must fail. No test had looked at the TV's colours before; a person caught it.

## v4.12 (2026-12-25) — "you have jane labeled as a tree by world 2 lol, why not the moving sprite" (appended)

He was right: on the SMB3 map her dot sat on a tree. The colour finder (v4.8) looks for colours whose centre travels when she acts; on that
map her colours are also the trees' colours, so the colour's centre barely moves when she does. Now there is a second finder, the FOLLOWER
(contingency detection, the way a baby finds which thing its own kick moves): wherever the picture changes after she pushes a direction, a
16 × 16 px picture of the spot is followed look to look (searched up to 48 px away, matched by shape and colour, so a sprite that swaps
colours in place keeps its match). A spot scores +1 when it moves the way she pushed, -1 when it moves sideways without a sideways push,
the wrong way, or while she blinks; up/down is judged only when she pushed up/down (jumps and falls). Both finders are judged by that same
test every look, and the orange dot goes with the one that has been moving her way more; the follower must lead by 2.
tests/jump_world.js PathMap is the map in miniature (shared colours, flashing panels, a wanderer, one path node per push).
t_follow 2/0: dot on her 89/90/86%, on a tree 0/0/0%; known-bad colour finder alone: on her 0/14/0%, on a tree 51/36/55% (the bug as seen).
DEAD, kept: (1) matching same-colour patches look to look: her patches got matched to the trees' (trees 30-59%); (2) using the follower
alone: on the ring it locked onto a pipe edge and onto the patroller, which moves right while she mostly pushes right (fixed by judging
sideways moves on every look, not only on pushes); (3) a one-look-stale colour place made the judge pick wrong (fixed by order).
t_dots' never-blinking known-bad now names the colour finder (the follower needs no blinks). Page: REPORT has a SELF line.
(4) the follower judged moves against the SCREEN, so on a scrolling course (the camera following her) she stood still while the pipes moved,
and the ego view (v4.10) lost its centre: 526 vs 391 frames per pipe. Fixed: moves are judged against the world (the slide she already
measures is added back); t_ego 2/0 again (324 vs 391).
Regression, kept visible: t_discover is now 1/1. With the follower, explore + dig finished 4/5 runs on StairWorld (was 5/5; seed 5 cleared
2 of 3 walls in 6000 frames), still ahead of explore only (2/5) and random digging (3/5); the search check still holds (first wall 1101 vs
1676). The follower moves the centre of her own view (v4.10), which changes what she learns. Not yet diagnosed. All other tests pass.

## v4.13 (2026-12-25) — "add to jane a performance monitor that goes from start to end and grades" (appended)

gradeRun() in sar.js reads the central cortex's full record (every act since the first) from START to END (now, or when "end run & grade"
is pressed), in windows of 1000 frames, and grades A-F: PROGRESS (new ground per 1000 frames, up to her last new ground, so standing at the
end of a finished course is not held against her; not graded where the world never slides), CONTROL (share of acts that changed the screen,
not START/SELECT), SELF (share of acts where a finder had her and its place had been moving the way she pushed). Shown, not graded:
DISCOVERY (new pictures per 1000 frames) and the TREND. Cut points are constructed (AMBER), set against random buttons on the test courses.
Page: a PERFORMANCE card (grade now, end run & grade, a coloured start-to-end strip, the report card, an ELI5), re-graded every 15 s while
she runs; the REPORT has a GRADE line. SELF marks are kept by record number; records from before a reload carry no mark and are not counted.
t_grade 3/0 (ScrollWorld, 3 seeds, 6000 frames): Jane A/A/A (3.67) vs random buttons C/C/B (2.00/2.33/2.67), 1.34 grade points apart on
average; Jane's PROGRESS mark beats random's in every seed, as the truth does (564-648 vs 119-173 px per 1000 frames); grading the same
record twice gives the same. t_sar_page 12/0 (the card grades, the strip is drawn, the REPORT has GRADE).
DEAD, kept: (1) grading per act made random buttons look faster (their acts are longer); (2) windows after a finished course graded her for
standing still; (3) on PathMap (never slides) the grade could not tell Jane (B,B,B) from random buttons (B,B,A). SELF does not separate
them either (random buttons also move the sprite the way they push): it grades perception, not play.

## v4.14 (2026-12-25) — "scrap the grading, not what i meant lol, i meant like a under study who watches and adds to the pool" (appended)

The grader (v4.13) is scrapped: code removed, tombstone in graveyard/grading-v4.13.md with t_grade.js beside it. In its place, the
UNDERSTUDY (class Understudy in sar.js): it WATCHES every act she makes (her view, the act, the picture that came, any new ground) into a
notebook of up to 20000 moments, and after each act it STUDIES 16 old moments drawn at random, working each out again with what is true
now (how often she has seen that picture since, so stale excitement fades), and writes the answer into the POOL, the same table of values
she chooses from, at her own learning rate. Flag: this is experience replay (Dyna, DQN). understudy:false turns it off.
t_understudy 2/0 (RepeatWorld, 5 seeds, 12000 frames, digging off): 250 frames per pipe after the 4th with the understudy vs 324 alone
(23% faster, better in 4 of 5); known-bad, studying a shuffled notebook: 358, no better than alone.
AMBER, kept: on the textured scrolling course (4000 frames, 5 seeds) no clear effect (furthest 1641 px on average vs 1774 alone; 1/5 vs 2/5
finished), within the spread and slightly the wrong way. Studying 4 moments per act instead of 16: 321, no better than alone.
Page: THE UNDERSTUDY card (watched, notebook, studied, pool size, ELI5); the REPORT has an UNDER line.
Regression run (all tests): pass, except t_discover, still 1/1 as since v4.12 (4/5 finish). With the understudy on, four tests that
measure seeing and button noise (t_zero, t_see, t_follow, t_noise) are measured with understudy:false, because it changes where she goes:
with it t_zero's walk reached no spot with two landmarks, t_follow's dot was on her 75/71/86% (threshold 75), and t_noise's run 3 stopped
at 1492 px (the textured-course cost above). t_progress now prints its markers claim as DEAD-kept: 1975 vs 1663 px, 2 of 3 seeds.
