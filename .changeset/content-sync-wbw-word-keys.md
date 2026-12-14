---
"@quranjs/api": minor
---

Add optional `verseKey`, `position` and `charTypeName` to `WordByWordTranslationSnapshotRecord` and `WordByWordTransliterationSnapshotRecord`, for both snapshot records and `ROW_*` mutation data in the `word_by_word_translations` and `word_by_word_transliterations` Content Sync groups. They place each row in reading order without `quran_core:1`: `position` is 1-based within the verse and `charTypeName` is `"word"`, or `"end"` for the verse-number marker. All three are `null` when the row's `wordId` matches no Quran word, and they may be absent from snapshots generated before the server-side rollout.
