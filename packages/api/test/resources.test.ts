import { http, HttpResponse } from "msw";
import { describe, expect, expectTypeOf, it } from "vitest";

import type {
  ChapterInfoSnapshotRecord,
  MushafSnapshotRecord,
  MutashabihatGroupSnapshotRecord,
  MutashabihatMutationData,
  QuranCoreSnapshotRecord,
  RelatedVersesMutationData,
  RelatedVersesSnapshotRecord,
  WordByWordTranslationSnapshotRecord,
  WordByWordTransliterationSnapshotRecord,
} from "../src/types";
import { MOCK_SNAPSHOT_ETAG } from "../mocks/handlers";
import { server } from "../mocks/server";
import { testClient } from "./test-client";

const VALID_RECITATION_ID = "1";
const VALID_TRANSLATION_ID = "1";
const VALID_TAFSIR_ID = "169";

const chapterInfoRow = {
  id: 501,
  resource_content_id: 90,
  resource_id: 90,
  chapter_id: 2,
  language_id: 38,
  language_name: null,
  text: "<p>Introduction to <em>Al-Baqarah</em>.</p>",
  short_text: null,
  source: null,
  updated_at: "2026-12-15T00:00:00Z",
};

const relatedVerseGroupRow = {
  id: 131,
  resource_id: 1,
  relation_id: 41,
  sub_relation_id: 131,
  verses: [
    {
      verse_key_from: "16:75",
      verse_key_to: "16:76",
      verse_id_from: 1976,
      verse_id_to: 1977,
    },
  ],
  updated_at: "2026-12-14T16:43:35.723Z",
};

const mutashabihatGroupRow = {
  id: 2883,
  resource_id: 1,
  kind: "same_wording",
  phrase: { verse_id: 1163, verse_key: "8:3", word_from: 2, word_to: 6 },
  first_word_varies: true,
  level: 1,
  verse_count: 2,
  occurrence_count: 2,
  source_count: 2,
  books: ["Zawawi", "al-Ashri"],
  members: [
    {
      verse_id: 10,
      verse_key: "2:3",
      phrase_ranges: [{ word_from: 4, word_to: 8 }],
    },
    {
      verse_id: 1163,
      verse_key: "8:3",
      phrase_ranges: [{ word_from: 2, word_to: 6 }],
    },
  ],
  updated_at: "2026-12-30T16:00:15.201Z",
};

const expectCapturedUrl = (url: URL | null): URL => {
  expect(url).not.toBeNull();
  return url!;
};

describe("Resources API", () => {
  describe("findAllChapterInfos()", () => {
    it("returns each edition's language code and direction, including nulls", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/chapter_infos",
          () =>
            HttpResponse.json({
              chapter_infos: [
                { id: 90, language_code: "en", direction: "ltr" },
                { id: 91, language_code: null, direction: null },
              ],
            }),
        ),
      );

      const editions = await testClient.resources.findAllChapterInfos();
      expect(editions).toEqual([
        { id: 90, languageCode: "en", direction: "ltr" },
        { id: 91, languageCode: null, direction: null },
      ]);
    });
  });

  describe("findAllChapterReciters()", () => {
    it("should return an array of chapter reciters", async () => {
      const response = await testClient.resources.findAllChapterReciters();
      expect(response).toBeInstanceOf(Array);
      expect(response).toBeDefined();
    });
  });

  describe("findAllLanguages()", () => {
    it("should return an array of languages", async () => {
      const response = await testClient.resources.findAllLanguages();
      expect(response).toBeInstanceOf(Array);
      expect(response).toBeDefined();
    });
  });

  describe("findAllRecitationStyles()", () => {
    it("should return recitation styles (not an array)", async () => {
      const response = await testClient.resources.findAllRecitationStyles();
      expect(response).toBeDefined();
      // Note: This method returns an object, not an array despite containing "All" in name
      expect(response).not.toBeInstanceOf(Array);
    });
  });

  describe("findAllRecitations()", () => {
    it("should return an array of recitations", async () => {
      const response = await testClient.resources.findAllRecitations();
      expect(response).toBeInstanceOf(Array);
      expect(response).toBeDefined();
    });
  });

  describe("findAllTafsirs()", () => {
    it("should return an array of tafsirs", async () => {
      const response = await testClient.resources.findAllTafsirs();
      expect(response).toBeInstanceOf(Array);
      expect(response).toBeDefined();
    });
  });

  describe("findAllTranslations()", () => {
    it("should return an array of translations", async () => {
      const response = await testClient.resources.findAllTranslations();
      expect(response).toBeInstanceOf(Array);
      expect(response).toBeDefined();
    });
  });

  describe("findVerseMedia()", () => {
    it("should return verse media information", async () => {
      const response = await testClient.resources.findVerseMedia();
      expect(response).toBeDefined();
    });
  });

  describe("findRecitationInfo()", () => {
    it("should return recitation info for valid ID", async () => {
      const response =
        await testClient.resources.findRecitationInfo(VALID_RECITATION_ID);
      expect(response).toBeDefined();
    });
  });

  describe("findTranslationInfo()", () => {
    it("should return translation info for valid ID", async () => {
      const response =
        await testClient.resources.findTranslationInfo(VALID_TRANSLATION_ID);
      expect(response).toBeDefined();
    });
  });

  describe("findTafsirInfo()", () => {
    it("should return tafsir info for valid ID", async () => {
      const response =
        await testClient.resources.findTafsirInfo(VALID_TAFSIR_ID);
      expect(response).toBeDefined();
    });
  });

  describe("sync()", () => {
    it("serializes bootstrap sync request params", async () => {
      let requestUrl: URL | null = null;

      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/sync",
          ({ request }) => {
            requestUrl = new URL(request.url);
            return HttpResponse.json({
              sync: {
                sync_until_sequence: 1,
                has_more: false,
                next_page_url: null,
                next_sync_token: "sync-token-1",
                mutations: [],
              },
            });
          },
        ),
      );

      await testClient.resources.sync({
        bootstrap: true,
        resources: "articles:*;translations:1,6",
        perPage: 100,
      });

      const url = expectCapturedUrl(requestUrl);
      expect(url.pathname).toBe("/content/api/v4/resources/sync");
      expect(url.searchParams.get("bootstrap")).toBe("true");
      expect(url.searchParams.get("resources")).toBe(
        "articles:*;translations:1,6",
      );
      expect(url.searchParams.get("per_page")).toBe("100");
    });

    it("serializes incremental sync request params", async () => {
      let requestUrl: URL | null = null;

      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/sync",
          ({ request }) => {
            requestUrl = new URL(request.url);
            return HttpResponse.json({
              sync: {
                sync_until_sequence: 2,
                has_more: false,
                next_page_url: null,
                next_sync_token: "sync-token-2",
                mutations: [],
              },
            });
          },
        ),
      );

      await testClient.resources.sync({
        resources: "translations:19",
        syncToken: "sync-token-1",
        perPage: 50,
      });

      const url = expectCapturedUrl(requestUrl);
      expect(url.searchParams.get("resources")).toBe("translations:19");
      expect(url.searchParams.get("sync_token")).toBe("sync-token-1");
      expect(url.searchParams.get("per_page")).toBe("50");
      expect(url.searchParams.has("bootstrap")).toBe(false);
    });

    it("camel-cases sync mutation fields", async () => {
      const response = await testClient.resources.sync({
        resources: "translations:19",
        bootstrap: true,
      });

      expect(response.sync.syncUntilSequence).toBe(98100);
      expect(response.sync.nextSyncToken).toBe("sync-token-98100");
      expect(response.sync.hasMore).toBe(false);

      const mutation = response.sync.mutations[0];
      expect(mutation?.resourceGroup).toBe("translations");
      expect(mutation?.resourceContentId).toBe(19);
      expect(mutation?.recordType).toBe("translation");
      expect(mutation?.recordKey).toBe("85108");
      expect(mutation?.sourceRecordId).toBe(85108);
      expect(mutation?.changedAt).toBe("2026-05-05T10:00:00Z");
      expect(mutation?.snapshotUrl).toBeNull();
      expect(mutation?.unavailableReason).toBeNull();
      expect(mutation?.data?.verseKey).toBe("26:153");
    });

    it("identifies chapter_info mutations by string row ID", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/sync",
          ({ request }) => {
            expect(new URL(request.url).searchParams.get("resources")).toBe(
              "chapter_infos:90",
            );
            return HttpResponse.json({
              sync: {
                sync_until_sequence: 44,
                has_more: false,
                next_page_url: null,
                next_sync_token: "sync-token-44",
                mutations: [
                  {
                    sequence: 44,
                    type: "ROW_UPDATE",
                    resource_group: "chapter_infos",
                    resource_id: 90,
                    resource_content_id: 90,
                    record_type: "chapter_info",
                    record_key: "501",
                    source_record_id: 501,
                    changed_at: chapterInfoRow.updated_at,
                    data: {
                      ...chapterInfoRow,
                      language_name: "english",
                      short_text: "Al-Baqarah",
                      source: "Quran Foundation",
                    },
                    snapshot_url: null,
                    unavailable_reason: null,
                  },
                ],
              },
            });
          },
        ),
      );

      const { sync } = await testClient.resources.sync<ChapterInfoSnapshotRecord>({
        resources: "chapter_infos:90",
        syncToken: "sync-token-43",
      });
      expect(sync.mutations[0]).toMatchObject({
        resourceGroup: "chapter_infos",
        recordType: "chapter_info",
        recordKey: "501",
        data: {
          id: 501,
          resourceContentId: 90,
          resourceId: 90,
          chapterId: 2,
          languageName: "english",
          shortText: "Al-Baqarah",
          source: "Quran Foundation",
          text: chapterInfoRow.text,
        },
      });
    });

    it("identifies related verses mutations by record type and string row ID", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/sync",
          () =>
            HttpResponse.json({
              sync: {
                sync_until_sequence: 45,
                has_more: false,
                next_page_url: null,
                next_sync_token: "sync-token-45",
                mutations: [
                  {
                    sequence: 45,
                    type: "ROW_UPDATE",
                    resource_group: "related_verses",
                    resource_id: 1,
                    resource_content_id: null,
                    record_type: "related_verse_group",
                    record_key: "131",
                    source_record_id: 131,
                    changed_at: relatedVerseGroupRow.updated_at,
                    data: relatedVerseGroupRow,
                    snapshot_url: null,
                    unavailable_reason: null,
                  },
                ],
              },
            }),
        ),
      );

      const { sync } =
        await testClient.resources.sync<RelatedVersesMutationData>({
          resources: "related_verses:1",
          syncToken: "sync-token-44",
        });
      expect(sync.mutations[0]).toMatchObject({
        resourceGroup: "related_verses",
        resourceContentId: null,
        recordType: "related_verse_group",
        recordKey: "131",
        data: {
          relationId: 41,
          verses: [{ verseIdFrom: 1976, verseIdTo: 1977 }],
        },
      });
    });

    it("returns a mutashabihat row update and a deletion", async () => {
      const mutation = {
        sequence: 46,
        type: "ROW_UPDATE",
        resource_group: "mutashabihat",
        resource_id: 1,
        resource_content_id: null,
        record_type: "mutashabihat_group",
        record_key: "2883",
        source_record_id: 2883,
        changed_at: mutashabihatGroupRow.updated_at,
        data: mutashabihatGroupRow,
        snapshot_url: null,
        unavailable_reason: null,
      };
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/sync",
          () =>
            HttpResponse.json({
              sync: {
                sync_until_sequence: 47,
                has_more: false,
                next_page_url: null,
                next_sync_token: "sync-token-47",
                mutations: [
                  mutation,
                  { ...mutation, sequence: 47, type: "ROW_DELETE", data: null },
                ],
              },
            }),
        ),
      );

      const { sync } =
        await testClient.resources.sync<MutashabihatMutationData>({
          resources: "mutashabihat:1",
          syncToken: "sync-token-45",
        });
      const [update, deletion] = sync.mutations;
      expect(update).toMatchObject({
        resourceGroup: "mutashabihat",
        resourceContentId: null,
        recordType: "mutashabihat_group",
        recordKey: "2883",
        data: {
          kind: "same_wording",
          phrase: { verseKey: "8:3", wordFrom: 2, wordTo: 6 },
        },
      });
      expect(deletion).toMatchObject({ recordKey: "2883", data: null });
    });

    it("returns word transliteration mutation metadata and data", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/sync",
          () =>
            HttpResponse.json({
              sync: {
                sync_until_sequence: 98103,
                has_more: false,
                next_page_url: null,
                next_sync_token: "sync-token-98103",
                mutations: [
                  {
                    sequence: 98103,
                    type: "ROW_UPDATE",
                    resource_group: "word_by_word_transliterations",
                    resource_id: 60,
                    resource_content_id: 60,
                    record_type: "word_transliteration",
                    record_key: "1",
                    source_record_id: 1,
                    changed_at: "2026-08-30T02:43:00Z",
                    data: {
                      id: 1,
                      resource_content_id: 60,
                      resource_id: 60,
                      word_id: 1,
                      language_id: 38,
                      language_name: "english",
                      text: "bis'mi",
                      updated_at: "2026-08-30T02:43:00Z",
                      verse_key: "1:1",
                      position: 1,
                      char_type_name: "word",
                    },
                    snapshot_url: null,
                    unavailable_reason: null,
                  },
                ],
              },
            }),
        ),
      );

      const response =
        await testClient.resources.sync<WordByWordTransliterationSnapshotRecord>(
          {
            resources: "word_by_word_transliterations:60",
            syncToken: "sync-token-98102",
          },
        );

      const mutation = response.sync.mutations[0];
      expect(mutation?.resourceGroup).toBe("word_by_word_transliterations");
      expect(mutation?.recordType).toBe("word_transliteration");
      expect(mutation?.data).toEqual({
        id: 1,
        resourceContentId: 60,
        resourceId: 60,
        wordId: 1,
        languageId: 38,
        languageName: "english",
        text: "bis'mi",
        updatedAt: "2026-08-30T02:43:00Z",
        verseKey: "1:1",
        position: 1,
        charTypeName: "word",
      });
    });

    it("returns Quran core verse row mutations", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/sync",
          ({ request }) => {
            expect(new URL(request.url).searchParams.get("resources")).toBe(
              "mushafs:1;quran_core:1",
            );
            return HttpResponse.json({
              sync: {
                sync_until_sequence: 43, has_more: false,
                next_page_url: null, next_sync_token: "sync-token-43",
                mutations: [{
                  sequence: 43, type: "ROW_UPDATE", resource_group: "quran_core",
                  resource_id: 1, resource_content_id: null, record_type: "verse",
                  record_key: "1", source_record_id: 1,
                  changed_at: "2026-09-21T00:00:00Z",
                  data: { id: 1, verse_key: "1:1", text_uthmani: "بِسْمِ ٱللَّهِ" },
                  snapshot_url: null, unavailable_reason: null,
                }],
              },
            });
          },
        ),
      );

      const response = await testClient.resources.sync<QuranCoreSnapshotRecord>({
        resources: "mushafs:1;quran_core:1", syncToken: "sync-token-42",
      });
      expect(response.sync.mutations[0]).toMatchObject({
        resourceGroup: "quran_core", recordType: "verse", recordKey: "1",
        data: { verseKey: "1:1", textUthmani: "بِسْمِ ٱللَّهِ" },
      });
    });

    it("exposes sync through content.v4.resources", async () => {
      const response = await testClient.content.v4.resources.sync({
        resources: "translations:19",
        bootstrap: true,
      });

      expect(response.sync.nextSyncToken).toBe("sync-token-98100");
    });
  });

  describe("findSnapshot()", () => {
    it("preserves chapter introduction HTML and nulls without a discriminator", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/chapter_infos/90",
          () =>
            HttpResponse.json({
              resource_group: "chapter_infos",
              resource_id: 90,
              resource_content_id: 90,
              schema_version: 1,
              sync_sequence: 43,
              records: [chapterInfoRow],
            }),
        ),
      );

      const snapshot = await testClient.resources.findSnapshot(
        "chapter_infos",
        90,
      );
      expectTypeOf(snapshot.records).toEqualTypeOf<ChapterInfoSnapshotRecord[]>();
      expect(snapshot.resourceGroup).toBe("chapter_infos");
      expect(snapshot.records).toStrictEqual([
        {
          id: 501,
          resourceContentId: 90,
          resourceId: 90,
          chapterId: 2,
          languageId: 38,
          languageName: null,
          text: chapterInfoRow.text,
          shortText: null,
          source: null,
          updatedAt: chapterInfoRow.updated_at,
        },
      ]);

      const result = await testClient.content.v4.resources.findSnapshotIfModified(
        "chapter_infos",
        "90",
        { ifNoneMatch: 'W/"stale-etag"' },
      );
      expectTypeOf(result.snapshot).toEqualTypeOf<typeof snapshot | null>();
      expect(result.snapshot).toEqual(snapshot);
    });

    it("returns typed related verses with their source and names by language", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/related_verses/1",
          () =>
            HttpResponse.json({
              resource_group: "related_verses",
              resource_id: 1,
              resource_content_id: null,
              schema_version: 1,
              sync_sequence: 45,
              source: { id: 1, name: "Subject index", url: null },
              records: [
                {
                  record_type: "relation",
                  id: 41,
                  resource_id: 1,
                  slug: "parables",
                  names: { ar: "الأمثال", en: "Parables" },
                  updated_at: "2026-12-14T16:49:24.347Z",
                },
                { record_type: "related_verse_group", ...relatedVerseGroupRow },
              ],
            }),
        ),
      );

      const snapshot = await testClient.resources.findSnapshot(
        "related_verses",
        1,
      );
      expectTypeOf(snapshot.records).toEqualTypeOf<
        RelatedVersesSnapshotRecord[]
      >();
      expect(snapshot.source).toEqual({
        id: 1,
        name: "Subject index",
        url: null,
      });
      const [relation, group] = snapshot.records;
      expect(relation?.recordType === "relation" && relation.names).toEqual({
        ar: "الأمثال",
        en: "Parables",
      });
      expect(
        group?.recordType === "related_verse_group" && group.verses,
      ).toEqual([
        {
          verseKeyFrom: "16:75",
          verseKeyTo: "16:76",
          verseIdFrom: 1976,
          verseIdTo: 1977,
        },
      ]);

      const result =
        await testClient.content.v4.resources.findSnapshotIfModified(
          "related_verses",
          1,
        );
      expectTypeOf(result.snapshot).toEqualTypeOf<typeof snapshot | null>();
      expect(result.snapshot).toEqual(snapshot);
    });

    it("returns typed mutashabihat with their word positions", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/mutashabihat/1",
          () =>
            HttpResponse.json({
              resource_group: "mutashabihat",
              resource_id: 1,
              resource_content_id: null,
              schema_version: 1,
              sync_sequence: 46,
              records: [
                { record_type: "mutashabihat_group", ...mutashabihatGroupRow },
              ],
            }),
        ),
      );

      const snapshot = await testClient.resources.findSnapshot(
        "mutashabihat",
        1,
      );
      expectTypeOf(snapshot.records).toEqualTypeOf<
        MutashabihatGroupSnapshotRecord[]
      >();
      expect(snapshot.resourceContentId).toBeNull();
      expect(snapshot.records).toEqual([
        {
          recordType: "mutashabihat_group",
          id: 2883,
          resourceId: 1,
          kind: "same_wording",
          phrase: { verseId: 1163, verseKey: "8:3", wordFrom: 2, wordTo: 6 },
          firstWordVaries: true,
          level: 1,
          verseCount: 2,
          occurrenceCount: 2,
          sourceCount: 2,
          books: ["Zawawi", "al-Ashri"],
          members: [
            {
              verseId: 10,
              verseKey: "2:3",
              phraseRanges: [{ wordFrom: 4, wordTo: 8 }],
            },
            {
              verseId: 1163,
              verseKey: "8:3",
              phraseRanges: [{ wordFrom: 2, wordTo: 6 }],
            },
          ],
          updatedAt: "2026-12-30T16:00:15.201Z",
        },
      ]);

      const result =
        await testClient.content.v4.resources.findSnapshotIfModified(
          "mutashabihat",
          1,
        );
      expectTypeOf(result.snapshot).toEqualTypeOf<typeof snapshot | null>();
      expect(result.snapshot).toEqual(snapshot);
    });

    it("returns typed pairs of similar wording with their differences", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/similar_wording/1",
          () =>
            HttpResponse.json({
              resource_group: "similar_wording",
              resource_id: 1,
              resource_content_id: null,
              schema_version: 1,
              sync_sequence: 47,
              records: [
                {
                  record_type: "mutashabihat_group",
                  ...mutashabihatGroupRow,
                  kind: "similar_wording",
                  differences: [
                    {
                      kind: "added_or_missing",
                      words: [
                        { verse_id: 10, verse_key: "2:3", positions: [5, 7] },
                        { verse_id: 1163, verse_key: "8:3", positions: [] },
                      ],
                    },
                  ],
                },
              ],
            }),
        ),
      );

      const snapshot = await testClient.resources.findSnapshot(
        "similar_wording",
        1,
      );
      expectTypeOf(snapshot.records).toEqualTypeOf<
        MutashabihatGroupSnapshotRecord[]
      >();
      expect(snapshot.records[0]).toMatchObject({
        recordType: "mutashabihat_group",
        kind: "similar_wording",
        differences: [
          {
            kind: "added_or_missing",
            words: [
              { verseId: 10, verseKey: "2:3", positions: [5, 7] },
              { verseId: 1163, verseKey: "8:3", positions: [] },
            ],
          },
        ],
      });
    });

    it("returns typed Quran core records without Mushaf-specific pages", async () => {
      let requestUrl: URL | null = null;
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/quran_core/1",
          ({ request }) => {
            requestUrl = new URL(request.url);
            return HttpResponse.json({
              resource_group: "quran_core",
              resource_id: 1,
              resource_content_id: null,
              schema_version: 1,
              sync_sequence: 42,
              records: [
                {
                  record_type: "chapter", id: 1, chapter_number: 1,
                  name_simple: "Al-Fatihah", verses_count: 7,
                  updated_at: "2026-09-21T00:00:00Z",
                },
                {
                  record_type: "verse", id: 1, chapter_id: 1,
                  verse_number: 1, verse_index: 1, verse_key: "1:1",
                  text_uthmani: "بِسْمِ ٱللَّهِ", text_qpc_hafs: "بِسۡمِ ٱللَّهِ",
                  updated_at: "2026-09-21T00:00:00Z",
                },
                {
                  record_type: "word", id: 1, verse_id: 1, chapter_id: 1,
                  position: 1, verse_key: "1:1", location: "1:1:1",
                  char_type_id: 1, char_type_name: "word",
                  text_indopak: "بِسۡمِ", text_indopak_nastaleeq: "بِسۡمِ",
                  text_imlaei: "بِسْمِ", text_qpc_hafs: "بِسۡمِ",
                  text_uthmani_tajweed: "بِسْمِ", updated_at: "2026-09-21T00:00:00Z",
                },
                {
                  // Snapshot generated before text_indopak_nastaleeq and text_imlaei were backfilled.
                  record_type: "word", id: 2, verse_id: 1, chapter_id: 1,
                  position: 2, verse_key: "1:1", location: "1:1:2",
                  char_type_id: 1, char_type_name: "word",
                  text_indopak: "اللّٰهِ", text_uthmani_tajweed: "ٱللَّهِ",
                  updated_at: "2026-09-21T00:00:00Z",
                },
                {
                  record_type: "rub_el_hizb", id: 1, rub_el_hizb_number: 1,
                  first_verse_id: 1, last_verse_id: 7, verses_count: 7,
                  verse_mapping: { "1": "1-7" }, updated_at: "2026-09-21T00:00:00Z",
                },
              ],
            });
          },
        ),
      );

      const snapshot = await testClient.resources.findSnapshot<QuranCoreSnapshotRecord>(
        "quran_core", 1,
      );
      expect(expectCapturedUrl(requestUrl).pathname).toBe(
        "/content/api/v4/resources/snapshots/quran_core/1",
      );
      expect(snapshot.resourceContentId).toBeNull();
      expect(snapshot.records[0]).toMatchObject({
        recordType: "chapter", chapterNumber: 1, versesCount: 7,
      });
      expect(snapshot.records[0]).not.toHaveProperty("pages");
      expect(snapshot.records[1]).toMatchObject({
        recordType: "verse", verseKey: "1:1", textUthmani: "بِسْمِ ٱللَّهِ",
        textQpcHafs: "بِسۡمِ ٱللَّهِ",
      });
      expect(snapshot.records[2]).toMatchObject({
        recordType: "word", location: "1:1:1",
        textIndopak: "بِسۡمِ", textIndopakNastaleeq: "بِسۡمِ",
        textImlaei: "بِسْمِ", textQpcHafs: "بِسۡمِ",
      });
      expect(snapshot.records[3]).toMatchObject({
        recordType: "word", location: "1:1:2", textIndopak: "اللّٰهِ",
      });
      expect(snapshot.records[3]).not.toHaveProperty("textIndopakNastaleeq");
      expect(snapshot.records[3]).not.toHaveProperty("textImlaei");
      expect(snapshot.records[3]).not.toHaveProperty("textQpcHafs");
      expect(snapshot.records[4]).toMatchObject({
        recordType: "rub_el_hizb", rubElHizbNumber: 1, firstVerseId: 1,
      });
    });

    it("returns typed camel-cased Mushaf records", async () => {
      let requestUrl: URL | null = null;

      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/mushafs/:id",
          ({ request, params }) => {
            requestUrl = new URL(request.url);
            return HttpResponse.json({
              resource_group: "mushafs",
              resource_id: Number(params.id),
              resource_content_id: 382,
              schema_version: 1,
              sync_sequence: 98102,
              records: [
                {
                  record_type: "mushaf",
                  id: 1,
                  resource_content_id: 382,
                  name: "QCF V2",
                  description: null,
                  pages_count: 604,
                  lines_per_page: 15,
                  default_font_name: "v2",
                  mapping_mode: "reference",
                  qirat: { id: 1, name: "Hafs" },
                },
                {
                  record_type: "mushaf_page",
                  id: 10,
                  mushaf_id: 1,
                  page_number: 1,
                  first_verse_id: 1,
                  last_verse_id: 7,
                  first_word_id: 1,
                  last_word_id: 29,
                  verses_count: 7,
                  verse_mapping: { "1": "1:1" },
                  updated_at: "2026-08-19T02:43:00Z",
                },
                {
                  record_type: "font_asset",
                  id: 20,
                  asset_key: "page-001",
                  mushaf_id: 1,
                  page_number: 1,
                  font_family: "QCF_P001",
                  format: "woff2",
                  mime_type: "font/woff2",
                  url: "https://verses.quran.foundation/fonts/qcf-v2/p1.woff2",
                  sha256:
                    "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                  byte_size: 1234,
                  version: "1",
                  provider: "Quran Foundation",
                  license_name: "Quran Foundation Font License",
                  license_url: null,
                  attribution: null,
                  updated_at: "2026-08-19T02:43:00Z",
                },
                {
                  record_type: "mushaf_word",
                  id: 30,
                  mushaf_id: 1,
                  word_id: 1,
                  verse_id: 1,
                  source_verse_id: 1,
                  text: "ﱁ",
                  char_type_id: 1,
                  char_type_name: "word",
                  page_number: 1,
                  line_number: 1,
                  position_in_verse: 1,
                  position_in_line: 1,
                  position_in_page: 1,
                  css_class: null,
                  css_style: null,
                },
                {
                  record_type: "mushaf_line",
                  id: 883,
                  mushaf_id: 1,
                  page_number: 50,
                  line_number: 1,
                  line_type: "surah_name",
                  surah_number: 3,
                  updated_at: "2023-08-15T00:18:42.946Z",
                },
                {
                  record_type: "mushaf_line",
                  id: 885,
                  mushaf_id: 1,
                  page_number: 50,
                  line_number: 2,
                  line_type: "bismillah",
                  surah_number: null,
                  updated_at: "2023-08-15T00:18:42.962Z",
                },
              ],
            });
          },
        ),
      );

      const snapshot =
        await testClient.resources.findSnapshot<MushafSnapshotRecord>(
          "mushafs",
          1,
        );

      const url = expectCapturedUrl(requestUrl);
      expect(url.pathname).toBe(
        "/content/api/v4/resources/snapshots/mushafs/1",
      );
      expect(snapshot.resourceGroup).toBe("mushafs");
      expect(snapshot.records[0]).toMatchObject({
        recordType: "mushaf",
        resourceContentId: 382,
        defaultFontName: "v2",
        mappingMode: "reference",
      });
      expect(snapshot.records[2]).toMatchObject({
        recordType: "font_asset",
        assetKey: "page-001",
        mimeType: "font/woff2",
        byteSize: 1234,
      });
      expect(snapshot.records[3]).toMatchObject({
        recordType: "mushaf_word",
        sourceVerseId: 1,
        positionInPage: 1,
      });
      expect(snapshot.records.slice(4)).toEqual([
        {
          recordType: "mushaf_line",
          id: 883,
          mushafId: 1,
          pageNumber: 50,
          lineNumber: 1,
          lineType: "surah_name",
          surahNumber: 3,
          updatedAt: "2023-08-15T00:18:42.946Z",
        },
        {
          recordType: "mushaf_line",
          id: 885,
          mushafId: 1,
          pageNumber: 50,
          lineNumber: 2,
          lineType: "bismillah",
          surahNumber: null,
          updatedAt: "2023-08-15T00:18:42.962Z",
        },
      ]);
    });

    it("returns camel-cased word-by-word translation records", async () => {
      let requestUrl: URL | null = null;

      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/word_by_word_translations/:id",
          ({ request, params }) => {
            requestUrl = new URL(request.url);
            return HttpResponse.json({
              resource_group: "word_by_word_translations",
              resource_id: Number(params.id),
              resource_content_id: Number(params.id),
              schema_version: 1,
              sync_sequence: 98101,
              records: [
                {
                  id: 1,
                  resource_content_id: 85,
                  resource_id: 85,
                  word_id: 1,
                  language_id: 38,
                  language_name: "english",
                  text: "In",
                  priority: 1,
                  updated_at: "2026-08-19T02:43:00Z",
                  verse_key: "1:1",
                  position: 1,
                  char_type_name: "word",
                },
              ],
            });
          },
        ),
      );

      const snapshot =
        await testClient.resources.findSnapshot<WordByWordTranslationSnapshotRecord>(
          "word_by_word_translations",
          85,
        );

      const url = expectCapturedUrl(requestUrl);
      expect(url.pathname).toBe(
        "/content/api/v4/resources/snapshots/word_by_word_translations/85",
      );
      expect(snapshot.resourceGroup).toBe("word_by_word_translations");
      expect(snapshot.records).toEqual([
        {
          id: 1,
          resourceContentId: 85,
          resourceId: 85,
          wordId: 1,
          languageId: 38,
          languageName: "english",
          text: "In",
          priority: 1,
          updatedAt: "2026-08-19T02:43:00Z",
          verseKey: "1:1",
          position: 1,
          charTypeName: "word",
        },
      ]);
    });

    it("returns typed camel-cased word-by-word transliteration records", async () => {
      let requestUrl: URL | null = null;

      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/word_by_word_transliterations/:id",
          ({ request, params }) => {
            requestUrl = new URL(request.url);
            return HttpResponse.json({
              resource_group: "word_by_word_transliterations",
              resource_id: Number(params.id),
              resource_content_id: Number(params.id),
              schema_version: 1,
              sync_sequence: 98103,
              records: [
                {
                  id: 1,
                  resource_content_id: 60,
                  resource_id: 60,
                  word_id: 1,
                  language_id: 38,
                  language_name: "english",
                  text: "bis'mi",
                  updated_at: "2026-08-30T02:43:00Z",
                  verse_key: "1:1",
                  position: 1,
                  char_type_name: "word",
                },
              ],
            });
          },
        ),
      );

      const snapshot =
        await testClient.resources.findSnapshot<WordByWordTransliterationSnapshotRecord>(
          "word_by_word_transliterations",
          60,
        );

      const url = expectCapturedUrl(requestUrl);
      expect(url.pathname).toBe(
        "/content/api/v4/resources/snapshots/word_by_word_transliterations/60",
      );
      expect(snapshot.resourceGroup).toBe("word_by_word_transliterations");
      expect(snapshot.records).toEqual([
        {
          id: 1,
          resourceContentId: 60,
          resourceId: 60,
          wordId: 1,
          languageId: 38,
          languageName: "english",
          text: "bis'mi",
          updatedAt: "2026-08-30T02:43:00Z",
          verseKey: "1:1",
          position: 1,
          charTypeName: "word",
        },
      ]);
    });

    it("serializes snapshot path params", async () => {
      let requestUrl: URL | null = null;

      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/:resourceGroup/:id",
          ({ request, params }) => {
            requestUrl = new URL(request.url);
            return HttpResponse.json({
              resource_group: params.resourceGroup,
              resource_id: Number(params.id),
              resource_content_id: Number(params.id),
              schema_version: 1,
              sync_sequence: 98100,
              records: [],
            });
          },
        ),
      );

      const snapshot = await testClient.content.v4.resources.findSnapshot(
        "translations",
        19,
      );

      const url = expectCapturedUrl(requestUrl);
      expect(url.pathname).toBe(
        "/content/api/v4/resources/snapshots/translations/19",
      );
      expect(snapshot.resourceGroup).toBe("translations");
      expect(snapshot.resourceId).toBe(19);
      expect(snapshot.resourceContentId).toBe(19);
      expect(snapshot.syncSequence).toBe(98100);
    });

    it("keeps returning the bare snapshot when the API sends an ETag", async () => {
      const snapshot = await testClient.resources.findSnapshot(
        "translations",
        19,
      );

      expect(snapshot.resourceId).toBe(19);
      expect(snapshot.records).toHaveLength(1);
      expect(snapshot).not.toHaveProperty("etag");
      expect(snapshot).not.toHaveProperty("notModified");
    });
  });

  describe("findSnapshotIfModified()", () => {
    // Records the request, then falls through to the shared snapshot mock in mocks/handlers.ts.
    const captureSnapshotRequest = () => {
      const captured: { request: Request | null } = { request: null };
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/snapshots/:resource_group/:id",
          ({ request }) => {
            captured.request = request;
          },
        ),
      );
      return captured;
    };

    it("returns the snapshot with its ETag and sends no validator by default", async () => {
      const captured = captureSnapshotRequest();

      const result = await testClient.resources.findSnapshotIfModified(
        "translations",
        19,
      );

      expect(captured.request?.headers.has("if-none-match")).toBe(false);
      expect(result.notModified).toBe(false);
      expect(result.etag).toBe(MOCK_SNAPSHOT_ETAG);
      expect(result.snapshot?.resourceId).toBe(19);
      expect(result.snapshot?.records).toHaveLength(1);
    });

    it("sends ifNoneMatch as If-None-Match, not as a query parameter", async () => {
      const captured = captureSnapshotRequest();

      await testClient.resources.findSnapshotIfModified("translations", 19, {
        ifNoneMatch: 'W/"stale-etag"',
      });

      const request = captured.request;
      expect(request?.headers.get("if-none-match")).toBe('W/"stale-etag"');
      expect(new URL(request!.url).search).not.toMatch(/none/i);
    });

    it("resolves a bodyless 304 as not modified instead of throwing", async () => {
      const result = await testClient.resources.findSnapshotIfModified(
        "translations",
        19,
        { ifNoneMatch: MOCK_SNAPSHOT_ETAG },
      );

      expect(result).toEqual({
        etag: MOCK_SNAPSHOT_ETAG,
        notModified: true,
        snapshot: null,
      });
    });

    it("leaves other requests throwing on a 304 as before", async () => {
      server.use(
        http.get(
          "https://apis.quran.foundation/content/api/v4/resources/recitations",
          () => new HttpResponse(null, { status: 304 }),
        ),
      );

      await expect(
        testClient.resources.findAllRecitations(),
      ).rejects.toMatchObject({ status: 304 });
    });

    it("downloads again when the stored ETag no longer matches", async () => {
      const result =
        await testClient.content.v4.resources.findSnapshotIfModified(
          "translations",
          19,
          { ifNoneMatch: 'W/"stale-etag"' },
        );

      expect(result.notModified).toBe(false);
      expect(result.etag).toBe(MOCK_SNAPSHOT_ETAG);
      expect(result.snapshot?.syncSequence).toBe(98100);
    });
  });
});
