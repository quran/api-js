---
"@quranjs/api": major
---

Remove the Quran ID OpenID Connect options that Quran ID no longer supports for partner apps.

- `client.oauth2.authorizeUrl()` and `client.oauth2.v1.authorizeUrl()` (public and server clients) no longer have the `selectAccount` option. Quran ID now shows its account chooser by default whenever the browser is already signed in. Other authorization parameters are passed through to `/oauth2/auth` as before (camelCase keys in snake_case), and the SDK no longer adds `qid_select_account=1`.
- Quran ID does not support `prompt` (`none`, `login`, `consent`, `select_account`), `login_hint`, `max_age`, `id_token_hint`, `select_account` or `qid_select_account` for partner apps. `AuthorizeUrlQuery` types these keys (and their camelCase forms, including `selectAccount`) as `never`, and `authorizeUrl()` now throws `<param> is not supported by Quran ID` if one of them is set, instead of sending a parameter that would silently do nothing.
- `client.oauth2.logout()` and `client.oauth2.v1.logout()` are removed, and so is the raw `revokeOidcSession` operation (`client.raw.oauth2.v1` and `client.oauth2.v1.raw`). Quran ID no longer offers OpenID Connect RP-initiated logout (`/oauth2/sessions/logout`). To sign a user out, clear your app's own session. The operation catalogs are re-pinned to the qf-api-docs revision that drops the endpoint; the content scope contract is unchanged (`898e0a33…`).
