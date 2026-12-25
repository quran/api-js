---
"@quranjs/api": patch
---

Preserve the declared search option types on `search.query`, `search.v1.query`, and `search.search`. TypeScript now checks the required search mode, numeric result size, and binary-string flags. The mode can be a `SearchMode` member or the plain string `"quick"` or `"advanced"`.
