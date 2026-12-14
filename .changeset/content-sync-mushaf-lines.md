---
"@quranjs/api": minor
---

Add `MushafLineSnapshotRecord` to the `MushafSnapshotRecord` union for the `mushaf_line` records that Mushaf Content Sync snapshots now end with. Each record gives a line's `pageNumber`, `lineNumber`, `lineType` (`"surah_name"`, `"bismillah"`, `"center"` or `"justified"`) and `surahNumber` (`null` except on surah-name lines). A line that has words but no record is justified. Some Mushafs have no line records yet, and snapshots generated before the server-side rollout omit them. Line changes arrive as a `RESOURCE_INVALIDATE` for the Mushaf, not as `ROW_*` mutations.
