---
title: What the briefs on a write sent twice left
created: 2026-12-29
status: open
tags: [api, fix]
---

# What the briefs on a write sent twice left

Seen in `apps/api/src/features/scenes/files.ts` while briefs 65 and 66 were built, and left alone because neither
names them. Each was read in the code; none was shown by a test.

- **A failed write leaves its temporary file.** In `writeAtomically`, when the write or the sync itself fails (a full
  disk), the temporary file stays in the scenes folder. Only a refusal before the rename, or a failed rename, removes
  it. Nothing reads such a file as a scene, but it stays until somebody deletes it by hand.
- **Two writes of one scene in the same millisecond collide.** The temporary file's name is the process id plus the
  millisecond, and it is opened with `wx`. A second write of the same scene in that millisecond can't open it and
  answers 500. A counter or a random part in the name would end that.
- **A change within one millisecond of the known version isn't seen.** The version check allows a difference of 1 ms
  (file times are rounded on the way to the header), so a hand edit that close to the last write passes as the same
  version. Brief 66's second look closes most of that; what is left is an edit in the same millisecond with the same
  size of gap.

To do: decide whether the first two are worth a brief together (both are small and have a clear test), and leave the
third as it is unless a real case turns up.
