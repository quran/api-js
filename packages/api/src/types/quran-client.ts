import type { AuthService } from "@/generated/public-contracts";

import type { ApiParams, BaseApiParams } from "./BaseApiParams";

/**
 * Custom fetcher function type that matches the native fetch API
 */
export type CustomFetcher = typeof fetch;

export type RuntimeMode = "server" | "public";

export type HTTPMethod = "DELETE" | "GET" | "PATCH" | "POST" | "PUT";

/**
 * Per-call request options for a resource method that needs more than query parameters, such
 * as a conditional request that sends `If-None-Match` and reads the response `ETag`.
 */
export type QuranFetchRequest = Pick<
  OperationRequest,
  "headers" | "onResponse"
> & {
  /**
   * Resolve a `304 Not Modified` response to `undefined` instead of throwing. Only a call that
   * sends a validator such as `If-None-Match` should set it; every other call still throws.
   */
  allowNotModified?: boolean;
};

export interface QuranFetchClient {
  fetch<T = unknown>(
    url: string,
    params?: ApiParams,
    request?: QuranFetchRequest,
  ): Promise<T>;
}

export type ApiService =
  | "analytics"
  | "content"
  | "search"
  | AuthService
  | "oauth2";

export interface ServiceEnvironmentConfig {
  gatewayUrl?: string;
  tokenHost?: string;
  oauth2BaseUrl?: string;
  analyticsBaseUrl?: string;
  contentBaseUrl?: string;
  searchBaseUrl?: string;
  authBaseUrl?: string;
  quranReflectBaseUrl?: string;
}

export interface QuranClientConfig {
  /** Client ID for authentication */
  clientId: string;
  /** Client secret for authentication */
  clientSecret: string;
  /** Legacy gateway base URL for content/search APIs */
  contentBaseUrl?: string;
  /** Legacy OAuth2 token host URL */
  authBaseUrl?: string;
  /** Custom fetch implementation */
  fetch?: CustomFetcher;
  /** Default parameters for all API calls */
  defaults?: Partial<BaseApiParams>;
  /**
   * Space-separated scopes requested for the client-credentials token. Defaults to
   * `"content search"`, which keeps working for credentials that were granted `content`.
   *
   * Credentials issued only with the granular content scopes are never granted `content`; set
   * this to the scopes they were approved for (for example `"content.quran.read search"`), or use
   * `createServerClient` with `contentScopeMode: "granular"`, which picks the scope per call.
   */
  scope?: string;
}

export interface UserSession {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  scope?: string;
  tokenType?: string;
  expiresAt?: number;
}

export interface TokenStorage {
  getSession?: () =>
    | UserSession
    | null
    | undefined
    | Promise<UserSession | null | undefined>;
  setSession?: (session: UserSession | null) => void | Promise<void>;
  clearSession?: () => void | Promise<void>;
}

/**
 * Which content scopes the SDK asks for when it fetches an app access token.
 *
 * When omitted (`undefined`), the server client tries `legacy` (`content`) first and
 * automatically narrows once to `granular` if the token endpoint rejects `invalid_scope`,
 * sticking to `granular` for the lifetime of that client instance.
 *
 * Setting `legacy` explicitly pins the pre-split `content` scope without falling back to `granular`.
 * Setting `granular` explicitly skips the initial `legacy` attempt and asks directly for each
 * operation's catalog scope (such as `content.quran.read`) without ever widening to `content`.
 */
export type ContentScopeMode = "legacy" | "granular";

interface BaseRuntimeClientConfig {
  clientId: string;
  fetch?: CustomFetcher;
  /**
   * Default parameters merged into typed convenience helper calls.
   *
   * `createServerClient()` and `QuranClient` initialize `defaults.language` to `Language.ARABIC`
   * (`"ar"`), so localized fields return Arabic unless overridden here (for example with
   * `Language.ENGLISH` / `"en"`) or per request. Raw catalog operations
   * (`client.content.v4.raw.*`) do not apply `defaults`, so the Content API uses its own `"en"`
   * default when `language` is omitted.
   */
  defaults?: Partial<BaseApiParams>;
  services?: ServiceEnvironmentConfig;
  userSession?: UserSession;
  storage?: TokenStorage;
  /**
   * Content scope mode. When omitted, tries `"legacy"` first and automatically narrows once to
   * `"granular"` if the token endpoint rejects with `invalid_scope`, latching `"granular"` for the
   * lifetime of the client instance.
   *
   * Pass `"granular"` explicitly for newly created apps (which are issued granular Content scopes
   * such as `content.quran.read`) to skip the initial `"legacy"` attempt, or pass `"legacy"`
   * explicitly to disallow auto-narrowing. Neither explicit mode retries on `invalid_scope`.
   */
  contentScopeMode?: ContentScopeMode;
  /** Token audience, when your credentials are issued for a specific audience. */
  audience?: string;
}

export interface ServerClientConfig extends BaseRuntimeClientConfig {
  clientSecret: string;
}

export interface PublicClientConfig extends BaseRuntimeClientConfig {
  clientType: "public" | "confidential-proxy";
}

export interface CachedToken {
  value: string;
  expiresAt: number;
  /** Scopes the authorization server actually granted, when it reported them. */
  grantedScopes?: string[];
}

export interface TokenResponse {
  access_token: string;
  token_type?: string;
  expires_in: number;
  refresh_token?: string;
  id_token?: string;
  scope?: string;
}

export interface OperationRequest {
  path?: Record<string, string | number>;
  query?: ApiParams;
  body?: string | URLSearchParams | Record<string, unknown> | null;
  headers?: Record<string, string>;
  method?: HTTPMethod;
  auth?: "auto" | "none" | "app" | "user";
  accessToken?: string;
  /**
   * Scopes for the client-credentials token of an app-authenticated call (server client only).
   *
   * Overrides the scopes the SDK would choose, in both content scope modes. Use it for an
   * operation the pinned catalog carries no scope for, for example
   * `client.content.v4.raw.someOperation({ scopes: ["content.quran.read"] })`. The SDK requests
   * exactly these scopes and never widens them.
   */
  scopes?: string[];
  basicAuth?: {
    username: string;
    password: string;
  };
  contentType?: string;
  onResponse?: (metadata: { headers: Headers; status: number }) => void;
  preserveResponseKeys?: boolean;
}
