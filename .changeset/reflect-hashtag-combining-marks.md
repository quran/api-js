---
"@quranjs/api": patch
---

Keep combining marks inside QuranReflect hashtags. Arabic harakat, Urdu and Persian marks, the zero-width joiners and the vowel signs of Indic scripts no longer end a hashtag early, so `#القُرآن` links to `القُرآن` instead of `الق`.
