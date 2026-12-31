import { describe, expect, it, vi } from "vitest";

import { createServerClient } from "../src/server";
import { testClient } from "./test-client";

const createRecordingClient = () => {
  const urls: string[] = [];
  const fetchMock = vi.fn((input: Request | URL | string) => {
    const url = input instanceof Request ? input.url : input.toString();
    if (url.endsWith("/oauth2/token")) {
      return Promise.resolve(
        Response.json({
          access_token: "token",
          expires_in: 3600,
          scope: "content",
          token_type: "bearer",
        }),
      );
    }

    urls.push(url);
    return Promise.resolve(Response.json({}));
  });
  const client = createServerClient({
    clientId: "client-id",
    clientSecret: "client-secret",
    fetch: fetchMock as never,
  });

  return { client, urls };
};

describe("Mutashabihat API", () => {
  it("should return the phrases of a verse", async () => {
    const response = await testClient.mutashabihat.findByKey("2:3", {
      page: 2,
      perPage: 5,
    });

    expect(response).toMatchObject({ verseId: 10, verseKey: "2:3" });
    expect(response.groups[0]).toMatchObject({
      id: 2883,
      kind: "same_wording",
      firstWordVaries: true,
      level: 1,
      verseCount: 2,
      occurrenceCount: 2,
      sourceCount: 2,
      phrase: { verseId: 1163, verseKey: "8:3", wordFrom: 2, wordTo: 6 },
    });
    expect(response.groups[0]?.members[0]).toEqual({
      verseId: 10,
      verseKey: "2:3",
      phraseRanges: [{ wordFrom: 4, wordTo: 8 }],
    });
    expect(response.pagination).toMatchObject({ currentPage: 2, perPage: 5 });
  });

  it("should return similar wording only when it is asked for", async () => {
    const byDefault = await testClient.mutashabihat.findByKey("7:122");
    expect(byDefault.groups.map(({ kind }) => kind)).toEqual(["same_wording"]);
    expect(byDefault.groups[0]).not.toHaveProperty("differences");

    const { groups } = await testClient.mutashabihat.findByKey("7:122", {
      kinds: ["similar_wording"],
      fields: { textUthmani: true },
    });
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      kind: "similar_wording",
      phrase: { verseKey: "7:122", wordFrom: 1, wordTo: 3 },
      members: [
        { verseKey: "7:122", phraseRanges: [{ wordFrom: 1, wordTo: 3 }] },
        { verseKey: "20:70", phraseRanges: [{ wordFrom: 6, wordTo: 8 }] },
      ],
    });
    expect(groups[0]?.differences?.[1]).toEqual({
      kind: "order",
      words: [
        {
          verseId: 1076,
          verseKey: "7:122",
          positions: [2],
          textUthmani: "مُوسَىٰ",
        },
        {
          verseId: 2418,
          verseKey: "20:70",
          positions: [8],
          textUthmani: "وَمُوسَىٰ",
        },
      ],
    });

    const both = await testClient.mutashabihat.findAllGroups({
      kinds: ["same_wording", "similar_wording"],
    });
    expect(both.groups.map(({ kind }) => kind)).toEqual([
      "same_wording",
      "similar_wording",
    ]);
  });

  it("should return the texts and words that are asked for", async () => {
    const { group } = await testClient.mutashabihat.findGroupById(12, {
      fields: { textUthmani: true },
      words: true,
      wordFields: { location: true, pageNumber: true },
    });

    expect(group.id).toBe(12);
    const [member] = group.members;
    expect(member?.phraseRanges[0]?.textUthmani).toContain("ٱلصَّلَوٰةَ");
    expect(member?.textUthmani).toContain(member?.phraseRanges[0]?.textUthmani);
    expect(member?.words?.[0]).toEqual({
      id: 2630,
      position: 1,
      charTypeName: "word",
      location: "2:3:1",
      pageNumber: 2,
    });
  });

  it("should list the groups", async () => {
    const response = await testClient.mutashabihat.findAllGroups();

    expect(response.groups).toHaveLength(1);
    expect(response.pagination.nextPage).toBeNull();
  });

  it("should send every option to its route", async () => {
    const { client, urls } = createRecordingClient();

    await client.mutashabihat.findAllGroups({
      chapterNumber: 2,
      juzNumber: 1,
      pageNumber: 3,
      mushaf: 5,
      kinds: ["same_wording", "similar_wording"],
      levels: [1, 3],
      minSourceCount: 2,
      fields: { textUthmani: true, textQpcHafs: false },
      words: true,
      wordFields: { codeV1: true, lineV2: true, v2Page: true },
    });
    await client.content.v4.mutashabihat.byKey("2:3");
    await client.content.v4.mutashabihat.groups.list({ page: 2 });
    await client.content.v4.mutashabihat.groups.get(7);

    const requests = urls.map((url) => new URL(url));
    expect(requests.map(({ pathname }) => pathname)).toEqual([
      "/content/api/v4/mutashabihat/groups",
      "/content/api/v4/mutashabihat/by_key/2:3",
      "/content/api/v4/mutashabihat/groups",
      "/content/api/v4/mutashabihat/groups/7",
    ]);
    const query = Object.fromEntries(requests[0]?.searchParams ?? []);
    expect(query).toMatchObject({
      chapter_number: "2",
      juz_number: "1",
      page_number: "3",
      mushaf: "5",
      kinds: "same_wording,similar_wording",
      levels: "1,3",
      min_source_count: "2",
      fields: "text_uthmani",
      words: "true",
      word_fields: "code_v1,line_v2,v2_page",
    });
    expect(requests[2]?.searchParams.get("page")).toBe("2");
  });

  it("should reject invalid verse keys and group ids before a request", async () => {
    const { client, urls } = createRecordingClient();

    await expect(
      // @ts-expect-error - invalid verse key
      client.mutashabihat.findByKey("0:1"),
    ).rejects.toThrowError("Invalid verse key");
    for (const id of [0, -1, 1.5, Number.NaN, "7", "..", null, undefined]) {
      await expect(
        client.mutashabihat.findGroupById(id as number),
      ).rejects.toThrowError("Invalid mutashabihat group id");
    }
    expect(urls).toEqual([]);
  });
});
