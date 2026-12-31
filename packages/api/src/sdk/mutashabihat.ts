import type {
  BaseApiParams,
  MutashabihatByKeyResponse,
  MutashabihatGroupResponse,
  MutashabihatGroupsResponse,
  MutashabihatTextField,
  MutashabihatWordField,
  QuranFetchClient,
  VerseKey,
} from "@/types";
import { isValidVerseKey } from "@/utils";

type MutashabihatTextOptions = BaseApiParams & {
  /** Scripts to add to each phrase, verse and word range. */
  fields?: Partial<Record<MutashabihatTextField, boolean>>;
  /** Add the words of each verse. Defaults to `false`. */
  words?: boolean;
  /** Fields of the words when `words` is `true`. Defaults to `textUthmani`. */
  wordFields?: Partial<Record<MutashabihatWordField, boolean>>;
};

type MutashabihatListOptions = MutashabihatTextOptions & {
  /**
   * Kinds of groups to include: `same_wording` (a phrase that is word for word the same) and
   * `similar_wording` (two verses with almost the same words). Defaults to `["same_wording"]`, so
   * you get similar wording only when you ask for it.
   */
  kinds?: Array<"same_wording" | "similar_wording">;
  /**
   * Levels to include: 1 (a phrase in 2 to 5 verses), 2 (6 to 20) and 3 (more than 20). Defaults
   * to `[1, 2]`, which leaves out very common phrases. Similar wording always has level 1.
   */
  levels?: Array<1 | 2 | 3>;
  /** Only groups that at least this many books list. Defaults to `0`. */
  minSourceCount?: number;
  /** 1-based page number. Defaults to `1`. */
  page?: number;
  /** Number of groups per page. Defaults to `10`, and is `50` at most. */
  perPage?: number;
};

type GetMutashabihatByKeyOptions = MutashabihatListOptions;

type GetMutashabihatGroupsOptions = MutashabihatListOptions & {
  /** Only groups with a verse in this chapter. */
  chapterNumber?: number;
  /** Only groups with a verse in this juz. */
  juzNumber?: number;
  /** Only groups with a verse on this page of the mushaf. */
  pageNumber?: number;
  /** ID of the mushaf that `pageNumber` and `juzNumber` refer to. */
  mushaf?: number;
};

type GetMutashabihatGroupOptions = MutashabihatTextOptions;

const MUTASHABIHAT_BASE_PATH = "/content/api/v4/mutashabihat";

/**
 * Mutashabihat API methods: phrases that are word for word the same in two or more verses, and
 * pairs of verses with almost the same words. This is about wording that verses share, not the
 * "mutashabihat" that verse 3:7 speaks of.
 */
export class QuranMutashabihat {
  constructor(private fetcher: QuranFetchClient) {}

  /**
   * Get the phrases of a verse that other verses have too, the group with the fewest verses first.
   * With `kinds`, also the verses with almost the same words.
   * @param {VerseKey} key verse key in format "chapter:verse" (e.g., "2:3")
   * @param {GetMutashabihatByKeyOptions} options
   * @example
   * client.mutashabihat.findByKey("2:3", { levels: [1] })
   * @example
   * client.mutashabihat.findByKey("7:122", { kinds: ["similar_wording"] })
   */
  async findByKey(
    key: VerseKey,
    options?: GetMutashabihatByKeyOptions,
  ): Promise<MutashabihatByKeyResponse> {
    if (!isValidVerseKey(key)) throw new Error("Invalid verse key");

    return this.fetcher.fetch<MutashabihatByKeyResponse>(
      `${MUTASHABIHAT_BASE_PATH}/by_key/${key}`,
      options,
    );
  }

  /**
   * Get the phrases that two or more verses share, in the order of the mushaf. With `kinds`, also
   * the pairs of verses with almost the same words.
   * @param {GetMutashabihatGroupsOptions} options
   * @example
   * client.mutashabihat.findAllGroups({ chapterNumber: 2, perPage: 50 })
   */
  async findAllGroups(
    options?: GetMutashabihatGroupsOptions,
  ): Promise<MutashabihatGroupsResponse> {
    return this.fetcher.fetch<MutashabihatGroupsResponse>(
      `${MUTASHABIHAT_BASE_PATH}/groups`,
      options,
    );
  }

  /**
   * Get one group of any kind and level with all of its verses. The lists show at most 20 verses.
   * @param {number} id group ID, from `groups[].id`
   * @param {GetMutashabihatGroupOptions} options
   * @example
   * client.mutashabihat.findGroupById(2883, { fields: { textUthmani: true } })
   */
  async findGroupById(
    id: number,
    options?: GetMutashabihatGroupOptions,
  ): Promise<MutashabihatGroupResponse> {
    // JavaScript callers can pass anything, and another value could request a different route.
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new Error("Invalid mutashabihat group id");
    }

    return this.fetcher.fetch<MutashabihatGroupResponse>(
      `${MUTASHABIHAT_BASE_PATH}/groups/${id}`,
      options,
    );
  }
}
