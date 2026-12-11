---
"@quranjs/api": minor
---

- Auto-narrow unset `contentScopeMode` from `"legacy"` to `"granular"` once when the token endpoint rejects the `content` scope with `invalid_scope`, latching `"granular"` for the lifetime of that client instance (logging the transition once). A QuranReflect posts or comments call whose `post.read` or `comment.read` scope is rejected is retried once with its granular scope without changing the client's mode. Explicit `"legacy"` and `"granular"` never retry or widen.
- Expose paginated verse response helpers returning `{ verses, pagination }` on both `QuranVerses` (`findByChapterResponse`, `findByPageResponse`, `findByJuzResponse`, `findByHizbResponse`, `findByRubResponse`, `findByRangeResponse`) and `client.content.v4.verses` (`byChapterResponse`, `byPageResponse`, `byJuzResponse`, `byHizbResponse`, `byRubResponse`, `byRangeResponse`), and clarify single-page defaults (`10` per page, max `50`) and `"ar"` vs `"en"` `language` defaults in JSDoc & READMEs.
- Type fix: `Pagination.nextPage` is now `number | null` (was `number`), matching what the Content API already returns on the final page (`next_page: null`). Runtime behavior is unchanged. Under `strictNullChecks`, code that assigns `pagination.nextPage` (for example from `audio.findVerseRecitationsByChapter()`) to a `number` without a null check now needs one.
