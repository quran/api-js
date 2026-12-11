import type {
  BaseApiParams,
  QuranFetchClient,
  RelatedVerseRelationResponse,
  RelatedVerseRelationsResponse,
  RelatedVersesByKeyResponse,
  RelatedVersesGroupedByKeyResponse,
  RelatedVerseSubRelationResponse,
  VerseKey,
} from "@/types";
import { isValidVerseKey } from "@/utils";

type PaginatedRelatedVersesOptions = BaseApiParams & {
  /** 1-based page number. Defaults to `1`. */
  page?: number;
  /** Number of entries per page. Defaults to `10`. */
  perPage?: number;
};

type GetRelatedVersesByKeyOptions = PaginatedRelatedVersesOptions;

type GetRelatedVersesGroupedByKeyOptions = PaginatedRelatedVersesOptions;

type GetRelatedVerseRelationsOptions = BaseApiParams & {
  /** Only return relations from this source, from `sources[].id`. */
  sourceId?: number;
};

type GetRelatedVerseRelationOptions = PaginatedRelatedVersesOptions;

type GetRelatedVerseSubRelationOptions = BaseApiParams;

const RELATED_VERSES_BASE_PATH = "/content/api/v4/related_verses";

/** Slugs come from API responses, so they are encoded rather than trusted as path-safe. */
const toPathSegment = (idOrSlug: string | number): string =>
  encodeURIComponent(String(idOrSlug));

/**
 * Related verses API methods: verses that share a relation (for example a topic) with a verse,
 * and the relations and sub relations that group them.
 */
export class QuranRelatedVerses {
  constructor(private fetcher: QuranFetchClient) {}

  /**
   * Get the verses related to a verse, as a flat paginated list.
   * @param {VerseKey} key verse key in format "chapter:verse" (e.g., "5:90")
   * @param {GetRelatedVersesByKeyOptions} options
   * @example
   * client.relatedVerses.findByKey("5:90", { perPage: 10 })
   */
  async findByKey(
    key: VerseKey,
    options?: GetRelatedVersesByKeyOptions,
  ): Promise<RelatedVersesByKeyResponse> {
    if (!isValidVerseKey(key)) throw new Error("Invalid verse key");

    return this.fetcher.fetch<RelatedVersesByKeyResponse>(
      `${RELATED_VERSES_BASE_PATH}/by_key/${key}`,
      options,
    );
  }

  /**
   * Get the verses related to a verse, grouped by relation and sub relation (paginated by
   * relation). Each group leaves out the requested verse.
   * @param {VerseKey} key verse key in format "chapter:verse" (e.g., "5:90")
   * @param {GetRelatedVersesGroupedByKeyOptions} options
   * @example
   * client.relatedVerses.findGroupedByKey("5:90")
   */
  async findGroupedByKey(
    key: VerseKey,
    options?: GetRelatedVersesGroupedByKeyOptions,
  ): Promise<RelatedVersesGroupedByKeyResponse> {
    if (!isValidVerseKey(key)) throw new Error("Invalid verse key");

    return this.fetcher.fetch<RelatedVersesGroupedByKeyResponse>(
      `${RELATED_VERSES_BASE_PATH}/by_key/${key}/grouped`,
      options,
    );
  }

  /**
   * Get every relation that has approved groups, with the sources they come from.
   * @param {GetRelatedVerseRelationsOptions} options
   * @example
   * client.relatedVerses.findAllRelations({ sourceId: 1 })
   */
  async findAllRelations(
    options?: GetRelatedVerseRelationsOptions,
  ): Promise<RelatedVerseRelationsResponse> {
    return this.fetcher.fetch<RelatedVerseRelationsResponse>(
      `${RELATED_VERSES_BASE_PATH}/relations`,
      options,
    );
  }

  /**
   * Get a relation with its approved groups (paginated by group).
   * @param {string | number} id relation slug (case-insensitive) or numeric id
   * @param {GetRelatedVerseRelationOptions} options
   * @example
   * client.relatedVerses.findRelationById("adam", { perPage: 1 })
   */
  async findRelationById(
    id: string | number,
    options?: GetRelatedVerseRelationOptions,
  ): Promise<RelatedVerseRelationResponse> {
    return this.fetcher.fetch<RelatedVerseRelationResponse>(
      `${RELATED_VERSES_BASE_PATH}/relations/${toPathSegment(id)}`,
      options,
    );
  }

  /**
   * Get one group of a relation by its sub relation.
   * @param {string | number} relationId relation slug (case-insensitive) or numeric id
   * @param {string | number} subRelationId sub relation slug (case-insensitive) or numeric id
   * @param {GetRelatedVerseSubRelationOptions} options
   * @example
   * client.relatedVerses.findSubRelationById("adam", "creation-of-adam")
   */
  async findSubRelationById(
    relationId: string | number,
    subRelationId: string | number,
    options?: GetRelatedVerseSubRelationOptions,
  ): Promise<RelatedVerseSubRelationResponse> {
    return this.fetcher.fetch<RelatedVerseSubRelationResponse>(
      `${RELATED_VERSES_BASE_PATH}/relations/${toPathSegment(relationId)}/${toPathSegment(subRelationId)}`,
      options,
    );
  }
}
