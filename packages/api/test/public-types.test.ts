import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const formatDiagnostics = (diagnostics: readonly ts.Diagnostic[]): string =>
  diagnostics
    .map((diagnostic) => {
      const message = ts.flattenDiagnosticMessageText(
        diagnostic.messageText,
        "\n",
      );
      if (!diagnostic.file || diagnostic.start === undefined) {
        return `TS${diagnostic.code}: ${message}`;
      }

      const position = diagnostic.file.getLineAndCharacterOfPosition(
        diagnostic.start,
      );
      const location = [
        path.basename(diagnostic.file.fileName),
        position.line + 1,
        position.character + 1,
      ].join(":");
      return `${location} TS${diagnostic.code}: ${message}`;
    })
    .join("\n");

describe("SDK entrypoint types", () => {
  it("checks search options, public sessions and content sync types", () => {
    const sourceFile = path.join(
      process.cwd(),
      "test",
      "__public-entrypoint-types.ts",
    );
    const source = `
      import { SearchMode } from "@quranjs/api";
      import type { ServerClient } from "@quranjs/api/server";
      import type { PublicClient, TokenStorage, UserSession } from "@quranjs/api/public";
      import type {
        AudioSegmentSnapshotRecord,
        ChapterAudioFileSnapshotRecord,
        ChapterInfoResource,
        ChapterInfoSnapshotRecord,
        ChapterRecitationSnapshotRecord,
        ContentSyncResourceGroup,
        MushafFontAssetSnapshotRecord,
        MushafLineSnapshotRecord,
        MushafMetadataSnapshotRecord,
        MushafPageSnapshotRecord,
        MushafSnapshotRecord,
        MushafWordSnapshotRecord,
        MutashabihatDifferenceKind,
        MutashabihatGroupSnapshotRecord,
        MutashabihatKind,
        MutashabihatMutationData,
        QuranCoreJuzSnapshotRecord,
        QuranCoreSnapshotRecord,
        RelatedVersesMutationData,
        RelatedVersesSnapshotRecord,
        QuranCoreVerseSnapshotRecord,
        QuranCoreWordSnapshotRecord,
        WordByWordTransliterationSnapshotRecord,
        WordByWordTranslationSnapshotRecord,
      } from "@quranjs/api";

      declare const server: ServerClient;
      server.search.v1.query({ query: "mercy", mode: SearchMode.Quick, size: 5 });
      server.search.search("نور", { mode: SearchMode.Advanced, exactMatchesOnly: "1" });
      server.search.v1.query({ query: "mercy", mode: "quick" });
      // @ts-expect-error Unknown search modes are rejected.
      server.search.v1.query({ query: "mercy", mode: "slow" });
      // @ts-expect-error Search requires a mode.
      server.search.query({ query: "mercy" });
      // @ts-expect-error Size is a number.
      server.search.v1.query({ query: "mercy", mode: SearchMode.Quick, size: "ten" });
      // @ts-expect-error Exact matches use a binary string.
      server.search.search("نور", { mode: SearchMode.Advanced, exactMatchesOnly: true });

      const storage: TokenStorage = {
        getSession: async (): Promise<UserSession | null> => ({
          accessToken: "access-token",
        }),
        setSession: async (_session: UserSession | null) => undefined,
        clearSession: async () => undefined,
      };
      const client: PublicClient | null = null;
      const resourceGroup: ContentSyncResourceGroup = "word_by_word_translations";
      const mushafResourceGroup: ContentSyncResourceGroup = "mushafs";
      const chapterResourceGroup: ContentSyncResourceGroup = "chapter_recitations";
      const transliterationResourceGroup: ContentSyncResourceGroup = "word_by_word_transliterations";
      const quranCoreResourceGroup: ContentSyncResourceGroup = "quran_core";
      const chapterInfoGroup: ContentSyncResourceGroup = "chapter_infos";
      const relatedVersesGroup: ContentSyncResourceGroup = "related_verses";
      const relatedVerses: RelatedVersesSnapshotRecord[] = [
        {
          recordType: "relation",
          id: 41,
          resourceId: 1,
          slug: "parables",
          names: { ar: "الأمثال", en: "Parables" },
          updatedAt: "2026-12-14T16:49:24.347Z",
        },
        {
          recordType: "related_verse_group",
          id: 131,
          resourceId: 1,
          relationId: 41,
          subRelationId: null,
          verses: [{ verseKeyFrom: "16:75", verseKeyTo: "16:76", verseIdFrom: 1976, verseIdTo: 1977 }],
          updatedAt: "2026-12-14T16:43:35.723Z",
        },
      ];
      const readName = (record: RelatedVersesSnapshotRecord): string | undefined =>
        record.recordType === "related_verse_group" ? undefined : record.names.en ?? record.names.ar;
      const relatedVersesData: RelatedVersesMutationData = {
        id: 41,
        resourceId: 1,
        slug: "parables",
        // @ts-expect-error The Arabic name is always present.
        names: { en: "Parables" },
        updatedAt: "2026-12-14T16:49:24.347Z",
      };
      const mutashabihatGroup: ContentSyncResourceGroup = "mutashabihat";
      const mutashabihat: MutashabihatGroupSnapshotRecord = {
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
          { verseId: 10, verseKey: "2:3", phraseRanges: [{ wordFrom: 4, wordTo: 8 }] },
          { verseId: 1163, verseKey: "8:3", phraseRanges: [{ wordFrom: 2, wordTo: 6 }] },
        ],
        updatedAt: "2026-12-30T16:00:15.201Z",
      };
      const similarWordingGroup: ContentSyncResourceGroup = "similar_wording";
      const similarWording: MutashabihatGroupSnapshotRecord = {
        ...mutashabihat,
        kind: "similar_wording",
        differences: [
          {
            kind: "added_or_missing",
            words: [
              { verseId: 10, verseKey: "2:3", positions: [] },
              { verseId: 1163, verseKey: "8:3", positions: [2, 4] },
            ],
          },
          // @ts-expect-error A difference has the words of both verses.
          { kind: "order", words: [{ verseId: 10, verseKey: "2:3", positions: [4] }] },
        ],
      };
      // Values that are added later still type check.
      const laterKind: MutashabihatKind = "later_kind";
      const laterDifference: MutashabihatDifferenceKind = "later_kind";
      const { recordType: _recordType, ...mutashabihatRow } = mutashabihat;
      const mutashabihatData: MutashabihatMutationData = mutashabihatRow;
      const includedResource: ChapterInfoResource = { id: 90 };
      const edition: ChapterInfoResource = { ...includedResource, direction: null, languageCode: null };
      const chapterInfo: ChapterInfoSnapshotRecord = {
        id: 501,
        resourceContentId: 90,
        resourceId: 90,
        chapterId: 2,
        languageId: 38,
        languageName: null,
        text: "<p>Introduction to Al-Baqarah.</p>",
        shortText: null,
        source: null,
        updatedAt: "2026-12-15T00:00:00Z",
      };
      const editionId: number = chapterInfo.resourceId;
      const html: string = chapterInfo.text;
      const { shortText, source, languageName, ...incomplete } = chapterInfo;
      // @ts-expect-error Nullable fields must still be present.
      const missingFields: ChapterInfoSnapshotRecord = incomplete;
      // @ts-expect-error Only the mutation envelope has a discriminator.
      chapterInfo.recordType;
      const chapterAudioFile: ChapterAudioFileSnapshotRecord = {
        recordType: "chapter_audio_file",
        id: 10,
        audioRecitationId: 7,
        chapterId: 2,
        audioUrl: "https://audio.quran.com/2.mp3",
        duration: 620,
        durationMs: 620000,
        fileName: "002.mp3",
        fileSize: 123456,
        format: "mp3",
        mimeType: "audio/mpeg",
        metadata: '{"album"=>"Quran"}',
        metadataJson: { album: "Quran" },
        updatedAt: "2026-09-29T00:00:00Z",
      };
      const audioSegment: AudioSegmentSnapshotRecord = {
        recordType: "audio_segment",
        id: 20,
        audioFileId: 10,
        audioRecitationId: 7,
        chapterId: 2,
        verseId: 8,
        verseKey: "2:1",
        verseNumber: 1,
        timestampFrom: 100,
        timestampTo: 900,
        timestampMedian: 500,
        duration: 1,
        durationMs: 800,
        segments: [[1, 100, 900]],
        updatedAt: "2026-09-29T00:00:00Z",
      };
      const chapterRecitationRecords: ChapterRecitationSnapshotRecord[] = [
        chapterAudioFile,
        audioSegment,
      ];
      const coreJuz: QuranCoreJuzSnapshotRecord = {
        recordType: "juz", id: 1, juzNumber: 1,
        firstVerseId: 1, lastVerseId: 148, versesCount: 148,
        verseMapping: { "1": "1-7" }, updatedAt: "2026-09-21T00:00:00Z",
      };
      const readHafs = (
        record: QuranCoreVerseSnapshotRecord | QuranCoreWordSnapshotRecord,
      ): string | null | undefined => record.textQpcHafs;
      const coreWord: QuranCoreWordSnapshotRecord = {
        recordType: "word",
        id: 1,
        verseId: 1,
        chapterId: 1,
        position: 1,
        verseKey: "1:1",
        location: "1:1:1",
        charTypeId: 1,
        charTypeName: "word",
        textIndopak: "بِسْمِ",
        textIndopakNastaleeq: "بِسْمِ",
        textImlaei: "بِسْمِ",
        textQpcHafs: "بِسۡمِ",
        textUthmaniTajweed: "بِسْمِ",
        updatedAt: "2026-09-21T00:00:00Z",
      };
      // Older snapshots can omit the later script fields.
      const legacyCoreWord: QuranCoreWordSnapshotRecord = {
        recordType: "word",
        id: 2,
        verseId: 1,
        chapterId: 1,
        position: 2,
        verseKey: "1:1",
        location: "1:1:2",
        charTypeId: 1,
        charTypeName: "word",
        textIndopak: "اللّٰهِ",
        textUthmaniTajweed: "ٱللَّهِ",
        updatedAt: "2026-09-21T00:00:00Z",
      };
      const coreRecord: QuranCoreSnapshotRecord = coreWord;
      const transliterationRecord: WordByWordTransliterationSnapshotRecord = {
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
      };
      const record: WordByWordTranslationSnapshotRecord = {
        id: 1,
        resourceContentId: 85,
        resourceId: 85,
        wordId: 1,
        languageId: 38,
        languageName: "english",
        text: "In",
        priority: 1,
        updatedAt: "2026-08-19T02:43:00Z",
      };
      const genericRecord: Record<string, unknown> = record;
      const nullableRecord: WordByWordTranslationSnapshotRecord = {
        ...record,
        languageName: null,
        text: null,
        priority: null,
        verseKey: null,
        position: null,
        charTypeName: null,
      };
      const mushafMetadata: MushafMetadataSnapshotRecord = {
        recordType: "mushaf",
        id: 1,
        resourceContentId: 382,
        name: "QCF V2",
        description: null,
        pagesCount: 604,
        linesPerPage: 15,
        defaultFontName: "v2",
        mappingMode: "reference",
        qirat: { id: 1, name: "Hafs" },
      };
      const mushafPage: MushafPageSnapshotRecord = {
        recordType: "mushaf_page",
        id: 10,
        mushafId: 1,
        pageNumber: 1,
        firstVerseId: 1,
        lastVerseId: 7,
        firstWordId: 1,
        lastWordId: 29,
        versesCount: 7,
        verseMapping: { "1": "1:1" },
        updatedAt: "2026-08-19T02:43:00Z",
      };
      const fontAsset: MushafFontAssetSnapshotRecord = {
        recordType: "font_asset",
        id: 20,
        assetKey: "page-001",
        mushafId: 1,
        pageNumber: 1,
        fontFamily: "QCF_P001",
        format: "woff2",
        mimeType: "font/woff2",
        url: "https://verses.quran.foundation/fonts/qcf-v2/p1.woff2",
        sha256:
          "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        byteSize: 1234,
        version: "1",
        provider: "Quran Foundation",
        licenseName: "Quran Foundation Font License",
        licenseUrl: null,
        attribution: null,
        updatedAt: "2026-08-19T02:43:00Z",
      };
      const mushafWord: MushafWordSnapshotRecord = {
        recordType: "mushaf_word",
        id: 30,
        mushafId: 1,
        wordId: 1,
        verseId: 1,
        sourceVerseId: 1,
        text: "ﱁ",
        charTypeId: 1,
        charTypeName: "word",
        pageNumber: 1,
        lineNumber: 1,
        positionInVerse: 1,
        positionInLine: 1,
        positionInPage: 1,
        cssClass: null,
        cssStyle: null,
      };
      const surahNameLine: MushafLineSnapshotRecord = {
        recordType: "mushaf_line",
        id: 883,
        mushafId: 2,
        pageNumber: 50,
        lineNumber: 1,
        lineType: "surah_name",
        surahNumber: 3,
        updatedAt: "2023-08-15T00:18:42.946Z",
      };
      const bismillahLine: MushafLineSnapshotRecord = {
        recordType: "mushaf_line",
        id: 885,
        mushafId: 2,
        pageNumber: 50,
        lineNumber: 2,
        lineType: "bismillah",
        surahNumber: null,
        updatedAt: "2023-08-15T00:18:42.962Z",
      };
      const justifiedLine: MushafLineSnapshotRecord = {
        ...bismillahLine,
        // @ts-expect-error justified lines have no record, so "justified" is not a line type
        lineType: "justified",
      };
      const mushafRecords: MushafSnapshotRecord[] = [
        mushafMetadata,
        mushafPage,
        fontAsset,
        mushafWord,
        surahNameLine,
        bismillahLine,
      ];

      void storage;
      void client;
      void resourceGroup;
      void mushafResourceGroup;
      void chapterResourceGroup;
      void chapterInfoGroup;
      void relatedVersesGroup;
      void relatedVerses;
      void readName;
      void relatedVersesData;
      void mutashabihatGroup;
      void similarWordingGroup;
      void similarWording;
      void laterDifference;
      void laterKind;
      void mutashabihatData;
      void edition;
      void editionId;
      void html;
      void transliterationResourceGroup;
      void quranCoreResourceGroup;
      void chapterRecitationRecords;
      void coreRecord;
      readHafs(legacyCoreWord);
      void transliterationRecord;
      void genericRecord;
      void nullableRecord;
      void mushafRecords;
      void justifiedLine;
    `;
    const options: ts.CompilerOptions = {
      baseUrl: process.cwd(),
      esModuleInterop: true,
      lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      noEmit: true,
      paths: {
        "@/*": ["src/*"],
        "@quranjs/api": ["src/index.ts"],
        "@quranjs/api/public": ["src/public.ts"],
        "@quranjs/api/server": ["src/server.ts"],
      },
      skipLibCheck: true,
      strict: true,
      target: ts.ScriptTarget.ES2022,
    };

    const baseHost = ts.createCompilerHost(options);
    const normalize = (filePath: string) =>
      path.resolve(filePath).toLowerCase();
    const normalizedSourceFile = normalize(sourceFile);
    const compilerHost: ts.CompilerHost = {
      ...baseHost,
      fileExists: (filePath) =>
        normalize(filePath) === normalizedSourceFile ||
        baseHost.fileExists(filePath),
      getSourceFile: (
        filePath,
        languageVersion,
        onError,
        shouldCreateNewFile,
      ) =>
        normalize(filePath) === normalizedSourceFile
          ? ts.createSourceFile(filePath, source, languageVersion, true)
          : baseHost.getSourceFile(
              filePath,
              languageVersion,
              onError,
              shouldCreateNewFile,
            ),
      readFile: (filePath) =>
        normalize(filePath) === normalizedSourceFile
          ? source
          : baseHost.readFile(filePath),
    };

    const program = ts.createProgram([sourceFile], options, compilerHost);
    expect(formatDiagnostics(ts.getPreEmitDiagnostics(program))).toBe("");
  }, 15_000);
});
