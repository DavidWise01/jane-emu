# Tombstone: the performance grader (v4.13, commit 087962e)

- WHAT IT WAS: gradeRun() and the PERFORMANCE card: Jane's whole record graded A-F per 1000 frames (PROGRESS, CONTROL, SELF), with a
  start-to-end strip. t_grade 3/0: Jane A vs random buttons C/C/B on the scrolling course.
- KILLED BY: the user, 2026-12-25: "scrap the grading, not what i meant lol, i meant like a under study who watches and adds to the pool".
- CAUSE: a misreading. "A performance monitor that goes from start to end" meant a second learner that watches her whole run and feeds
  what it learns back, not a scorecard. Also weak on its own terms: the cut points were made up, and on a map that never scrolls it could
  not tell Jane from random buttons.
- REPLACED BY: the Understudy (v4.14): watches every act, studies old moments again, writes into the shared pool (experience replay).
- WHY IT'S KEPT: t_grade.js is here; the code is at 087962e. If a scorecard is ever wanted, it starts from this, with its dead ends known.
