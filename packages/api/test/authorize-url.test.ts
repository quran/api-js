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

    it("has no OpenID Connect logout helper", () => {
      const client = createClient();

      expect("logout" in client.oauth2).toBe(false);
      expect("logout" in client.oauth2.v1).toBe(false);
    });
  },
);
