---
"@quranjs/api": minor
---

Add `chapter_infos` to Content Sync. Both `findSnapshot()` and `findSnapshotIfModified()` infer `ChapterInfoSnapshotRecord` for chapter introductions. `findAllChapterInfos()` now exposes nullable `direction` and `languageCode` fields.
