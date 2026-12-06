---
"@quranjs/api": minor
---

Add a `selectAccount` option to `client.oauth2.authorizeUrl()` and `client.oauth2.v1.authorizeUrl()` (public and server clients) for a "switch account" button. `selectAccount: true` adds `qid_select_account=1`, so Quran ID shows its account chooser ("Continue" keeps the current account, "Use another account" signs in a different one) when the browser is already signed in; `false` or omitting it changes nothing. It is a Quran ID parameter because the authorization server does not support `prompt=select_account`, so `prompt: "select_account"` now throws an error that points to `selectAccount: true`, and so do a `select_account` key (not a Quran ID parameter), `qid_select_account` together with `selectAccount`, and a raw `qid_select_account` other than `"1"`. The query type is exported as `AuthorizeUrlQuery`; other authorization parameters pass through as before.
