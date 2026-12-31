import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { server } from "../mocks/server";
import { publicOperationCatalog } from "../src/generated/public-contracts";
import { createGeneratedGroups } from "../src/lib/runtime-utils";
import { createPublicClient } from "../src/public";
import { createQuranReflectPostsFacade } from "../src/runtime/quran-reflect-posts";
import { createServerClient } from "../src/server";

const REACTORS_PAGE = {
  data: [
    {
      id: "user-123",
      username: "reflector",
      fullName: "Amina Ali",
      verified: true,
      reactionType: "reaction2",
      isFollowed: false,
      avatarUrls: { small: "", medium: "", large: "" },
    },
  ],
  counts: [
    { reactionType: "reaction2", count: 1 },
    { reactionType: "reaction1", count: 2 },
  ],
  total: 1,
  reactionsCount: 3,
  currentPage: 1,
  limit: 20,
  pages: 1,
};

const sharedConfig = {
  clientId: "client-id",
  services: { quranReflectBaseUrl: "http://localhost:3002" },
  userSession: { accessToken: "user-token" },
};

const clients = [
  [
    "server",
    createServerClient({ ...sharedConfig, clientSecret: "client-secret" }),
  ],
  [
    "public",
    createPublicClient({ ...sharedConfig, clientType: "confidential-proxy" }),
  ],
] as const;

describe("quranReflect.posts.getReactors", () => {
  it.each(clients)(
    "lists reactors with the user token on the %s client",
    async (_name, client) => {
      const requests: { url: string; token: string | null }[] = [];

      server.use(
        http.get(
          "http://localhost:3002/v1/posts/42/reactions",
          ({ request }) => {
            requests.push({
              url: request.url,
              token: request.headers.get("x-auth-token"),
            });

            return HttpResponse.json(REACTORS_PAGE);
          },
        ),
      );

      const query = { reactionType: "reaction2", page: 1, limit: 20 };
      const { posts } = client.quranReflect.v1;

      expect(await posts.getReactors(42, query)).toEqual(REACTORS_PAGE);
      expect(await posts.getReactors({ path: { id: 42 }, query })).toEqual(
        REACTORS_PAGE,
      );

      const expectedRequest = {
        url: "http://localhost:3002/v1/posts/42/reactions?reactionType=reaction2&page=1&limit=20",
        token: "user-token",
      };
      expect(requests).toEqual([expectedRequest, expectedRequest]);
    },
  );
});

describe("quranReflect.posts.reactions", () => {
  it.each(clients)(
    "is the raw set-reaction operation on the %s client",
    (_name, client) => {
      const { posts, raw } = client.quranReflect.v1;

      expect(posts["reactions"]).toBeTypeOf("function");
      expect(posts["reactions"]).toBe(raw["postsControllerSetReaction"]);
    },
  );

  it("still sets a reaction once the catalog lists the GET on the same path", () => {
    const section = publicOperationCatalog.quranReflect.v1;
    // The generator reads GET before POST, so the GET entry comes first.
    const operations = {
      postsControllerGetReactors: {
        auth: "user",
        method: "get",
        path: "/v1/posts/{id}/reactions",
      },
      ...section.operations,
    } as const;
    const listReactors = vi.fn();
    const setReaction = vi.fn();
    const generatedPosts =
      createGeneratedGroups(
        { ...section, operations },
        { postsControllerGetReactors: listReactors },
      )["posts"] ?? {};

    expect(generatedPosts["reactions"]).toBe(listReactors);
    expect(
      createQuranReflectPostsFacade(generatedPosts, vi.fn(), setReaction)[
        "reactions"
      ],
    ).toBe(setReaction);
  });
});
