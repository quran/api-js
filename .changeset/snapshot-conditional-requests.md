---
"@quranjs/api": minor
---

Add `resources.findSnapshotIfModified()` (also on `content.v4.resources`) so a client can skip re-downloading an unchanged Content Sync snapshot. Pass the `etag` from an earlier result as `ifNoneMatch`; the SDK sends it as `If-None-Match` and resolves with `{ notModified, etag, snapshot }`, where a `304 Not Modified` gives `notModified: true` and `snapshot: null` instead of throwing. `findSnapshot()` and every other method are unchanged, including how they treat a `304`.
