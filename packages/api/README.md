# @quranjs/api

[![NPM Version][npm-badge]][npm]
[![MIT License][license-badge]][license]
[![Build Status][build-badge]][build]
[![NPM Monthly downloads][downloads-badge]][npm]

A JavaScript/TypeScript library for fetching **authentic, scholarly verified Quran data** from the [Quran.com API](https://api-docs.quran.foundation/docs/category/content-apis).

Unlike other sources, this SDK connects you directly to the **[Quran Foundation](https://quran.foundation)**—ensuring a **trusted, highly scrutinized source** of reliable content, including properly licensed translations, tafsir, and supplementary materials.

Works in both server and browser environments through separate runtime entrypoints:

- `@quranjs/api/server`
- `@quranjs/api/public`

**Built by the [Quran Foundation](https://quran.foundation) — the team behind [Quran.com](https://quran.com)**

## Installation

```bash
# npm
npm install @quranjs/api

# yarn
yarn add @quranjs/api

# pnpm
pnpm add @quranjs/api
```

## Quick Start

```typescript
import { Language, SearchMode } from "@quranjs/api";
import { createServerClient } from "@quranjs/api/server";

const client = createServerClient({
  clientId: process.env.CLIENT_ID!,
  clientSecret: process.env.CLIENT_SECRET!,
  // Newly issued backend credentials use granular content scopes (e.g. content.quran.read).
  // Omit to auto-narrow from "legacy" to "granular" on invalid_scope, or pass "granular"
  // explicitly to skip the initial legacy attempt (pass "legacy" to forbid auto-narrowing).
  contentScopeMode: "granular",
  // Typed helpers default `language` to Language.ARABIC ("ar"). Set `Language.ENGLISH` ("en")
  // here (or per call) to match the REST API's default `"en"` metadata language.
  defaults: {
    language: Language.ENGLISH,
  },
});

const chapters = await client.content.v4.chapters.list();
const page1 = await client.content.v4.verses.byChapterResponse("1", {
  page: 1,
  perPage: 5,
});
const results = await client.search.v1.query({
  query: "mercy",
  mode: SearchMode.Quick,
});
console.log(
  chapters.length,
  page1.pagination.totalPages,
  results.pagination.totalRecords,
);
```

### Default language & pagination

- **Language (`"ar"` vs `"en"`):** `createServerClient` and `QuranClient` initialize `defaults.language` to `Language.ARABIC` (`"ar"`), which is sent on all typed convenience helpers (`chapters`, `verses`, `search`, `resources`, etc.) unless you override it via `defaults: { language: Language.ENGLISH }` or per call (`{ language: Language.ENGLISH }`). By contrast, raw catalog operations (`client.content.v4.raw.*`) and direct HTTP calls to the Content REST API do not inject client `defaults` and default to `"en"` on the API when `language` is omitted.
- **Verse pagination:** `verses.byChapter`, `verses.byPage`, `verses.byJuz`, `verses.byHizb`, `verses.byRub`, and `verses.byRange` return a single page of `Verse[]` (10 verses by default, up to 50 via `perPage`). Use the corresponding `*Response` methods (`verses.byChapterResponse`, `verses.byPageResponse`, `verses.byJuzResponse`, `verses.byHizbResponse`, `verses.byRubResponse`, `verses.byRangeResponse` — or `client.verses.find*Response`) when you need both `{ verses, pagination }`.

### Content scopes

Quran Foundation is splitting the `content` scope into nine narrower read scopes
(`content.quran.read`, `content.audio.read`, and so on).

**Default auto-narrowing (omitted `contentScopeMode`).** When `contentScopeMode` is omitted on `createServerClient`, the client tries `"legacy"` (`content`) first so existing `content` credentials work with zero changes. If the token endpoint rejects with `invalid_scope`, the client automatically narrows once to `"granular"`, logs the transition, and latches `"granular"` for the lifetime of that client instance (never widening back to `"legacy"`). A QuranReflect posts or comments call whose legacy `post.read` or `comment.read` scope is rejected is retried once with its granular scope without changing the mode of the client.

**Explicit `contentScopeMode`.** Pass `"granular"` explicitly for newly created backend clients to skip the initial `"legacy"` attempt, or pass `"legacy"` explicitly if you want the client to fail strictly on `invalid_scope` without auto-narrowing. Neither explicit mode retries on `invalid_scope`.

**New credentials.** The `content-scopes/v1` contract is approved, and the granular scopes are
now issued to new backend clients. Newly issued clients are granted the granular scopes instead of
`content`:

- A **backend (confidential) client** is issued the granular scopes. Pass `contentScopeMode: "granular"` explicitly (recommended to avoid the initial `legacy` token check) or omit it to let the client auto-narrow on `invalid_scope`:

  ```typescript
  const client = createServerClient({
    clientId: process.env.CLIENT_ID!,
    clientSecret: process.env.CLIENT_SECRET!,
    contentScopeMode: "granular",
  });
  ```

- A **browser or mobile (public) client** gets no Content scope. Serve Content from your own
  backend, which calls the API with a confidential client as above. `@quranjs/api/public` already
  refuses Content calls for this reason.

The granular scopes authorize app (client-credentials) tokens, not user-bound tokens. The server
client reads Content with an app token by default, so no change is needed for that.

In `granular` mode the SDK requests the single scope each operation needs, taken from the pinned
operation catalog, so a call for chapters asks only for `content.quran.read`. Notes:

- Use explicit `granular` only with credentials granted the granular scopes; it fails with `invalid_scope` and never falls back to `"legacy"`, while explicit `"legacy"` fails with `invalid_scope` and never retries `"granular"`. Omitting `contentScopeMode` works with either kind of credentials.
- Operations without a typed convenience method remain available through the raw catalog client;
  for example, `client.content.v4.raw.listChapters()` requests `content.quran.read` from the same
  pinned catalog.
- Any raw catalog operation accepts an explicit scope list, which is requested exactly as given in
  either mode: `client.content.v4.raw.listChapters({ scopes: ["content.quran.read"] })`.
- The raw client only covers operations in the catalog, and there is no arbitrary
  `client.fetch(url)` facade. For a path absent from the catalog, call your fetch implementation
  directly and pass an explicit access token rather than guessing a scope.
- Qira'at endpoints (`client.qiraat.*`) are outside the split and request `qiraat.read` in both
  modes.
- `search` and `analytics.events.write` are separate permissions and are unaffected in both modes.
  A content call never requests them.
- The default will only change in a deliberately versioned release.

### Analytics Events

Analytics submission uses the `analytics.events.write` scope and is available
only from the server entrypoint. The SDK obtains and caches the required
client-credentials token. Keep `CLIENT_SECRET` in server-side environment
variables.

```typescript
const result = await client.analytics.v1.events.submit({
  events: [
    {
      eventId: crypto.randomUUID(),
      name: "quran.reader.verse_viewed",
      version: 1,
      occurredAt: new Date(),
      userId: "QURAN_FOUNDATION_USER_ID",
      sessionId: "session-123",
      properties: { verseKey: "2:255", surface: "reader" },
    },
    {
      eventId: crypto.randomUUID(),
      name: "quran.app.started",
      version: 1,
      occurredAt: new Date(),
      anonymousId: "anonymous-123",
    },
  ],
});
```

A successful response accepts the complete batch. Retry a failed batch with
the same event IDs so downstream processing can identify duplicates.

For browser or mobile apps, use `@quranjs/api/public`. Public usage docs live in the API docs portal.

### Qira'at

The Qira'at Content API v4 endpoints (readers, transmitters, junctures,
readings and the variant-reading matrix) require the `qiraat.read` scope (the
`qiraat` scope is also accepted), so your client must be granted it. They are
available only from the server entrypoint, which requests the scope
automatically for these endpoints.

```typescript
const { readers } = await client.qiraat.findAllReaders();
const junctures = await client.qiraat.findJuncturesByVerse("1:4");
const matrix = await client.qiraat.findMatrixByVerse("1:4");
const counts = await client.qiraat.countMatrixWithinRange("1:1", "2:10");

// Also available as client.content.v4.qiraat.readers.list(), etc.
```

### Related verses

The related verses endpoints return verses that share a relation (for example a topic) with a
verse, and the relations and sub relations that group them. They use the Quran content scope
(`content.quran.read` in granular mode) and are available only from the server entrypoint.

```typescript
const { relatedVerses } = await client.relatedVerses.findByKey("5:90");
const grouped = await client.relatedVerses.findGroupedByKey("5:90");
const { relations, sources } = await client.relatedVerses.findAllRelations();
const adam = await client.relatedVerses.findRelationById("adam", {
  perPage: 5,
});
const group = await client.relatedVerses.findSubRelationById(
  "adam",
  "creation-of-adam",
);

// Also available as client.content.v4.relatedVerses.byKey(), .relations.list(), etc.
```

### Mutashabihat

The mutashabihat endpoints return phrases that are word for word the same in two or more verses,
and, when you ask for it, pairs of verses with almost the same words. Such verses are easy to mix
up when memorising the Quran. This is about wording that verses share, not the "mutashabihat" that
verse 3:7 speaks of. They use the Quran content scope (`content.quran.read` in granular mode) and
are available only from the server entrypoint.

```typescript
const { groups } = await client.mutashabihat.findByKey("2:3", {
  fields: { textUthmani: true },
});
const page = await client.mutashabihat.findAllGroups({
  chapterNumber: 2,
  levels: [1],
  perPage: 50,
});
const { group } = await client.mutashabihat.findGroupById(2883);

// Also available as client.content.v4.mutashabihat.byKey(), .groups.list() and .groups.get().
```

`level` tells how common a phrase is: 1 for 2 to 5 verses, 2 for 6 to 20, and 3 for more than 20.
The lists leave out level 3 unless `levels` has it, and show at most 20 verses of a phrase, so
compare `verseCount` with `members.length` and call `findGroupById` for the rest. The vowel at the
end of a word and the spelling can differ between verses: show each verse's own words, from its
`phraseRanges`.

You get the same wording only (`kind` is `same_wording`), unless `kinds` asks for similar wording,
such as 7:122 "رَبِّ مُوسَىٰ وَهَـٰرُونَ" and 20:70 "بِرَبِّ هَـٰرُونَ وَمُوسَىٰ":

```typescript
const { groups: pairs } = await client.mutashabihat.findByKey("7:122", {
  kinds: ["similar_wording"],
  fields: { textUthmani: true },
});
for (const { members, differences = [] } of pairs) {
  console.log(members.map((member) => member.verseKey));
  for (const { kind, words } of differences) {
    console.log(
      kind,
      words.map((entry) => entry.textUthmani),
    );
  }
}
```

A `similar_wording` group is always two verses. `differences` lists the words that differ, by
their `positions` in each verse. `positions` is empty for a verse that does not have the words.

### Sign-in callback

After the user signs in with Quran ID, read the callback with
`parseAuthorizationResponse()` (also `client.oauth2.parseAuthorizationResponse`). It accepts the
callback URL, its query string, a `URL`, `URLSearchParams` or a query object, and returns a
`success`, `cancelled` or `error` result. `cancelled` means Quran ID did not grant access, almost
always because the user pressed Cancel: a normal outcome, not an error.

```typescript
import { parseAuthorizationResponse } from "@quranjs/api/public";

const response = parseAuthorizationResponse(window.location.href);

// Read and clear what you stored before redirecting to authorizeUrl().
const storedState = sessionStorage.getItem("oauth_state");
const codeVerifier = sessionStorage.getItem("oauth_code_verifier") ?? undefined;
sessionStorage.removeItem("oauth_state");
sessionStorage.removeItem("oauth_code_verifier");

if (!storedState || response.state !== storedState) {
  throw new Error("State mismatch");
}

switch (response.type) {
  case "success":
    await client.oauth2.exchangeCode({
      code: response.code,
      codeVerifier,
      redirectUri,
    });
    break;
  case "cancelled":
    // Send the user back to where they were, still signed out. Show no error.
    console.info(response.errorDescription);
    navigateTo(returnPath);
    break;
  case "error":
    showError("We couldn't sign you in.");
    console.error(response.error, response.errorDescription);
    break;
}
```

### App State

App State stores app-owned JSON documents for signed-in users. It is available
from both runtime entrypoints under `client.auth.v1.appState`. Read the enabled
data groups before writing, use a fresh high-entropy idempotency key for each
logical mutation, and store quoted ETags unchanged.

```typescript
const config = await client.auth.v1.appState.getConfiguration();

const created = await client.auth.v1.appState.putDocument(
  "settings",
  "theme",
  { value: { mode: "dark" }, schemaVersion: 1 },
  { idempotencyKey: crypto.randomUUID(), ifNoneMatch: "*" },
);

const current = await client.auth.v1.appState.getDocument("settings", "theme");
await client.auth.v1.appState.putDocument(
  "settings",
  "theme",
  { value: { mode: "light" }, schemaVersion: 1 },
  { idempotencyKey: crypto.randomUUID(), ifMatch: current.etag! },
);
```

For offline startup, page through `bootstrap()` until `hasMore` is false and
then persist `nextSyncToken`. Apply each `getChanges()` page and its next token
atomically. On HTTP 410, preserve pending writes, bootstrap and drain changes,
replay pending writes, and then pull again. An unchanged replay request retains
its idempotency key; a conflict rebase rotates it with the changed fingerprint.

For transactional offline reconciliation, provide an account-scoped durable
`AppStateStore`. Its `transaction(accountId, reducer)` implementation must
initialize missing accounts, run the reducer synchronously, and atomically
commit the complete draft only when the reducer returns successfully. Reducers
must not perform network I/O. The reconciler stages bootstrap pages separately,
applies change pages with their tokens atomically, replays immutable local
replacements, and rejects responses from an account that is no longer active.

```typescript
import { createAppStateReconciler } from "@quranjs/api/public";

const appState = createAppStateReconciler({
  accountId: signedInAccountId, // Explicit identity; never derive it from a token.
  store: durableAppStateStore,
  transport: client.auth.v1.appState,
});

await appState.putDocument("settings", "theme", {
  schemaVersion: 1,
  value: { mode: "dark" },
});
await appState.reconcile();

const state = await appState.getState();
const theme = state.visible["settings/theme"];

await appState.switchAccount(
  nextSignedInAccountId,
  nextAccountClient.auth.v1.appState,
);
```

Account switching replaces the local account boundary and transport atomically. Create a separate
client/transport whose immutable session belongs to the target account; do not pass a facade that
reads a mutable cross-account session at request time. An in-flight request retains the transport
captured for its original account, and its late result cannot commit after the generation changes.

`putDocument()` and `deleteDocument()` only queue local mutations. Call
`reconcile()` to pull, replay the captured pending set, and pull again. Calls to
`reconcile()` are serialized, while local queue writes remain available. On a
strict `412` conflict, the complete replacement is rebased onto the refreshed
ETag with a new idempotency key. `createAppStateMemoryStore()` is available for
tests and short-lived sessions; it is not durable across process restarts.

### User Sync

The User Sync API (`GET /v1/sync` and `POST /v1/sync`) pulls and pushes
bookmark, collection, collection bookmark, note, reading bookmark and reading
session mutations. It is available from both runtime entrypoints under
`client.auth.v1.sync`. Every call needs a user token with the `sync` scope plus
the scope of each resource you sync (for example `bookmark`, `collection` or
`note`).

```typescript
import { isUserSyncOutOfSyncError } from "@quranjs/api/public";

const sync = client.auth.v1.sync;

// Pull every page for a stored cursor. Later pages are pinned to page 1's
// lastMutationAt; a later-page 409 restarts once from page 1 with the
// original cursor, up to `maxRestarts` (default 2) times.
const pulled = await sync.pullAllMutations({
  mutationsSince: storedCursor,
  resources: ["BOOKMARK", "NOTE"],
});
await applyLocally(pulled.mutations);
storedCursor = pulled.lastMutationAt; // Persist only after the final page.

try {
  const pushed = await sync.pushMutations({
    lastMutationAt: storedCursor,
    mutations: [
      {
        resource: "NOTE",
        type: "CREATE",
        data: { body: "...", ranges: ["2:255-2:255"] },
      },
    ],
  });
  storedCursor = pushed.data.lastMutationAt;
} catch (error) {
  if (isUserSyncOutOfSyncError(error)) {
    // Another device wrote first: pull, resolve conflicts, then push again.
  }
  throw error;
}
```

- `getMutations(options)` makes a single `GET /v1/sync` call. Pass
  `metadataOnly: true` to read only the current `lastMutationAt`.
- `pushMutations({ lastMutationAt, mutations })` sends at most 100 mutations.
  `lastMutationAt` must be the exact current sync head: use the value returned
  by `getMutations()` (or `metadataOnly: true`), `pullAllMutations()`, or the
  previous push, unchanged. A stale value returns a 409 that
  `isUserSyncOutOfSyncError()` recognizes.
- Both low-level methods return `mutationAt`, parsed from the `X-Mutation-At`
  response header. It is an optimistic write precondition only; never use it as
  a pull cursor.
- `pullAllMutations()` throws `UserSyncPullRestartLimitError` (with the last
  409 as `cause`) when it runs out of restarts. A 409 on page 1 and any other
  error are rethrown without a restart.

Existing `QuranClient` imports from `@quranjs/api` remain supported for backwards compatibility:

```typescript
import { QuranClient } from "@quranjs/api";

const client = new QuranClient({
  clientId: process.env.CLIENT_ID!,
  clientSecret: process.env.CLIENT_SECRET!,
});

const chapters = await client.chapters.findAll();
```

`QuranClient` requests `content search` by default, as one token for every call. With credentials
that were never granted `content`, prefer `createServerClient` with `contentScopeMode: "granular"`,
which picks the scope for each call. If you keep `QuranClient`, set `scope` to every scope the
areas you call need:

| `QuranClient` area           | Scope                               |
| ---------------------------- | ----------------------------------- |
| `chapters`, `verses`, `juzs` | `content.quran.read`                |
| `relatedVerses`              | `content.quran.read`                |
| `mutashabihat`               | `content.quran.read`                |
| `audio`                      | `content.audio.read`                |
| `answers`                    | `content.answers.read`              |
| `hadithReferences`           | `content.hadith.read`               |
| `resources`                  | depends on the resource (see below) |
| `search`                     | `search`                            |

In `resources`: recitations, recitation styles and chapter reciters need `content.audio.read`;
translations `content.translations.read`; tafsirs `content.tafsirs.read`; chapter infos
`content.quran.read`; languages and verse media `content.metadata.read`; sync and snapshots
`content.sync.read`. For example, an app reading verses, audio and search sets
`scope: "content.quran.read content.audio.read search"`.

For new apps, prefer the runtime-specific `@quranjs/api/server` and `@quranjs/api/public` entrypoints.

### QuranReflect post reactors

List the people who reacted to a QuranReflect post. Use a user token with the `post.read` scope,
and ask for at most 20 people per page.

```typescript
const { data, counts, pages } = await client.quranReflect.v1.posts.getReactors(
  42,
  { page: 1, limit: 20 },
);

// Only the people who chose one reaction.
await client.quranReflect.v1.posts.getReactors(42, {
  reactionType: "reaction1",
});
```

## Documentation

For complete documentation, guides, and API reference, visit:

📚 **[SDK Documentation](https://api-docs.quran.foundation/docs/sdk/javascript)**

## Features

- 🚀 Full TypeScript support
- 🌐 Works in Node.js and browsers
- ✅ Scholarly verified data
- 📖 Access chapters, verses, juzs, and more
- 🔍 Full-text search
- 🎧 Audio recitations
- 🌍 Multiple verified translations and languages

## Content Sync

Bootstrap an approved public Mushaf, download its snapshot for offline use, and
then poll the same resource filter for incremental changes:

```ts
import type { MushafSnapshotRecord } from "@quranjs/api";

const changes = await client.resources.sync({
  bootstrap: true,
  resources: "mushafs:1",
});
const snapshot = await client.resources.findSnapshot<MushafSnapshotRecord>(
  "mushafs",
  1,
);
```

Mushaf snapshots include layout metadata, pages, publicly distributable font
assets, words, and line types (`MushafLineSnapshotRecord`, which marks
surah-name, bismillah, and centered lines). Store the final `nextSyncToken` and
use it with the same `resources` filter on subsequent sync calls.

For chapter introductions, choose an edition from `findAllChapterInfos()` and
use its resource content ID, not a chapter number, in the `chapter_infos` filter
and snapshot calls. The listing includes `languageCode` and `direction`, both
of which can be `null`.

```ts
const editions = await client.resources.findAllChapterInfos();
const editionId = editions[0]?.id;
if (editionId != null) {
  await client.resources.sync({
    bootstrap: true,
    resources: `chapter_infos:${editionId}`,
  });
  const { records } = await client.resources.findSnapshot(
    "chapter_infos",
    editionId,
  );
  const coveredChapters = new Set(records.map((row) => row.chapterId));
}
```

Both `findSnapshot()` and `findSnapshotIfModified()` infer
`ChapterInfoSnapshotRecord` for `"chapter_infos"`. Each row has the same edition
ID in `resourceId` and `resourceContentId` and preserves the HTML in `text`.
The keys `shortText`, `source`, and `languageName` are always present
but can be `null`. Rows are ordered by `chapterId` then `id`. An edition may
cover only some chapters; missing chapters have no placeholder or fallback.

Snapshot rows have no `recordType`. For incremental changes, use
`client.resources.sync<ChapterInfoSnapshotRecord>()` with the same filter and
saved token. Row mutations have `recordType: "chapter_info"` and a `recordKey`
equal to the row's `id` as a string, not its `chapterId`.

Use `related_verses` to keep related verses offline. The resource ID is a source
ID, from `sources` in `client.relatedVerses.findAllRelations()`; `related_verses:*`
follows every source.

```ts
const related = await client.resources.findSnapshot("related_verses", 1);
const verseId = 1976; // 16:75
const groups = related.records.filter(
  (record) =>
    record.recordType === "related_verse_group" &&
    record.verses.some(
      (range) => range.verseIdFrom <= verseId && verseId <= range.verseIdTo,
    ),
);
```

Both snapshot methods infer `RelatedVersesSnapshotRecord`: a `relation`, a
`sub_relation` or a `related_verse_group`. An `id` is unique only within its
`recordType`. `names` holds one name per language, by ISO code, and always has
`ar`. Credit `related.source` where you show the groups. For incremental changes,
use `client.resources.sync<RelatedVersesMutationData>()`: `recordType` is then on
the mutation, not in `data`.

Use `mutashabihat` to keep the phrases that are word for word the same in two or
more verses offline, for example to help people who memorise the Quran. This is about
wording that verses share, not the "mutashabihat" that verse 3:7 speaks of.
There is one resource for the whole Quran, with the ID `1`.

```ts
const similar = await client.resources.findSnapshot("mutashabihat", 1);
const phrases = similar.records.filter(
  (group) =>
    group.kind === "same_wording" &&
    group.level < 3 &&
    group.members.some((member) => member.verseKey === "2:3"),
);
```

Both snapshot methods infer `MutashabihatGroupSnapshotRecord`. `level` is 1 for a
phrase in 2 to 5 verses, 2 for 6 to 20 and 3 for more than 20; the most common
phrases tell a reader the least, so the example leaves out level 3. There is no
Quran text in the records: `wordFrom` and `wordTo` are the `position` of the `word`
records in `quran_core:1`, both included. Text split on spaces gives other positions.
The vowel at the end of a word and the spelling can differ between verses, so show
each verse's own words, from its `phraseRanges`. Skip a `kind` that you do not know.
For incremental changes, use `client.resources.sync<MutashabihatMutationData>()`:
`recordType` is then on the mutation, not in `data`.

Use `similar_wording` for pairs of verses with almost the same words, such as 7:122 and
20:70. It is a resource of its own, also with the ID `1`: `mutashabihat` does not have
these pairs, so sync `mutashabihat:1;similar_wording:1` for both.

```ts
const similarWording = await client.resources.findSnapshot(
  "similar_wording",
  1,
);
const pairs = similarWording.records.filter(
  (pair) =>
    pair.kind === "similar_wording" &&
    pair.members.some((member) => member.verseKey === "7:122"),
);
```

The records have the same type, and also `differences`: the `positions` of the words that
differ, for each of the two verses. No `id` is in both resources.

Chapter-recitation snapshots contain chapter audio files and their associated
verse and word timing segments. Segment timestamps and tuple boundaries are
milliseconds from the start of the chapter file; each tuple is
`[oneBasedWordIndex, startMs, endMs]`. Use `durationMs` for exact arithmetic;
`duration` is the legacy whole-seconds compatibility value.

```ts
import type { ChapterRecitationSnapshotRecord } from "@quranjs/api";

await client.resources.sync({
  bootstrap: true,
  resources: "chapter_recitations:159",
});
const chapterAudio =
  await client.resources.findSnapshot<ChapterRecitationSnapshotRecord>(
    "chapter_recitations",
    159,
  );

for (const record of chapterAudio.records) {
  if (record.recordType === "audio_segment") {
    console.log(record.verseKey, record.segments);
  }
}
```

Bootstrap returns `RESOURCE_CREATE` entries with `snapshotUrl`; it does not
return timing rows inline. Fetch and apply every referenced snapshot before
storing the final sync token. Apply incremental `audio_segment` row mutations
using `(resourceGroup, resourceId, recordType, recordKey)` as the stable local
key, not `sourceRecordId` or `data`, because either may be null for a delete.
When `RESOURCE_INVALIDATE` is returned, replace the complete
chapter-recitation snapshot.

Once published, the singleton `quran_core:1` provides canonical Uthmani verse
text, word-level IndoPak Nastaleeq, Imlaei and Uthmani Tajweed text, Surah
metadata, and Juz/Hizb/Rub-el-Hizb boundaries without duplicating them in every
Mushaf snapshot. Mushaf-specific pages and glyphs remain in `mushafs:<id>`. Word
records are exposed through the `QuranCoreWordSnapshotRecord` type; prefer
`textIndopakNastaleeq` for IndoPak word text (`textIndopak` is deprecated and
retained only for backwards compatibility). `textIndopakNastaleeq` is optional
and may be absent from snapshots generated before it was added; the same
applies to the optional `textImlaei` word field. Both verse and word records
expose `textQpcHafs` (string or null), which older snapshots may omit. Use the
verse field for full verse text. Publication is pending content/licensing approval.

```ts
import type { QuranCoreSnapshotRecord } from "@quranjs/api";

await client.resources.sync({
  bootstrap: true,
  resources: "mushafs:1;quran_core:1",
});
const core = await client.resources.findSnapshot<QuranCoreSnapshotRecord>(
  "quran_core",
  1,
);
for (const record of core.records) {
  if (record.recordType === "verse")
    console.log(record.verseKey, record.textUthmani, record.textQpcHafs);
  if (record.recordType === "word")
    console.log(
      record.location,
      record.textIndopakNastaleeq ?? record.textIndopak,
      record.textImlaei,
      record.textQpcHafs,
      record.textUthmaniTajweed,
    );
}
```

Word-by-word transliterations use their resource content ID and expose a typed,
camel-cased snapshot payload:

```ts
import type { WordByWordTransliterationSnapshotRecord } from "@quranjs/api";

await client.resources.sync({
  bootstrap: true,
  resources: "word_by_word_transliterations:60",
});

const transliterations =
  await client.resources.findSnapshot<WordByWordTransliterationSnapshotRecord>(
    "word_by_word_transliterations",
    60,
  );
```

To skip re-downloading a snapshot that has not changed, use
`findSnapshotIfModified()`. Store the `etag` it returns with your copy and pass
it back as `ifNoneMatch`. When the snapshot is unchanged, the API answers
`304 Not Modified` with no body, and the result has `notModified: true` and
`snapshot: null`:

```ts
const result =
  await client.resources.findSnapshotIfModified<QuranCoreSnapshotRecord>(
    "quran_core",
    1,
    { ifNoneMatch: stored?.etag },
  );
if (!result.notModified) {
  await replaceLocalCopy(result.snapshot.records, result.etag);
}
```

## Links

- [Quran Foundation](https://quran.foundation) — Our mission to make the Quran accessible to everyone
- [API Documentation](https://api-docs.quran.foundation) — Full API reference
- [GitHub Repository](https://github.com/quran/api-js) — Source code and issues

## License

MIT © [Quran Foundation](https://quran.foundation)

<!-- Links -->

[npm]: https://www.npmjs.com/package/@quranjs/api
[npm-badge]: https://img.shields.io/npm/v/@quranjs/api
[license-badge]: https://img.shields.io/npm/l/@quranjs/api
[license]: https://github.com/quran/api-js/blob/main/LICENSE
[build-badge]: https://github.com/quran/api-js/workflows/CI/badge.svg
[build]: https://github.com/quran/api-js/actions?query=workflow%3ACI
[downloads-badge]: https://img.shields.io/npm/dm/@quranjs/api

## QuranReflect reactions

Use a user token with `post.like`. The identifiers in picker order are
`reaction1` Moved (default), `reaction2` Grateful, `reaction3` Amazed, `reaction4` Thinking,
`reaction5` Responding and `reaction6` Praying. Selecting the same reaction twice removes it.
After a timeout, read the post’s `myReaction` before deciding whether to submit another request.

```ts
const result = await client.quranReflect.v1.raw.postsControllerSetReaction({
  path: { id: 42 },
  body: { reactionType: "reaction1" },
});
```
