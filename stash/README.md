# Stash

Save from Chrome or any app on a Pixel. Read it all in one place, under one Google account.

Adapted from [kbroose/stash](https://github.com/kbroose/stash) by Kevin Roose, whose README licenses it MIT.

| Piece | Where |
|---|---|
| Web and phone app | `docs/stash/`, served at `tommyhasaresume.online/stash/` |
| Chrome extension | `stash/extension/` |
| Database rules | `stash/supabase/schema.sql` |
| Fetches article text for phone shares | `stash/supabase/functions/enrich/` |

## Setup

1. **Supabase.** Create a project and run `schema.sql`. Then name the one Google address allowed in. Do this in the SQL editor, never in this public repo:
   ```sql
   insert into stash_private.owner (email) values ('you@example.com');
   ```
   Deploy the `enrich` function.
2. **Google.** In [Google Cloud](https://console.cloud.google.com/auth/clients), create an OAuth client of type *Web application*. Its authorized redirect URI is `https://PROJECT_ID.supabase.co/auth/v1/callback`.
3. **Supabase → Authentication → Sign In / Providers.** Turn on Google and paste the client ID and secret there. Turn off Email.
4. **Supabase → Authentication → URL Configuration.** Set the Site URL to the first address and add all three as redirect URLs:
   - `https://tommyhasaresume.online/stash/`
   - `https://tommyhasaresume.online/stash/save.html`
   - `https://hkkbkdlnfbjkfkncedkfnafgllpokbhj.chromiumapp.org/`
5. **Config.** Put the project URL and publishable key in `docs/stash/config.js` and `stash/extension/config.js`. Never use the secret or service-role key.
6. **Computer.** Go to `chrome://extensions`, turn on Developer mode, choose *Load unpacked*, and pick `stash/extension`.
7. **Pixel.** Open the site in Chrome, then menu → *Add to Home screen* → *Install*. Stash then appears in the share sheet.

## Changed from the original

- Google sign-in replaces a user ID hardcoded in the page. The database admits one address.
- Saved articles are sanitized before display, so a hostile page can't run code in the app.
- The extension reads a page only when you save it, not every page you visit.
- Phone shares wait on the phone when it is offline or signed out.
- Left out: email digest, text-to-speech, bookmarklet, iOS shortcut.

## Known gaps

Inherited: clicking a tag or folder doesn't filter yet. Saving the same link twice makes two entries.
