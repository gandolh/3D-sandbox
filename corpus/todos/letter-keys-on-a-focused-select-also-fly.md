---
title: Letter keys on a focused closed select also fly the camera
created: 2026-12-02
status: promoted
tags: [web, fix]
---

Promoted to [task 27](../briefs/done/27-letter-keys-on-a-focused-select-do-not-fly.md), built 2026-12-08.

**What happens.** With a closed Select trigger focused (the scene picker, the shot menu, the View menu), W, A, S, D, E
and Q both move the camera and run the Select's typeahead. Probed on 2026-12-02 with a throwaway test: pressing E on
the focused scene picker called `setFlyKey("KeyE", true)` and also picked "Elmsgate". `togglesWalk` already skips such a
target through `takesLetters`, but `startsFly` does not.

**Where.** `apps/web/src/engine/cameraKeys.ts:96` (`startsFly` has no `takesLetters` in its `KeyContext`) and
`apps/web/src/ui/cameraKeyRules.ts:94-98` (the context built for it).

**Suggested fix.** Add `takesLetters` to `KeyContext`, pass `takesLetters(event.target)` from `bindCameraKeys`, and
return false in `startsFly` for the letter codes (KeyW, KeyA, KeyS, KeyD, KeyE, KeyQ) when it is true; add a case to
`camera-key-rules.test.tsx`.
