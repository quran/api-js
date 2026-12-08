import type { AuthorizeUrlQuery } from "@/types";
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
