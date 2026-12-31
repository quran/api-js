import type { VerseKey } from "../common/verse-key";
import type { Pagination } from "./Pagination";
import type {
  MutashabihatDifferenceKind,
  MutashabihatKind,
  MutashabihatSnapshotDifferenceWords,
  MutashabihatWordRange,
} from "./Resources";

/** Scripts that can be added to the phrases, verses and word ranges of the mutashabihat endpoints. */
export type MutashabihatTextField =
  | "textUthmani"
  | "textUthmaniSimple"
  | "textImlaei"
  | "textImlaeiSimple"
  | "textIndopak"
  | "textIndopakNastaleeq"
  | "textQpcHafs"
  | "textQpcNastaleeq"
  | "textQpcNastaleeqHafs";

/** Fields that can be asked for on the words of the mutashabihat endpoints. */
export type MutashabihatWordField =
  | MutashabihatTextField
  | "codeV1"
  | "codeV2"
  | "pageNumber"
  | "v2Page"
  | "lineNumber"
  | "lineV2"
  | "location"
  | "verseKey";

/**
 * The place whose words to show as the phrase. It is also one of the places of the group. Only
 * `textUthmani` is always present, and `fields` adds the other scripts.
 */
export type MutashabihatPhrase = {
  verseId: number;
  verseKey: VerseKey;
  textUthmani: string;
} & MutashabihatWordRange &
  Partial<Record<MutashabihatTextField, string>>;

/** One place of the phrase in a verse, with its text in the scripts asked for in `fields`. */
export type MutashabihatPhraseRange = MutashabihatWordRange &
  Partial<Record<MutashabihatTextField, string>>;

/** A word of a verse, with the fields asked for in `wordFields`. */
export type MutashabihatWord = {
  id: number;
  position: number;
  /** `word`, or `end` for the end-of-verse mark. */
  charTypeName: string;
  codeV1?: string | null;
  codeV2?: string | null;
  pageNumber?: number | null;
  v2Page?: number | null;
  lineNumber?: number | null;
  lineV2?: number | null;
  location?: string | null;
  verseKey?: VerseKey | null;
} & Partial<Record<MutashabihatTextField, string | null>>;

/** The differing words of one verse, with their text in the scripts asked for in `fields`. */
export type MutashabihatDifferenceWords = MutashabihatSnapshotDifferenceWords &
  Partial<Record<MutashabihatTextField, string>>;

/** One difference between the two verses of a `similar_wording` group. */
export type MutashabihatDifference = {
  kind: MutashabihatDifferenceKind;
  /** One entry for each of the two verses, in the order of `members`. */
  words: [MutashabihatDifferenceWords, MutashabihatDifferenceWords];
};

/** A verse of a group, with its text in the scripts asked for in `fields`. */
export type MutashabihatMember = {
  verseId: number;
  verseKey: VerseKey;
  /** Every place of the phrase in this verse. Always one place for `similar_wording`. */
  phraseRanges: MutashabihatPhraseRange[];
  /** All words of the verse. Present when `words` is `true`. */
  words?: MutashabihatWord[];
} & Partial<Record<MutashabihatTextField, string | null>>;

/**
 * A phrase that is word for word the same in two or more verses (`same_wording`), or two verses
 * with almost the same words (`similar_wording`), such as 7:122 and 20:70. This is about wording
 * that verses share, not the "mutashabihat" that verse 3:7 speaks of.
 *
 * The words can look different from verse to verse, so show each verse's own words, from its
 * `phraseRanges`. In a `similar_wording` group, `phrase` has the words of the first verse, and
 * `differences` the words that differ.
 */
export interface MutashabihatGroup {
  id: number;
  kind: MutashabihatKind;
  phrase: MutashabihatPhrase;
  /**
   * `true` when the first word has a leading "and" or "so" in some of the verses only. Always
   * `false` for `similar_wording`.
   */
  firstWordVaries: boolean;
  /** How common the phrase is: 1 for 2 to 5 verses, 2 for 6 to 20, 3 for more than 20. */
  level: 1 | 2 | 3;
  /** Number of verses in the group. In a list it can be higher than the number of `members`. */
  verseCount: number;
  /** Number of times the phrase occurs in all of these verses together. */
  occurrenceCount: number;
  /** Number of authors who list the phrase or the pair. `0` when no book lists it. */
  sourceCount: number;
  /** Names of the books that list the phrase or the pair. Can be empty. */
  books: string[];
  /** The words that differ, in reading order. Only `similar_wording` groups have it. */
  differences?: MutashabihatDifference[];
  /** The verses of the group: at most 20 in a list, and all of them in `findGroupById`. */
  members: MutashabihatMember[];
}

export interface MutashabihatByKeyResponse {
  verseId: number;
  verseKey: VerseKey;
  /** The groups of the verse, the group with the fewest verses first. */
  groups: MutashabihatGroup[];
  pagination: Pagination;
}

export interface MutashabihatGroupsResponse {
  /** The groups in the order of the mushaf. */
  groups: MutashabihatGroup[];
  pagination: Pagination;
}

export interface MutashabihatGroupResponse {
  group: MutashabihatGroup;
}
