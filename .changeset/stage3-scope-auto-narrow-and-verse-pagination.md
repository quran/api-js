---
"@quranjs/api": minor
---

- Auto-narrow unset `contentScopeMode` from `"legacy"` to `"granular"` once when the token endpoint rejects `invalid_scope`, latching `"granular"` for the lifetime of that client instance (logging the transition once). Explicit `"legacy"` and `"granular"` never retry or widen.
- Expose paginated verse response helpers returning `{ verses, pagination }` on both `QuranVerses` (`findByChapterResponse`, `findByPageResponse`, `findByJuzResponse`, `findByHizbResponse`, `findByRubResponse`, `findByRangeResponse`) and `client.content.v4.verses` (`byChapterResponse`, `byPageResponse`, `byJuzResponse`, `byHizbResponse`, `byRubResponse`, `byRangeResponse`), and clarify single-page defaults (`10` per page, max `50`) and `"ar"` vs `"en"` `language` defaults in JSDoc & READMEs.
- **Breaking TypeScript change under `strictNullChecks`:** update `Pagination.nextPage` from `number` to `number | null` to match the Content API response on the final page. Code assigning `pagination.nextPage` directly to `number` without a null check will require updating under `strictNullChecks`.
