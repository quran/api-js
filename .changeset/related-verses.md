---
"@quranjs/api": minor
---

Add related verses support. `client.relatedVerses` (also `client.content.v4.relatedVerses`) adds
`findByKey`, `findGroupedByKey`, `findAllRelations`, `findRelationById` and `findSubRelationById`
for the five Content API v4 `/related_verses` routes, typed from the OpenAPI schemas
(`RelatedVersesByKeyResponse`, `RelatedVersesGroupedByKeyResponse`,
`RelatedVerseRelationsResponse`, `RelatedVerseRelationResponse`,
`RelatedVerseSubRelationResponse`). The operation catalog is re-pinned to the qf-api-docs revision
that documents them (content scope contract `eb8af78d…`), so they are also available as raw
operations (`listRelatedVersesByKey`, `listRelatedVersesGroupedByKey`, `listRelatedVerseRelations`,
`getRelatedVerseRelation`, `getRelatedVerseSubRelation`) and request `content.quran.read` in
granular mode.
