# @quranjs/api

## 4.11.0

### Minor Changes

- 8ff8041: Add types for QuranReflect post reaction counts, viewer state and toggle results.
- d1fef2c: Add `client.quranReflect.v1.posts.getReactors()`, which lists the people who reacted to a QuranReflect post, with a typed result.

### Patch Changes

- a914d1a: Keep combining marks inside QuranReflect hashtags. Arabic harakat, Urdu and Persian marks, the zero-width joiners and the vowel signs of Indic scripts no longer end a hashtag early, so `#القُرآن` links to `القُرآن` instead of `الق`.

## 4.10.0

### Minor Changes

- 1a6b369: Add similar wording: pairs of verses with almost the same words, such as 7:122 and 20:70.
  `client.mutashabihat.findByKey` and `findAllGroups` take `kinds`, for example
  `{ kinds: ["similar_wording"] }`. Without it you get the same wording only, as before. A group of
  the new kind has `differences`, the words that differ. For an offline copy, `ContentSyncResourceGroup`
  has `similar_wording`, and `client.resources.findSnapshot("similar_wording", 1)` is typed.

## 4.9.0

### Minor Changes

- d56410f: Add the mutashabihat endpoints. `client.mutashabihat` (also `client.content.v4.mutashabihat`) adds
  `findByKey`, `findAllGroups` and `findGroupById` for the three Content API v4 `/mutashabihat`
  routes: phrases that are word for word the same in two or more verses, with the place of the phrase
  in every verse. The responses are typed (`MutashabihatByKeyResponse`, `MutashabihatGroupsResponse`,
  `MutashabihatGroupResponse`). The operation catalog is re-pinned to the qf-api-docs revision that
  documents the routes (content scope contract `c5161ad5…`), so they are also available as raw
  operations (`listMutashabihatByKey`, `listMutashabihatGroups`, `getMutashabihatGroup`) and request
  `content.quran.read` in granular mode. The same revision also adds
  the raw QuranReflect operation `postsControllerRepublish`.

## 4.8.0

### Minor Changes

- e3173ca: Add `mutashabihat`, the phrases that are word for word the same in two or more verses, to Content Sync. `findSnapshot()` and `findSnapshotIfModified()` infer `MutashabihatGroupSnapshotRecord`, and `MutashabihatMutationData` types the `data` of a row mutation.

## 4.7.0

### Minor Changes

- 7e4064e: Add `related_verses` to Content Sync. `findSnapshot()` and `findSnapshotIfModified()` infer `RelatedVersesSnapshotRecord` for related verses, a snapshot has an optional `source` to credit, and `RelatedVersesMutationData` types the `data` of a row mutation.

## 4.6.3

### Patch Changes

- d5ca50f: Fix automatic user session refresh when requests overlap. A request that finds its session expired after another request has already refreshed it now uses the new session, instead of refreshing again or reusing a spent refresh token, which signed the user out.

## 4.6.2

### Patch Changes

- 02aab16: Preserve the declared search option types on `search.query`, `search.v1.query`, and `search.search`. TypeScript now checks the required search mode, numeric result size, and binary-string flags. The mode can be a `SearchMode` member or the plain string `"quick"` or `"advanced"`.

## 4.6.1

### Patch Changes

- 30f696e: Ignore inherited JavaScript property names in QuranReflect formatting ranges so invalid formatting cannot produce malformed list tags.

## 4.6.0

### Minor Changes

- b42e13f: Add optional `textQpcHafs` to Quran core verse and word snapshot records. Older Content Sync snapshots may omit the field.

## 4.5.0

### Minor Changes

- 151fd1c: Add `chapter_infos` to Content Sync. Both `findSnapshot()` and `findSnapshotIfModified()` infer `ChapterInfoSnapshotRecord` for chapter introductions. `findAllChapterInfos()` now exposes nullable `direction` and `languageCode` fields.
- 151fd1c: Add `MushafLineSnapshotRecord` to the `MushafSnapshotRecord` union for the `mushaf_line` records that Mushaf Content Sync snapshots now end with. Each record gives a line's `pageNumber`, `lineNumber`, `lineType` (`"surah_name"`, `"bismillah"` or `"center"`) and `surahNumber` (always set on surah-name lines, `null` on the others). A line with no record is justified. A Mushaf may have no line records, and snapshots generated before the server-side rollout omit them. Line changes arrive as one `RESOURCE_INVALIDATE` for the Mushaf (or a `RESOURCE_DELETE` if it is no longer published), never as `ROW_*` mutations.

## 4.4.0

### Minor Changes

- 23a5db0: Add related verses support. `client.relatedVerses` (also `client.content.v4.relatedVerses`) adds
  `findByKey`, `findGroupedByKey`, `findAllRelations`, `findRelationById` and `findSubRelationById`
  for the five Content API v4 `/related_verses` routes, typed from the OpenAPI schemas
  (`RelatedVersesByKeyResponse`, `RelatedVersesGroupedByKeyResponse`,
  `RelatedVerseRelationsResponse`, `RelatedVerseRelationResponse`,
  `RelatedVerseSubRelationResponse`). The operation catalog is re-pinned to the qf-api-docs revision
  that documents them (content scope contract `eb8af78d…`), so they are also available as raw
  operations (`listRelatedVersesByKey`, `listRelatedVersesGroupedByKey`, `listRelatedVerseRelations`,
  `getRelatedVerseRelation`, `getRelatedVerseSubRelation`) and request `content.quran.read` in
  granular mode.

## 4.3.0

### Minor Changes

- 67ed34d: Add optional `verseKey`, `position` and `charTypeName` to `WordByWordTranslationSnapshotRecord` and `WordByWordTransliterationSnapshotRecord`, for both snapshot records and `ROW_*` mutation data in the `word_by_word_translations` and `word_by_word_transliterations` Content Sync groups. They place each row in reading order without `quran_core:1`: `position` is 1-based within the verse and `charTypeName` is `"word"`, or `"end"` for the verse-number marker. All three are `null` when the row's `wordId` matches no Quran word, and they may be absent from snapshots generated before the server-side rollout.

## 4.2.0

### Minor Changes

- b1afae0: - Auto-narrow unset `contentScopeMode` from `"legacy"` to `"granular"` once when the token endpoint rejects the `content` scope with `invalid_scope`, latching `"granular"` for the lifetime of that client instance (logging the transition once). A QuranReflect posts or comments call whose `post.read` or `comment.read` scope is rejected is retried once with its granular scope without changing the client's mode. Explicit `"legacy"` and `"granular"` never retry or widen.
  - Expose paginated verse response helpers returning `{ verses, pagination }` on both `QuranVerses` (`findByChapterResponse`, `findByPageResponse`, `findByJuzResponse`, `findByHizbResponse`, `findByRubResponse`, `findByRangeResponse`) and `client.content.v4.verses` (`byChapterResponse`, `byPageResponse`, `byJuzResponse`, `byHizbResponse`, `byRubResponse`, `byRangeResponse`), and clarify single-page defaults (`10` per page, max `50`) and `"ar"` vs `"en"` `language` defaults in JSDoc & READMEs.
  - Type fix: `Pagination.nextPage` is now `number | null` (was `number`), matching what the Content API already returns on the final page (`next_page: null`). Runtime behavior is unchanged. Under `strictNullChecks`, code that assigns `pagination.nextPage` (for example from `audio.findVerseRecitationsByChapter()`) to a `number` without a null check now needs one.

## 4.1.0

### Minor Changes

- 34ca4a7: Add `parseAuthorizationResponse()` to read the Quran ID sign-in callback. It is exported from `@quranjs/api`, `@quranjs/api/public` and `@quranjs/api/server`, and is also available as `client.oauth2.parseAuthorizationResponse()` and `client.oauth2.v1.parseAuthorizationResponse()`. It accepts the callback URL (absolute or relative), its query string, a `URL`, `URLSearchParams` (or any object with a `get` method, such as Next.js `ReadonlyURLSearchParams`) or a plain query object such as Express `req.query`, and returns an `AuthorizationResponse`: `success` with the `code`, `cancelled` when Quran ID did not grant access (`error=access_denied`, almost always because the user pressed Cancel), or `error` with the OAuth `error`, `errorDescription` and `errorUri`. An `error` wins over a `code`, and a callback with neither is reported as `invalid_request`. `state` is returned unverified (`null` when absent or empty): reject the response when you stored no state or it differs. Only the default query response mode is read. Treat `cancelled` as a normal outcome: return the user to where they were, still signed out, without an error message (you may log `errorDescription`).

## 4.0.0

### Major Changes

- b4a5692: Remove the Quran ID OpenID Connect options that Quran ID no longer supports for partner apps.
  - `client.oauth2.authorizeUrl()` and `client.oauth2.v1.authorizeUrl()` (public and server clients) no longer have the `selectAccount` option. Quran ID now shows its account chooser by default whenever the browser is already signed in. Other authorization parameters are passed through to `/oauth2/auth` as before (camelCase keys in snake_case), and the SDK no longer adds `qid_select_account=1`.
  - Quran ID does not support `prompt` (`none`, `login`, `consent`, `select_account`), `login_hint`, `max_age`, `id_token_hint`, `select_account` or `qid_select_account` for partner apps. `AuthorizeUrlQuery` types these keys (and their camelCase forms, including `selectAccount`) as `never`, and `authorizeUrl()` now throws `<param> is not supported by Quran ID` if one of them is set, instead of sending a parameter that would silently do nothing.
  - `client.oauth2.logout()` and `client.oauth2.v1.logout()` are removed, and so is the raw `revokeOidcSession` operation (`client.raw.oauth2.v1` and `client.oauth2.v1.raw`). Quran ID no longer offers OpenID Connect RP-initiated logout (`/oauth2/sessions/logout`). To sign a user out, clear your app's own session. The operation catalogs are re-pinned to the qf-api-docs revision that drops the endpoint; the content scope contract is unchanged (`898e0a33…`).

## 3.21.0

### Minor Changes

- b33bc85: Add a `selectAccount` option to `client.oauth2.authorizeUrl()` and `client.oauth2.v1.authorizeUrl()` (public and server clients) for a "switch account" button. `selectAccount: true` adds `qid_select_account=1`, so Quran ID shows its account chooser ("Continue" keeps the current account, "Use another account" signs in a different one) when the browser is already signed in; `false` or omitting it changes nothing. It is a Quran ID parameter because the authorization server does not support `prompt=select_account`, so `prompt: "select_account"` now throws an error that points to `selectAccount: true`, and so do a `select_account` key (not a Quran ID parameter), `qid_select_account` together with `selectAccount`, and a raw `qid_select_account` other than `"1"`. The query type is exported as `AuthorizeUrlQuery`; other authorization parameters pass through as before.

## 3.20.0

### Minor Changes

- 0d994f6: Add raw operations for the eleven supplemental content routes in the content scope contract:
  `listAudioQaris`, `getAudioQari`, `listAudioQariAudioFiles`, `listRelatedAudioQaris`,
  `listAudioSections`, `listAudioSurahs`, `getAudioSurah`, `hadithByUrn`, `listMushafs`,
  `versesFilter` and `wordByWordTranslations` on `client.content.v4.raw`. Each requests its granular
  content scope in granular mode, so a client whose credentials hold only granular scopes can now
  reach these routes through the SDK. The operation catalog is re-pinned to the qf-api-docs revision
  that publishes them (content scope contract `898e0a33…`).

## 3.19.0

### Minor Changes

- 711a44b: Add `resources.findSnapshotIfModified()` (also on `content.v4.resources`) so a client can skip re-downloading an unchanged Content Sync snapshot. Pass the `etag` from an earlier result as `ifNoneMatch`; the SDK sends it as `If-None-Match` and resolves with `{ notModified, etag, snapshot }`, where a `304 Not Modified` gives `notModified: true` and `snapshot: null` instead of throwing. `findSnapshot()` and every other method are unchanged, including how they treat a `304`.

## 3.18.2

### Patch Changes

- dbab8b0: Type the verse and word timings that `audio.findChapterRecitationById()` returns. `ChapterRecitation` gains an optional `timestamps` array of `ChapterRecitationTimestamp` (`verseKey`, `timestampFrom`, `timestampTo`, `duration`, and `segments` as `[wordIndex, startMs, endMs]` triplets when requested, where `startMs` and `endMs` are optional because some legacy recitations return shorter entries), and the method takes a typed `segments` option for word timings. The API already returned these fields, but the type did not declare them, so reading them needed a cast.
- e4d8681: Add a `mushaf` option to `juzs.findAll()`, and pass the query of `client.content.v4.juzs.list()` through to it. `GET /juzs` documents `mushaf` for selecting the verse mapping set the juzs come from, but `findAll()` took no options and `list()` ignored its arguments, so callers could not choose a mapping set.
- 6640334: Make the `isValid*` reference helpers return `false` for values of the wrong type instead of throwing or coercing them. `isValidVerseKey` threw a `TypeError` for anything that is not a string, such as `undefined`, `null`, a number or an array, so SDK methods such as `verses.findByKey(undefined)` failed with `Cannot read properties of undefined (reading 'split')` instead of `Invalid verse key`. The numeric helpers (`isValidChapterId`, `isValidJuz`, `isValidHizb`, `isValidRub`, `isValidQuranPage`) threw for a symbol and accepted values that coerce to a valid number, such as `[1]`, `1n` or a boxed `"1"`; they now accept only numbers and strings.

## 3.18.1

### Patch Changes

- f416930: Keep the camelCase query keys of the Quran Reflect reads in the content catalog (`client.content.v4.raw.postsControllerFeed()` and the other `postsController*` operations). They are served by Quran Reflect under `/quran-reflect/v1`, but their query keys were converted to snake_case like a content call, so `sortBy`, `postTypeIds`, `filter[verifiedOnly]` and `filter[references][0][chapterId]` went out as `sort_by`, `post_type_ids`, `filter[verified_only]` and `filter[references][0][chapter_id]`, which the API does not read. They are now sent as written, the same as through `client.quranReflect.v1.raw`. Content API queries are still sent in snake_case.
- 95d3d63: Add the documented field names that the verse field-selection types were missing, so they can be requested without a cast, and type the properties they return. `VerseField` gains `textQpcHafs`, `textQpcNastaleeqHafs`, `textQpcNastaleeq` and `pageNumber`. `WordField` gains `textIndopakNastaleeq`, `textUthmaniTajweed`, `textQpcHafs`, `textImlaeiSimple`, `textUthmaniSimple`, `verseId`, `chapterId`, `lineNumber`, `lineV1` and `lineV2`. `TranslationField` gains `rubElHizbNumber`, `rukuNumber`, `manzilNumber` and `id`. `Verse`, `Word` and `Translation` declare the matching response properties. `TranslationField` `"rubNumber"` is sent as `rub_number`, which the API does not recognize, and `Translation.rubNumber` is never set: use `rubElHizbNumber`.

## 3.18.0

### Minor Changes

- 61a9b7b: Add QuranReflect post formatting support and rendering helpers.
  - `renderQuranReflectPostHtml(post, options?)` turns a post's `body`, `mentions` and `formatting` into escaped HTML with `<strong>`, `<em>`, `<u>`, `<ul>`/`<ol>` and mention and hashtag links.
  - `getQuranReflectPostLines(post)` returns the same structure as lines of styled segments, for native rendering.
  - `CreateQuranReflectPostPayload` and `UpdateQuranReflectPostPayload` accept `formatting` and `tags`.
  - `QuranReflectPost` now types `formatting` and `tags`, and types `mentions` as `QuranReflectPostMentionOccurrence[]` (`id`, `username`, `displayName`, `location`), which is what the API returns. It was typed as the request shape (`userId`, `marker`) before.

## 3.17.3

### Patch Changes

- 207de75: `ChapterAudioFileSnapshotRecord.metadata` is now typed `Record<string, unknown> | string | null`, matching what Content Sync returns: it is a legacy field passed through as stored, and for some older files it is a Ruby hash dump string rather than an object. Added the optional `metadataJson` field (`Record<string, unknown> | null`), which carries the same audio tags as a JSON object; read it instead of `metadata`.

## 3.17.2

### Patch Changes

- 1cfb163: The content-scopes/v1 contract is approved and the granular content scopes are now issued to new backend clients. The pinned operation catalogs are re-generated from the approved contract revision.

## 3.17.1

### Patch Changes

- 0bdd30c: Send `fields`, `wordFields` and `translationFields` unchanged when they are given as a comma-separated string or an array. They were always read as `{ field: true }` maps, so `fields: "text_uthmani,chapter_id"` went out as `fields=0,1,2,…,22` (the string's character indexes) and the API answered without the requested fields. This affected the `client.content.v4` helpers, raw catalog operations such as `client.content.v4.raw.translation()`, and `QuranClient`. `tafsirFields` maps are now sent as `tafsir_fields` like the other field lists, instead of being dropped.
- f9465d6: User Sync errors now carry the service's error code and message. A 409 `OutOfSyncError` from `client.auth.v1.sync` has `code: "OutOfSyncError"` and a message such as `409: Invalid lastMutationAt, please re-sync your data and try again.` instead of `409 `, for both the Gateway and direct backend response shapes. `isUserSyncOutOfSyncError` is unchanged.
- 8e9012c: Add an `audio` option to the verses methods for the ayah-by-ayah recitation ID, which is the parameter the Content API v4 verses endpoints read. The existing `reciter` option was sent as `reciter`, which those endpoints ignore, so verses never came back with `audio`. `reciter` is now deprecated and sent as `audio`; when both are set, `audio` wins.

## 3.17.0

### Minor Changes

- 9207061: Add opt-in `contentScopeMode: "granular"` for the content scope split.

  Quran Foundation is splitting the `content` scope into nine narrower read scopes. This release
  lets the SDK request the specific scope each content operation needs, taken from the pinned
  operation catalog, instead of one service-wide `content` scope.

  **Existing credentials: nothing changes.** `contentScopeMode` defaults to `"legacy"`, which
  reproduces the previous behaviour exactly, including the existing special handling of the public
  QuranReflect reads and `qiraat.read` for Qira'at. Credentials granted `content` keep working with
  no code change, and must stay on the default: the token endpoint rejects a granular request from
  them with `invalid_scope`. The default will only change in a deliberately versioned major release.

  **New credentials.** Today newly issued clients are still granted `content`, so the default works
  for them as well. Once Quran Foundation turns on the new-client policy, a newly issued backend
  (confidential) client is granted the granular scopes instead of `content` and should use
  `createServerClient` with `contentScopeMode: "granular"`. A newly issued browser or mobile (public)
  client gets no Content scope and should serve Content from its own backend.

  With this release, credentials that were never granted `content` can be used through
  `createServerClient` with `contentScopeMode: "granular"`, through an explicit per-request `scopes`
  list, or through the legacy `QuranClient` with an explicit `scope`. Earlier versions always request
  `content` (`content search` in `QuranClient`) and cannot use such credentials.

  Also in this release:
  - `OperationRequest.scopes` sets the client-credentials scopes for one app-authenticated call, in
    either mode, for operations the catalog has no scope for. The SDK requests exactly those scopes.
  - `QuranClientConfig.scope` replaces the `QuranClient` default of `content search`.
  - Qira'at operations are outside the split and request `qiraat.read` in both modes.
  - An app-token 401 or 403 is still a `QuranHttpError` with its `status`, `headers` and `payload`.
    On a 403 its message now also names the requested scopes and, for content calls in legacy mode,
    the `contentScopeMode` switch. On a 401 the refused app token is dropped from the cache so the
    next call fetches a fresh one. Neither these nor an `invalid_scope` rejection is ever retried
    with a broader scope.
  - `QuranClient` drops its cached token when its issuer, client, secret or scope changes, including
    a token request already in flight when the configuration changed.
  - App access tokens are cached per issuer, client, audience and canonical scope set, so a token
    from one issuer is never reused against another, and scope ordering no longer creates duplicate
    cache entries.
  - Concurrent calls needing the same scopes share a single client-credentials request instead of
    opening several identical ones.
  - When the authorization server reports the scopes it granted, the SDK checks the token can serve
    the call. A narrower grant is accepted, per RFC 6749 section 3.3; a grant sharing nothing with
    the request now fails immediately with both scope lists named, rather than surfacing later as an
    opaque 403.
  - The generated content catalog records the `contractSha256` of the qf-api-docs content scope
    contract it came from, and catalog generation fails when the pinned docs revision's contract no
    longer matches the recorded hash.
  - The operation catalog is regenerated from the revised qf-api-docs contract, which adds the
    content scope metadata.
  - `generate-operation-catalogs` accepts `--source-ref <git-ref>` to pin the OpenAPI revision, and
    warns when a build reads the mutable `main` branch of qf-api-docs.

## 3.16.0

### Minor Changes

- f858c1a: Add typed User Sync API support under `client.auth.v1.sync` on the public and server clients: `getMutations()` (`GET /v1/sync`), `pushMutations()` (`POST /v1/sync`) and `pullAllMutations()`, which pages through a cursor while honoring the continuation contract and restarts from page 1 after a later-page 409. Responses expose the `X-Mutation-At` header as `mutationAt`. Add `isUserSyncOutOfSyncError()` for 409 `OutOfSyncError` responses and `UserSyncPullRestartLimitError`. Regenerate the operation catalogs, which also adds `GET /v1/rooms/{id}/invitation-status`.

## 3.15.1

### Patch Changes

- 3afbf26: Make the `isValid*` reference helpers accept only canonical values: positive integers, or strings of plain decimal digits without a sign, exponent, hex prefix, fraction, whitespace or leading zeros. `isValidVerseKey` now also rejects keys with extra `:` segments and always enforces the chapter's verse count, so keys such as `"01:300"`, `"1.5:1"` and `"1:1:1"` are rejected. SDK methods that guard on these helpers now throw before sending such requests.

## 3.15.0

### Minor Changes

- acb665b: Add optional `textImlaei` to typed Quran core word records for Content Sync snapshots. The new field may be absent from snapshots generated before the server-side backfill.

## 3.14.0

### Minor Changes

- 3945717: Add the optional `sourceApp` ({ name, url }) field and `QuranReflectPostSourceApp` type to `QuranReflectPost`. The backend adds it to post responses only for posts created by a configured partner app, so it is omitted for all other posts.

## 3.13.0

### Minor Changes

- 6721a73: Add first-class SDK methods and types for the Content v4 Qira'at endpoints (readers, transmitters, junctures, readings and matrix). These endpoints require the `qiraat.read` OAuth scope, which the server client now requests for Qira'at routes.

## 3.12.0

### Minor Changes

- 21d8975: Add optional `textIndopakNastaleeq` to typed Quran core word records for Content Sync snapshots and deprecate `textIndopak`, which is retained for backwards compatibility. The new field may be absent from snapshots generated before the server-side backfill.

## 3.11.0

### Minor Changes

- e8a8b32: Add typed Quran core word records with IndoPak and Uthmani Tajweed text for Content Sync snapshots.

## 3.10.1

### Patch Changes

- 2d98f9e: Add typed Content Sync snapshot records for chapter audio files and verse timing segments.

## 3.10.0

### Minor Changes

- 6bcf98a: Add typed `quran_core:1` Content Sync snapshot records for canonical Quran text, chapter metadata, and navigation boundaries.

## 3.9.0

### Minor Changes

- 19146fc: Add typed App State configuration, document, bootstrap, and changes APIs for public and server clients, including a structural transport contract, typed error narrowing, immutable mutation snapshots, and shared error identity across package entrypoints.

## 3.8.0

### Minor Changes

- b7cc01a: Add typed Content Sync support for word-by-word transliteration resources.

## 3.7.0

### Minor Changes

- 929940a: Add `chapter_recitations` to the Content Sync resource-group contract.

## 3.6.0

### Minor Changes

- 0002234: Add a server-only typed client for submitting Analytics Events batches with the `analytics.events.write` client-credentials scope.

## 3.5.0

### Minor Changes

- 0d41742: Add typed Mushaf resources and snapshot records to Content Sync.

## 3.4.1

### Patch Changes

- f645635: Add typed content sync support for word-by-word translation resources.

## 3.4.0

### Minor Changes

- 01176d4: Add typed QuranReflect post helpers for create, update, and get operations.

## 3.3.0

### Minor Changes

- 578e89a: Add content resource sync and snapshot SDK helpers.
- 4250b1e: Add first-class SDK methods and types for the public Content v4 answers endpoints.

## 3.2.1

### Patch Changes

- 61ef3d0: Export public OAuth session and token storage types from the `/public` entrypoint.

## 3.2.0

### Minor Changes

- 2a80a43: Add typed v4 hadith reference SDK methods and expose the full chapter info response with resource selection support.

## 3.1.0

### Minor Changes

- aba0feb: Update casing of params

## 3.0.0

### Major Changes

- 43052fd: Add runtime-split public and server SDK entrypoints, generated operation contracts, and server/client helpers for the updated Quran Foundation API flows.

### Patch Changes

- 0ba15c9: Add absolute audioUrl values to verse recitation responses.

## 2.2.0

### Minor Changes

- 99d13c5: Add by_range API support

## 2.1.0

### Minor Changes

- 3007985: Fix chapter recitation endpoints

## 2.0.1

### Patch Changes

- d28efab: Remove UMD from package.json
- 26bcaaa: Update search APIs

## 2.0.0

### Major Changes

- 90088e3: Migrate to the new quran.foundation API
