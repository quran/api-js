import type { ServerClientConfig } from "@/types";
import { operationCatalog } from "@/generated/contracts";
import { QuranClient } from "@/sdk/client";
import { QuranFetcher } from "@/sdk/fetcher";
import { QuranHttpError } from "@/sdk/http-error";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * T10 acceptance tests for route-aware token acquisition.
 *
 * The behavior that matters is which scopes leave the SDK in a client-credentials request, so
 * these tests drive a real QuranFetcher with a fake fetch and assert on the token requests it
 * makes: legacy mode must be unchanged, granular mode must ask for the operation's own scope,
 * and neither may reach for a broader permission when a call is refused.
 */

const TOKEN_URL = "https://oauth2.quran.foundation/oauth2/token";

type Recorded = {
  url: string;
  /** Form-encoded request body, parsed. The SDK only ever posts URLSearchParams here. */
  body: URLSearchParams;
};

/** Narrow the fetch body union to the form encoding the token endpoint actually receives. */
const parseFormBody = (body: RequestInit["body"]): URLSearchParams => {
  if (body instanceof URLSearchParams) return body;
  if (typeof body === "string") return new URLSearchParams(body);
  return new URLSearchParams();
};

const asHref = (url: string | URL | Request): string => {
  if (typeof url === "string") return url;
  if (url instanceof URL) return url.href;
  return url.url;
};

const contentOperation = (name: string) => {
  const operation = operationCatalog.content.v4.operations[name];
  if (!operation) throw new Error(`no such content operation: ${name}`);
  return {
    ...operation,
    operationName: name,
    service: "content" as const,
    tags: [],
    version: "v4",
  };
};

/** Fake fetch that hands out tokens and empty JSON bodies, recording every call. */
const makeFetch = (
  options: {
    grantedScope?: string;
    apiStatus?: number;
    tokenError?: string;
  } = {},
) => {
  const calls: Recorded[] = [];

  const fetchImpl = vi.fn((url: string | URL | Request, init?: RequestInit) => {
    const href = asHref(url);
    const body = parseFormBody(init?.body);
    calls.push({ body, url: href });

    if (href === TOKEN_URL) {
      const requested = body.get("scope") ?? "";
      if (options.tokenError) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: options.tokenError }), {
            headers: { "content-type": "application/json" },
            status: 400,
          }),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            access_token: `token-for-${requested}`,
            expires_in: 3600,
            scope: options.grantedScope ?? requested,
            token_type: "Bearer",
          }),
          { headers: { "content-type": "application/json" }, status: 200 },
        ),
      );
    }

    const status = options.apiStatus ?? 200;
    return Promise.resolve(
      new Response(
        JSON.stringify(status >= 400 ? { error: "insufficient_scope" } : {}),
        {
          headers: { "content-type": "application/json" },
          status,
          statusText:
            status === 403 ? "Forbidden" : status === 401 ? "Unauthorized" : "",
        },
      ),
    );
  });

  const tokenScopes = () =>
    calls
      .filter((call) => call.url === TOKEN_URL)
      .map((call) => call.body.get("scope"));

  return { calls, fetchImpl, tokenScopes };
};

const serverConfig = (
  overrides: Partial<ServerClientConfig> = {},
  fetchImpl?: typeof fetch,
): ServerClientConfig => ({
  clientId: "test-client-id",
  clientSecret: "test-client-secret",
  fetch: fetchImpl,
  ...overrides,
});

describe("legacy mode is the default and is unchanged", () => {
  it("requests the content umbrella for a content operation", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    await fetcher.requestOperation(contentOperation("listChapters"));

    expect(tokenScopes()).toEqual(["content"]);
  });

  it("keeps the special handling of the public QuranReflect reads", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    const feed = Object.entries(operationCatalog.content.v4.operations).find(
      ([, operation]) => operation.path === "/quran-reflect/v1/posts/feed",
    );
    const comments = Object.entries(
      operationCatalog.content.v4.operations,
    ).find(
      ([, operation]) =>
        operation.path === "/quran-reflect/v1/posts/{id}/comments",
    );
    expect(feed).toBeDefined();
    expect(comments).toBeDefined();

    await fetcher.requestOperation(contentOperation(feed![0]));
    await fetcher.requestOperation(contentOperation(comments![0]), {
      path: { id: "1" },
    });

    expect(tokenScopes()).toEqual(["post.read", "comment.read"]);
  });

  it("requests qiraat.read as one scope for Qira'at operations", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    await fetcher.requestOperation(contentOperation("listQiraatReaders"));

    // Not the characters of "qiraat.read" spread into a scope set.
    expect(tokenScopes()).toEqual(["qiraat.read"]);
  });

  it("still works through the untyped legacy fetch facade", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    await fetcher.fetch("/api/v4/chapters");

    // The facade has no operation, so legacy mode falls back to the service scope as before.
    expect(tokenScopes()).toEqual(["content"]);
  });
});

describe("granular mode requests the operation's own scope", () => {
  const granular = (
    overrides: Partial<ServerClientConfig> = {},
    fetchImpl?: typeof fetch,
  ) =>
    new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular", ...overrides }, fetchImpl),
    );

  it.each([
    ["listChapters", "content.quran.read"],
    ["recitations", "content.audio.read"],
    ["translations", "content.translations.read"],
    ["tafsirs", "content.tafsirs.read"],
    ["languages", "content.metadata.read"],
    ["hadithCountWithinRange", "content.hadith.read"],
    ["resourcesSync", "content.sync.read"],
    ["countAnswersWithinRange", "content.answers.read"],
  ])("asks for %s -> %s", async (operationName, expectedScope) => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = granular({}, fetchImpl as never);

    await fetcher.requestOperation(contentOperation(operationName));

    expect(tokenScopes()).toEqual([expectedScope]);
  });

  it("asks for the reflection successor on the public QuranReflect reads", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = granular({}, fetchImpl as never);

    const comments = Object.entries(
      operationCatalog.content.v4.operations,
    ).find(
      ([, operation]) =>
        operation.path === "/quran-reflect/v1/posts/{id}/comments",
    );
    await fetcher.requestOperation(contentOperation(comments![0]), {
      path: { id: "1" },
    });

    // Not comment.read: the successor replaces the path-sniffing special case entirely.
    expect(tokenScopes()).toEqual(["content.reflections.read"]);
  });

  it("keeps qiraat.read for Qira'at, which is outside the content scope split", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = granular({}, fetchImpl as never);

    await fetcher.requestOperation(contentOperation("listQiraatReaders"));
    await fetcher.requestOperation(contentOperation("getQiraatReader"), {
      path: { id: 1 },
    });
    await fetcher.fetch("/api/v4/qiraat/transmitters");

    // One token, shared by all three calls.
    expect(tokenScopes()).toEqual(["qiraat.read"]);
  });

  it.each([
    ["gatewayUrl", { gatewayUrl: "https://proxy.example/gateway/" }],
    [
      "contentBaseUrl",
      { contentBaseUrl: "https://proxy.example/mounted/content" },
    ],
  ] as const)(
    "resolves typed calls when the %s has a mount path",
    async (_name, services) => {
      const { calls, fetchImpl, tokenScopes } = makeFetch();
      const fetcher = granular({ services }, fetchImpl as never);

      await fetcher.fetch("/content/api/v4/chapters");

      expect(tokenScopes()).toEqual(["content.quran.read"]);
      expect(
        calls.some((call) => call.url.startsWith("https://proxy.example/")),
      ).toBe(true);
    },
  );

  it("strips only the base that built the URL, on the same origin", async () => {
    const { calls, fetchImpl, tokenScopes } = makeFetch();
    const fetcher = granular(
      {
        services: {
          contentBaseUrl: "https://content.internal",
          gatewayUrl: "https://edge.example/api",
        },
      },
      fetchImpl as never,
    );

    // A direct content request keeps its own /api prefix; the gateway's /api mount is on another origin.
    await fetcher.fetch("/api/v4/chapters");

    expect(tokenScopes()).toEqual(["content.quran.read"]);
    expect(
      calls.some((call) =>
        call.url.startsWith("https://content.internal/api/v4/chapters"),
      ),
    ).toBe(true);
  });

  it("never requests the legacy umbrella", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = granular({}, fetchImpl as never);

    for (const name of ["listChapters", "recitations", "tafsirs"]) {
      await fetcher.requestOperation(contentOperation(name));
    }

    for (const scope of tokenScopes()) {
      expect(scope).not.toBe("content");
      expect(scope).not.toBe("content.read");
    }
  });

  it("resolves an untyped fetch through the pinned contract", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = granular({}, fetchImpl as never);

    // No operation descriptor here, so the scope comes from a path lookup against the contract.
    // This is what the typed convenience facades rely on: they all call fetch() with a plain URL.
    await fetcher.fetch("/api/v4/chapters");

    expect(tokenScopes()).toEqual(["content.quran.read"]);
  });

  it("still refuses to guess for a path the contract does not cover", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = granular({}, fetchImpl as never);

    // resources/changes is deliberately left unassigned, so there is no scope to resolve.
    // Falling back to `content` would defeat granular mode and would fail anyway for
    // credentials never granted it.
    await expect(fetcher.fetch("/api/v4/resources/changes")).rejects.toThrow(
      /no content scope is known/iu,
    );
    expect(tokenScopes()).toEqual([]);
  });
});

describe("unrelated permissions are never requested for a content call", () => {
  it.each(["legacy", "granular"] as const)(
    "does not request search in %s mode",
    async (mode) => {
      const { fetchImpl, tokenScopes } = makeFetch();
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({ contentScopeMode: mode }, fetchImpl as never),
      );

      await fetcher.requestOperation(contentOperation("listChapters"));

      for (const scope of tokenScopes()) {
        expect(scope).not.toContain("search");
        expect(scope).not.toContain("analytics");
        expect(scope).not.toContain("qiraat");
      }
    },
  );

  it("keeps requesting the search scope for a search call in granular mode", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    await fetcher.request("search", "/search");

    expect(tokenScopes()).toEqual(["search"]);
  });
});

describe("token cache keys", () => {
  it("reuses one token for repeated calls needing the same scope", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    await fetcher.requestOperation(contentOperation("listChapters"));
    await fetcher.requestOperation(contentOperation("listJuzs"));

    // Both are content.quran.read, so only one token exchange should happen.
    expect(tokenScopes()).toEqual(["content.quran.read"]);
  });

  it("keeps separate tokens for different scopes", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    await fetcher.requestOperation(contentOperation("listChapters"));
    await fetcher.requestOperation(contentOperation("recitations"));

    expect(tokenScopes()).toEqual(["content.quran.read", "content.audio.read"]);
  });

  it("shares a single token request across concurrent calls", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    await Promise.all([
      fetcher.requestOperation(contentOperation("listChapters")),
      fetcher.requestOperation(contentOperation("listChapters")),
      fetcher.requestOperation(contentOperation("listJuzs")),
    ]);

    expect(tokenScopes()).toEqual(["content.quran.read"]);
  });

  it("does not let an in-flight request restore a cleared token", async () => {
    let releaseFirstToken!: () => void;
    let markFirstTokenStarted!: () => void;
    const firstTokenGate = new Promise<void>((resolve) => {
      releaseFirstToken = resolve;
    });
    const firstTokenStarted = new Promise<void>((resolve) => {
      markFirstTokenStarted = resolve;
    });
    let tokenRequests = 0;
    const fetchImpl = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        if (asHref(url) === TOKEN_URL) {
          tokenRequests += 1;
          if (tokenRequests === 1) {
            markFirstTokenStarted();
            await firstTokenGate;
          }
          const scope = parseFormBody(init?.body).get("scope") ?? "";
          return new Response(
            JSON.stringify({
              access_token: `token-${tokenRequests}`,
              expires_in: 3600,
              scope,
              token_type: "Bearer",
            }),
            { headers: { "content-type": "application/json" }, status: 200 },
          );
        }

        return new Response(JSON.stringify({}), {
          headers: { "content-type": "application/json" },
          status: 200,
        });
      },
    );
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    const firstCall = fetcher.requestOperation(
      contentOperation("listChapters"),
    );
    await firstTokenStarted;
    fetcher.clearCachedTokens();
    releaseFirstToken();
    await firstCall;
    await fetcher.requestOperation(contentOperation("listChapters"));

    expect(tokenRequests).toBe(2);
  });

  it("isolates the cache by issuer, so one issuer's token is not reused at another", async () => {
    const { fetchImpl, calls } = makeFetch();
    const first = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );
    await first.requestOperation(contentOperation("listChapters"));

    const second = new QuranFetcher(
      "server",
      serverConfig(
        {
          contentScopeMode: "granular",
          services: { tokenHost: "https://oauth2-prelive.quran.foundation" },
        },
        fetchImpl as never,
      ),
    );
    await second.requestOperation(contentOperation("listChapters"));

    const tokenHosts = calls
      .filter((call) => call.url.endsWith("/oauth2/token"))
      .map((call) => new URL(call.url).host);
    expect(tokenHosts).toEqual([
      "oauth2.quran.foundation",
      "oauth2-prelive.quran.foundation",
    ]);
  });
});

describe("failures are reported, never widened", () => {
  it("does not retry a 403 with a broader scope", async () => {
    const { fetchImpl, tokenScopes } = makeFetch({ apiStatus: 403 });
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    await expect(
      fetcher.requestOperation(contentOperation("listChapters")),
    ).rejects.toThrow(/did not carry a scope this endpoint accepts/iu);

    // Exactly one token request, for the granular scope. No fallback to `content`.
    expect(tokenScopes()).toEqual(["content.quran.read"]);
  });

  it("names the requested scope and the mode switch in the error", async () => {
    const { fetchImpl } = makeFetch({ apiStatus: 403 });
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    await expect(
      fetcher.requestOperation(contentOperation("listChapters")),
    ).rejects.toThrow(/contentScopeMode: "granular"/u);
  });

  it.each([
    ["legacy", /Requested scope: content\. .*contentScopeMode: "granular"/u],
    ["granular", /Requested scope: content\.quran\.read\./u],
  ] as const)(
    "keeps an app-token %s-mode 403 a QuranHttpError with the scope hint",
    async (mode, hint) => {
      const status = 403;
      const { fetchImpl } = makeFetch({ apiStatus: status });
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({ contentScopeMode: mode }, fetchImpl as never),
      );

      const failure = await fetcher
        .requestOperation(contentOperation("listChapters"))
        .then(
          () => null,
          (error: unknown) => error,
        );

      expect(failure).toBeInstanceOf(QuranHttpError);
      expect(failure).toMatchObject({
        payload: { error: "insufficient_scope" },
        status,
      });
      expect((failure as Error).message).toMatch(
        new RegExp(
          `^${status} (Forbidden|Unauthorized)\\. The app token did not carry`,
          "u",
        ),
      );
      expect((failure as Error).message).toMatch(hint);
    },
  );

  it("gives no scope hint on a 401 and evicts the refused app token", async () => {
    for (const mode of ["legacy", "granular"] as const) {
      const { fetchImpl, tokenScopes } = makeFetch({ apiStatus: 401 });
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({ contentScopeMode: mode }, fetchImpl as never),
      );

      for (let attempt = 0; attempt < 2; attempt += 1) {
        const failure = await fetcher
          .requestOperation(contentOperation("listChapters"))
          .then(
            () => null,
            (error: unknown) => error,
          );
        expect(failure).toBeInstanceOf(QuranHttpError);
        expect(failure).toMatchObject({
          message: "401 Unauthorized",
          status: 401,
        });
      }

      // The refused token was not reused: each call minted a fresh one.
      expect(tokenScopes()).toHaveLength(2);
    }
  });

  it("does not leave an empty statusText segment in the 403 message", async () => {
    const fetchImpl = vi.fn((url: string | URL | Request) =>
      Promise.resolve(
        asHref(url) === TOKEN_URL
          ? Response.json({
              access_token: "t",
              expires_in: 3600,
              token_type: "Bearer",
            })
          : new Response(null, { status: 403 }),
      ),
    );
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    await expect(
      fetcher.requestOperation(contentOperation("listChapters")),
    ).rejects.toThrow(/^403\. The app token did not carry/u);
  });

  it("gives no contentScopeMode advice for a Qira'at 403", async () => {
    const { fetchImpl } = makeFetch({ apiStatus: 403 });
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    const failure = await fetcher
      .requestOperation(contentOperation("listQiraatReaders"))
      .then(
        () => null,
        (error: unknown) => error as Error,
      );

    expect(failure?.message).toContain("Requested scope: qiraat.read.");
    expect(failure?.message).not.toContain("contentScopeMode");
  });

  it("gives no contentScopeMode advice for invalid_scope on explicit scopes", async () => {
    const { fetchImpl } = makeFetch({ tokenError: "invalid_scope" });
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    const failure = await fetcher
      .requestOperation(contentOperation("listChapters"), {
        scopes: ["content.quran.read"],
      })
      .then(
        () => null,
        (error: unknown) => error as Error,
      );

    expect(failure?.message).toContain(
      'invalid_scope for "content.quran.read"',
    );
    expect(failure?.message).not.toContain("contentScopeMode");
  });

  it("fails when the granted token shares no scope with the request", async () => {
    const { fetchImpl } = makeFetch({ grantedScope: "search" });
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    await expect(
      fetcher.requestOperation(contentOperation("listChapters")),
    ).rejects.toThrow(/none of the requested scopes/iu);
  });

  it("does not suggest a content mode for a non-content invalid_scope", async () => {
    const { fetchImpl } = makeFetch({ tokenError: "invalid_scope" });
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "legacy" }, fetchImpl as never),
    );

    const failure = await fetcher.request("search", "/search").then(
      () => null,
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toContain('invalid_scope for "search"');
    expect((failure as Error).message).not.toContain("contentScopeMode");
  });

  it("accepts a legitimately narrowed grant", async () => {
    // RFC 6749 section 3.3 permits a narrower grant than requested. As long as the token carries
    // something we asked for, the call proceeds.
    const { fetchImpl } = makeFetch({ grantedScope: "content.quran.read" });
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    await expect(
      fetcher.requestOperation(contentOperation("listChapters")),
    ).resolves.toBeDefined();
  });
});

describe("catalog scope metadata", () => {
  const contentOperations = Object.entries(
    operationCatalog.content.v4.operations,
  );
  const isQiraat = (path: string) => path.startsWith("/qiraat/");

  it("covers every content operation outside Qira'at with exactly one successor", () => {
    const operations = contentOperations.filter(
      ([, operation]) => !isQiraat(operation.path),
    );
    // 95 sheet-derived operations plus the 16 owner-assigned supplemental routes.
    expect(operations).toHaveLength(111);

    for (const [name, operation] of operations) {
      expect(operation.scopes, `${name} has no scope metadata`).toBeDefined();
      expect(operation.scopes?.granularAnyOf, name).toHaveLength(1);
      expect(operation.scopes?.legacyAnyOf.length, name).toBeGreaterThan(0);
      expect(operation.scopes?.contractVersion).toBe("content-scopes/v1");
      expect(operation.scopes, name).not.toHaveProperty("contractSha256");
    }

    // The section records the one reviewed contract its scopes came from, by hash.
    expect(operationCatalog.content.v4.contractSha256).toMatch(
      /^[0-9a-f]{64}$/u,
    );
  });

  it("leaves Qira'at outside the content scope split", () => {
    const qiraat = contentOperations.filter(([, operation]) =>
      isQiraat(operation.path),
    );
    expect(qiraat.length).toBeGreaterThan(0);
    for (const [name, operation] of qiraat) {
      expect(operation.scopes?.granularAnyOf ?? [], name).toEqual([]);
    }
  });

  it("carries no quota information into the SDK", () => {
    for (const operation of Object.values(
      operationCatalog.content.v4.operations,
    )) {
      if (!operation.scopes) continue;
      expect(operation.scopes).not.toHaveProperty("quotaBuckets");
      expect(operation.scopes).not.toHaveProperty("rateLimitPolicyId");
    }
  });

  it("leaves non-content services without content scope metadata", () => {
    for (const operation of Object.values(
      operationCatalog.search.v1.operations,
    )) {
      expect(operation.scopes).toBeUndefined();
    }
    for (const operation of Object.values(
      operationCatalog.auth.v1.operations,
    )) {
      expect(operation.scopes).toBeUndefined();
    }
  });
});

describe("explicit scopes", () => {
  const unscopedOperation = () => {
    const { scopes: _scopes, ...operation } = contentOperation("listChapters");
    return {
      ...operation,
      operationName: "notInCatalog",
      path: "/not-in-catalog",
    };
  };

  it("lets an operation without catalog scopes take an explicit scope in granular mode", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({ contentScopeMode: "granular" }, fetchImpl as never),
    );

    await expect(fetcher.requestOperation(unscopedOperation())).rejects.toThrow(
      /no content scope is known.*raw\.<operation>\(\{ scopes: \[\.\.\.\] \}\); otherwise pass an explicit accessToken/u,
    );
    await fetcher.requestOperation(unscopedOperation(), {
      scopes: ["content.metadata.read"],
    });

    expect(tokenScopes()).toEqual(["content.metadata.read"]);
  });

  it("uses explicit scopes over the catalog in both modes, without widening", async () => {
    for (const mode of ["legacy", "granular"] as const) {
      const { fetchImpl, tokenScopes } = makeFetch();
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({ contentScopeMode: mode }, fetchImpl as never),
      );

      await fetcher.requestOperation(contentOperation("listChapters"), {
        scopes: ["content.quran.read", "content.metadata.read"],
      });

      expect(tokenScopes()).toEqual([
        "content.metadata.read content.quran.read",
      ]);
    }
  });

  it("lets the legacy QuranClient request an explicit scope instead of content search", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const client = new QuranClient({
      clientId: "legacy-client",
      clientSecret: "legacy-secret",
      fetch: fetchImpl as never,
      scope: "content.quran.read",
    });

    await client.chapters.findAll().catch(() => undefined);
    expect(tokenScopes()).toEqual(["content.quran.read"]);

    client.updateConfig({ scope: "content.quran.read search" });
    await client.chapters.findAll().catch(() => undefined);
    expect(tokenScopes()).toEqual([
      "content.quran.read",
      "content.quran.read search",
    ]);
  });

  it("never caches a legacy QuranClient token fetched for a config replaced mid-flight", async () => {
    const tokenScopes: string[] = [];
    let releaseFirstToken: (() => void) | undefined;
    const fetchImpl = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        if (asHref(url) === TOKEN_URL) {
          const scope = parseFormBody(init?.body).get("scope") ?? "";
          tokenScopes.push(scope);
          if (tokenScopes.length === 1) {
            await new Promise<void>((resolve) => {
              releaseFirstToken = resolve;
            });
          }
          return Response.json({
            access_token: `token-for-${scope}`,
            expires_in: 3600,
          });
        }
        return Response.json({ chapters: [] });
      },
    );
    const client = new QuranClient({
      clientId: "legacy-client",
      clientSecret: "legacy-secret",
      fetch: fetchImpl as never,
      scope: "content.quran.read",
    });

    const inFlight = client.chapters.findAll().catch(() => undefined);
    await vi.waitFor(() => expect(releaseFirstToken).toBeDefined());
    client.updateConfig({ scope: "content.quran.read content.audio.read" });
    releaseFirstToken!();
    await inFlight;

    await client.chapters.findAll().catch(() => undefined);
    expect(tokenScopes).toEqual([
      "content.quran.read",
      "content.quran.read content.audio.read",
    ]);
  });

  it.each([
    ["clientId", { clientId: "other-client" }],
    ["clientSecret", { clientSecret: "rotated-secret" }],
    ["authBaseUrl", { authBaseUrl: "https://oauth2-prelive.quran.foundation" }],
  ] as const)(
    "drops the legacy QuranClient token when %s changes",
    async (_field, change) => {
      const { calls, fetchImpl } = makeFetch();
      const client = new QuranClient({
        clientId: "legacy-client",
        clientSecret: "legacy-secret",
        fetch: fetchImpl as never,
      });

      await client.chapters.findAll().catch(() => undefined);
      client.updateConfig(change);
      await client.chapters.findAll().catch(() => undefined);

      expect(
        calls.filter((call) => call.url.endsWith("/oauth2/token")),
      ).toHaveLength(2);
    },
  );

  it("keeps the legacy QuranClient default of content search", async () => {
    const { fetchImpl, tokenScopes } = makeFetch();
    const client = new QuranClient({
      clientId: "legacy-client",
      clientSecret: "legacy-secret",
      fetch: fetchImpl as never,
    });

    await client.chapters.findAll().catch(() => undefined);
    expect(tokenScopes()).toEqual(["content search"]);
  });
});

describe("public browser clients keep their separation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("refuses app-authenticated content calls in public mode, in both modes", async () => {
    for (const mode of ["legacy", "granular"] as const) {
      const { fetchImpl, tokenScopes } = makeFetch();
      const fetcher = new QuranFetcher("public", {
        clientId: "public-client",
        clientType: "public",
        contentScopeMode: mode,
        fetch: fetchImpl as never,
      });

      await expect(
        fetcher.requestOperation(contentOperation("listChapters")),
      ).rejects.toThrow(/server/iu);
      // No secret, so no token exchange may be attempted.
      expect(tokenScopes()).toEqual([]);
    }
  });
});

describe("omitted contentScopeMode auto-narrowing", () => {
  const makeGranularOnlyFetch = (options: { rejectAll?: boolean } = {}) => {
    const tokenScopes: string[] = [];
    const fetchImpl = vi.fn(
      (url: string | URL | Request, init?: RequestInit) => {
        if (asHref(url) === TOKEN_URL) {
          const requested = parseFormBody(init?.body).get("scope") ?? "";
          tokenScopes.push(requested);
          if (
            options.rejectAll ||
            requested === "content" ||
            requested === "post.read"
          ) {
            return Promise.resolve(
              new Response(
                JSON.stringify({
                  error: "invalid_scope",
                  error_description:
                    'The requested scope is invalid, unknown, or malformed. The OAuth 2.0 Client is not allowed to request scope "content".',
                }),
                {
                  headers: { "content-type": "application/json" },
                  status: 400,
                },
              ),
            );
          }
          return Promise.resolve(
            new Response(
              JSON.stringify({
                access_token: `token-for-${requested}`,
                expires_in: 3600,
                scope: requested,
                token_type: "Bearer",
              }),
              { headers: { "content-type": "application/json" }, status: 200 },
            ),
          );
        }

        return Promise.resolve(
          new Response(JSON.stringify({}), {
            headers: { "content-type": "application/json" },
            status: 200,
          }),
        );
      },
    );

    return { fetchImpl, tokenScopes };
  };

  it("tries legacy first and auto-narrows once to granular on invalid_scope, sticking for instance lifetime", async () => {
    const infoSpy = vi
      .spyOn(console, "info")
      .mockImplementation(() => undefined);
    try {
      const { fetchImpl, tokenScopes } = makeGranularOnlyFetch();
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({}, fetchImpl as never),
      );

      await fetcher.requestOperation(contentOperation("listChapters"));
      await fetcher.requestOperation(contentOperation("recitations"));
      await fetcher.requestOperation(contentOperation("listChapters"));

      expect(tokenScopes).toEqual([
        "content",
        "content.quran.read",
        "content.audio.read",
      ]);
      expect(infoSpy).toHaveBeenCalledTimes(1);
      expect(infoSpy.mock.calls[0]?.[0]).toMatch(
        /auto-narrowing contentScopeMode to "granular"/iu,
      );
    } finally {
      infoSpy.mockRestore();
    }
  });

  it("handles concurrent cold calls cleanly when auto-narrowing", async () => {
    const infoSpy = vi
      .spyOn(console, "info")
      .mockImplementation(() => undefined);
    try {
      const { fetchImpl, tokenScopes } = makeGranularOnlyFetch();
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({}, fetchImpl as never),
      );

      await Promise.all([
        fetcher.requestOperation(contentOperation("listChapters")),
        fetcher.requestOperation(contentOperation("listJuzs")),
      ]);

      expect(tokenScopes).toEqual(["content", "content.quran.read"]);
      expect(infoSpy).toHaveBeenCalledTimes(1);
    } finally {
      infoSpy.mockRestore();
    }
  });

  it("never retries explicit legacy or granular modes and never widens from granular", async () => {
    for (const mode of ["legacy", "granular"] as const) {
      const { fetchImpl, tokenScopes } = makeGranularOnlyFetch({
        rejectAll: true,
      });
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({ contentScopeMode: mode }, fetchImpl as never),
      );

      await expect(
        fetcher.requestOperation(contentOperation("listChapters")),
      ).rejects.toThrow(/invalid_scope/iu);

      expect(tokenScopes).toEqual([
        mode === "legacy" ? "content" : "content.quran.read",
      ]);
    }
  });

  it("stops after one granular retry when neither legacy nor granular is approved", async () => {
    const infoSpy = vi
      .spyOn(console, "info")
      .mockImplementation(() => undefined);
    try {
      const { fetchImpl, tokenScopes } = makeGranularOnlyFetch({
        rejectAll: true,
      });
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({}, fetchImpl as never),
      );

      await expect(
        fetcher.requestOperation(contentOperation("listChapters")),
      ).rejects.toThrow(/invalid_scope for "content\.quran\.read"/iu);

      await expect(
        fetcher.requestOperation(contentOperation("recitations")),
      ).rejects.toThrow(/invalid_scope for "content\.audio\.read"/iu);

      // Tried legacy once, narrowed to granular and stayed latched; never retried legacy again.
      expect(tokenScopes).toEqual([
        "content",
        "content.quran.read",
        "content.audio.read",
      ]);
    } finally {
      infoSpy.mockRestore();
    }
  });

  it("retries a rejected post.read once with granular scopes without narrowing the client", async () => {
    const infoSpy = vi
      .spyOn(console, "info")
      .mockImplementation(() => undefined);
    try {
      const tokenScopes: string[] = [];
      // A legacy client that holds `content` and the granular reflections scope, but not post.read.
      const fetchImpl = vi.fn(
        (url: string | URL | Request, init?: RequestInit) => {
          if (asHref(url) === TOKEN_URL) {
            const requested = parseFormBody(init?.body).get("scope") ?? "";
            tokenScopes.push(requested);
            if (requested === "post.read") {
              return Promise.resolve(
                Response.json({ error: "invalid_scope" }, { status: 400 }),
              );
            }
            return Promise.resolve(
              Response.json({
                access_token: `token-for-${requested}`,
                expires_in: 3600,
                scope: requested,
                token_type: "Bearer",
              }),
            );
          }
          return Promise.resolve(Response.json({}));
        },
      );
      const fetcher = new QuranFetcher(
        "server",
        serverConfig({}, fetchImpl as never),
      );
      const feed = Object.entries(operationCatalog.content.v4.operations).find(
        ([, operation]) => operation.path === "/quran-reflect/v1/posts/feed",
      );
      expect(feed).toBeDefined();

      await Promise.all([
        fetcher.requestOperation(contentOperation(feed![0])),
        fetcher.requestOperation(contentOperation("listChapters")),
      ]);
      await fetcher.requestOperation(contentOperation("recitations"));

      const granularFeedScope = tokenScopes.find((scope) =>
        scope.startsWith("content."),
      );
      expect(granularFeedScope).toBeDefined();
      expect(tokenScopes.filter((scope) => scope === "content")).toHaveLength(
        1,
      );
      expect(tokenScopes).toContain("post.read");
      expect(tokenScopes).toHaveLength(3);
      expect(infoSpy).not.toHaveBeenCalled();
    } finally {
      infoSpy.mockRestore();
    }
  });

  it("does not retry explicit scopes with omitted contentScopeMode", async () => {
    const { fetchImpl, tokenScopes } = makeGranularOnlyFetch({
      rejectAll: true,
    });
    const fetcher = new QuranFetcher(
      "server",
      serverConfig({}, fetchImpl as never),
    );

    await expect(
      fetcher.requestOperation(contentOperation("listChapters"), {
        scopes: ["content"],
      }),
    ).rejects.toThrow(/invalid_scope for "content"/iu);

    expect(tokenScopes).toEqual(["content"]);
  });
});
