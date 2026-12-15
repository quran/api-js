import { describe, expect, it, vi } from "vitest";

import { createServerClient } from "../src/server";
import { testClient } from "./test-client";

describe("Related Verses API", () => {
  describe("findByKey()", () => {
    it("should return related verses for a valid verse key", async () => {
      const response = await testClient.relatedVerses.findByKey("5:90", {
        page: 2,
        perPage: 5,
      });

      expect(response.relatedVerses).toHaveLength(2);
      expect(response.relatedVerses[0]).toEqual({
        id: 3854,
        verseIdFrom: 226,
        verseIdTo: 226,
        verseKeyFrom: "2:219",
        verseKeyTo: "2:219",
        relation: "Intoxicants and Gambling",
        chapterNameFrom: "Al-Baqarah",
        chapterNameTo: "Al-Baqarah",
      });
      expect(response.pagination).toMatchObject({
        currentPage: 2,
        nextPage: null,
        perPage: 5,
      });
    });

    it("should throw for invalid verse keys", async () => {
      await expect(
        // @ts-expect-error - invalid verse key
        testClient.relatedVerses.findByKey("0:1"),
      ).rejects.toThrowError("Invalid verse key");
    });
  });

  describe("findGroupedByKey()", () => {
    it("should return related verses grouped by relation and sub relation", async () => {
      const response = await testClient.relatedVerses.findGroupedByKey("5:90");

      expect(response.verseKey).toBe("5:90");
      expect(response.relations[0]?.slug).toBe("intoxicants-and-gambling");
      expect(response.relations[0]?.subRelations[0]).toMatchObject({
        relatedVerseId: 269,
        versesCount: 2,
      });
      expect(
        response.relations[0]?.subRelations[0]?.verses[1]?.verseKeyFrom,
      ).toBe("4:43");
    });

    it("should throw for invalid verse keys", async () => {
      await expect(
        // @ts-expect-error - invalid verse key
        testClient.relatedVerses.findGroupedByKey("115:1"),
      ).rejects.toThrowError("Invalid verse key");
    });
  });

  describe("findAllRelations()", () => {
    it("should return relations with their sources", async () => {
      const response = await testClient.relatedVerses.findAllRelations();

      expect(response.relations[0]).toMatchObject({
        slug: "adam",
        subRelationsCount: 4,
        versesCount: 73,
        source: { id: 1, url: null },
      });
      expect(response.sources[0]?.relationsCount).toBe(295);
    });

    it("should send sourceId as source_id", async () => {
      const response = await testClient.relatedVerses.findAllRelations({
        sourceId: 2,
      });

      expect(response.relations).toEqual([]);
      expect(response.sources).toHaveLength(1);
    });
  });

  describe("findRelationById()", () => {
    it("should return a relation with its groups", async () => {
      const response = await testClient.relatedVerses.findRelationById("adam");

      expect(response.relation).toMatchObject({ slug: "adam", source: null });
      expect(response.subRelations[0]?.verses[0]).toMatchObject({
        verseKeyFrom: "7:20",
        verseKeyTo: "7:21",
      });
      expect(response.pagination.nextPage).toBe(2);
    });
  });

  describe("findSubRelationById()", () => {
    it("should return one group of a relation", async () => {
      const response = await testClient.relatedVerses.findSubRelationById(
        "adam",
        "creation-of-adam",
      );

      expect(response.relation.slug).toBe("adam");
      expect(response.subRelation).toMatchObject({
        slug: "creation-of-adam",
        name: "Creation of Adam",
      });
    });
  });

  describe("relation and sub relation id validation", () => {
    // Values that URL parsing would collapse into another endpoint, or that a JS caller could
    // pass despite the types.
    const invalidIds: Array<[string, unknown]> = [
      ["an empty string", ""],
      ["a dot segment", "."],
      ["a double dot segment", ".."],
      ["null", null],
      ["undefined", undefined],
      ["a boolean", true],
      ["an object", { id: 1 }],
      ["NaN", Number.NaN],
    ];

    it.each(invalidIds)(
      "findRelationById() should reject %s",
      async (_name, id) => {
        await expect(
          testClient.relatedVerses.findRelationById(id as string),
        ).rejects.toThrowError("Invalid relation id");
      },
    );

    it.each(invalidIds)(
      "findSubRelationById() should reject %s as the relation id",
      async (_name, id) => {
        await expect(
          testClient.relatedVerses.findSubRelationById(
            id as string,
            "creation-of-adam",
          ),
        ).rejects.toThrowError("Invalid relation id");
      },
    );

    it.each(invalidIds)(
      "findSubRelationById() should reject %s as the sub relation id",
      async (_name, id) => {
        await expect(
          testClient.relatedVerses.findSubRelationById("adam", id as string),
        ).rejects.toThrowError("Invalid sub relation id");
      },
    );

    it("should reject invalid ids through the content.v4 aliases", async () => {
      await expect(
        testClient.content.v4.relatedVerses.relations.get(".."),
      ).rejects.toThrowError("Invalid relation id");
      await expect(
        testClient.content.v4.relatedVerses.relations.getSubRelation(
          "adam",
          ".",
        ),
      ).rejects.toThrowError("Invalid sub relation id");
    });

    it("should accept a numeric id and a slug containing dots", async () => {
      await expect(
        testClient.relatedVerses.findRelationById(1),
      ).resolves.toBeDefined();
      await expect(
        testClient.relatedVerses.findSubRelationById("adam", "a..b"),
      ).resolves.toBeDefined();
    });
  });

  it("should encode relation and sub relation slugs as single path segments", async () => {
    const requestedUrls: string[] = [];
    const fetchImpl = vi.fn((url: string | URL | Request) => {
      const href =
        typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      requestedUrls.push(href);

      const body = href.includes("/oauth2/token")
        ? { access_token: "token", expires_in: 3600, scope: "content" }
        : { relation: {}, sub_relation: {} };

      return Promise.resolve(
        new Response(JSON.stringify(body), {
          headers: { "content-type": "application/json" },
          status: 200,
        }),
      );
    });
    const client = createServerClient({
      clientId: "test-client-id",
      clientSecret: "test-client-secret",
      fetch: fetchImpl as never,
    });

    await client.relatedVerses.findSubRelationById("a/b", "c?d");

    expect(requestedUrls.at(-1)).toContain(
      "/content/api/v4/related_verses/relations/a%2Fb/c%3Fd",
    );
  });

  it("should expose the same methods through content.v4", async () => {
    const byKey = await testClient.content.v4.relatedVerses.byKey("5:90");
    const grouped =
      await testClient.content.v4.relatedVerses.groupedByKey("5:90");
    const relations =
      await testClient.content.v4.relatedVerses.relations.list();
    const relation =
      await testClient.content.v4.relatedVerses.relations.get("adam");
    const subRelation =
      await testClient.content.v4.relatedVerses.relations.getSubRelation(
        "adam",
        "creation-of-adam",
      );

    expect(byKey.relatedVerses).toHaveLength(2);
    expect(grouped.verseKey).toBe("5:90");
    expect(relations.relations[0]?.slug).toBe("adam");
    expect(relation.relation.slug).toBe("adam");
    expect(subRelation.subRelation.slug).toBe("creation-of-adam");
  });
});
