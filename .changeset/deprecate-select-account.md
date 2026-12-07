---
"@quranjs/api": patch
---

Deprecate the `selectAccount` option of `client.oauth2.authorizeUrl()` and `client.oauth2.v1.authorizeUrl()`. Quran ID now shows its account chooser by default whenever the browser is already signed in, so the option is no longer needed. Nothing changes at runtime: `selectAccount: true` still adds `qid_select_account=1`, which Quran ID keeps accepting, and the existing validation errors stay, except that the `prompt: "select_account"` error now says the chooser is shown by default instead of pointing to `selectAccount`.
