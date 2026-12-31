import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type {
  QuranReflectPostLine,
  QuranReflectPostRenderInput,
  QuranReflectPostRenderOptions,
} from "../src";
import { getQuranReflectPostLines, renderQuranReflectPostHtml } from "../src";

interface ConformanceCase {
  name: string;
  post: QuranReflectPostRenderInput;
  options?: QuranReflectPostRenderOptions;
  lines: QuranReflectPostLine[];
  html: string;
}

// Shared with the Python SDK, which must produce the same output for every case.
const fixture = JSON.parse(
  readFileSync(
    path.join(
      process.cwd(),
      "conformance",
      "quran-reflect-post-rendering-v1.json",
    ),
    "utf8",
  ),
) as { cases: ConformanceCase[] };

describe("QuranReflect post rendering", () => {
  it.each(fixture.cases)("$name", ({ post, options, lines, html }) => {
    expect(getQuranReflectPostLines(post)).toEqual(lines);
    expect(renderQuranReflectPostHtml(post, options)).toBe(html);
  });

  it.each([
    ["Arabic harakat", "#القُرآن", "القُرآن"],
    ["Arabic harakat and underscore", "#صَلاة_الفجر", "صَلاة_الفجر"],
    ["Urdu kasra", "#قرآنِ_پاک", "قرآنِ_پاک"],
    [
      "Persian zero-width non-joiner",
      "#رمضان\u200cالمبارک",
      "رمضان\u200cالمبارک",
    ],
    ["Bengali vowel signs", "#কুরআন", "কুরআন"],
    ["Devanagari vowel signs and nukta", "#क़ुरआन", "क़ुरआन"],
  ])("keeps combining marks inside a hashtag: %s", (_, body, tag) => {
    expect(getQuranReflectPostLines({ body: `Read ${body} today` })).toEqual([
      {
        segments: [
          { text: "Read " },
          { text: body, hashtag: tag },
          { text: " today" },
        ],
      },
    ]);
  });

  it("does not read combining marks alone as a hashtag", () => {
    const body = "Step #\ufe0f\u20e3 and #\u064f";
    expect(getQuranReflectPostLines({ body })).toEqual([
      { segments: [{ text: body }] },
    ]);
  });

  it("builds links with the supplied callbacks", () => {
    const post = {
      body: "Hi Sarah #dua",
      mentions: [
        { id: "u2", username: "sarah", location: { start: 3, end: 8 } },
      ],
    };

    expect(
      renderQuranReflectPostHtml(post, {
        hashtagHref: (tag) => `/tags/${tag}?a=1&b="2"`,
        mentionHref: (mention) => `/users/${mention.id}`,
      }),
    ).toBe(
      'Hi <a class="mention" href="/users/u2">Sarah</a> <a class="hashtag" href="/tags/dua?a=1&amp;b=&quot;2&quot;">#dua</a>',
    );
    expect(
      renderQuranReflectPostHtml(post, {
        hashtagHref: () => null,
        mentionHref: () => null,
      }),
    ).toBe("Hi Sarah #dua");
  });
  it("ignores Object.prototype keys in formatting ranges", () => {
    const post = {
      body: "Hello world",
      formatting: [
        { type: "toString" as never, start: 0, end: 11 },
        { type: "constructor" as never, start: 0, end: 5 },
      ],
    };

    expect(getQuranReflectPostLines(post)).toEqual([
      { segments: [{ text: "Hello world" }] },
    ]);
    expect(renderQuranReflectPostHtml(post)).toBe("Hello world");
  });
});
