![Quranjs Api Header](https://github.com/quran/api-js/raw/main/media/repo-header.png)

Official JavaScript and TypeScript SDK (`@quranjs/api`) for the [Quran Foundation APIs][api-docs] (`https://apis.quran.foundation`), built by [Quran Foundation](https://quran.foundation).

[![Build Status][build-badge]][build]
[![MIT License][license-badge]][license]
[![NPM Version][npm-badge]][npm]
[![Minzipped Size][size-badge]][npm]
[![NPM Monthly downloads][downloads-badge]][npm]

> **Legacy API deprecation:** Legacy `api.quran.com` and `api.qurancdn.com` endpoints are deprecated. Use `https://apis.quran.foundation` (the default gateway in `@quranjs/api`) and see the [Migration Guide][migration-docs] when migrating existing integrations.

## Quick Start

### 1. Create credentials

Create an application in the [Quran Foundation Developer Console][dev-console] to obtain your backend `CLIENT_ID` and `CLIENT_SECRET`.

### 2. Install `@quranjs/api`

```bash
# npm
npm install @quranjs/api

# pnpm
pnpm add @quranjs/api

# yarn
yarn add @quranjs/api
```

### 3. Fetch chapters and search from your server

`@quranjs/api/server` targets `https://apis.quran.foundation` by default and handles OAuth2 client-credentials token exchange automatically. Keep `CLIENT_SECRET` in server-side environment variables only.

```typescript
import { SearchMode } from "@quranjs/api";
import { createServerClient } from "@quranjs/api/server";

const client = createServerClient({
  clientId: process.env.CLIENT_ID!,
  clientSecret: process.env.CLIENT_SECRET!,
  // Newly issued backend credentials use granular content scopes (e.g. content.quran.read).
  // Omit to auto-narrow from "legacy" to "granular" on invalid_scope, or pass "granular"
  // explicitly to skip the initial legacy check.
  contentScopeMode: "granular",
});

const chapters = await client.content.v4.chapters.list();
const page1 = await client.content.v4.verses.byChapterResponse("1", {
  page: 1,
  perPage: 5,
});
const results = await client.search.v1.query({
  query: "mercy",
  mode: SearchMode.Quick,
});

console.log(
  chapters.length,
  page1.pagination.totalRecords,
  results.pagination.totalRecords,
);
```

> **Default language (`"ar"` vs `"en"`):** `createServerClient` (and `QuranClient`) sets `defaults.language` to `Language.ARABIC` (`"ar"`) for typed convenience helpers (`chapters`, `verses`, `search`, `resources`, etc.). Pass `defaults: { language: Language.ENGLISH }` in `createServerClient(...)` or `{ language: Language.ENGLISH }` per call if you want English metadata (raw catalog calls via `client.content.v4.raw.*` and direct REST requests omit client defaults and default to `"en"` on the API).

For browser and mobile apps that call user-authenticated APIs (App State, User Sync, bookmarks, notes), use `@quranjs/api/public`. Serve Content API responses through your backend using `@quranjs/api/server`.

## Scaffold a Starter App

Start a pre-wired Next.js or SvelteKit app using the official scaffolding CLI:

```bash
npx @quranjs/create-app@latest
```

## Documentation & Resources

- [API Quickstart Guide][quickstart] — step-by-step setup and authentication walkthrough
- [Developer Console][dev-console] — create apps and manage credentials
- [JavaScript SDK Documentation][docs] — full SDK guides and reference
- [Package README](./packages/api/README.md) — detailed docs for Content scopes, Analytics Events, Qira'at, Related verses, Mutashabihat, App State, User Sync, and Content Sync
- [llms.txt][llms-txt] — machine-readable API documentation index for AI coding tools and agents
- [Migration Guide][migration-docs] — migrating from legacy `api.quran.com` / `api.qurancdn.com` endpoints

## License

MIT © [Quran Foundation](https://quran.foundation)

<!-- Links -->

[api-docs]: https://api-docs.quran.foundation/docs/category/content-apis
[quickstart]: https://api-docs.quran.foundation/docs/quickstart/
[migration-docs]: https://api-docs.quran.foundation/docs/quickstart/migration/
[dev-console]: https://dev-console.quran.foundation
[docs]: https://api-docs.quran.foundation/docs/sdk/javascript
[llms-txt]: https://api-docs.quran.foundation/llms.txt
[build-badge]: https://github.com/quran/api-js/workflows/CI/badge.svg
[build]: https://github.com/quran/api-js/actions?query=workflow%3ACI
[license-badge]: https://img.shields.io/npm/l/@quranjs/api
[license]: https://github.com/quran/api-js/blob/main/LICENSE
[npm]: https://www.npmjs.com/package/@quranjs/api
[npm-badge]: https://badgen.net/npm/v/@quranjs/api
[downloads-badge]: https://img.shields.io/npm/dm/@quranjs/api.svg
[size-badge]: https://badgen.net/packagephobia/publish/@quranjs/api
