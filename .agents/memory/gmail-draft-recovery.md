---
name: Gmail ambiguous save recovery
description: Safety tradeoff for retries after Gmail draft creation may have succeeded
---

Never infer that a failed or timed-out Gmail draft create did nothing. Commit creation intent before calling Gmail and use the stable application identity in draft metadata to reconcile retries.

**Why:** Gmail creation and the application database cannot commit atomically, and Gmail search can lag. Automatically creating again after an empty lookup risks duplicates, even with cross-process user locks.

**How to apply:** Use read-only, fully paginated draft enumeration for recovery, not indexed search or message mutations. If an attempted create has no confirmed match, fail closed; do not clear the durable intent or authorize a new create merely because time passed. This intentionally trades automatic retry availability for duplicate prevention. A safe user-directed resolution flow is separate work.
