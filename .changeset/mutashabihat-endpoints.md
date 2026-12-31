---
"@quranjs/api": minor
---

Add the mutashabihat endpoints. `client.mutashabihat` (also `client.content.v4.mutashabihat`) adds
`findByKey`, `findAllGroups` and `findGroupById` for the three Content API v4 `/mutashabihat`
routes: phrases that are word for word the same in two or more verses, with the place of the phrase
in every verse. The responses are typed (`MutashabihatByKeyResponse`, `MutashabihatGroupsResponse`,
`MutashabihatGroupResponse`). The operation catalog is re-pinned to the qf-api-docs revision that
documents the routes (content scope contract `c5161ad5…`), so they are also available as raw
operations (`listMutashabihatByKey`, `listMutashabihatGroups`, `getMutashabihatGroup`) and request
`content.quran.read` in granular mode. The same revision also adds
the raw QuranReflect operation `postsControllerRepublish`.
