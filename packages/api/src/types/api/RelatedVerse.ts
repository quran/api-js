import type { VerseKey } from "../common/verse-key";
import type { Pagination } from "./Pagination";

/**
 * Pagination of the related verses endpoints. `nextPage` is `null` on the last page.
 */
export interface RelatedVersesPagination extends Omit<Pagination, "nextPage"> {
  nextPage: number | null;
}

/** The book or source a relation comes from. */
export interface RelatedVerseSource {
  id: number;
  name: string;
  url: string | null;
}

/** A source of relations, with the number of its relations that have approved groups. */
export interface RelatedVerseSourceSummary extends RelatedVerseSource {
  /** Number of relations from this source that have approved groups. */
  relationsCount: number;
}

/**
 * A verse, or a range of consecutive verses in one chapter. `verseIdTo` equals `verseIdFrom` for
 * a single verse. Chapter names are Arabic for `ar` and `ur` and transliterated otherwise, and
 * `null` when the chapter has no name to show.
 */
export interface RelatedVerseRange {
  verseIdFrom: number;
  verseIdTo: number;
  verseKeyFrom: VerseKey;
  verseKeyTo: VerseKey;
  chapterNameFrom: string | null;
  chapterNameTo: string | null;
}

/** A related verse, or a range of related verses, with the name of its relation. */
export interface RelatedVerse extends RelatedVerseRange {
  /** ID of the entry: the group membership record of its first verse. */
  id: number;
  /** Name of the relation of the group, in the requested language. */
  relation: string;
}

/**
 * A group of related verses, with the sub relation (for example a heading of a topic) it belongs
 * to. `id`, `slug` and `name` are `null` for a group without a sub relation.
 */
export interface RelatedVerseSubRelation {
  id: number | null;
  /** URL slug of the sub relation, or its ID as a string when it has no slug. */
  slug: string | null;
  /** ID of the group. */
  relatedVerseId: number;
  name: string | null;
  /** Number of verses in `verses`, counting every verse of each range. */
  versesCount: number;
  verses: RelatedVerseRange[];
}

/** A relation (for example a topic) that has approved groups of related verses. */
export interface RelatedVerseRelation {
  id: number;
  /** URL slug of the relation, or its ID as a string when it has no slug. */
  slug: string;
  name: string;
  /** Number of approved groups of the relation. */
  subRelationsCount: number;
  /** Number of distinct verses across its approved groups. */
  versesCount: number;
  source: RelatedVerseSource | null;
}

/** A relation with the groups of it that contain the requested verse. */
export interface RelatedVerseGroupedRelation {
  id: number;
  slug: string;
  name: string;
  /** The groups that contain the requested verse. `verses` leaves out the requested verse. */
  subRelations: RelatedVerseSubRelation[];
}

export interface RelatedVersesByKeyResponse {
  relatedVerses: RelatedVerse[];
  pagination: RelatedVersesPagination;
}

export interface RelatedVersesGroupedByKeyResponse {
  verseKey: VerseKey;
  relations: RelatedVerseGroupedRelation[];
  pagination: RelatedVersesPagination;
}

export interface RelatedVerseRelationsResponse {
  relations: RelatedVerseRelation[];
  /** Sources of every relation that has approved groups, ordered by name. Not filtered by `sourceId`. */
  sources: RelatedVerseSourceSummary[];
}

export interface RelatedVerseRelationResponse {
  relation: RelatedVerseRelation;
  /** The approved groups of the relation, with every verse of each group. */
  subRelations: RelatedVerseSubRelation[];
  pagination: RelatedVersesPagination;
}

export interface RelatedVerseSubRelationResponse {
  relation: RelatedVerseRelation;
  subRelation: RelatedVerseSubRelation;
}
