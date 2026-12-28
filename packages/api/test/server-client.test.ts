import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import type { UserSession } from "../src/types";
import { server } from "../mocks/server";
import { Language, SearchMode } from "../src";
import { createServerClient } from "../src/server";

interface DataListResponse {
  data: Array<{ id: string }>;
}

describe("createServerClient", () => {
  it("uses the configured token host and direct service URLs", async () => {
    let tokenHostUrl: string | null = null;
    let chaptersUrl: string | null = null;
    let searchUrl: string | null = null;

    server.use(
      http.post("http://localhost:5444/oauth2/token", ({ request }) => {
        tokenHostUrl = request.url;
        return HttpResponse.json({
          access_token: "server-token",
          token_type: "Bearer",
          expires_in: 3600,
          scope: "content search",
        });
      }),
      http.get("http://localhost:3020/api/v4/chapters", ({ request }) => {
        chaptersUrl = request.url;
        return HttpResponse.json({
          chapters: [{ id: 1, name_simple: "Al-Fatihah" }],
        });
      }),
      http.get("http://localhost:3002/v1/search", ({ request }) => {
        searchUrl = request.url;
        return HttpResponse.json({
          result: {
            navigation: [],
            verses: [],
          },
          pagination: {
            current_page: 1,
            next_page: null,
            per_page: 30,
            total_pages: 1,
            total_records: 0,
          },
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        tokenHost: "http://localhost:5444",
        contentBaseUrl: "http://localhost:3020",
        searchBaseUrl: "http://localhost:3002",
      },
    });

    const chapters = await client.content.v4.chapters.list();
    const search = await client.search.v1.query({
      query: "mercy",
      mode: SearchMode.Quick,
    });

    expect(tokenHostUrl).toBe("http://localhost:5444/oauth2/token");
    expect(chaptersUrl).toBe(
      "http://localhost:3020/api/v4/chapters?language=ar",
    );
    expect(searchUrl).toContain("http://localhost:3002/v1/search");
    expect(searchUrl).toContain("language=ar");
    expect(chapters[0]?.id).toBe(1);
    expect(search.pagination.currentPage).toBe(1);
  });

  it("lets server client defaults override the Arabic language default", async () => {
    let chaptersUrl: string | null = null;

    server.use(
      http.get("http://localhost:3020/api/v4/chapters", ({ request }) => {
        chaptersUrl = request.url;
        return HttpResponse.json({
          chapters: [{ id: 1, name_simple: "Al-Fatihah" }],
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      defaults: {
        language: Language.ENGLISH,
      },
      services: {
        contentBaseUrl: "http://localhost:3020",
      },
    });

    await client.content.v4.chapters.list();

    expect(chaptersUrl).toBe(
      "http://localhost:3020/api/v4/chapters?language=en",
    );
  });

  it("stores a complete user session after code exchange and refresh", async () => {
    let storedSession = null as Record<string, unknown> | null;

    server.use(
      http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
        const body = await request.text();

        if (body.includes("grant_type=authorization_code")) {
          return HttpResponse.json({
            access_token: "access-token-1",
            expires_in: 3600,
            id_token: "id-token-1",
            refresh_token: "refresh-token-1",
            scope: "openid offline_access user",
            token_type: "bearer",
          });
        }

        return HttpResponse.json({
          access_token: "access-token-2",
          expires_in: 3600,
          id_token: "id-token-2",
          scope: "openid offline_access user",
          token_type: "bearer",
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    await client.oauth2.v1.exchangeCode({
      code: "auth-code",
      codeVerifier: "verifier",
      redirectUri: "http://localhost:3000/callback",
    });

    expect(storedSession).toMatchObject({
      accessToken: "access-token-1",
      idToken: "id-token-1",
      refreshToken: "refresh-token-1",
      scope: "openid offline_access user",
      tokenType: "bearer",
    });
    expect(typeof storedSession?.expiresAt).toBe("number");

    await client.oauth2.v1.refresh();

    expect(storedSession).toMatchObject({
      accessToken: "access-token-2",
      idToken: "id-token-2",
      refreshToken: "refresh-token-1",
    });
  });

  it("preserves an explicit refresh token when the token response omits one", async () => {
    let storedSession = null as Record<string, unknown> | null;
    let refreshBody = "";

    server.use(
      http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
        refreshBody = await request.text();

        return HttpResponse.json({
          access_token: "access-token-2",
          expires_in: 3600,
          id_token: "id-token-2",
          scope: "openid offline_access user",
          token_type: "bearer",
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    await client.oauth2.v1.refresh("explicit-refresh-token");

    expect(refreshBody).toContain("refresh_token=explicit-refresh-token");
    expect(storedSession).toMatchObject({
      accessToken: "access-token-2",
      idToken: "id-token-2",
      refreshToken: "explicit-refresh-token",
    });
  });

  it("keeps exchanged user sessions in memory when storage is absent", async () => {
    server.use(
      http.post("http://localhost:5444/oauth2/token", () =>
        HttpResponse.json({
          access_token: "access-token-1",
          expires_in: 3600,
          id_token: "id-token-1",
          refresh_token: "refresh-token-1",
          scope: "openid offline_access user",
          token_type: "bearer",
        }),
      ),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        oauth2BaseUrl: "http://localhost:5444",
      },
    });

    await client.oauth2.v1.exchangeCode({
      code: "auth-code",
      codeVerifier: "verifier",
      redirectUri: "http://localhost:3000/callback",
    });

    await expect(client.getUserSession()).resolves.toMatchObject({
      accessToken: "access-token-1",
      idToken: "id-token-1",
      refreshToken: "refresh-token-1",
    });
  });

  it("keeps the previous in-memory user session when storage writes fail", async () => {
    server.use(
      http.post("http://localhost:5444/oauth2/token", () =>
        HttpResponse.json({
          access_token: "access-token-1",
          expires_in: 3600,
          refresh_token: "refresh-token-1",
          token_type: "bearer",
        }),
      ),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        setSession: () => {
          throw new Error("storage write failed");
        },
      },
      userSession: {
        accessToken: "bootstrap-token",
      },
    });

    await expect(
      client.oauth2.v1.exchangeCode({
        code: "auth-code",
        redirectUri: "http://localhost:3000/callback",
      }),
    ).rejects.toThrowError(/storage write failed/i);
    await expect(client.getUserSession()).resolves.toMatchObject({
      accessToken: "bootstrap-token",
    });
  });

  it("treats null storage sessions as logged out instead of falling back", async () => {
    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      storage: {
        getSession: () => null,
      },
      userSession: {
        accessToken: "bootstrap-token",
      },
    });

    await expect(client.getUserSession()).resolves.toBeNull();
    await expect(client.auth.v1.notes.list()).rejects.toThrowError(
      /requires a user session/i,
    );
  });

  it("refreshes a near-expiry user session before user-authenticated requests", async () => {
    let refreshRequests = 0;
    let notesToken: string | null = null;
    let storedSession: Record<string, unknown> | null = {
      accessToken: "stale-access-token",
      expiresAt: Date.now() + 1_000,
      refreshToken: "refresh-token-1",
      scope: "openid offline_access user note",
      tokenType: "bearer",
    };

    server.use(
      http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
        const body = await request.text();

        expect(body).toContain("grant_type=refresh_token");
        expect(body).toContain("refresh_token=refresh-token-1");
        refreshRequests += 1;

        return HttpResponse.json({
          access_token: "fresh-access-token",
          expires_in: 3600,
          refresh_token: "refresh-token-2",
          scope: "openid offline_access user note",
          token_type: "bearer",
        });
      }),
      http.get("http://localhost:3001/v1/notes", ({ request }) => {
        notesToken = request.headers.get("x-auth-token");

        return HttpResponse.json({
          data: [{ id: "note-1" }],
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        authBaseUrl: "http://localhost:3001",
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    const response = (await client.auth.v1.notes.list()) as DataListResponse;

    expect(refreshRequests).toBe(1);
    expect(notesToken).toBe("fresh-access-token");
    expect(response.data[0]?.id).toBe("note-1");
    expect(storedSession).toMatchObject({
      accessToken: "fresh-access-token",
      refreshToken: "refresh-token-2",
    });
  });

  it("deduplicates a near-expiry refresh across concurrent user requests", async () => {
    let notesRequests = 0;
    let refreshRequests = 0;
    let storedSession: Record<string, unknown> | null = {
      accessToken: "stale-access-token",
      expiresAt: Date.now() + 1_000,
      refreshToken: "refresh-token-1",
      scope: "openid offline_access user note",
      tokenType: "bearer",
    };

    server.use(
      http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
        const body = await request.text();

        expect(body).toContain("grant_type=refresh_token");
        refreshRequests += 1;

        return HttpResponse.json({
          access_token: "fresh-access-token",
          expires_in: 3600,
          refresh_token: "refresh-token-2",
          scope: "openid offline_access user note",
          token_type: "bearer",
        });
      }),
      http.get("http://localhost:3001/v1/notes", ({ request }) => {
        notesRequests += 1;
        expect(request.headers.get("x-auth-token")).toBe("fresh-access-token");

        return HttpResponse.json({
          data: [{ id: `note-${notesRequests}` }],
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        authBaseUrl: "http://localhost:3001",
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    const [firstResponse, secondResponse] = (await Promise.all([
      client.auth.v1.notes.list(),
      client.auth.v1.notes.list(),
    ])) as [DataListResponse, DataListResponse];

    expect(refreshRequests).toBe(1);
    expect(notesRequests).toBe(2);
    expect(firstResponse.data[0]?.id).toBe("note-1");
    expect(secondResponse.data[0]?.id).toBe("note-2");
    expect(storedSession).toMatchObject({
      accessToken: "fresh-access-token",
      refreshToken: "refresh-token-2",
    });
  });

  it("refreshes once after a 401 for user-authenticated requests", async () => {
    let notesRequests = 0;
    let refreshRequests = 0;
    let storedSession: Record<string, unknown> | null = {
      accessToken: "expired-access-token",
      expiresAt: Date.now() + 3_600_000,
      refreshToken: "refresh-token-1",
      scope: "openid offline_access user note",
      tokenType: "bearer",
    };

    server.use(
      http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
        const body = await request.text();

        expect(body).toContain("grant_type=refresh_token");
        refreshRequests += 1;

        return HttpResponse.json({
          access_token: "replayed-access-token",
          expires_in: 3600,
          refresh_token: "refresh-token-2",
          scope: "openid offline_access user note",
          token_type: "bearer",
        });
      }),
      http.get("http://localhost:3001/v1/notes", ({ request }) => {
        notesRequests += 1;

        if (notesRequests === 1) {
          expect(request.headers.get("x-auth-token")).toBe(
            "expired-access-token",
          );
          return HttpResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        expect(request.headers.get("x-auth-token")).toBe(
          "replayed-access-token",
        );
        return HttpResponse.json({
          data: [{ id: "note-2" }],
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        authBaseUrl: "http://localhost:3001",
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    const response = (await client.auth.v1.notes.list()) as DataListResponse;

    expect(refreshRequests).toBe(1);
    expect(notesRequests).toBe(2);
    expect(response.data[0]?.id).toBe("note-2");
    expect(storedSession).toMatchObject({
      accessToken: "replayed-access-token",
      refreshToken: "refresh-token-2",
    });
  });

  it("deduplicates a 401-triggered refresh across concurrent user requests", async () => {
    let expiredTokenRequests = 0;
    let refreshedTokenRequests = 0;
    let refreshRequests = 0;
    let storedSession: Record<string, unknown> | null = {
      accessToken: "expired-access-token",
      expiresAt: Date.now() + 3_600_000,
      refreshToken: "refresh-token-1",
      scope: "openid offline_access user note",
      tokenType: "bearer",
    };

    server.use(
      http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
        const body = await request.text();

        expect(body).toContain("grant_type=refresh_token");
        refreshRequests += 1;

        return HttpResponse.json({
          access_token: "replayed-access-token",
          expires_in: 3600,
          refresh_token: "refresh-token-2",
          scope: "openid offline_access user note",
          token_type: "bearer",
        });
      }),
      http.get("http://localhost:3001/v1/notes", ({ request }) => {
        const accessToken = request.headers.get("x-auth-token");

        if (accessToken === "expired-access-token") {
          expiredTokenRequests += 1;
          return HttpResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        expect(accessToken).toBe("replayed-access-token");
        refreshedTokenRequests += 1;
        return HttpResponse.json({
          data: [{ id: `note-${refreshedTokenRequests}` }],
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        authBaseUrl: "http://localhost:3001",
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    const [firstResponse, secondResponse] = (await Promise.all([
      client.auth.v1.notes.list(),
      client.auth.v1.notes.list(),
    ])) as [DataListResponse, DataListResponse];

    expect(refreshRequests).toBe(1);
    expect(expiredTokenRequests).toBe(2);
    expect(refreshedTokenRequests).toBe(2);
    expect(firstResponse.data[0]?.id).toBe("note-1");
    expect(secondResponse.data[0]?.id).toBe("note-2");
    expect(storedSession).toMatchObject({
      accessToken: "replayed-access-token",
      refreshToken: "refresh-token-2",
    });
  });

  describe("when another request already refreshed the session", () => {
    /** A token host that rotates refresh tokens and rejects one that was already used. */
    const setup = (expiresAt: number) => {
      const usedRefreshTokens: string[] = [];
      const store: { session: UserSession | null } = {
        session: {
          accessToken: "access-token-1",
          expiresAt,
          refreshToken: "refresh-token-1",
        },
      };

      server.use(
        http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
          const body = new URLSearchParams(await request.text());
          const refreshToken = body.get("refresh_token") ?? "";
          if (usedRefreshTokens.includes(refreshToken)) {
            usedRefreshTokens.push(refreshToken);
            return HttpResponse.json(
              { error: "invalid_grant" },
              { status: 400 },
            );
          }

          usedRefreshTokens.push(refreshToken);
          const next = usedRefreshTokens.length + 1;
          return HttpResponse.json({
            access_token: `access-token-${next}`,
            expires_in: 3600,
            refresh_token: `refresh-token-${next}`,
            token_type: "bearer",
          });
        }),
      );

      const createClient = (
        getSession: () => UserSession | null | Promise<UserSession | null>,
      ) =>
        createServerClient({
          clientId: "client-id",
          clientSecret: "client-secret",
          services: {
            authBaseUrl: "http://localhost:3001",
            oauth2BaseUrl: "http://localhost:5444",
          },
          storage: {
            getSession,
            setSession: (session) => {
              store.session = session;
            },
          },
        });

      return { createClient, store, usedRefreshTokens };
    };

    const createGate = () => {
      let open: () => void = () => undefined;
      const opened = new Promise<void>((resolve) => {
        open = resolve;
      });
      return { open, opened };
    };

    it("reuses the new session for a 401 that arrives after the refresh", async () => {
      const { createClient, store, usedRefreshTokens } = setup(
        Date.now() + 3_600_000,
      );
      const gate = createGate();
      const bookmarkTokens: (string | null)[] = [];

      server.use(
        http.get("http://localhost:3001/v1/notes", ({ request }) =>
          request.headers.get("x-auth-token") === "access-token-1"
            ? HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
            : HttpResponse.json({ data: [{ id: "note-1" }] }),
        ),
        http.get("http://localhost:3001/v1/bookmarks", async ({ request }) => {
          const token = request.headers.get("x-auth-token");
          bookmarkTokens.push(token);
          if (token === "access-token-1") {
            await gate.opened;
            return HttpResponse.json(
              { error: "Unauthorized" },
              { status: 401 },
            );
          }
          return HttpResponse.json({ data: [{ id: "bookmark-1" }] });
        }),
      );

      const client = createClient(() => store.session);
      const slowRequest = client.auth.v1.bookmarks.list();
      await client.auth.v1.notes.list();
      gate.open();
      const slowResponse = (await slowRequest) as DataListResponse;

      expect(slowResponse.data[0]?.id).toBe("bookmark-1");
      expect(usedRefreshTokens).toEqual(["refresh-token-1"]);
      expect(bookmarkTokens).toEqual(["access-token-1", "access-token-2"]);
      expect(store.session).toMatchObject({
        accessToken: "access-token-2",
        refreshToken: "refresh-token-2",
      });
    });

    it("does not reuse a spent refresh token read by a slow session store", async () => {
      const { createClient, store, usedRefreshTokens } = setup(
        Date.now() + 1_000,
      );
      const gate = createGate();
      let reads = 0;

      server.use(
        http.get("http://localhost:3001/v1/notes", () =>
          HttpResponse.json({ data: [{ id: "note-1" }] }),
        ),
      );

      const client = createClient(async () => {
        const session = store.session;
        reads += 1;
        // The first read returns the expiring session only after the refresh below.
        if (reads === 1) await gate.opened;
        return session;
      });
      const slowRequest = client.auth.v1.notes.list();
      await client.auth.v1.notes.list();
      gate.open();
      const slowResponse = (await slowRequest) as DataListResponse;

      expect(slowResponse.data[0]?.id).toBe("note-1");
      expect(usedRefreshTokens).toEqual(["refresh-token-1"]);
      expect(store.session).toMatchObject({
        accessToken: "access-token-2",
        refreshToken: "refresh-token-2",
      });
    });

    it("refreshes the stored session when the newer one is also expiring", async () => {
      const { createClient, store, usedRefreshTokens } = setup(
        Date.now() + 1_000,
      );
      const gate = createGate();
      let reads = 0;

      server.use(
        http.get("http://localhost:3001/v1/notes", () =>
          HttpResponse.json({ data: [{ id: "note-1" }] }),
        ),
      );

      const client = createClient(async () => {
        const session = store.session;
        reads += 1;
        if (reads === 1) await gate.opened;
        return session;
      });
      const request = client.auth.v1.notes.list();
      store.session = {
        accessToken: "other-access-token",
        expiresAt: Date.now() + 1_000,
        refreshToken: "other-refresh-token",
      };
      gate.open();
      await request;

      expect(usedRefreshTokens).toEqual(["other-refresh-token"]);
      expect(store.session).toMatchObject({ accessToken: "access-token-2" });
    });

    /** Accepts any token except the given ones, which get a 401. */
    const rejectTokens = (path: string, rejected: string[], id: string) => {
      const tokens: (string | null)[] = [];
      server.use(
        http.get(`http://localhost:3001/v1/${path}`, ({ request }) => {
          const token = request.headers.get("x-auth-token");
          tokens.push(token);
          return token && rejected.includes(token)
            ? HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
            : HttpResponse.json({ data: [{ id }] });
        }),
      );
      return tokens;
    };

    const otherSession = (): UserSession => ({
      accessToken: "other-access-token",
      expiresAt: Date.now() + 3_600_000,
      refreshToken: "other-refresh-token",
    });

    it("refreshes when the reused session is refused too", async () => {
      const { createClient, store, usedRefreshTokens } = setup(
        Date.now() + 3_600_000,
      );
      const tokens = rejectTokens(
        "notes",
        ["access-token-1", "other-access-token"],
        "note-1",
      );
      const firstSession = store.session;
      let reads = 0;

      const client = createClient(() => {
        reads += 1;
        return reads === 1 ? firstSession : store.session;
      });
      store.session = otherSession();
      const response = (await client.auth.v1.notes.list()) as DataListResponse;

      expect(response.data[0]?.id).toBe("note-1");
      expect(tokens).toEqual([
        "access-token-1",
        "other-access-token",
        "access-token-2",
      ]);
      expect(usedRefreshTokens).toEqual(["other-refresh-token"]);
    });

    it("does not hand a waiting request the token it just had refused", async () => {
      const { createClient, store, usedRefreshTokens } = setup(
        Date.now() + 3_600_000,
      );
      const rejected = ["access-token-1", "other-access-token"];
      const bookmarkTokens = rejectTokens("bookmarks", rejected, "bookmark-1");
      const noteTokens = rejectTokens("notes", rejected, "note-1");
      const firstSession = store.session;
      const rereading = createGate();
      const finishReread = createGate();
      let reads = 0;

      const client = createClient(async () => {
        reads += 1;
        if (reads === 1) return firstSession;
        if (reads === 2) {
          rereading.open();
          await finishReread.opened;
        }
        return store.session;
      });
      store.session = otherSession();

      // The old token is refused, so this request reads the newer session, slowly.
      const olderRequest = client.auth.v1.bookmarks.list();
      await rereading.opened;
      // This one already uses the newer session, which is refused during that read.
      const newerRequest = client.auth.v1.notes.list();
      await vi.waitFor(() => {
        expect(noteTokens).toEqual(["other-access-token"]);
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      finishReread.open();

      const [older, newer] = (await Promise.all([
        olderRequest,
        newerRequest,
      ])) as DataListResponse[];

      expect(older?.data[0]?.id).toBe("bookmark-1");
      expect(newer?.data[0]?.id).toBe("note-1");
      expect(noteTokens).toEqual(["other-access-token", "access-token-2"]);
      expect(bookmarkTokens.at(-1)).toBe("access-token-2");
      expect(usedRefreshTokens).toEqual(["other-refresh-token"]);
    });

    it("does not restore a session that was cleared before the refresh", async () => {
      const { createClient, store, usedRefreshTokens } = setup(
        Date.now() + 1_000,
      );
      const gate = createGate();
      let reads = 0;

      const client = createClient(async () => {
        const session = store.session;
        reads += 1;
        if (reads === 1) await gate.opened;
        return session;
      });
      const slowRequest = client.auth.v1.notes.list();
      store.session = null;
      gate.open();

      await expect(slowRequest).rejects.toThrowError(/session expired/i);
      expect(usedRefreshTokens).toEqual([]);
      expect(store.session).toBeNull();
    });
  });

  it("clears the stored session when automatic refresh is rejected", async () => {
    let storedSession: Record<string, unknown> | null = {
      accessToken: "expired-access-token",
      expiresAt: Date.now() + 1_000,
      refreshToken: "refresh-token-1",
      scope: "openid offline_access user note",
      tokenType: "bearer",
    };

    server.use(
      http.post("http://localhost:5444/oauth2/token", () =>
        HttpResponse.json({ error: "invalid_grant" }, { status: 401 }),
      ),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        authBaseUrl: "http://localhost:3001",
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    await expect(client.auth.v1.notes.list()).rejects.toThrowError(
      /session expired|sign in again/i,
    );
    expect(storedSession).toBeNull();
  });

  it("keeps the stored session when automatic refresh has a transient failure", async () => {
    let storedSession: Record<string, unknown> | null = {
      accessToken: "expired-access-token",
      expiresAt: Date.now() + 1_000,
      refreshToken: "refresh-token-1",
      scope: "openid offline_access user note",
      tokenType: "bearer",
    };

    server.use(
      http.post("http://localhost:5444/oauth2/token", () =>
        HttpResponse.json({ error: "server_error" }, { status: 500 }),
      ),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        authBaseUrl: "http://localhost:3001",
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    await expect(client.auth.v1.notes.list()).rejects.toThrowError(
      /token refresh failed: 500/i,
    );
    expect(storedSession).toMatchObject({
      accessToken: "expired-access-token",
      refreshToken: "refresh-token-1",
    });
  });

  it("keeps content app-authenticated calls independent from user-session refresh", async () => {
    const tokenGrantTypes: string[] = [];
    let storedSession: Record<string, unknown> | null = {
      accessToken: "expired-user-access-token",
      expiresAt: Date.now() + 1_000,
      refreshToken: "refresh-token-1",
      scope: "openid offline_access user note",
      tokenType: "bearer",
    };

    server.use(
      http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
        const body = await request.text();
        const params = new URLSearchParams(body);

        tokenGrantTypes.push(params.get("grant_type") ?? "missing");

        return HttpResponse.json({
          access_token: "content-access-token",
          expires_in: 3600,
          scope: "content",
          token_type: "bearer",
        });
      }),
      http.get("http://localhost:3020/api/v4/chapters", ({ request }) => {
        expect(request.headers.get("x-auth-token")).toBe(
          "content-access-token",
        );
        return HttpResponse.json({
          chapters: [{ id: 1, name_simple: "Al-Fatihah" }],
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        contentBaseUrl: "http://localhost:3020",
        oauth2BaseUrl: "http://localhost:5444",
      },
      storage: {
        getSession: () => storedSession as never,
        setSession: (session) => {
          storedSession = session as Record<string, unknown> | null;
        },
      },
    });

    const chapters = await client.content.v4.chapters.list();

    expect(chapters[0]?.id).toBe(1);
    expect(tokenGrantTypes).toEqual(["client_credentials"]);
    expect(storedSession).toMatchObject({
      accessToken: "expired-user-access-token",
      refreshToken: "refresh-token-1",
    });
  });

  it("wraps direct Quran Reflect post create payloads", async () => {
    let postBody: unknown;
    let postToken: string | null = null;
    let postClientId: string | null = null;

    server.use(
      http.post("http://localhost:3002/v1/posts", async ({ request }) => {
        postBody = await request.json();
        postToken = request.headers.get("x-auth-token");
        postClientId = request.headers.get("x-client-id");

        return HttpResponse.json({
          success: true,
          data: {
            id: 123,
            body: "Reflection from SDK",
            draft: false,
            references: [{ chapterId: 1, from: 1, to: 1 }],
          },
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        quranReflectBaseUrl: "http://localhost:3002",
      },
      userSession: {
        accessToken: "user-token",
      },
    });
    const payload = {
      body: "Reflection from SDK",
      draft: false,
      mentions: [],
      references: [{ chapterId: 1, from: 1, to: 1 }],
    };

    const response = await client.quranReflect.v1.posts.create(payload);

    expect(postBody).toEqual({ post: payload });
    expect(postToken).toBe("user-token");
    expect(postClientId).toBe("client-id");
    expect(response.data?.id).toBe(123);
  });

  it("keeps Quran Reflect generated create operation request compatibility", async () => {
    const postBodies: unknown[] = [];

    server.use(
      http.post("http://localhost:3002/v1/posts", async ({ request }) => {
        postBodies.push(await request.json());

        return HttpResponse.json({
          success: true,
          data: {
            id: 456,
          },
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        quranReflectBaseUrl: "http://localhost:3002",
      },
      userSession: {
        accessToken: "user-token",
      },
    });
    const payload = {
      body: "Reflection from generated request shape",
      draft: false,
      mentions: [],
      references: [{ chapterId: 2, from: 255, to: 255 }],
    };

    await client.quranReflect.v1.posts.create({
      body: {
        post: payload,
      },
    });

    await client.quranReflect.v1.posts.create({
      body: JSON.stringify({ post: payload }),
      headers: {
        "x-test": "raw-json-body",
      },
    });

    expect(postBodies).toEqual([{ post: payload }, { post: payload }]);
  });

  it("wraps typed Quran Reflect post update and get helpers", async () => {
    let updateBody: unknown;
    let updateUrl: string | null = null;
    let getUrl: string | null = null;

    server.use(
      http.patch("http://localhost:3002/v1/posts/123", async ({ request }) => {
        updateUrl = request.url;
        updateBody = await request.json();

        return HttpResponse.json({
          success: true,
          data: {
            id: 123,
            body: "Updated reflection",
          },
        });
      }),
      http.get("http://localhost:3002/v1/posts/123", ({ request }) => {
        getUrl = request.url;

        return HttpResponse.json({
          id: 123,
          body: "Updated reflection",
        });
      }),
    );

    const client = createServerClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      services: {
        quranReflectBaseUrl: "http://localhost:3002",
      },
      userSession: {
        accessToken: "user-token",
      },
    });

    await client.quranReflect.v1.posts.update(123, {
      body: "Updated reflection",
    });
    await client.quranReflect.v1.posts.get(123, { include: "references" });

    expect(updateUrl).toBe("http://localhost:3002/v1/posts/123");
    expect(updateBody).toEqual({
      body: "Updated reflection",
    });
    expect(getUrl).toBe(
      "http://localhost:3002/v1/posts/123?include=references",
    );
  });
});
