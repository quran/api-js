---
"@quranjs/api": patch
---

Fix automatic user session refresh when requests overlap. A request that finds its session expired after another request has already refreshed it now uses the new session, instead of refreshing again or reusing a spent refresh token, which signed the user out.
