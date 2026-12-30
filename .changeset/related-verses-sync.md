---
"@quranjs/api": minor
---

Add `related_verses` to Content Sync. `findSnapshot()` and `findSnapshotIfModified()` infer `RelatedVersesSnapshotRecord` for related verses, a snapshot has an optional `source` to credit, and `RelatedVersesMutationData` types the `data` of a row mutation.
