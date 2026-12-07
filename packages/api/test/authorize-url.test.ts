import { describe, expect, it } from "vitest";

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
    it("adds qid_select_account=1 for selectAccount: true", () => {
      const client = createClient();

      for (const authorizeUrl of [
        client.oauth2.authorizeUrl,
        client.oauth2.v1.authorizeUrl,
      ]) {
        const url = authorizeUrl({ ...baseQuery, selectAccount: true });
        const params = searchParams(url);

        expect(url.startsWith("http://localhost:5444/oauth2/auth?")).toBe(true);
        expect(params.get("qid_select_account")).toBe("1");
        expect(params.get("client_id")).toBe("client-id");
        expect(params.has("select_account")).toBe(false);
      }
    });

    it("adds nothing when selectAccount is false or omitted", () => {
      const client = createClient();
      const withoutOption = client.oauth2.v1.authorizeUrl(baseQuery);

      expect(
        client.oauth2.v1.authorizeUrl({ ...baseQuery, selectAccount: false }),
      ).toBe(withoutOption);
      expect(searchParams(withoutOption).has("qid_select_account")).toBe(false);
      expect(searchParams(withoutOption).has("select_account")).toBe(false);
    });

    it("keeps prompt=login next to selectAccount", () => {
      const params = searchParams(
        createClient().oauth2.v1.authorizeUrl({
          ...baseQuery,
          prompt: "login",
          selectAccount: true,
        }),
      );

      expect(params.get("prompt")).toBe("login");
      expect(params.get("qid_select_account")).toBe("1");
    });

    it.each(["select_account", "login select_account"])(
      "rejects prompt %j and points to selectAccount",
      (prompt) => {
        expect(() =>
          createClient().oauth2.v1.authorizeUrl({ ...baseQuery, prompt }),
        ).toThrowError(
          'prompt: "select_account" is not supported; Quran ID shows the account chooser by default',
        );
      },
    );

    it("rejects a selectAccount value that is not a boolean", () => {
      expect(() =>
        createClient().oauth2.v1.authorizeUrl({
          ...baseQuery,
          // @ts-expect-error - runtime guard for untyped callers
          selectAccount: "true",
        }),
      ).toThrowError(new TypeError("selectAccount must be true or false"));
    });

    it("treats selectAccount: null like an omitted option", () => {
      const client = createClient();

      expect(
        client.oauth2.v1.authorizeUrl({
          ...baseQuery,
          // @ts-expect-error - runtime guard for untyped callers
          selectAccount: null,
        }),
      ).toBe(client.oauth2.v1.authorizeUrl(baseQuery));
    });

    it("rejects select_account and points to selectAccount", () => {
      expect(() =>
        createClient().oauth2.v1.authorizeUrl({
          ...baseQuery,
          select_account: true,
        }),
      ).toThrowError(
        "select_account is not supported; use selectAccount instead",
      );
    });

    it("keeps a raw qid_select_account=1 and rejects other values", () => {
      const client = createClient();

      expect(
        searchParams(
          client.oauth2.v1.authorizeUrl({
            ...baseQuery,
            qid_select_account: "1",
          }),
        ).get("qid_select_account"),
      ).toBe("1");
      expect(() =>
        client.oauth2.v1.authorizeUrl({
          ...baseQuery,
          qid_select_account: true,
        }),
      ).toThrowError(
        'qid_select_account must be "1"; use selectAccount: true instead',
      );
    });

    it("rejects qid_select_account next to selectAccount", () => {
      expect(() =>
        createClient().oauth2.v1.authorizeUrl({
          ...baseQuery,
          qid_select_account: "1",
          selectAccount: true,
        }),
      ).toThrowError(/selectAccount or qid_select_account/);
    });
  },
);
