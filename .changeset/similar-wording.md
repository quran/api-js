---
"@quranjs/api": minor
---

Add similar wording: pairs of verses with almost the same words, such as 7:122 and 20:70.
`client.mutashabihat.findByKey` and `findAllGroups` take `kinds`, for example
`{ kinds: ["similar_wording"] }`. Without it you get the same wording only, as before. A group of
the new kind has `differences`, the words that differ. For an offline copy, `ContentSyncResourceGroup`
has `similar_wording`, and `client.resources.findSnapshot("similar_wording", 1)` is typed.
