---
"@quranjs/api": major
---

Remove the Quran ID OpenID Connect options that Quran ID no longer supports for partner apps.

- `client.oauth2.authorizeUrl()` and `client.oauth2.v1.authorizeUrl()` (public and server clients) no longer have the `selectAccount` option. Quran ID now shows its account chooser by default whenever the browser is already signed in. `AuthorizeUrlQuery` is now just the authorization parameters, which are passed through to `/oauth2/auth` as before (camelCase keys in snake_case). The SDK no longer adds `qid_select_account=1` and no longer validates `prompt`, `select_account` or `qid_select_account`.
- `prompt` (`none`, `login`, `consent`, `select_account`), `login_hint`, `max_age` and `id_token_hint` are no longer documented authorize URL options: Quran ID does not support them for partner apps. Like any other key, they are passed through unchanged if a caller still sends them.
- `client.oauth2.logout()` and `client.oauth2.v1.logout()` are removed. Quran ID no longer offers OpenID Connect RP-initiated logout (`/oauth2/sessions/logout`). To sign a user out, clear your app's own session.
