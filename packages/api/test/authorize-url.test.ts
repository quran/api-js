import { describe, expect, it } from "vitest";

import operationCatalog from "../src/generated/specs/operation-catalog.json";
import publicOperationCatalog from "../src/generated/specs/public-operation-catalog.json";
import { createPublicClient } from "../src/public";
import { createServerClient } from "../src/server";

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

const baseQuery = {
  client_id: "client-id",
  redirect_uri: "http://localhost:3000/callback",
  response_type: "code",
  scope: "openid offline_access user",
  state: "state-1",
};

const searchParams = (url: string) => new URL(url).searchParams;

describe.each(Object.entries(clients))(
  "%s client authorizeUrl",
  (_name, createClient) => {
    it("passes the authorization parameters through to /oauth2/auth", () => {
      const client = createClient();

      for (const authorizeUrl of [
        client.oauth2.authorizeUrl,
        client.oauth2.v1.authorizeUrl,
      ]) {
        const url = authorizeUrl(baseQuery);

        expect(url.startsWith("http://localhost:5444/oauth2/auth?")).toBe(true);
        expect(Object.fromEntries(searchParams(url))).toEqual(baseQuery);
      }
    });

    it("sends camelCase keys in snake_case", () => {
      const params = searchParams(
        createClient().oauth2.v1.authorizeUrl({
          clientId: "client-id",
          codeChallenge: "challenge",
          codeChallengeMethod: "S256",
          redirectUri: "http://localhost:3000/callback",
        }),
      );

      expect(params.get("client_id")).toBe("client-id");
      expect(params.get("code_challenge")).toBe("challenge");
      expect(params.get("code_challenge_method")).toBe("S256");
      expect(params.get("redirect_uri")).toBe("http://localhost:3000/callback");
    });

    it.each([
      "prompt",
      "selectAccount",
      "select_account",
      "qidSelectAccount",
      "qid_select_account",
      "loginHint",
      "login_hint",
      "maxAge",
      "max_age",
      "idTokenHint",
      "id_token_hint",
    ])("rejects %s, which Quran ID does not support", (key) => {
      const client = createClient();

      for (const authorizeUrl of [
        client.oauth2.authorizeUrl,
        client.oauth2.v1.authorizeUrl,
      ]) {
        expect(() => authorizeUrl({ ...baseQuery, [key]: "1" })).toThrowError(
          new Error(`${key} is not supported by Quran ID`),
        );
      }
    });

    it("rejects the removed options at compile time", () => {
      const authorizeUrl = createClient().oauth2.v1.authorizeUrl;

      expect(() =>
        authorizeUrl({
          ...baseQuery,
          // @ts-expect-error - prompt is not supported by Quran ID
          prompt: "login",
        }),
      ).toThrow();
      expect(() =>
        authorizeUrl({
          ...baseQuery,
          // @ts-expect-error - selectAccount was removed
          selectAccount: true,
        }),
      ).toThrow();
      expect(() =>
        authorizeUrl({
          ...baseQuery,
          // @ts-expect-error - login_hint is not supported by Quran ID
          login_hint: "a@b.c",
        }),
      ).toThrow();
    });

    it("treats an undefined or null unsupported key as omitted", () => {
      const client = createClient();

      expect(
        client.oauth2.v1.authorizeUrl({
          ...baseQuery,
          prompt: undefined,
          // @ts-expect-error - runtime guard for untyped callers
          maxAge: null,
        }),
      ).toBe(client.oauth2.v1.authorizeUrl(baseQuery));
    });

    it("has no OpenID Connect logout helper", () => {
      const client = createClient();

      expect("logout" in client.oauth2).toBe(false);
      expect("logout" in client.oauth2.v1).toBe(false);
      expect("revokeOidcSession" in client.raw.oauth2.v1).toBe(false);
      expect("revokeOidcSession" in client.oauth2.v1.raw).toBe(false);
    });
  },
);

describe("generated operation catalogs", () => {
  it.each([
    ["operation-catalog.json", operationCatalog],
    ["public-operation-catalog.json", publicOperationCatalog],
  ])("%s has no OpenID Connect logout operation", (_name, catalog) => {
    const { operations } = catalog.oauth2.v1;

    expect("revokeOidcSession" in operations).toBe(false);
    expect(
      Object.values(operations).map((operation) => operation.path),
    ).not.toContain("/oauth2/sessions/logout");
  });
});
