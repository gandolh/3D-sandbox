---
title: The rules and flags left lowered for now
created: 2026-12-01
status: promoted
tags: [house-style]
---

Promoted to [task 32](../briefs/done/32-the-lowered-rules-and-flags-go-back-to-the-house-defaults.md), built 2026-12-08. All three configs are back to the house default.

# The rules and flags left lowered for now

Until 2026-12-01 each of these sat in its config as a dated comment. The no-comments pass (house style rule 24) took
the comments out, and a lowered rule or a flag left off now keeps its "what turns it back" here. Close an item when the
config is back to the house default; the todo closes with the last one.

- **`.dependency-cruiser.cjs`.** A warning for now (2026-11-11): packages/solar/src/sky-map.ts imports packages/solar/src/index.ts, which re-exports it. When sky-map.ts imports what it needs from the module that defines it, this goes and the rule is an error again.
- **`eslint.config.js`.** A warning for now (2026-11-11): the plan tools mirror state into a ref during render so a window key listener bound once reads the latest value, and reset state in an effect when the document or level changes. Rewriting that changes how the drawing tools behave. When the tools are reworked, this block goes and these rules are errors again.
- **`knip.config.js`.** Left alone for now (2026-11-11): the package declares this and never imports it (the physics package does). When the dependency is dropped from its package.json, this entry goes.
