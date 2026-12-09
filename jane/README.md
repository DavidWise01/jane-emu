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
