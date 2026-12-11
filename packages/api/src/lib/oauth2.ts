import type {
  AuthorizationResponse,
  AuthorizationResponseInput,
  AuthorizationResponseParams,
  AuthorizationResponseQuery,
  AuthorizeUrlQuery,
} from "@/types";
import humps from "humps";

const { decamelize } = humps;

/**
 * Authorize parameters that Quran ID does not support for partner apps (compared in snake_case).
 * Sending one would silently do nothing, so `authorizeUrl()` rejects it instead.
 */
const UNSUPPORTED_AUTHORIZE_PARAMS = new Set([
  "id_token_hint",
  "login_hint",
  "max_age",
  "prompt",
  "qid_select_account",
  "select_account",
]);

/**
 * The RFC 6749 code Quran ID sends when it does not grant access: almost always because the user
 * pressed Cancel, rarely because the signed-in account no longer exists.
 */
const ACCESS_DENIED = "access_denied";

/** Reported when the callback carries neither `code` nor `error`. */
const INVALID_REQUEST = "invalid_request";
const MISSING_CODE_AND_ERROR = "The callback has neither a code nor an error.";

/**
 * Check an `authorizeUrl()` query and return it unchanged. Throws if it sets a parameter that
 * Quran ID does not support; `undefined` and `null` values count as omitted.
 */
export const toAuthorizeParams = (
  query: AuthorizeUrlQuery,
): AuthorizeUrlQuery => {
  // `unknown`: untyped callers may pass `null`, which the type does not allow.
  for (const [key, value] of Object.entries(query) as [string, unknown][]) {
    if (value === undefined || value === null) continue;

    if (UNSUPPORTED_AUTHORIZE_PARAMS.has(decamelize(key))) {
      throw new Error(`${key} is not supported by Quran ID`);
    }
  }

  return query;
};

/** Reads one callback parameter; empty values count as missing. */
type ParamReader = (name: string) => string | undefined;

/** Characters that only appear before the `?` of a URL or path, never in a bare query string. */
const URL_PREFIX_PATTERN = /[/:]/;

/**
 * Return the query part of a callback URL, relative URL or query string. The fragment is dropped:
 * only the default `response_mode=query` response is read.
 *
 * Text before the first `?` counts as a URL or path when it has no `=`, or when its first
 * parameter name contains `/` or `:`. A bare query string whose values hold an unencoded `?`
 * (`state=a?b&code=x`, `error_uri=https://a/b?c`) stays whole.
 */
function getQueryString(value: string): string {
  const [withoutFragment = ""] = value.split("#", 1);
  const queryStart = withoutFragment.indexOf("?");
  if (queryStart === -1) return withoutFragment;

  const beforeQuery = withoutFragment.slice(0, queryStart);
  const [firstName = ""] = beforeQuery.split("&", 1)[0]?.split("=", 1) ?? [];
  const isUrlOrPath =
    !beforeQuery.includes("=") || URL_PREFIX_PATTERN.test(firstName);

  return isUrlOrPath ? withoutFragment.slice(queryStart + 1) : withoutFragment;
}

/** Keep a value only when it is a non-empty string. */
function toNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** Whether a value has a `get` method, like `URLSearchParams` from any realm or framework. */
function isSearchParamsLike(
  value: unknown,
): value is AuthorizationResponseParams {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { get?: unknown }).get === "function"
  );
}

/** Whether a value has URL-like `searchParams`, like `URL` from any realm. */
function isUrlLike(
  value: unknown,
): value is { searchParams: AuthorizationResponseParams } {
  return (
    typeof value === "object" &&
    value !== null &&
    isSearchParamsLike((value as { searchParams?: unknown }).searchParams)
  );
}

/** Read a search-params-like object through its `get` method. */
function readSearchParams(params: AuthorizationResponseParams): ParamReader {
  return (name) => toNonEmptyString(params.get(name));
}

/**
 * Read a plain query object, using the first value of an array. Framework query objects can hold
 * nested values, which are ignored.
 */
function readQueryObject(query: AuthorizationResponseQuery): ParamReader {
  return (name) => {
    if (!Object.prototype.hasOwnProperty.call(query, name)) return undefined;

    const value = query[name];
    return toNonEmptyString(Array.isArray(value) ? value[0] : value);
  };
}

/**
 * Turn every accepted callback form into a parameter reader. Duck typing instead of `instanceof`
 * accepts `URL` and `URLSearchParams` from other realms and Next.js `ReadonlyURLSearchParams`,
 * and works where the `URL` global is missing.
 */
function toParamReader(input: AuthorizationResponseInput): ParamReader {
  if (typeof input === "string") {
    return readSearchParams(new URLSearchParams(getQueryString(input)));
  }

  if (isSearchParamsLike(input)) return readSearchParams(input);
  if (isUrlLike(input)) return readSearchParams(input.searchParams);
  // `unknown`: plain JavaScript callers can pass null or a non-object despite the type.
  const value: unknown = input;
  if (typeof value === "object" && value !== null) {
    return readQueryObject(value as AuthorizationResponseQuery);
  }

  return () => undefined;
}

/**
 * Read the OAuth 2.0 authorization response that Quran ID sends to your `redirect_uri`
 * (RFC 6749 §4.1.2), and say whether the user signed in, did not grant access, or hit an error.
 *
 * An `error` parameter wins over `code`. `error=access_denied` is reported as `cancelled`: Quran ID
 * did not grant access, almost always because the user pressed Cancel (rarely, because the
 * signed-in account no longer exists). Treat it as a normal outcome: send the user back to where
 * they were, still signed out, without an error message. You may log `errorDescription`.
 *
 * This function does not verify `state`. Before you act on the result, reject it when you stored
 * no state before redirecting to `authorizeUrl()`, or when `state` differs from the stored value.
 * An empty `state` is returned as `null`.
 *
 * Only the default query response mode is read: a `response_mode=fragment` callback, whose
 * parameters are after `#`, is not parsed.
 *
 * It does not throw and uses no Node-only APIs, so it works in browsers, Node and edge runtimes.
 *
 * @param input - The callback URL (absolute or relative), its query string, a `URL`,
 * `URLSearchParams` (or any object with a `get` method), or the query as a plain object.
 * @returns A `success`, `cancelled` or `error` result.
 *
 * @example
 * ```ts
 * const response = parseAuthorizationResponse(window.location.href);
 * const { storedState, codeVerifier } = takeStoredSignIn(); // Read and clear both.
 *
 * if (!storedState || response.state !== storedState) {
 *   throw new Error("State mismatch");
 * }
 *
 * if (response.type === "success") {
 *   await client.oauth2.exchangeCode({ code: response.code, redirectUri, codeVerifier });
 * }
 * ```
 */
export function parseAuthorizationResponse(
  input: AuthorizationResponseInput,
): AuthorizationResponse {
  const read = toParamReader(input);
  const state = read("state") ?? null;
  const error = read("error");

  if (error) {
    const errorDescription = read("error_description");
    const description = errorDescription ? { errorDescription } : {};

    if (error === ACCESS_DENIED) {
      return { type: "cancelled", error, ...description, state };
    }

    const errorUri = read("error_uri");
    return {
      type: "error",
      error,
      ...description,
      ...(errorUri ? { errorUri } : {}),
      state,
    };
  }

  const code = read("code");
  if (code) return { type: "success", code, state };

  return {
    type: "error",
    error: INVALID_REQUEST,
    errorDescription: MISSING_CODE_AND_ERROR,
    state,
  };
}
