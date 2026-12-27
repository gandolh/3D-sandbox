---
title: What the brief on a lost answer left
created: 2026-12-25
status: promoted
tags: [web, api, fix]
---

# What the brief on a lost answer left

Promoted on 2026-12-27 to [task 62](../briefs/todo/62-a-scene-files-version-belongs-to-the-text-it-came-with.md),
[task 63](../briefs/todo/63-a-write-that-ended-in-an-error-is-still-the-pages-own.md) and [task
64](../briefs/done/64-a-page-on-another-address-can-save-with-a-version.md).

Read in the code by the builder of [task 48](../briefs/done/48-a-save-whose-answer-was-lost-goes-on.md), none of them run.
All four were so before it.

**1. A hand edit in one short moment can be written over.** `GET /api/scenes/:id` in
`apps/api/src/features/scenes/routes.ts` reads the file and then asks for its time. A file changed by hand between the two
gives the page the old text with the new time, and the page's next Save writes over the edit. Taking the time before and
after the read, and reading again when they differ, would close it.

**2. An answer of 500 after the file was written counts as an answer.** The next Save then opens the dialog about a change on
disk, though the change is the page's own.

**3. A New house whose answer is lost** says at the next try that the title is taken.

**4. A page on another address than the API never sees a file's version.** `apps/api/src/plugins/cors.ts` doesn't expose
`x-scene-mtime`, so the page reads the file before each Save and writes without a version.
