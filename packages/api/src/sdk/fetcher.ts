import type { OperationDefinition } from "@/generated/contracts";
import type {
  ApiParams,
  ApiService,
  CachedToken,
  ContentScopeMode,
  CustomFetcher,
  OperationRequest,
  PublicClientConfig,
  QuranFetchRequest,
  RuntimeMode,
  ServerClientConfig,
  TokenResponse,
  UserSession,
} from "@/types";
import { lookupContentScopes } from "@/lib/content-scope-lookup";
import {
  encodeBasicAuth,
  HTTP_NOT_MODIFIED,
  prepareBody,
  toUserSession,
} from "@/lib/http-utils";
import { retry } from "@/lib/retry";
import {
  API_BASE_URL,
  DEFAULT_BASE_URLS,
  DIRECT_PATH_PREFIX,
  GATEWAY_PATH_PREFIX,
  LEGACY_PREFIXES,
} from "@/lib/service-config";
import {
  ensureLeadingSlash,
  normalizePathTemplate,
  paramsToString,
  removeTrailingSlash,
  replacePathParams,
} from "@/lib/url";
import { QuranHttpError } from "@/sdk/http-error";
import humps from "humps";

const { camelizeKeys } = humps;

type RuntimeClientConfig = PublicClientConfig | ServerClientConfig;

const APP_SERVICE_SCOPES: Partial<Record<ApiService, string>> = {
  analytics: "analytics.events.write",
  content: "content",
  search: "search",
};
const QIRAAT_PATH_SEGMENT = "/api/v4/qiraat/";
const QIRAAT_APP_SCOPE = "qiraat.read";
const isQiraatUrl = (resourceUrl: string): boolean =>
  new URL(resourceUrl).pathname.includes(QIRAAT_PATH_SEGMENT);
const QURAN_REFLECT_POSTS_PATH_PREFIX = "/quran-reflect/v1/posts/";
const QURAN_REFLECT_COMMENT_PATH_SUFFIXES = [
  "/comments",
  "/all-comments",
] as const;
const DEFAULT_CONTENT_SCOPE_MODE: ContentScopeMode = "legacy";
const GATEWAY_SERVICES = [
  "analytics",
  "auth",
  "content",
  "quranReflect",
  "search",
] as const satisfies readonly ApiService[];

const USER_SESSION_EXPIRED_MESSAGE = "User session expired. Sign in again.";
const REFRESH_TOKEN_REJECTION_ERROR = "invalid_grant";
const USER_SESSION_REFRESH_WINDOW_MS = 60_000;

const readResponseBody = async (response: Response): Promise<string> => {
  try {
    return await response.text();
  } catch {
    return "";
  }
};

const isInvalidScopeResponse = (responseBody: string): boolean => {
  try {
    const parsed: unknown = JSON.parse(responseBody);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "error" in parsed &&
      typeof parsed.error === "string"
    ) {
      return parsed.error.toLowerCase() === "invalid_scope";
    }
  } catch {
    // Non-JSON error bodies fall back to substring matching below.
  }

  return responseBody.toLowerCase().includes("invalid_scope");
};

class InvalidScopeError extends Error {
  constructor(
    message: string,
    public readonly requestedScope: string,
  ) {
    super(message);
    this.name = "InvalidScopeError";
  }
}

const isRefreshTokenRejection = (
  response: Response,
  responseBody: string,
): boolean => {
  if (
    response.status < 400 ||
    response.status >= 500 ||
    response.status === 429
  ) {
    return false;
  }

  return responseBody.toLowerCase().includes(REFRESH_TOKEN_REJECTION_ERROR);
};

const formatRefreshFailureMessage = (
  response: Response,
  responseBody: string,
): string => {
  const body = responseBody.trim();
  const details = body ? `: ${body}` : "";

  return `Token refresh failed: ${response.status} ${response.statusText}${details}`;
};

interface UserSessionRefresh {
  /** False when the session was already in the store, so no refresh token was spent. */
  refreshed: boolean;
  session: UserSession;
}

export class QuranFetcher {
  private appTokens = new Map<string, CachedToken>();
  // Concurrent calls needing the same scope set share one token request, so code that fires
  // several requests at once does not open several identical client-credentials exchanges.
  private appTokenRequests = new Map<string, Promise<CachedToken>>();
  // Invalidating the maps cannot cancel a request already in flight. Its captured generation
  // prevents that older request from repopulating the cache after credential rotation.
  private appTokenCacheGeneration = 0;
  // Latched to "granular" once an omitted-mode client sees legacy rejected with invalid_scope.
  private resolvedContentScopeMode?: ContentScopeMode;
  private userSession: UserSession | null | undefined;
  private userSessionRefreshPromise: Promise<UserSessionRefresh> | null = null;

  constructor(
    private readonly mode: RuntimeMode,
    private readonly config: RuntimeClientConfig,
  ) {
    this.userSession = config.userSession;
  }

  public getFetch(): CustomFetcher {
    const doFetch = this.config.fetch ?? globalThis.fetch;

    if (typeof doFetch !== "function") {
      throw new Error(
        "No fetch function available. Please provide a fetch implementation or ensure global fetch is available.",
      );
    }

    return doFetch;
  }

  public clearCachedTokens(): void {
    this.appTokenCacheGeneration += 1;
    this.appTokens.clear();
    this.appTokenRequests.clear();
  }

  public async getUserSession(): Promise<UserSession | null> {
    const storedSession = await this.config.storage?.getSession?.();
    if (storedSession !== undefined) {
      return storedSession;
    }

    return this.userSession ?? null;
  }

  public async setUserSession(session: UserSession | null): Promise<void> {
    if (!this.config.storage) {
      this.userSession = session;
      return;
    }

    if (!session) {
      if (this.config.storage.clearSession) {
        await this.config.storage.clearSession();
        this.userSession = null;
        return;
      }

      await this.config.storage.setSession?.(null);
      this.userSession = null;
      return;
    }

    await this.config.storage.setSession?.(session);
    this.userSession = session;
  }

  public buildServiceUrl(
    service: ApiService,
    path: string,
    query?: ApiParams,
  ): string {
    const pathService = this.gatewayPathService(path);
    const crossServiceGatewayPath = Boolean(
      pathService && pathService !== service,
    );
    const { baseUrl, usesGateway } = this.resolveServiceBaseUrl(
      service,
      crossServiceGatewayPath,
    );
    const servicePath = this.normalizeServicePath(
      service,
      path,
      usesGateway,
      crossServiceGatewayPath,
    );
    // A cross-service path is served by the service its prefix names, so that service's query
    // conventions apply. The content catalog's Quran Reflect reads go to /quran-reflect/v1,
    // which takes camelCase keys such as `sortBy` and `filter[references][0][chapterId]`.
    const queryService = crossServiceGatewayPath ? pathService : service;
    const preserveQueryParamCase =
      queryService === "auth" || queryService === "quranReflect";

    return `${baseUrl}${servicePath}${paramsToString(query, {
      preserveCase: preserveQueryParamCase,
    })}`;
  }

  public async requestOperation<T = unknown>(
    operation: OperationDefinition,
    request?: OperationRequest,
  ): Promise<T> {
    return this.requestInternal<T>(
      operation.service,
      replacePathParams(operation.path, request?.path),
      request?.query,
      {
        ...request,
        auth:
          request?.auth === "auto" || !request?.auth
            ? operation.auth
            : request.auth,
        method:
          request?.method ??
          (operation.method.toUpperCase() as OperationRequest["method"]),
        path: undefined,
      },
      // Carrying the operation through is what lets granular mode ask for the one scope this
      // call needs instead of a service-wide scope.
      operation,
    );
  }

  public async request<T = unknown>(
    service: ApiService,
    path: string,
    query?: ApiParams,
    request: OperationRequest = {},
  ): Promise<T> {
    return this.requestInternal<T>(service, path, query, request);
  }

  private async requestInternal<T = unknown>(
    service: ApiService,
    path: string,
    query?: ApiParams,
    request: OperationRequest = {},
    operation?: OperationDefinition,
    allowNotModified = false,
  ): Promise<T> {
    const effectiveAuth = this.resolveAuthMode(service, request.auth);

    if (this.mode === "public" && effectiveAuth === "app") {
      throw new Error(
        "This API requires @quranjs/api/server or a backend. Content and search are server-side for confidential clients.",
      );
    }

    const url = this.buildServiceUrl(service, path, query);
    const userSession = await this.getRequestUserSession(
      effectiveAuth,
      request,
    );
    let response = await this.performRequest(
      service,
      url,
      request,
      effectiveAuth,
      userSession?.accessToken,
      operation,
    );

    // A session that another request stored is tried first. If it is refused too, refresh it.
    const refusedTokens = new Set<string>();
    let session = userSession;
    let refreshed = false;
    while (
      !refreshed &&
      session &&
      this.shouldRetryUserRequest(response, effectiveAuth, request, session)
    ) {
      refusedTokens.add(session.accessToken);
      ({ refreshed, session } =
        await this.refreshStoredUserSession(refusedTokens));
      response = await this.performRequest(
        service,
        url,
        request,
        effectiveAuth,
        session.accessToken,
        operation,
      );
    }

    const notModified =
      allowNotModified && response.status === HTTP_NOT_MODIFIED;
    if (!response.ok && !notModified) {
      const error = await QuranHttpError.fromResponse(response);

      // A missing permission is never retried with a broader scope. Widening the request would
      // paper over a misconfigured client and hand it more access than it was granted; the caller
      // needs to see the failure and fix the scope or the client's approvals.
      //
      // The error stays a QuranHttpError (status, headers, payload, instanceof) in both modes;
      // only its message gains the scope hint. That hint is for 403 only: a 401 means the token
      // itself was not accepted (invalid, expired or revoked), not that it lacked a scope.
      if (response.status === 403 && effectiveAuth === "app") {
        // Drop the trailing space QuranHttpError leaves when statusText is empty.
        error.message = `${error.message.trimEnd()}. ${this.describeInsufficientScope(
          service,
          url,
          request,
          operation,
        )}`;
      }

      // A 401 on a token this SDK minted means that token is no good. Evict it so the next call
      // fetches a fresh one instead of reusing it until it expires.
      if (
        response.status === 401 &&
        effectiveAuth === "app" &&
        !request.accessToken
      ) {
        this.evictAppAccessToken(
          service,
          url,
          operation,
          request.method ?? "GET",
          request.scopes,
        );
      }

      throw error;
    }

    request.onResponse?.({
      headers: response.headers,
      status: response.status,
    });

    if (response.status === 204 || notModified) {
      return undefined as T;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return (await response.text()) as T;
    }

    const json = await response.json();
    if (request.preserveResponseKeys) {
      return json as T;
    }
    return camelizeKeys(json as object) as T;
  }

  public async fetch<T = unknown>(
    url: string,
    params?: ApiParams,
    request?: QuranFetchRequest,
  ): Promise<T> {
    const route = this.resolveLegacyRoute(url);
    const { allowNotModified, ...operationRequest } = request ?? {};
    return this.requestInternal<T>(
      route.service,
      route.path,
      {
        ...this.config.defaults,
        ...params,
      },
      operationRequest,
      undefined,
      allowNotModified,
    );
  }

  private async performRequest(
    service: ApiService,
    url: string,
    request: OperationRequest,
    auth: "app" | "none" | "user",
    accessToken?: string,
    operation?: OperationDefinition,
  ): Promise<Response> {
    const headers = new Headers(request.headers);
    const body = prepareBody(request, headers);

    if (service !== "oauth2") {
      headers.set("x-client-id", this.config.clientId);
    }

    await this.applyAuthenticationHeaders(
      service,
      auth,
      headers,
      {
        ...request,
        accessToken: accessToken ?? request.accessToken,
      },
      url,
      operation,
    );

    return this.getFetch()(url, {
      body,
      headers,
      method: request.method ?? "GET",
    });
  }

  private resolveLegacyRoute(url: string): {
    path: string;
    service: ApiService;
  } {
    const normalizedPath = ensureLeadingSlash(normalizePathTemplate(url));

    if (
      normalizedPath.startsWith("/content/api/v4") ||
      normalizedPath.startsWith("/api/v4")
    ) {
      return {
        path: normalizedPath,
        service: "content",
      };
    }

    if (
      normalizedPath === "/v1/search" ||
      normalizedPath.startsWith("/search/v1")
    ) {
      return {
        path: normalizedPath,
        service: "search",
      };
    }

    if (normalizedPath.startsWith("/auth/v1")) {
      return {
        path: normalizedPath,
        service: "auth",
      };
    }

    if (normalizedPath.startsWith("/quran-reflect/v1")) {
      return {
        path: normalizedPath,
        service: "quranReflect",
      };
    }

    if (
      normalizedPath.startsWith("/oauth2") ||
      normalizedPath.startsWith("/userinfo")
    ) {
      return {
        path: normalizedPath,
        service: "oauth2",
      };
    }

    throw new Error(`Unsupported SDK route: ${url}`);
  }

  private resolveAuthMode(
    service: ApiService,
    auth: OperationRequest["auth"] = "auto",
  ): "app" | "none" | "user" {
    if (auth !== "auto") {
      return auth;
    }

    if (service === "content" || service === "search") {
      return "app";
    }

    if (service === "auth" || service === "quranReflect") {
      return "user";
    }

    return "none";
  }

  private async getRequestUserSession(
    auth: "app" | "none" | "user",
    request: OperationRequest,
  ): Promise<UserSession | null> {
    if (auth !== "user" || request.accessToken || this.mode !== "server") {
      return null;
    }

    const session = await this.getUserSession();
    if (!session?.accessToken) {
      throw new Error(
        "This operation requires a user session. Sign in first or use @quranjs/api/server.",
      );
    }

    if (!this.shouldRefreshUserSession(session)) {
      return session;
    }

    const result = await this.refreshStoredUserSession(
      new Set([session.accessToken]),
    );
    return result.session;
  }

  private shouldRefreshUserSession(session: UserSession): boolean {
    if (!session.refreshToken || !session.expiresAt) {
      return false;
    }

    return session.expiresAt <= Date.now() + USER_SESSION_REFRESH_WINDOW_MS;
  }

  private shouldRetryUserRequest(
    response: Response,
    auth: "app" | "none" | "user",
    request: OperationRequest,
    session: UserSession | null,
  ): boolean {
    if (response.status !== 401) {
      return false;
    }

    if (auth !== "user" || request.accessToken || this.mode !== "server") {
      return false;
    }

    return Boolean(session?.refreshToken);
  }

  private async applyAuthenticationHeaders(
    service: ApiService,
    auth: "app" | "none" | "user",
    headers: Headers,
    request: OperationRequest,
    resourceUrl?: string,
    operation?: OperationDefinition,
  ): Promise<void> {
    if (request.basicAuth) {
      headers.set(
        "Authorization",
        `Basic ${encodeBasicAuth(
          request.basicAuth.username,
          request.basicAuth.password,
        )}`,
      );
    }

    if (request.accessToken) {
      this.setTokenHeaders(service, headers, request.accessToken);
      return;
    }

    if (auth === "none") {
      return;
    }

    if (auth === "app") {
      const token = await this.getAppAccessToken(
        service,
        resourceUrl,
        operation,
        request.method ?? "GET",
        request.scopes,
      );
      this.setTokenHeaders(service, headers, token);
      return;
    }

    const session = await this.getUserSession();
    if (!session?.accessToken) {
      throw new Error(
        "This operation requires a user session. Sign in first or use @quranjs/api/server.",
      );
    }

    this.setTokenHeaders(service, headers, session.accessToken);
  }

  /**
   * Refresh the stored session once for all concurrent callers.
   * @param unusableTokens access tokens the caller found expiring or had refused with a 401
   */
  private async refreshStoredUserSession(
    unusableTokens: ReadonlySet<string>,
  ): Promise<UserSessionRefresh> {
    while (this.userSessionRefreshPromise) {
      const result = await this.userSessionRefreshPromise;
      // The caller that started this may have picked up a stored session that this caller has
      // already had refused.
      if (!unusableTokens.has(result.session.accessToken)) {
        return result;
      }
    }

    const refreshPromise = this.executeUserSessionRefresh(unusableTokens);
    this.userSessionRefreshPromise = refreshPromise;

    try {
      return await refreshPromise;
    } finally {
      if (this.userSessionRefreshPromise === refreshPromise) {
        this.userSessionRefreshPromise = null;
      }
    }
  }

  private async executeUserSessionRefresh(
    unusableTokens: ReadonlySet<string>,
  ): Promise<UserSessionRefresh> {
    if (this.mode !== "server" || !("clientSecret" in this.config)) {
      throw new Error(
        "Automatic session refresh requires @quranjs/api/server or a backend.",
      );
    }

    const clientSecret = this.config.clientSecret;

    // The caller's copy can be older than the store: another request may have refreshed the
    // session and finished since it was read. Refresh tokens rotate, so spending the old one
    // again would be rejected and sign the user out.
    const session = await this.getUserSession();
    if (
      session?.accessToken &&
      !unusableTokens.has(session.accessToken) &&
      !this.shouldRefreshUserSession(session)
    ) {
      return { refreshed: false, session };
    }

    if (!session?.refreshToken) {
      throw new Error(USER_SESSION_EXPIRED_MESSAGE);
    }

    const tokenUrl = `${removeTrailingSlash(
      this.config.services?.tokenHost ??
        this.config.services?.oauth2BaseUrl ??
        DEFAULT_BASE_URLS.oauth2,
    )}/oauth2/token`;

    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: session.refreshToken,
    });

    const response = await retry(
      () =>
        this.getFetch()(tokenUrl, {
          body,
          headers: {
            Accept: "application/json",
            Authorization: `Basic ${encodeBasicAuth(
              this.config.clientId,
              clientSecret,
            )}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          method: "POST",
        }),
      { retries: 3 },
    );

    if (!response.ok) {
      const responseBody = await readResponseBody(response);
      if (isRefreshTokenRejection(response, responseBody)) {
        await this.setUserSession(null);
        throw new Error(USER_SESSION_EXPIRED_MESSAGE);
      }

      throw new Error(formatRefreshFailureMessage(response, responseBody));
    }

    const token = (await response.json()) as TokenResponse;
    const refreshedSession = toUserSession(token, session);
    await this.setUserSession(refreshedSession);

    return { refreshed: true, session: refreshedSession };
  }

  private setTokenHeaders(
    service: ApiService,
    headers: Headers,
    accessToken: string,
  ): void {
    if (service === "oauth2") {
      headers.set("Authorization", `Bearer ${accessToken}`);
      return;
    }

    headers.set("x-auth-token", accessToken);
  }

  private contentScopeMode(trialMode?: ContentScopeMode): ContentScopeMode {
    return (
      this.config.contentScopeMode ??
      trialMode ??
      this.resolvedContentScopeMode ??
      DEFAULT_CONTENT_SCOPE_MODE
    );
  }

  private tokenEndpoint(): string {
    return `${removeTrailingSlash(
      this.config.services?.tokenHost ??
        this.config.services?.oauth2BaseUrl ??
        DEFAULT_BASE_URLS.oauth2,
    )}/oauth2/token`;
  }

  private async resolveAndFetchAppAccessToken(
    service: ApiService,
    resourceUrl?: string,
    operation?: OperationDefinition,
    method = "GET",
    explicitScopes?: string[],
    trialMode?: ContentScopeMode,
  ): Promise<string> {
    const scopes = this.resolveAppScopes(
      service,
      resourceUrl,
      operation,
      method,
      explicitScopes,
      trialMode,
    );
    if (scopes.length === 0) {
      throw new Error(
        `No client-credentials scope is configured for ${service}.`,
      );
    }

    const scope = this.canonicalizeScopes(scopes);
    const cacheKey = this.appTokenCacheKey(scope);

    const cachedToken = this.appTokens.get(cacheKey);
    if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
      return cachedToken.value;
    }

    const inFlight = this.appTokenRequests.get(cacheKey);
    if (inFlight) {
      return (await inFlight).value;
    }

    const generation = this.appTokenCacheGeneration;
    const pending = this.fetchAppAccessToken(
      scope,
      (explicitScopes?.filter(Boolean).length ?? 0) > 0,
    );
    this.appTokenRequests.set(cacheKey, pending);

    try {
      const token = await pending;
      if (this.appTokenCacheGeneration === generation) {
        this.appTokens.set(cacheKey, token);
      }
      return token.value;
    } finally {
      if (this.appTokenRequests.get(cacheKey) === pending) {
        this.appTokenRequests.delete(cacheKey);
      }
    }
  }

  private async getAppAccessToken(
    service: ApiService,
    resourceUrl?: string,
    operation?: OperationDefinition,
    method = "GET",
    explicitScopes?: string[],
  ): Promise<string> {
    if (this.mode !== "server") {
      throw new Error(
        "App-authenticated APIs require @quranjs/api/server or a backend.",
      );
    }

    const canAutoNarrow =
      this.config.contentScopeMode === undefined &&
      this.resolvedContentScopeMode === undefined &&
      service === "content" &&
      (explicitScopes?.filter(Boolean).length ?? 0) === 0 &&
      !(resourceUrl && isQiraatUrl(resourceUrl));

    try {
      return await this.resolveAndFetchAppAccessToken(
        service,
        resourceUrl,
        operation,
        method,
        explicitScopes,
      );
    } catch (error) {
      if (!(error instanceof InvalidScopeError) || !canAutoNarrow) {
        throw error;
      }

      // A rejected umbrella `content` scope proves legacy mode is unusable for this client, so the
      // whole instance narrows. A rejected post.read or comment.read says nothing about
      // `content`, so only that call is retried with granular scopes and the shared mode is
      // left alone: concurrent and later calls keep asking for `content`.
      if (
        error.requestedScope === APP_SERVICE_SCOPES.content &&
        this.resolvedContentScopeMode === undefined
      ) {
        this.resolvedContentScopeMode = "granular";
        console.info(
          `[quranjs/api] Token request for client ${this.config.clientId} rejected legacy scope "${error.requestedScope}" with invalid_scope; auto-narrowing contentScopeMode to "granular" for this client instance.`,
        );
      }

      return await this.resolveAndFetchAppAccessToken(
        service,
        resourceUrl,
        operation,
        method,
        explicitScopes,
        "granular",
      );
    }
  }

  /**
   * Scope order must not create a second cache entry for the same permission set, and one
   * issuer's token is not valid at another. The key therefore covers the token endpoint, the
   * client, the audience and the canonical scope set.
   */
  private appTokenCacheKey(scope: string): string {
    return [
      this.tokenEndpoint(),
      this.config.clientId,
      this.config.audience ?? "",
      scope,
    ].join("|");
  }

  /** Forget the cached app token a call used, after the API refused it with a 401. */
  private evictAppAccessToken(
    service: ApiService,
    resourceUrl: string,
    operation: OperationDefinition | undefined,
    method: string,
    explicitScopes?: string[],
  ): void {
    // With an omitted contentScopeMode, a call may have used a granular token from a one-call
    // retry (a rejected post.read or comment.read) or one minted before a concurrent call
    // narrowed the shared mode. Both candidate keys are dropped; an extra eviction only costs a
    // fresh token.
    const trialModes: (ContentScopeMode | undefined)[] =
      this.config.contentScopeMode === undefined
        ? ["legacy", "granular"]
        : [undefined];
    for (const trialMode of trialModes) {
      try {
        const scopes = this.resolveAppScopes(
          service,
          resourceUrl,
          operation,
          method,
          explicitScopes,
          trialMode,
        );
        if (scopes.length > 0) {
          this.appTokens.delete(
            this.appTokenCacheKey(this.canonicalizeScopes(scopes)),
          );
        }
      } catch {
        // No scope could be resolved in this mode, so no token was cached under it.
      }
    }
  }

  private async fetchAppAccessToken(
    scope: string,
    explicitScopes = false,
  ): Promise<CachedToken> {
    if (!("clientSecret" in this.config)) {
      throw new Error("client_secret is server-only. Use @quranjs/api/server.");
    }

    const clientSecret = this.config.clientSecret;
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      scope,
    });
    if (this.config.audience) {
      body.set("audience", this.config.audience);
    }

    const response = await retry(
      () =>
        this.getFetch()(this.tokenEndpoint(), {
          body,
          headers: {
            Accept: "application/json",
            Authorization: `Basic ${encodeBasicAuth(
              this.config.clientId,
              clientSecret,
            )}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          method: "POST",
        }),
      { retries: 3 },
    );

    if (!response.ok) {
      const responseBody = await readResponseBody(response);
      // invalid_scope means the client was never approved for what was asked. Reporting the
      // requested scopes turns an opaque 400 into something actionable, and retrying with a
      // broader set would be exactly the wrong response.
      if (isInvalidScopeResponse(responseBody)) {
        // Mode advice is only useful when the SDK chose the scopes. With an explicit list the
        // caller picked them, and contentScopeMode would change nothing.
        const isContentScope =
          !explicitScopes &&
          scope
            .split(/\s+/u)
            .some(
              (requested) =>
                requested === "content" || requested.startsWith("content."),
            );
        // The advice follows the scopes this request asked for, not the shared mode, which a
        // concurrent call may have changed. An omitted mode has already tried legacy before it
        // asks for granular scopes, so switching modes would not help it.
        const requestedGranular = scope
          .split(/\s+/u)
          .some((requested) => requested.startsWith("content."));
        throw new InvalidScopeError(
          `Token request rejected with invalid_scope for "${scope}". Client ` +
            `${this.config.clientId} is not approved for those scopes.` +
            (isContentScope
              ? !requestedGranular
                ? ` If these credentials were issued with granular content scopes, set contentScopeMode: "granular".`
                : this.config.contentScopeMode === "granular"
                  ? ` These credentials may predate the granular content scopes; try contentScopeMode: "legacy".`
                  : ""
              : ""),
          scope,
        );
      }

      throw new Error(
        `Token request failed: ${response.status} ${response.statusText}`,
      );
    }

    const json = (await response.json()) as TokenResponse;
    const grantedScopes = json.scope
      ? json.scope.split(" ").filter(Boolean)
      : undefined;

    // When the server reports what it granted, check the token can serve this call at all.
    //
    // RFC 6749 section 3.3 lets an authorization server issue a token with a narrower scope than
    // was requested, so a partial grant is legitimate protocol behavior and must not fail here.
    // A grant sharing nothing with the request is different: that token cannot authorize the call
    // it was fetched for, and failing now with the scopes named is far more useful than the
    // confusing 403 it would produce at the API.
    if (grantedScopes) {
      const requested = scope.split(" ");
      const usable = requested.some((requestedScope) =>
        grantedScopes.includes(requestedScope),
      );
      if (!usable) {
        throw new Error(
          `Token was granted "${grantedScopes.join(" ") || "no scopes"}" but none of the ` +
            `requested scopes "${scope}". Check the scopes approved for client ` +
            `${this.config.clientId}.`,
        );
      }
    }

    return {
      expiresAt: Date.now() + json.expires_in * 1000,
      grantedScopes,
      value: json.access_token,
    };
  }

  /** Deduplicate and sort, so scope order never produces a second cache entry. */
  private canonicalizeScopes(scopes: string[]): string {
    return [...new Set(scopes)].sort().join(" ");
  }

  /** Scope hint appended to an app-token 403 message. */
  private describeInsufficientScope(
    service: ApiService,
    resourceUrl: string,
    request: OperationRequest,
    operation?: OperationDefinition,
  ): string {
    if (request.accessToken) {
      return (
        `The caller-supplied access token did not carry a scope this endpoint accepts. ` +
        `Check the scopes it was issued with.`
      );
    }

    return (
      `The app token did not carry a scope this endpoint accepts. ` +
      `Requested scope: ${this.describeRequestedAppScope(service, resourceUrl, operation, request.method ?? "GET", request.scopes)}. ` +
      `Check the scopes granted to client ${this.config.clientId}` +
      // Qira'at keeps qiraat.read in both modes, so switching mode would change nothing for it.
      (service === "content" &&
      !request.scopes?.length &&
      !isQiraatUrl(resourceUrl) &&
      this.contentScopeMode() === "legacy"
        ? `, or set contentScopeMode: "granular" if these credentials were issued with granular content scopes.`
        : `.`)
    );
  }

  /** Requested scope list for an error message, or a marker when it cannot be determined. */
  private describeRequestedAppScope(
    service: ApiService,
    resourceUrl?: string,
    operation?: OperationDefinition,
    method = "GET",
    explicitScopes?: string[],
  ): string {
    try {
      const scopes = this.resolveAppScopes(
        service,
        resourceUrl,
        operation,
        method,
        explicitScopes,
      );
      return scopes.length > 0 ? this.canonicalizeScopes(scopes) : "none";
    } catch {
      return "unknown";
    }
  }

  /**
   * Scopes to request for an app-authenticated call.
   *
   * In `legacy` mode this reproduces the pre-split behavior exactly, including the special
   * handling of the public QuranReflect reads that are served out of the content spec.
   *
   * In `granular` mode a content call asks for the single scope the operation declares in the
   * pinned catalog. Non-content services are untouched in both modes: `search` and
   * `analytics.events.write` are separately approved permissions and are never requested for a
   * content call.
   */
  private resolveAppScopes(
    service: ApiService,
    resourceUrl?: string,
    operation?: OperationDefinition,
    method = "GET",
    explicitScopes?: string[],
    trialMode?: ContentScopeMode,
  ): string[] {
    // An explicit per-request scope list wins in both modes. It is the escape hatch for an
    // operation the pinned catalog carries no scope for; the SDK never widens it.
    const explicit = explicitScopes?.filter(Boolean) ?? [];
    if (explicit.length > 0) {
      return explicit;
    }

    if (service !== "content") {
      const serviceScope = APP_SERVICE_SCOPES[service];
      return serviceScope ? [serviceScope] : [];
    }

    // Qira'at is outside the content scope split and keeps its own `qiraat.read` scope, so it is
    // routed before the granular branch: its operations carry no content scope metadata.
    if (resourceUrl && isQiraatUrl(resourceUrl)) {
      return [QIRAAT_APP_SCOPE];
    }

    if (this.contentScopeMode(trialMode) === "granular") {
      // A generated raw operation carries its descriptor. The typed convenience facades
      // (client.content.v4.chapters.list() and friends) call fetch() with a plain URL and carry
      // none, so fall back to a deterministic path lookup against the same pinned catalog.
      // Without this, granular mode throws on the documented public API.
      const granular =
        operation?.scopes?.granularAnyOf ??
        (resourceUrl
          ? lookupContentScopes(
              service,
              method,
              this.serviceRelativePathname(service, resourceUrl),
            )?.granularAnyOf
          : undefined) ??
        [];
      if (granular.length > 0) {
        return granular;
      }

      // No blanket fallback. Quietly asking for `content` here would defeat granular mode, and
      // would fail anyway for credentials that were never granted it. Point the caller at the
      // explicit escape hatch instead.
      throw new Error(
        `contentScopeMode is "granular" but no content scope is known for this call` +
          (resourceUrl ? ` (${new URL(resourceUrl).pathname})` : "") +
          `. For a catalog operation, call client.<service>.<version>.raw.<operation>({ scopes: [...] }); ` +
          `otherwise pass an explicit accessToken.`,
      );
    }

    return this.resolveLegacyContentScopes(resourceUrl);
  }

  /** Pre-split content scope selection, behavior preserved exactly. */
  private resolveLegacyContentScopes(resourceUrl?: string): string[] {
    const contentScope = APP_SERVICE_SCOPES.content;
    if (!resourceUrl) {
      return contentScope ? [contentScope] : [];
    }

    // Qira'at never reaches here: resolveAppScopes routes it to qiraat.read first.
    const pathname = new URL(resourceUrl).pathname;
    if (!pathname.startsWith(QURAN_REFLECT_POSTS_PATH_PREFIX)) {
      return contentScope ? [contentScope] : [];
    }

    if (
      QURAN_REFLECT_COMMENT_PATH_SUFFIXES.some((suffix) =>
        pathname.endsWith(suffix),
      )
    ) {
      return ["comment.read"];
    }

    return ["post.read"];
  }

  /**
   * The request pathname with the mount path of the base URL that built it removed.
   *
   * A base URL may carry a path of its own (for example a gatewayUrl of
   * "https://proxy.example/gateway"). The catalog lookup only knows the service's fixed
   * prefixes, so the mount path is stripped first. A request may go through the service's own
   * base or through the gateway, so both are candidates, but only a base on the same origin as
   * the request can have built it. A direct content request to another host is therefore never
   * trimmed by the gateway's path.
   */
  private serviceRelativePathname(
    service: ApiService,
    resourceUrl: string,
  ): string {
    const { origin, pathname } = new URL(resourceUrl);
    for (const crossService of [false, true]) {
      const base = new URL(
        this.resolveServiceBaseUrl(service, crossService).baseUrl,
      );
      const basePath = removeTrailingSlash(base.pathname);
      if (
        base.origin === origin &&
        basePath &&
        pathname.startsWith(`${basePath}/`)
      ) {
        return pathname.slice(basePath.length);
      }
    }
    return pathname;
  }

  private resolveServiceBaseUrl(
    service: ApiService,
    crossServiceGatewayPath = false,
  ): {
    baseUrl: string;
    usesGateway: boolean;
  } {
    const { services } = this.config;
    if (crossServiceGatewayPath) {
      return {
        baseUrl: removeTrailingSlash(services?.gatewayUrl ?? API_BASE_URL),
        usesGateway: true,
      };
    }

    const directBaseUrl =
      service === "analytics"
        ? services?.analyticsBaseUrl
        : service === "content"
          ? services?.contentBaseUrl
          : service === "search"
            ? services?.searchBaseUrl
            : service === "auth"
              ? services?.authBaseUrl
              : service === "quranReflect"
                ? services?.quranReflectBaseUrl
                : (services?.oauth2BaseUrl ?? services?.tokenHost);

    if (directBaseUrl) {
      return {
        baseUrl: removeTrailingSlash(directBaseUrl),
        usesGateway: false,
      };
    }

    if (services?.gatewayUrl && service !== "oauth2") {
      return {
        baseUrl: removeTrailingSlash(services.gatewayUrl),
        usesGateway: true,
      };
    }

    return {
      baseUrl: DEFAULT_BASE_URLS[service],
      usesGateway: false,
    };
  }

  private normalizeServicePath(
    service: ApiService,
    path: string,
    usesGateway: boolean,
    crossServiceGatewayPath = false,
  ): string {
    const normalizedPath = ensureLeadingSlash(normalizePathTemplate(path));
    if (service === "oauth2") {
      return normalizedPath;
    }

    if (crossServiceGatewayPath) {
      return normalizedPath;
    }

    let servicePath = normalizedPath;
    for (const prefix of LEGACY_PREFIXES[service]) {
      if (servicePath.startsWith(prefix)) {
        servicePath = ensureLeadingSlash(servicePath.slice(prefix.length));
        break;
      }
    }

    const prefix = usesGateway
      ? GATEWAY_PATH_PREFIX[service]
      : DIRECT_PATH_PREFIX[service];

    if (servicePath.startsWith(prefix)) {
      return servicePath;
    }

    return `${prefix}${servicePath}`;
  }

  /** The service whose gateway path prefix the path starts with, if any. */
  private gatewayPathService(path: string): ApiService | undefined {
    const normalizedPath = ensureLeadingSlash(normalizePathTemplate(path));

    return GATEWAY_SERVICES.find((gatewayService) =>
      this.pathMatchesPrefix(
        normalizedPath,
        GATEWAY_PATH_PREFIX[gatewayService],
      ),
    );
  }

  private pathMatchesPrefix(path: string, prefix: string): boolean {
    return (
      prefix.length > 0 && (path === prefix || path.startsWith(`${prefix}/`))
    );
  }
}
