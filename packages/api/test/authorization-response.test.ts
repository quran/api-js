import { describe, expect, it } from "vitest";

import type { AuthorizationResponse } from "../src/public";
import { parseAuthorizationResponse as parseFromIndex } from "../src";
import { createPublicClient, parseAuthorizationResponse } from "../src/public";
import {
  createServerClient,
  parseAuthorizationResponse as parseFromServer,
} from "../src/server";

const CALLBACK = "https://app.example/callback";
const CANCEL_QUERY =
  "error=access_denied&error_description=The+resource+owner+denied+the+request&state=state-1";

const cancelled: AuthorizationResponse = {
  type: "cancelled",
  error: "access_denied",
  errorDescription: "The resource owner denied the request",
  state: "state-1",
};

/** A search-params-like object that is not a `URLSearchParams` instance. */
function searchParamsLike(query: string) {
  const map = new Map(new URLSearchParams(query));

  return { get: (key: string) => map.get(key) ?? null };
}

describe("parseAuthorizationResponse", () => {
  it("returns success with the code and state", () => {
    expect(
      parseAuthorizationResponse(`${CALLBACK}?code=abc&state=state-1`),
    ).toEqual({ type: "success", code: "abc", state: "state-1" });
  });

  it("reports a cancelled sign-in for access_denied", () => {
    expect(parseAuthorizationResponse(`${CALLBACK}?${CANCEL_QUERY}`)).toEqual(
      cancelled,
    );
  });

  it("omits errorDescription when the cancel has none", () => {
    expect(parseAuthorizationResponse("?error=access_denied")).toEqual({
      type: "cancelled",
      error: "access_denied",
      state: null,
    });
  });

  it("returns other errors with their description and uri", () => {
    expect(
      parseAuthorizationResponse(
        `${CALLBACK}?error=invalid_scope&error_description=Unknown+scope&error_uri=${encodeURIComponent(
          "https://docs.example/errors#scope",
        )}&state=state-1`,
      ),
    ).toEqual({
      type: "error",
      error: "invalid_scope",
      errorDescription: "Unknown scope",
      errorUri: "https://docs.example/errors#scope",
      state: "state-1",
    });
  });

  it("lets an error win over a code", () => {
    expect(
      parseAuthorizationResponse("code=abc&error=server_error&state=s"),
    ).toEqual({ type: "error", error: "server_error", state: "s" });
    expect(
      parseAuthorizationResponse("code=abc&error=access_denied&state=s"),
    ).toMatchObject({ type: "cancelled" });
  });

  it("returns invalid_request when there is neither a code nor an error", () => {
    const expected = {
      type: "error",
      error: "invalid_request",
      errorDescription: "The callback has neither a code nor an error.",
      state: "state-1",
    };

    expect(parseAuthorizationResponse(`${CALLBACK}?state=state-1`)).toEqual(
      expected,
    );
    expect(parseAuthorizationResponse("code=&error=&state=state-1")).toEqual(
      expected,
    );
    expect(parseAuthorizationResponse(CALLBACK)).toEqual({
      ...expected,
      state: null,
    });
    expect(parseAuthorizationResponse("")).toEqual({
      ...expected,
      state: null,
    });
  });

  it("returns state without verifying it", () => {
    expect(parseAuthorizationResponse("code=abc")).toEqual({
      type: "success",
      code: "abc",
      state: null,
    });
  });

  describe("input forms", () => {
    const forms: [string, Parameters<typeof parseAuthorizationResponse>[0]][] =
      [
        ["an absolute URL string", `${CALLBACK}?${CANCEL_QUERY}`],
        ["a relative URL string", `/callback?${CANCEL_QUERY}`],
        ["a URL string with a fragment", `${CALLBACK}?${CANCEL_QUERY}#_=_`],
        ["a query string with ?", `?${CANCEL_QUERY}`],
        ["a query string without ?", CANCEL_QUERY],
        ["a URL", new URL(`${CALLBACK}?${CANCEL_QUERY}`)],
        ["URLSearchParams", new URLSearchParams(CANCEL_QUERY)],
        [
          "a plain object",
          {
            error: "access_denied",
            error_description: "The resource owner denied the request",
            state: "state-1",
            unused: undefined,
          },
        ],
        [
          "a plain object with array values",
          {
            error: ["access_denied", "server_error"],
            error_description: ["The resource owner denied the request"],
            state: ["state-1", "state-2"],
          },
        ],
        [
          "a search-params-like object that is not URLSearchParams",
          searchParamsLike(CANCEL_QUERY),
        ],
        [
          "a URL-like object that is not URL",
          { searchParams: searchParamsLike(CANCEL_QUERY) },
        ],
      ];

    it.each(forms)("reads %s", (_name, input) => {
      expect(parseAuthorizationResponse(input)).toEqual(cancelled);
    });

    it("reads a success code from a relative URL and a plain object", () => {
      const success = { type: "success", code: "abc", state: "s" };

      expect(parseAuthorizationResponse("/callback?code=abc&state=s")).toEqual(
        success,
      );
      expect(parseAuthorizationResponse({ code: "abc", state: "s" })).toEqual(
        success,
      );
    });

    it("ignores non-string values in a plain object", () => {
      // Shaped like an Express `req.query` (ParsedQs) with a nested value.
      const query = {
        code: { nested: "x" },
        get: "not-a-function",
        state: "s",
      };

      expect(parseAuthorizationResponse(query)).toMatchObject({
        type: "error",
        error: "invalid_request",
        state: "s",
      });
    });
  });

  it("keeps a bare query string whole when a value holds an unencoded ?", () => {
    expect(parseAuthorizationResponse("state=a?b&code=xyz")).toEqual({
      type: "success",
      code: "xyz",
      state: "a?b",
    });
    expect(parseAuthorizationResponse("?state=a?b&code=xyz")).toEqual({
      type: "success",
      code: "xyz",
      state: "a?b",
    });
    expect(
      parseAuthorizationResponse(
        "error=server_error&error_uri=https://x/y?z=1&state=s",
      ),
    ).toEqual({
      type: "error",
      error: "server_error",
      errorUri: "https://x/y?z=1",
      state: "s",
    });
  });

  it("returns an empty state as null", () => {
    expect(parseAuthorizationResponse("code=abc&state=")).toEqual({
      type: "success",
      code: "abc",
      state: null,
    });
    expect(parseAuthorizationResponse({ code: "abc", state: "" })).toEqual({
      type: "success",
      code: "abc",
      state: null,
    });
  });

  it("does not read a fragment response", () => {
    expect(
      parseAuthorizationResponse(`${CALLBACK}#code=abc&state=s`),
    ).toMatchObject({ type: "error", error: "invalid_request", state: null });
  });

  it("does not throw when the URL global is missing", () => {
    const originalUrl = globalThis.URL;
    // @ts-expect-error: simulate a runtime without the URL global.
    delete globalThis.URL;

    try {
      expect(parseAuthorizationResponse({ code: "abc", state: "s" })).toEqual({
        type: "success",
        code: "abc",
        state: "s",
      });
    } finally {
      globalThis.URL = originalUrl;
    }
  });

  it("is the same function from every entry point", () => {
    expect(parseFromServer).toBe(parseAuthorizationResponse);
    expect(parseFromIndex).toBe(parseAuthorizationResponse);
  });
});

const services = { oauth2BaseUrl: "http://localhost:5444" };

const clients = {
  public: () =>
    createPublicClient({
      clientId: "client-id",
      clientType: "public",
      services,
    }),
  server: () =>
    createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services,
    }),
};

describe.each(Object.entries(clients))(
  "%s client oauth2.parseAuthorizationResponse",
  (_name, createClient) => {
    it("is available on oauth2 and oauth2.v1", () => {
      const client = createClient();

      for (const parse of [
        client.oauth2.parseAuthorizationResponse,
        client.oauth2.v1.parseAuthorizationResponse,
      ]) {
        expect(parse(`${CALLBACK}?${CANCEL_QUERY}`)).toEqual(cancelled);
        expect(parse("?code=abc&state=s")).toEqual({
          type: "success",
          code: "abc",
          state: "s",
        });
      }
    });
  },
);
