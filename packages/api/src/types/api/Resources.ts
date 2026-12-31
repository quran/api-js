import type { ApiParams } from "../BaseApiParams";
import type { VerseKey } from "../common/verse-key";
import type { RelatedVerseRange, RelatedVerseSource } from "./RelatedVerse";
import type { TranslatedName } from "./TranslatedName";

export interface RecitationResource {
  id?: number;
  reciterName?: string;
  style?: string;
  translatedName?: TranslatedName;
}

export interface RecitationInfoResource {
  id?: number;
  info?: string;
}

export interface TranslationResource {
  id?: number;
  name?: string;
  authorName?: string;
  slug?: string;
  languageName?: string;
  translatedName?: TranslatedName;
}

export interface TranslationInfoResource {
  id?: number;
  info?: string;
}

export interface TafsirResource {
  id?: number;
  name?: string;
  authorName?: string;
  slug?: string;
  languageName?: string;
  translatedName?: TranslatedName;
}

export interface TafsirInfoResource {
  id?: number;
  info?: string;
}

export interface RecitationStylesResource {
  mujawwad: string;
  murattal: string;
  muallim: string;
}

export interface LanguageResource {
  id?: number;
  name?: string;
  nativeName?: string;
  isoCode?: string;
  direction?: string;
  translatedNames?: TranslatedName[];
}

export interface ChapterInfoResource {
  id?: number;
  name?: string;
  authorName?: string;
  slug?: string;
  languageName?: string;
  languageCode?: string | null;
  direction?: string | null;
  translatedName?: TranslatedName;
}

export interface VerseMediaResource {
  id?: number;
  name?: string;
  authorName?: string;
  languageName?: string;
}

export interface ChapterReciterResource {
  id: number;
  name: string;
  arabicName?: string;
  relativePath?: string;
  format?: string;
  filesSize?: number; // in kb
}

export type ContentSyncResourceGroup =
  | "articles"
  | "chapter_infos"
  | "chapter_recitations"
  | "mushafs"
  | "mutashabihat"
  | "quran_core"
  | "recitations"
  | "related_verses"
  | "similar_wording"
  | "tafsirs"
  | "translations"
  | "word_by_word_transliterations"
  | "word_by_word_translations";

/** A chapter introduction in a `chapter_infos` snapshot or row mutation. */
export type ChapterInfoSnapshotRecord = {
  /** Row ID, sent as a string in the mutation's `recordKey`. */
  id: number;
  resourceContentId: number;
  /** The edition ID, equal to `resourceContentId`. */
  resourceId: number;
  chapterId: number;
  languageId: number;
  languageName: string | null;
  /** Full introduction with its original HTML. */
  text: string;
  shortText: string | null;
  source: string | null;
  updatedAt: string;
};

/**
 * What a group of related verses shares, such as a topic. Records in a `related_verses` snapshot
 * are ordered by `recordType` and then `id`. An `id` is unique only within its `recordType`.
 *
 * In a row mutation, `recordType` is on the mutation and not in `data`, so type the sync call with
 * `RelatedVersesMutationData`.
 */
export type RelatedVerseRelationSnapshotRecord = {
  recordType: "relation";
  /** Row ID, sent as a string in the mutation's `recordKey`. */
  id: number;
  /** The source ID, equal to the snapshot's `source.id`. */
  resourceId: number;
  /** The ID as a string when the relation has no slug. */
  slug: string;
  /** Name by language ISO code. A language without a translation has no key. */
  names: { ar: string } & Partial<Record<string, string>>;
  updatedAt: string;
};

/** A heading of a relation in a `related_verses` snapshot. */
export type RelatedVerseSubRelationSnapshotRecord = Omit<
  RelatedVerseRelationSnapshotRecord,
  "recordType"
> & {
  recordType: "sub_relation";
  relationId: number;
};

/**
 * One approved group in a `related_verses` snapshot. Every verse of a group is related to every
 * other verse of it.
 */
export type RelatedVerseGroupSnapshotRecord = {
  recordType: "related_verse_group";
  /** Row ID, sent as a string in the mutation's `recordKey`. */
  id: number;
  /** The source ID, equal to the snapshot's `source.id`. */
  resourceId: number;
  relationId: number;
  /** `null` when the group has no sub relation. */
  subRelationId: number | null;
  /** Consecutive verses of a chapter are merged. A single verse has the same start and end. */
  verses: Omit<RelatedVerseRange, "chapterNameFrom" | "chapterNameTo">[];
  updatedAt: string;
};

export type RelatedVersesSnapshotRecord =
  | RelatedVerseRelationSnapshotRecord
  | RelatedVerseSubRelationSnapshotRecord
  | RelatedVerseGroupSnapshotRecord;

/** The `data` of a `related_verses` row mutation: a snapshot record without its `recordType`. */
export type RelatedVersesMutationData =
  | Omit<RelatedVerseRelationSnapshotRecord, "recordType">
  | Omit<RelatedVerseSubRelationSnapshotRecord, "recordType">
  | Omit<RelatedVerseGroupSnapshotRecord, "recordType">;

/**
 * `same_wording` for a phrase that is word for word the same in two or more verses, and
 * `similar_wording` for two verses with almost the same words. More kinds can follow, so skip a
 * group of a kind you do not know.
 */
export type MutashabihatKind =
  | "same_wording"
  | "similar_wording"
  | (string & Record<never, never>);

/**
 * Word positions in a verse, both ends included. They count from 1 and are the `position` of the
 * `word` records in `quran_core`. Text split on spaces gives other positions. The end-of-verse mark
 * is never part of a range.
 */
export type MutashabihatWordRange = {
  wordFrom: number;
  wordTo: number;
};

/**
 * How words of two verses differ. More values can follow: for one you do not know, just mark the
 * words.
 *
 * - `added_or_missing`: only one of the verses has the words.
 * - `form_or_vowel`: the same word in another form, or with another vowel or ending.
 * - `order`: the same word at another place.
 * - `prefix`: the same word with or without a small part before it, such as "and", "with" or "the".
 * - `replaced`: another word.
 */
export type MutashabihatDifferenceKind =
  | "added_or_missing"
  | "form_or_vowel"
  | "order"
  | "prefix"
  | "replaced"
  | (string & Record<never, never>);

/** The differing words of one verse. */
export type MutashabihatSnapshotDifferenceWords = {
  verseId: number;
  verseKey: VerseKey;
  /**
   * Positions of the words, lowest first. They count like `wordFrom` and `wordTo` and can have gaps.
   * Empty when this verse does not have the words.
   */
  positions: number[];
};

/** One difference between the two verses of a `similar_wording` record. */
export type MutashabihatSnapshotDifference = {
  kind: MutashabihatDifferenceKind;
  /** One entry for each of the two verses, in the order of `members`. */
  words: [
    MutashabihatSnapshotDifferenceWords,
    MutashabihatSnapshotDifferenceWords,
  ];
};

/** A verse of a group. */
export type MutashabihatSnapshotMember = {
  verseId: number;
  verseKey: VerseKey;
  /** Every place of the phrase in this verse. Always one place for `similar_wording`. */
  phraseRanges: MutashabihatWordRange[];
};

/**
 * A phrase that is word for word the same in two or more verses, with all of its verses, or two
 * verses with almost the same words, such as 7:122 and 20:70. This is about wording that verses
 * share, not the "mutashabihat" that verse 3:7 speaks of.
 *
 * A `mutashabihat` snapshot holds the phrases for the whole Quran (`same_wording`), and a
 * `similar_wording` snapshot the pairs of verses, both ordered by `id`. No `id` is in both. They
 * have no Quran text: take the words from `quran_core`, by position. The words can look different
 * from verse to verse, so show each verse's own words, from its `phraseRanges`.
 *
 * In a row mutation, `recordType` is on the mutation and not in `data`, so type the sync call with
 * `MutashabihatMutationData`.
 */
export type MutashabihatGroupSnapshotRecord = {
  recordType: "mutashabihat_group";
  /** Row ID, sent as a string in the mutation's `recordKey`. */
  id: number;
  /** Always `1`: one resource covers the whole Quran. */
  resourceId: number;
  kind: MutashabihatKind;
  /**
   * The place whose words to show as the phrase. It is also in `members`. For `similar_wording` it
   * has the words of the first of the two verses.
   */
  phrase: { verseId: number; verseKey: VerseKey } & MutashabihatWordRange;
  /**
   * `true` when the first word has a leading "and" or "so" in some of the verses only. Always
   * `false` for `similar_wording`.
   */
  firstWordVaries: boolean;
  /** How common the phrase is: 1 for 2 to 5 verses, 2 for 6 to 20, 3 for more than 20. */
  level: 1 | 2 | 3;
  /** Number of verses in the group, equal to the length of `members`. */
  verseCount: number;
  /** Number of times the phrase occurs in all of these verses together. */
  occurrenceCount: number;
  /** Number of authors who list the phrase or the pair. `0` when no book lists it. */
  sourceCount: number;
  /** Names of the books that list the phrase or the pair. Can be empty. */
  books: string[];
  /** The words that differ, in reading order. Only `similar_wording` records have it. */
  differences?: MutashabihatSnapshotDifference[];
  /** Every verse of the group, ordered by `verseId`. */
  members: MutashabihatSnapshotMember[];
  updatedAt: string;
};

/**
 * The `data` of a `mutashabihat` or `similar_wording` row mutation: a snapshot record without its
 * `recordType`.
 */
export type MutashabihatMutationData = Omit<
  MutashabihatGroupSnapshotRecord,
  "recordType"
>;

export interface ChapterAudioFileSnapshotRecord
  extends Record<string, unknown> {
  recordType: "chapter_audio_file";
  id: number;
  audioRecitationId: number;
  chapterId: number;
  audioUrl: string | null;
  duration: number | null;
  durationMs: number | null;
  fileName: string | null;
  fileSize: number | null;
  format: string | null;
  mimeType: string | null;
  /**
   * Legacy field, returned as stored. Most files have an object, but some
   * older files have a string (a Ruby hash dump such as `{"album"=>"Quran"}`).
   * Use `metadataJson` instead.
   */
  metadata: Record<string, unknown> | string | null;
  /** The file's audio tags as a JSON object, or `null`. */
  metadataJson?: Record<string, unknown> | null;
  updatedAt: string;
}

export interface AudioSegmentSnapshotRecord extends Record<string, unknown> {
  recordType: "audio_segment";
  id: number;
  audioFileId: number;
  audioRecitationId: number;
  chapterId: number;
  verseId: number;
  verseKey: string;
  verseNumber: number;
  timestampFrom: number | null;
  timestampTo: number | null;
  timestampMedian: number | null;
  duration: number | null;
  durationMs: number | null;
  segments: [number, number, number][];
  updatedAt: string;
}

export type ChapterRecitationSnapshotRecord =
  | ChapterAudioFileSnapshotRecord
  | AudioSegmentSnapshotRecord;

export interface MushafMetadataSnapshotRecord extends Record<string, unknown> {
  recordType: "mushaf";
  id: number;
  resourceContentId: number;
  name: string;
  description: string | null;
  pagesCount: number;
  linesPerPage: number;
  defaultFontName: string;
  mappingMode: string;
  qirat: { id: number; name: string } | null;
}

export interface MushafPageSnapshotRecord extends Record<string, unknown> {
  recordType: "mushaf_page";
  id: number;
  mushafId: number;
  pageNumber: number;
  firstVerseId: number | null;
  lastVerseId: number | null;
  firstWordId: number | null;
  lastWordId: number | null;
  versesCount: number | null;
  verseMapping: Record<string, unknown> | null;
  updatedAt: string;
}

export interface MushafFontAssetSnapshotRecord extends Record<string, unknown> {
  recordType: "font_asset";
  id: number;
  assetKey: string;
  mushafId: number;
  pageNumber: number | null;
  fontFamily: string;
  format: string;
  mimeType: string;
  url: string;
  sha256: string;
  byteSize: number;
  version: string;
  provider: string;
  licenseName: string;
  licenseUrl: string | null;
  attribution: string | null;
  updatedAt: string;
}

export interface MushafWordSnapshotRecord extends Record<string, unknown> {
  recordType: "mushaf_word";
  id: number;
  mushafId: number;
  wordId: number;
  verseId: number;
  sourceVerseId: number | null;
  text: string | null;
  charTypeId: number | null;
  charTypeName: string | null;
  pageNumber: number | null;
  lineNumber: number | null;
  positionInVerse: number | null;
  positionInLine: number | null;
  positionInPage: number | null;
  cssClass: string | null;
  cssStyle: string | null;
}

/**
 * How one line of a Mushaf page is laid out. Mushaf snapshots end with these records, ordered by
 * `pageNumber`, `lineNumber` and `id`. A line with no record is justified, so most lines have none.
 * A Mushaf may have no line records, and snapshots generated before the server-side rollout omit
 * them. A change to a Mushaf's lines arrives as one `RESOURCE_INVALIDATE` for that Mushaf (or a
 * `RESOURCE_DELETE` if it is no longer published), never as `ROW_*` mutations.
 */
export interface MushafLineSnapshotRecord extends Record<string, unknown> {
  recordType: "mushaf_line";
  id: number;
  mushafId: number;
  pageNumber: number;
  /** 1-based line number within the page, numbered as `MushafWordSnapshotRecord.lineNumber`. */
  lineNumber: number;
  /**
   * `"surah_name"` (the line shows a surah's name), `"bismillah"` or `"center"` (a centered line of
   * Quran words). Never `"justified"`: a justified line has no record.
   */
  lineType: "surah_name" | "bismillah" | "center";
  /**
   * The surah whose name a `"surah_name"` line shows; always set on those lines. `null` on
   * `"bismillah"` and `"center"` lines.
   */
  surahNumber: number | null;
  updatedAt: string;
}

export type MushafSnapshotRecord =
  | MushafMetadataSnapshotRecord
  | MushafPageSnapshotRecord
  | MushafFontAssetSnapshotRecord
  | MushafWordSnapshotRecord
  | MushafLineSnapshotRecord;

export interface QuranCoreChapterSnapshotRecord extends Record<string, unknown> {
  recordType: "chapter";
  id: number;
  chapterNumber: number;
  revelationPlace: string | null;
  revelationOrder: number | null;
  bismillahPre: boolean | null;
  nameSimple: string | null;
  nameComplex: string | null;
  nameArabic: string | null;
  versesCount: number | null;
  rukusCount: number | null;
  hizbsCount: number | null;
  rubElHizbsCount: number | null;
  updatedAt: string;
}

export interface QuranCoreVerseSnapshotRecord extends Record<string, unknown> {
  recordType: "verse";
  id: number;
  chapterId: number;
  verseNumber: number;
  verseIndex: number;
  verseKey: string;
  textUthmani: string;
  /** QPC Hafs verse text. Older snapshots may omit this field. */
  textQpcHafs?: string | null;
  juzNumber: number | null;
  hizbNumber: number | null;
  rubElHizbNumber: number | null;
  rukuNumber: number | null;
  surahRukuNumber: number | null;
  manzilNumber: number | null;
  sajdahType: string | null;
  sajdahNumber: number | null;
  wordsCount: number | null;
  updatedAt: string;
}

export interface QuranCoreWordSnapshotRecord extends Record<string, unknown> {
  recordType: "word";
  id: number;
  verseId: number;
  chapterId: number;
  position: number;
  verseKey: string;
  location: string;
  charTypeId: number | null;
  charTypeName: string | null;
  /** @deprecated Use `textIndopakNastaleeq`. Retained for backwards compatibility. */
  textIndopak: string | null;
  /**
   * IndoPak Nastaleeq word text, as used by Quran.com. Optional because
   * snapshots generated before the server-side backfill do not include it.
   */
  textIndopakNastaleeq?: string | null;
  /**
   * Imlaei (standard Arabic orthography) word text. Optional because snapshots
   * generated before the server-side backfill do not include it.
   */
  textImlaei?: string | null;
  /** QPC Hafs word text. Older snapshots may omit this field. */
  textQpcHafs?: string | null;
  textUthmaniTajweed: string | null;
  updatedAt: string;
}

interface QuranCoreBoundaryFields extends Record<string, unknown> {
  id: number;
  verseMapping: Record<string, unknown> | null;
  firstVerseId: number | null;
  lastVerseId: number | null;
  versesCount: number | null;
  updatedAt: string;
}

export interface QuranCoreJuzSnapshotRecord extends QuranCoreBoundaryFields {
  recordType: "juz";
  juzNumber: number;
}

export interface QuranCoreHizbSnapshotRecord extends QuranCoreBoundaryFields {
  recordType: "hizb";
  hizbNumber: number;
}

export interface QuranCoreRubElHizbSnapshotRecord extends QuranCoreBoundaryFields {
  recordType: "rub_el_hizb";
  rubElHizbNumber: number;
}

export type QuranCoreSnapshotRecord =
  | QuranCoreChapterSnapshotRecord
  | QuranCoreVerseSnapshotRecord
  | QuranCoreWordSnapshotRecord
  | QuranCoreJuzSnapshotRecord
  | QuranCoreHizbSnapshotRecord
  | QuranCoreRubElHizbSnapshotRecord;

/**
 * Where a word-by-word row's word sits in the Quran, so rows can be placed in reading order
 * without `quran_core:1`. All three are `null` when the row's `wordId` matches no Quran word.
 * They are optional because snapshots generated before the server-side rollout omit them.
 */
interface WordByWordPlacementFields extends Record<string, unknown> {
  /** Verse key of the word, such as `"1:1"`. */
  verseKey?: string | null;
  /** 1-based position of the word within its verse. */
  position?: number | null;
  /** Character type of the word: `"word"`, or `"end"` for the verse-number marker. */
  charTypeName?: string | null;
}

export interface WordByWordTranslationSnapshotRecord
  extends WordByWordPlacementFields {
  id: number;
  resourceContentId: number;
  resourceId: number;
  wordId: number;
  languageId: number;
  languageName: string | null;
  text: string | null;
  priority: number | null;
  updatedAt: string;
}

export interface WordByWordTransliterationSnapshotRecord
  extends WordByWordPlacementFields {
  id: number;
  resourceContentId: number;
  resourceId: number;
  wordId: number;
  languageId: number;
  languageName: string | null;
  text: string | null;
  updatedAt: string;
}

export type ContentSyncMutationType =
  | "RESOURCE_CREATE"
  | "RESOURCE_UPDATE"
  | "RESOURCE_DELETE"
  | "ROW_CREATE"
  | "ROW_UPDATE"
  | "ROW_DELETE"
  | "RESOURCE_INVALIDATE";

export interface ContentSyncOptions extends ApiParams {
  /** Resource filter, e.g. `mushafs:1;quran_core:1;translations:1,6`. */
  resources?: string;
  /** Set to true for the initial sync. */
  bootstrap?: boolean;
  /** Token returned by the final bootstrap or incremental page. */
  syncToken?: string;
  /** Pagination cursor from `nextPageUrl`. */
  cursor?: string;
  /** Page size, up to the API maximum. */
  perPage?: number;
}

export type ContentResourceSnapshotOptions = ApiParams;

export interface ContentResourceSnapshotIfModifiedOptions extends ApiParams {
  /**
   * The `etag` from an earlier response for the same snapshot. It is sent as `If-None-Match`,
   * and the API answers `304 Not Modified` with no body when the snapshot has not changed.
   */
  ifNoneMatch?: string;
}

/**
 * The outcome of `findSnapshotIfModified()`. Check `notModified` before reading `snapshot`.
 *
 * `etag` is the weak `ETag` to store with your copy and send as `ifNoneMatch` next time. It is
 * `null` only if the response carried no `ETag` header.
 */
export type ContentResourceSnapshotIfModifiedResult<
  TRecord extends Record<string, unknown> = Record<string, unknown>,
> =
  | {
      notModified: false;
      etag: string | null;
      snapshot: ContentResourceSnapshot<TRecord>;
    }
  | {
      /** The snapshot matches `ifNoneMatch`, so keep your stored copy. */
      notModified: true;
      etag: string | null;
      snapshot: null;
    };

export interface ContentSyncMutation<
  TData extends Record<string, unknown> = Record<string, unknown>,
> {
  sequence: number;
  type: ContentSyncMutationType;
  resourceGroup: ContentSyncResourceGroup;
  resourceId: number;
  resourceContentId: number | null;
  recordType: string | null;
  recordKey: string | null;
  sourceRecordId: number | null;
  changedAt: string;
  data: TData | null;
  snapshotUrl: string | null;
  unavailableReason: string | null;
}

export interface ContentSyncResponse<
  TData extends Record<string, unknown> = Record<string, unknown>,
> {
  sync: {
    syncUntilSequence: number;
    hasMore: boolean;
    nextPageUrl: string | null;
    nextSyncToken: string | null;
    mutations: ContentSyncMutation<TData>[];
  };
}

export interface ContentResourceSnapshot<
  TRecord extends Record<string, unknown> = Record<string, unknown>,
> {
  resourceGroup: ContentSyncResourceGroup;
  resourceId: number;
  resourceContentId: number | null;
  schemaVersion: number;
  syncSequence: number;
  /** The book or source to credit. Present only for the `related_verses` group. */
  source?: RelatedVerseSource;
  records: TRecord[];
}
