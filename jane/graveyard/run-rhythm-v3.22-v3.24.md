# TOMBSTONE — RunRhythm + MotorMemory (v3.22.0 – v3.24.0)

WHAT IT WAS   A jump-timing script ("A A A A B A C") with a memory of jump variations and of lost lives, added in three commits
              (0f4359c, e4d4265, 33380dd) by another assistant.
KILLED BY     Audit, 2026-12-23; removed in v3.25 by reverting those three commits (README history kept, append-only).
CAUSE         It switched on only for one exact cartridge (393,232 bytes, one FNV hash) and read that game's own memory: position
              $75/$90 and $87/$A2, course $728/$729, finish $C4/$559, lives $736. Jane sees a game through its screen and her own
              hands, with no reward and no peeking at RAM; this was a cheat sheet for one game. On any other cartridge it did nothing.
REPLACED BY   Nothing game-specific. Experiential memory (v3.25) learns "this move surprised me here" from the screen alone, on any game.
WHY IT'S KEPT The code is in git history (git show 33380dd). It records what not to do: a measurement read out of the cartridge is not
              Jane learning, however neat the code.
