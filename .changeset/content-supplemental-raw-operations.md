---
"@quranjs/api": minor
---

Add raw operations for the eleven supplemental content routes in the content scope contract:
`listAudioQaris`, `getAudioQari`, `listAudioQariAudioFiles`, `listRelatedAudioQaris`,
`listAudioSections`, `listAudioSurahs`, `getAudioSurah`, `hadithByUrn`, `listMushafs`,
`versesFilter` and `wordByWordTranslations` on `client.content.v4.raw`. Each requests its granular
content scope in granular mode, so a client whose credentials hold only granular scopes can now
reach these routes through the SDK. The operation catalog is re-pinned to the qf-api-docs revision
that publishes them (content scope contract `898e0a33…`).
