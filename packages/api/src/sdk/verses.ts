import type {
  ApiParams,
  BaseApiParams,
  ChapterId,
  HizbNumber,
  JuzNumber,
  PageNumber,
  PaginationParams,
  QuranFetchClient,
  RubNumber,
  TranslationField,
  Verse,
  VerseField,
  VerseKey,
  VersesResponse,
  WordField,
} from "@/types";
import {
  isValidChapterId,
  isValidHizb,
  isValidJuz,
  isValidQuranPage,
  isValidRub,
  isValidVerseKey,
} from "@/utils";

/**
 * Options for fetching verses.
 *
 * When invoked through `createServerClient()` or `QuranClient`, `language` defaults to
 * `Language.ARABIC` (`"ar"`) unless overridden on client `defaults` or per call.
 * Raw catalog operations (`client.content.v4.raw.*`) do not apply client `defaults`, so the
 * Content API defaults to `"en"` when `language` is omitted.
 */
type GetVerseOptions = BaseApiParams &
  PaginationParams & {
    /**
     * Ayah-by-ayah recitation ID, from `resources.findAllRecitations()`. Each verse is
     * returned with the `audio` file of that recitation. Chapter reciter IDs, from
     * `resources.findAllChapterReciters()`, are not accepted.
     */
    audio?: string | number;
    /**
     * @deprecated Use `audio`. The Content API reads the recitation ID from `audio`, so this
     * option is sent as `audio`.
     */
    reciter?: string | number;
    words?: boolean;
    translations?: string[] | number[];
    tafsirs?: string[] | number[];
    wordFields?: Partial<Record<WordField, boolean>>;
    translationFields?: Partial<Record<TranslationField, boolean>>;
    fields?: Partial<Record<VerseField, boolean>>;
  };

/**
 * Sends the deprecated `reciter` option as `audio`, the parameter the verses endpoints read.
 * An explicit `audio` wins. No `audio` key is added otherwise, so a client default still applies.
 */
const withAudioParam = ({
  reciter,
  ...options
}: GetVerseOptions = {}): ApiParams =>
  options.audio === undefined && reciter !== undefined
    ? { ...options, audio: reciter }
    : options;

/**
 * Verses API methods.
 *
 * Listing methods (`findByChapter`, `findByPage`, `findByJuz`, `findByHizb`, `findByRub`,
 * `findByRange`) return a single page of `Verse[]` (10 verses by default, up to 50 via `perPage`).
 * Use the matching `*Response` methods (such as `findByChapterResponse`) to access both `verses`
 * and `pagination` metadata (`currentPage`, `nextPage`, `totalPages`, `totalRecords`).
 */
export class QuranVerses {
  constructor(private fetcher: QuranFetchClient) {}

  private fetchVersesResponse(
    path: string,
    options?: GetVerseOptions,
  ): Promise<VersesResponse> {
    return this.fetcher.fetch<VersesResponse>(path, {
      words: false, // verses-specific default
      ...withAudioParam(options),
    });
  }

  /**
   * Get a specific verse by its key.
   * @param {VerseKey} key verse key in format "chapter:verse" (e.g., "1:1")
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByKey('1:1')
   * client.verses.findByKey('2:255')
   * client.verses.findByKey('2:255', { audio: 7 })
   */
  async findByKey(key: VerseKey, options?: GetVerseOptions): Promise<Verse> {
    if (!isValidVerseKey(key)) throw new Error("Invalid verse key");

    const { verse } = await this.fetcher.fetch<{ verse: Verse }>(
      `/content/api/v4/verses/by_key/${key}`,
      {
        words: false, // verses-specific default
        ...withAudioParam(options),
      },
    );

    return verse;
  }

  /**
   * Get verses by range.
   * @param {VerseKey} from start verse key (e.g., "1:1")
   * @param {VerseKey} to end verse key (e.g., "1:7")
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByRange('1:1', '1:7')
   */
  async findByRange(
    from: VerseKey,
    to: VerseKey,
    options?: GetVerseOptions,
  ): Promise<Verse[]> {
    const { verses } = await this.findByRangeResponse(from, to, options);

    return verses;
  }

  /**
   * Get the full verses-by-range response, including `verses` and `pagination` metadata.
   * @param {VerseKey} from start verse key (e.g., "1:1")
   * @param {VerseKey} to end verse key (e.g., "1:7")
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByRangeResponse('1:1', '1:7', { page: 1, perPage: 10 })
   */
  async findByRangeResponse(
    from: VerseKey,
    to: VerseKey,
    options?: GetVerseOptions,
  ): Promise<VersesResponse> {
    if (!isValidVerseKey(from) || !isValidVerseKey(to)) {
      throw new Error("Invalid verse key");
    }

    return this.fetchVersesResponse("/content/api/v4/verses/by_range", {
      ...options,
      from,
      to,
    });
  }

  /**
   * Get verses by chapter.
   * @param {ChapterId} id chapter id, minimum 1, maximum 114
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByChapter('1')
   */
  async findByChapter(
    id: ChapterId,
    options?: GetVerseOptions,
  ): Promise<Verse[]> {
    const { verses } = await this.findByChapterResponse(id, options);

    return verses;
  }

  /**
   * Get the full verses-by-chapter response, including `verses` and `pagination` metadata.
   * @param {ChapterId} id chapter id, minimum 1, maximum 114
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByChapterResponse('1', { page: 1, perPage: 10 })
   */
  async findByChapterResponse(
    id: ChapterId,
    options?: GetVerseOptions,
  ): Promise<VersesResponse> {
    if (!isValidChapterId(id)) throw new Error("Invalid chapter id");

    return this.fetchVersesResponse(
      `/content/api/v4/verses/by_chapter/${id}`,
      options,
    );
  }

  /**
   * Get verses by page number.
   * @param {PageNumber} page page number
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByPage('1')
   */
  async findByPage(
    page: PageNumber,
    options?: GetVerseOptions,
  ): Promise<Verse[]> {
    const { verses } = await this.findByPageResponse(page, options);

    return verses;
  }

  /**
   * Get the full verses-by-page response, including `verses` and `pagination` metadata.
   * @param {PageNumber} page page number
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByPageResponse('1', { page: 1, perPage: 10 })
   */
  async findByPageResponse(
    page: PageNumber,
    options?: GetVerseOptions,
  ): Promise<VersesResponse> {
    if (!isValidQuranPage(page)) throw new Error("Invalid page number");

    return this.fetchVersesResponse(
      `/content/api/v4/verses/by_page/${page}`,
      options,
    );
  }

  /**
   * Get verses by juz number.
   * @param {JuzNumber} juz juz number
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByJuz('1')
   */
  async findByJuz(juz: JuzNumber, options?: GetVerseOptions): Promise<Verse[]> {
    const { verses } = await this.findByJuzResponse(juz, options);

    return verses;
  }

  /**
   * Get the full verses-by-juz response, including `verses` and `pagination` metadata.
   * @param {JuzNumber} juz juz number
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByJuzResponse('1', { page: 1, perPage: 10 })
   */
  async findByJuzResponse(
    juz: JuzNumber,
    options?: GetVerseOptions,
  ): Promise<VersesResponse> {
    if (!isValidJuz(juz)) throw new Error("Invalid juz");

    return this.fetchVersesResponse(
      `/content/api/v4/verses/by_juz/${juz}`,
      options,
    );
  }

  /**
   * Get verses by hizb number.
   * @param {HizbNumber} hizb hizb number
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByHizb('1')
   */
  async findByHizb(
    hizb: HizbNumber,
    options?: GetVerseOptions,
  ): Promise<Verse[]> {
    const { verses } = await this.findByHizbResponse(hizb, options);

    return verses;
  }

  /**
   * Get the full verses-by-hizb response, including `verses` and `pagination` metadata.
   * @param {HizbNumber} hizb hizb number
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByHizbResponse('1', { page: 1, perPage: 10 })
   */
  async findByHizbResponse(
    hizb: HizbNumber,
    options?: GetVerseOptions,
  ): Promise<VersesResponse> {
    if (!isValidHizb(hizb)) throw new Error("Invalid hizb");

    return this.fetchVersesResponse(
      `/content/api/v4/verses/by_hizb/${hizb}`,
      options,
    );
  }

  /**
   * Get verses by rub number.
   * @param {RubNumber} rub rub number
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByRub('1')
   */
  async findByRub(rub: RubNumber, options?: GetVerseOptions): Promise<Verse[]> {
    const { verses } = await this.findByRubResponse(rub, options);

    return verses;
  }

  /**
   * Get the full verses-by-rub response, including `verses` and `pagination` metadata.
   * @param {RubNumber} rub rub number
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findByRubResponse('1', { page: 1, perPage: 10 })
   */
  async findByRubResponse(
    rub: RubNumber,
    options?: GetVerseOptions,
  ): Promise<VersesResponse> {
    if (!isValidRub(rub)) throw new Error("Invalid rub");

    return this.fetchVersesResponse(
      `/content/api/v4/verses/by_rub/${rub}`,
      options,
    );
  }

  /**
   * Get a random verse.
   * @param {GetVerseOptions} options
   * @example
   * client.verses.findRandom()
   */
  async findRandom(options?: GetVerseOptions): Promise<Verse> {
    const { verse } = await this.fetcher.fetch<{ verse: Verse }>(
      "/content/api/v4/verses/random",
      {
        words: false, // verses-specific default
        ...withAudioParam(options),
      },
    );

    return verse;
  }
}
