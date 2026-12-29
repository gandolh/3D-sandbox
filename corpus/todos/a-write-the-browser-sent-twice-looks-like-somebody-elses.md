---
title: A write the browser sent twice looks like somebody else's
created: 2026-12-27
status: promoted
---

# A write the browser sent twice looks like somebody else's

Promoted on 2026-12-29 to [task 65](../briefs/todo/65-a-write-sent-twice-is-the-pages-own.md) (Save and New house) and
[task 66](../briefs/todo/66-an-edit-during-a-save-stays.md) (the hand edit between the check and the rename).

Left by the builder of task 63, who met it in the browser walk.

When a kept-open connection closes before the API's answer arrives, Chromium sends the `POST` or `PUT` again by itself.
The first one wrote the file, and the page sees only the 409 that the second one gets. Task 63 knows a write as the
page's own after an answer that was lost or a status of 500 or more, and this case is neither.

- **New house:** every press says "There is already a scene called ... Choose another title.", though the file holds
  exactly the house this page is making.
- **Save:** the dialog about a change on disk opens, though the file holds exactly what this page sent. By the code this
  was so before task 63 too.

Nothing is written over in either case. A repair would compare the file with what the page sent on every "exists" and
on every "changed on disk", and not only after an answer the page knows was lost (`mayBeWritten`, `saveRead` and
`createHouse` in `apps/web/src/lib/scene-source.ts`). Equal texts mean the page's own write. No word changes: one wrong
message and one needless dialog go away.

Also seen there and left: a hand edit between the API's version check and its rename is still written over
(`apps/api/src/features/scenes/files.ts`). Task 62 keeps that check as it is.
