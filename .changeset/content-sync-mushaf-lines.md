---
"@quranjs/api": minor
---

Add `MushafLineSnapshotRecord` to the `MushafSnapshotRecord` union for the `mushaf_line` records that Mushaf Content Sync snapshots now end with. Each record gives a line's `pageNumber`, `lineNumber`, `lineType` (`"surah_name"`, `"bismillah"` or `"center"`) and `surahNumber` (always set on surah-name lines, `null` on the others). A line with no record is justified. A Mushaf may have no line records, and snapshots generated before the server-side rollout omit them. Line changes arrive as one `RESOURCE_INVALIDATE` for the Mushaf (or a `RESOURCE_DELETE` if it is no longer published), never as `ROW_*` mutations.
