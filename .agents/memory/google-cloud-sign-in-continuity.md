---
name: Google Cloud sign-in continuity
description: Avoid repeated owner sign-in when completing authorized Google Cloud setup.
---

Collect non-secret account-selection decisions before starting Google Cloud sign-in, then finish the authorized settings changes immediately after verified handback.

**Why:** A browser-worker notebook reset between clarification turns made the earlier signed-in session inaccessible. The available documented tools could not reattach it, even though the saved Google Cloud configuration changes remained intact.

**How to apply:** Never assume that a successful earlier login persists into another turn, or that a notebook reset proves the remote browser was destroyed. Check documented recovery options first. If a fresh sign-in is necessary, explain that it does not restore the previous session. After a declined or timed-out handoff, stop rather than repeatedly reopening sign-in. Never claim that a requested account was added without verifying the saved membership.
