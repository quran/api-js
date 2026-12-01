import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { server } from "../mocks/server";
import { Language, QuranClient, SearchMode } from "../src";

describe("QuranClient legacy compatibility", () => {
  it("keeps the root QuranClient export and legacy gateway routes working", async () => {
    let chaptersUrl: string | null = null;
    let searchUrl: string | null = null;
    const requestedScopes: string[] = [];
    let tokenRequests = 0;

    server.use(
      http.post("http://localhost:5444/oauth2/token", async ({ request }) => {
        tokenRequests += 1;

        const body = await request.text();
        requestedScopes.push(new URLSearchParams(body).get("scope") ?? "");

        return HttpResponse.json({
          access_token: "legacy-token",
          expires_in: 3600,
          scope: "content search",
          token_type: "Bearer",
        });
      }),
      http.get("http://localhost:3020/content/api/v4/chapters", ({ request }) => {
        chaptersUrl = request.url;
        expect(request.headers.get("x-auth-token")).toBe("legacy-token");
        expect(request.headers.get("x-client-id")).toBe("client-id");

        return HttpResponse.json({
          chapters: [{ id: 1, name_simple: "Al-Fatihah" }],
        });
      }),
      http.get("http://localhost:3020/v1/search", ({ request }) => {
        searchUrl = request.url;
        expect(request.headers.get("x-auth-token")).toBe("legacy-token");

        return HttpResponse.json({
          pagination: {
            current_page: 1,
            next_page: null,
            per_page: 30,
            total_pages: 1,
            total_records: 0,
          },
          result: {
            navigation: [],
            verses: [],
          },
        });
      }),
    );

    const client = new QuranClient({
      authBaseUrl: "http://localhost:5444",
      clientId: "client-id",
      clientSecret: "client-secret",
      contentBaseUrl: "http://localhost:3020",
    });

    await expect(client.chapters.findAll()).resolves.toEqual([
      { id: 1, nameSimple: "Al-Fatihah" },
    ]);
    await client.search.search("mercy", { mode: SearchMode.Quick });

    expect(chaptersUrl).toBe(
      "http://localhost:3020/content/api/v4/chapters?language=ar",
    );
    expect(searchUrl).toContain("http://localhost:3020/v1/search?");
    expect(searchUrl).toContain("language=ar");
    expect(searchUrl).toContain("query=mercy");
    expect(searchUrl).toContain("size=30");
    expect(requestedScopes).toEqual(["content search"]);
    expect(tokenRequests).toBe(1);
  });

  it("preserves legacy config access and updates", () => {
    const client = new QuranClient({
      clientId: "client-id",
      clientSecret: "client-secret",
      defaults: {
        language: Language.ENGLISH,
      },
    });

    expect(client.getConfig()).toMatchObject({
      authBaseUrl: "https://oauth2.quran.foundation",
      clientId: "client-id",
      contentBaseUrl: "https://apis.quran.foundation",
      defaults: {
        language: Language.ENGLISH,
      },
    });

    client.updateConfig({
      defaults: {
        perPage: 5,
      },
    });

    expect(client.getConfig().defaults).toMatchObject({
      language: Language.ENGLISH,
      perPage: 5,
    });
  });

  it("exposes answers through the legacy root client", async () => {
    let answersUrl = "http://missing.test";

    server.use(
      http.post("http://localhost:5444/oauth2/token", () =>
        HttpResponse.json({
          access_token: "legacy-token",
          expires_in: 3600,
          scope: "content search",
          token_type: "Bearer",
        }),
      ),
      http.get(
        "http://localhost:3020/content/api/v4/answers/by_ayah/:ayah_key",
        ({ request }) => {
          answersUrl = request.url;
          expect(request.headers.get("x-auth-token")).toBe("legacy-token");
          expect(request.headers.get("x-client-id")).toBe("client-id");

          return HttpResponse.json({
            questions: [
              {
                id: "question-1",
                answers: [],
                body: "What is the context of this ayah?",
                ranges: ["2:255"],
                status: "Published",
                surah: 2,
                type: "TAFSIR",
              },
            ],
            totalCount: 1,
          });
        },
      ),
    );

    const client = new QuranClient({
      authBaseUrl: "http://localhost:5444",
      clientId: "client-id",
      clientSecret: "client-secret",
      contentBaseUrl: "http://localhost:3020",
    });

    await expect(
      client.answers.findByAyah("2:255", {
        language: Language.ENGLISH,
        pageSize: 2,
      }),
    ).resolves.toMatchObject({
      questions: [{ id: "question-1" }],
      totalCount: 1,
    });

    const params = new URL(answersUrl).searchParams;
    expect(params.get("language")).toBe("en");
    expect(params.get("pageSize")).toBe("2");
    expect(params.get("page_size")).toBeNull();
  });

  it("revalidates a snapshot with If-None-Match through the legacy root client", async () => {
    const etag = 'W/"legacy-snapshot"';
    const sentValidators: (string | null)[] = [];

    server.use(
      http.post("http://localhost:5444/oauth2/token", () =>
        HttpResponse.json({
          access_token: "legacy-token",
          expires_in: 3600,
          scope: "content search",
          token_type: "Bearer",
        }),
      ),
      http.get(
        "http://localhost:3020/content/api/v4/resources/snapshots/:resource_group/:id",
        ({ request }) => {
          const validator = request.headers.get("if-none-match");
          sentValidators.push(validator);
          expect(request.headers.get("x-auth-token")).toBe("legacy-token");

          if (validator === etag) {
            return new HttpResponse(null, {
              headers: { ETag: etag },
              status: 304,
            });
          }

          return HttpResponse.json(
            {
              records: [],
              resource_content_id: 19,
              resource_group: "translations",
              resource_id: 19,
              schema_version: 1,
              sync_sequence: 7,
            },
            { headers: { ETag: etag } },
          );
        },
      ),
    );

    const client = new QuranClient({
      authBaseUrl: "http://localhost:5444",
      clientId: "client-id",
      clientSecret: "client-secret",
      contentBaseUrl: "http://localhost:3020",
    });

    const first = await client.resources.findSnapshotIfModified(
      "translations",
      19,
    );
    expect(first).toMatchObject({
      etag,
      notModified: false,
      snapshot: { resourceId: 19, syncSequence: 7 },
    });

    await expect(
      client.resources.findSnapshotIfModified("translations", 19, {
        ifNoneMatch: first.etag ?? undefined,
      }),
    ).resolves.toEqual({ etag, notModified: true, snapshot: null });
    expect(sentValidators).toEqual([null, etag]);

    // Only the conditional snapshot call accepts a 304; other requests still throw.
    server.use(
      http.get(
        "http://localhost:3020/content/api/v4/chapters",
        () => new HttpResponse(null, { status: 304 }),
      ),
    );
    await expect(client.chapters.findAll()).rejects.toThrow("304");
  });
});
