import type { ApiParams, AuthorizeUrlQuery } from "@/types";
import humps from "humps";

const { decamelize } = humps;

/**
 * Quran ID's own authorize parameter for the account chooser. The authorization server does not
 * support `prompt=select_account`, so the hosted sign-in page reads this parameter instead.
 * Quran ID now shows the chooser by default, so the parameter is only kept for the deprecated
 * `selectAccount` option.
 */
export const ACCOUNT_CHOOSER_PARAM = "qid_select_account";

/**
 * Turn an `authorizeUrl()` query into the `/oauth2/auth` parameters: `selectAccount: true`
 * becomes `qid_select_account=1`, and `prompt=select_account` is rejected.
 */
export const toAuthorizeParams = (query: AuthorizeUrlQuery): ApiParams => {
  const { selectAccount: selectAccountOption, ...params } = query;
  // Untyped JavaScript callers can pass anything, including null (treated as omitted).
  const selectAccount: unknown = selectAccountOption;
  const hasSelectAccount =
    selectAccount !== undefined && selectAccount !== null;

  if (hasSelectAccount && typeof selectAccount !== "boolean") {
    throw new TypeError("selectAccount must be true or false");
  }

  for (const [key, value] of Object.entries(params)) {
    const name = decamelize(key);

    if (name === "prompt" && typeof value === "string") {
      if (value.split(/\s+/).includes("select_account")) {
        throw new Error(
          'prompt: "select_account" is not supported; Quran ID shows the account chooser by default',
        );
      }
    }

    // `select_account` is not a Quran ID parameter, so sending it would silently do nothing.
    if (name === "select_account") {
      throw new Error(`${key} is not supported; use selectAccount instead`);
    }

    if (name === ACCOUNT_CHOOSER_PARAM && value !== undefined) {
      if (hasSelectAccount) {
        throw new Error(
          `Pass selectAccount or ${ACCOUNT_CHOOSER_PARAM}, not both; use selectAccount`,
        );
      }
      // Quran ID reads only the value "1"; any other value would silently do nothing.
      if (String(value) !== "1") {
        throw new Error(`${key} must be "1"; use selectAccount: true instead`);
      }
    }
  }

  if (selectAccount === true) {
    return { ...params, [ACCOUNT_CHOOSER_PARAM]: "1" };
  }

  return params;
};
