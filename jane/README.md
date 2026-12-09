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

## v1.6-wip · 2026-12-09 · DO NOT MERGE: a regression is open

**Measured and solid**
- **Wait mode has no leak (LIT).** `tests/probes/wait_headless.js` runs Jane's wait-mode loop in Node with every move emptied. Over 120 s of game time, the only button on any real frame was 0, and no real fight was reached. The v1.5 "reaches a fight with no buttons" came from the page's flat-score START rule, which never wrote to the log.
- **One door for START (LIT).** All four START sources (empty discovery, the eye, flat scores, flat scores in wait mode) go through `pressStart(why)` and are logged with their reason.
- **Wait mode twice as fast (LIT).** Plans every 32 frames (64 once flat twice): 17 → 34–37 game frames/s.
- **Demo vs real fight (LIT, one demo opponent).** `$4B0` is 0 on every frame of 3 real-fight timelines (~13k frames) and never 0 on a ring frame of the attract demo (1,702 frames). Used only as test ground truth.
- **START does not pause a fight (LIT).** Screen movement is unchanged after one or two presses.
- **Learned eye bar (LIT).** 0.059–0.070 across runs; the quietest real-fight window measured independently is 0.104.
- **Ring floor hidden (finding).** The ring-floor pixel row shows on only 38–252 of every 600 fight frames, so the v1.5 "ring 480 frames in a row" truth was luck, not a test.

**Open: DEAD**
- With truth = ring visible AND `$4B0`=0, neither the room test nor the wait-mode test reaches a real fight in 200 s. The room test logged 0 START presses, where at the start of this work it logged 5 and reached the fight in 22 s. Cause not found. Candidates: the 600-frame spacing between presses, or the flat rule moved behind `pressStart`. Next step: a headless Node run of the exact page START logic from power-on.
