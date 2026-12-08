---
title: The front roses grow into Bedroom 1
created: 2026-12-03
status: promoted
tags: [scene, fix]
---

Promoted to [task 29](../briefs/done/29-the-front-roses-stay-out-of-the-house.md), built 2026-12-08.

**What happens.** Greenhollow's `roses-west` scatter field covers `rect(-4.2, -21, 1.8, 19)`, x -4.2 to -2.4 and z -21 to
-2, and excludes only the paving (`keepOff()`). The house's front wall stands on z -20, so the field's last metre lies
inside the house. Two of its nine shrubs land there: `shrub_03` at (-4.05, -20.90), scale 1.20, stands inside Bedroom 1
in front of the street window `w-f1`, 0.82 m from the bed's foot; `shrub_02` at (-3.30, -20.00) stands in the wall
itself. Both show in the night-room shots of 2026-12-03 (`corpus/verify/2026-12-02-night-rooms/`, Bedroom 1 from the
door and from above).

**Where.** `scenes/src/greenhollow.ts`, the `roses-west` entry in `context.scatter`.

**Suggested fix.** End the field at the front wall's outer face (z -19.85), or add the house's outline to its
`exclude`. Either reshuffles the front roses, since the scatter draws its points in sequence from one seed: look at
the Approach and Overview shots after. Check `roses-east` the same way (it ends at z -16, so it is clear today).
