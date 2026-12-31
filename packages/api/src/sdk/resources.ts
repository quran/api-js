import type {
  BaseApiParams,
  ChapterInfoResource,
  ChapterInfoSnapshotRecord,
  ChapterReciterResource,
  ContentResourceSnapshot,
  ContentResourceSnapshotIfModifiedOptions,
  ContentResourceSnapshotIfModifiedResult,
  ContentResourceSnapshotOptions,
  ContentSyncOptions,
  ContentSyncResourceGroup,
  ContentSyncResponse,
  LanguageResource,
  MutashabihatGroupSnapshotRecord,
  QuranFetchClient,
  RecitationInfoResource,
  RecitationResource,
  RecitationStylesResource,
  RelatedVersesSnapshotRecord,
  TafsirInfoResource,
  TafsirResource,
  TranslationInfoResource,
  TranslationResource,
  VerseMediaResource,
} from "@/types";
import { HTTP_NOT_MODIFIED } from "@/lib/http-utils";

type GetResourceOptions = BaseApiParams;

const snapshotPath = (
  resourceGroup: ContentSyncResourceGroup,
  id: string | number,
): string => `/content/api/v4/resources/snapshots/${resourceGroup}/${id}`;

/**
 * Resources API methods
 */
export class QuranResources {
  constructor(private fetcher: QuranFetchClient) {}

  /**
   * Get all recitations.
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findAllRecitations()
   */
  async findAllRecitations(
    options?: GetResourceOptions,
  ): Promise<RecitationResource[]> {
    const { recitations } = await this.fetcher.fetch<{
      recitations: RecitationResource[];
    }>("/content/api/v4/resources/recitations", options);

    return recitations;
  }

  /**
   * Get all translations.
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findAllTranslations()
   */
  async findAllTranslations(
    options?: GetResourceOptions,
  ): Promise<TranslationResource[]> {
    const { translations } = await this.fetcher.fetch<{
      translations: TranslationResource[];
    }>("/content/api/v4/resources/translations", options);

    return translations;
  }

  /**
   * Get all tafsirs.
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findAllTafsirs()
   */
  async findAllTafsirs(
    options?: GetResourceOptions,
  ): Promise<TafsirResource[]> {
    const { tafsirs } = await this.fetcher.fetch<{
      tafsirs: TafsirResource[];
    }>("/content/api/v4/resources/tafsirs", options);

    return tafsirs;
  }

  /**
   * Get all languages.
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findAllLanguages()
   */
  async findAllLanguages(
    options?: GetResourceOptions,
  ): Promise<LanguageResource[]> {
    const { languages } = await this.fetcher.fetch<{
      languages: LanguageResource[];
    }>("/content/api/v4/resources/languages", options);

    return languages;
  }

  /**
   * Get recitation info by id.
   * @param {string} id recitation id
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findRecitationInfo('1')
   */
  async findRecitationInfo(
    id: string,
    options?: GetResourceOptions,
  ): Promise<RecitationInfoResource> {
    const { recitationInfo } = await this.fetcher.fetch<{
      recitationInfo: RecitationInfoResource;
    }>(`/content/api/v4/resources/recitations/${id}/info`, options);

    return recitationInfo;
  }

  /**
   * Get translation info by id.
   * @param {string} id translation id
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findTranslationInfo('131')
   */
  async findTranslationInfo(
    id: string,
    options?: GetResourceOptions,
  ): Promise<TranslationInfoResource> {
    const { translationInfo } = await this.fetcher.fetch<{
      translationInfo: TranslationInfoResource;
    }>(`/content/api/v4/resources/translations/${id}/info`, options);

    return translationInfo;
  }

  /**
   * Get tafsir info by id.
   * @param {string} id tafsir id
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findTafsirInfo('171')
   */
  async findTafsirInfo(
    id: string,
    options?: GetResourceOptions,
  ): Promise<TafsirInfoResource> {
    const { tafsirInfo } = await this.fetcher.fetch<{
      tafsirInfo: TafsirInfoResource;
    }>(`/content/api/v4/resources/tafsirs/${id}/info`, options);

    return tafsirInfo;
  }

  /**
   * Get all chapter infos.
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findAllChapterInfos()
   */
  async findAllChapterInfos(
    options?: GetResourceOptions,
  ): Promise<ChapterInfoResource[]> {
    const { chapterInfos } = await this.fetcher.fetch<{
      chapterInfos: ChapterInfoResource[];
    }>("/content/api/v4/resources/chapter_infos", options);

    return chapterInfos;
  }

  /**
   * Get all chapter reciters.
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findAllChapterReciters()
   */
  async findAllChapterReciters(
    options?: GetResourceOptions,
  ): Promise<ChapterReciterResource[]> {
    const { reciters } = await this.fetcher.fetch<{
      reciters: ChapterReciterResource[];
    }>("/content/api/v4/resources/chapter_reciters", options);

    return reciters;
  }

  /**
   * Get all recitation styles.
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findAllRecitationStyles()
   */
  async findAllRecitationStyles(
    options?: GetResourceOptions,
  ): Promise<RecitationStylesResource> {
    const { recitationStyles } = await this.fetcher.fetch<{
      recitationStyles: RecitationStylesResource;
    }>("/content/api/v4/resources/recitation_styles", options);

    return recitationStyles;
  }

  /**
   * Get verse media.
   * @param {GetResourceOptions} options
   * @example
   * client.resources.findVerseMedia()
   */
  async findVerseMedia(
    options?: GetResourceOptions,
  ): Promise<VerseMediaResource> {
    const { verseMedia } = await this.fetcher.fetch<{
      verseMedia: VerseMediaResource;
    }>("/content/api/v4/resources/verse_media", options);

    return verseMedia;
  }

  /**
   * Bootstrap or incrementally sync public content resources.
   * @param {ContentSyncOptions} options
   * @example
   * client.resources.sync({
   *   bootstrap: true,
   *   resources: "mushafs:1;translations:19;word_by_word_transliterations:60"
   * })
   */
  async sync<TData extends Record<string, unknown> = Record<string, unknown>>(
    options?: ContentSyncOptions,
  ): Promise<ContentSyncResponse<TData>> {
    return this.fetcher.fetch<ContentSyncResponse<TData>>(
      "/content/api/v4/resources/sync",
      options,
    );
  }

  /** Fetch the chapter introductions for an edition by resource content ID. */
  findSnapshot(
    resourceGroup: "chapter_infos",
    id: string | number,
    options?: ContentResourceSnapshotOptions,
  ): Promise<ContentResourceSnapshot<ChapterInfoSnapshotRecord>>;
  /**
   * Fetch the phrases that two or more verses share (`mutashabihat`), or the pairs of verses with
   * almost the same words (`similar_wording`), for the whole Quran. The ID is always 1.
   */
  findSnapshot(
    resourceGroup: "mutashabihat" | "similar_wording",
    id: string | number,
    options?: ContentResourceSnapshotOptions,
  ): Promise<ContentResourceSnapshot<MutashabihatGroupSnapshotRecord>>;
  /** Fetch every approved group of related verses from a source by source ID. */
  findSnapshot(
    resourceGroup: "related_verses",
    id: string | number,
    options?: ContentResourceSnapshotOptions,
  ): Promise<ContentResourceSnapshot<RelatedVersesSnapshotRecord>>;
  /**
   * Fetch the current full snapshot for a syncable public content resource.
   * @param {ContentSyncResourceGroup} resourceGroup
   * @param {string | number} id
   * @param {ContentResourceSnapshotOptions} options
   * @example
   * client.resources.findSnapshot("word_by_word_transliterations", 60)
   */
  findSnapshot<
    TRecord extends Record<string, unknown> = Record<string, unknown>,
  >(
    resourceGroup: ContentSyncResourceGroup,
    id: string | number,
    options?: ContentResourceSnapshotOptions,
  ): Promise<ContentResourceSnapshot<TRecord>>;
  async findSnapshot<TRecord extends Record<string, unknown>>(
    resourceGroup: ContentSyncResourceGroup,
    id: string | number,
    options?: ContentResourceSnapshotOptions,
  ): Promise<ContentResourceSnapshot<TRecord>> {
    return this.fetcher.fetch<ContentResourceSnapshot<TRecord>>(
      snapshotPath(resourceGroup, id),
      options,
    );
  }

  /** Fetch an edition's chapter introductions unless `ifNoneMatch` matches its ETag. */
  findSnapshotIfModified(
    resourceGroup: "chapter_infos",
    id: string | number,
    options?: ContentResourceSnapshotIfModifiedOptions,
  ): Promise<
    ContentResourceSnapshotIfModifiedResult<ChapterInfoSnapshotRecord>
  >;
  /** Fetch the phrases or pairs that verses share unless `ifNoneMatch` matches their ETag. */
  findSnapshotIfModified(
    resourceGroup: "mutashabihat" | "similar_wording",
    id: string | number,
    options?: ContentResourceSnapshotIfModifiedOptions,
  ): Promise<
    ContentResourceSnapshotIfModifiedResult<MutashabihatGroupSnapshotRecord>
  >;
  /** Fetch a source's related verses unless `ifNoneMatch` matches its ETag. */
  findSnapshotIfModified(
    resourceGroup: "related_verses",
    id: string | number,
    options?: ContentResourceSnapshotIfModifiedOptions,
  ): Promise<
    ContentResourceSnapshotIfModifiedResult<RelatedVersesSnapshotRecord>
  >;
  /**
   * Fetch a snapshot only if it changed since the copy you hold, using its `ETag`.
   *
   * Pass the `etag` you stored from an earlier call as `ifNoneMatch`. If the snapshot is
   * unchanged, the API answers `304 Not Modified` with no body and this resolves with
   * `notModified: true` and `snapshot: null`, so keep your stored copy. Otherwise it resolves
   * with the new `snapshot` and its `etag`. Leave `ifNoneMatch` out to always download.
   * @param {ContentSyncResourceGroup} resourceGroup
   * @param {string | number} id
   * @param {ContentResourceSnapshotIfModifiedOptions} options
   * @example
   * const result = await client.resources.findSnapshotIfModified("quran_core", 1, {
   *   ifNoneMatch: stored?.etag,
   * });
   * if (!result.notModified) save(result.snapshot, result.etag);
   */
  findSnapshotIfModified<
    TRecord extends Record<string, unknown> = Record<string, unknown>,
  >(
    resourceGroup: ContentSyncResourceGroup,
    id: string | number,
    options?: ContentResourceSnapshotIfModifiedOptions,
  ): Promise<ContentResourceSnapshotIfModifiedResult<TRecord>>;
  async findSnapshotIfModified<TRecord extends Record<string, unknown>>(
    resourceGroup: ContentSyncResourceGroup,
    id: string | number,
    options: ContentResourceSnapshotIfModifiedOptions = {},
  ): Promise<ContentResourceSnapshotIfModifiedResult<TRecord>> {
    const { ifNoneMatch, ...params } = options;
    let etag: string | null = null;
    let status = 0;

    const snapshot = await this.fetcher.fetch<ContentResourceSnapshot<TRecord>>(
      snapshotPath(resourceGroup, id),
      params,
      {
        allowNotModified: true,
        headers: ifNoneMatch ? { "If-None-Match": ifNoneMatch } : undefined,
        onResponse: (metadata) => {
          etag = metadata.headers.get("etag");
          status = metadata.status;
        },
      },
    );

    if (status === HTTP_NOT_MODIFIED) {
      return { etag, notModified: true, snapshot: null };
    }

    return { etag, notModified: false, snapshot };
  }
}
