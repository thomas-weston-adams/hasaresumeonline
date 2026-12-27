# Stash

Save from Chrome or any app on a Pixel. Read it all in one place. Costs nothing.

Adapted from [kbroose/stash](https://github.com/kbroose/stash) by Kevin Roose, whose README licenses it MIT.

| Piece | Where |
|---|---|
| Web and phone app | `docs/stash/`, served at `tommyhasaresume.online/stash/` |
| Chrome extension | `stash/extension/` |
| The saves, and the job that fetches article text | the private repo `stash-data` |

## Setup

1. **Key.** [Make a fine-grained token](https://github.com/settings/personal-access-tokens/new).
   - Repository access: *Only select repositories*, then `stash-data`
   - Permissions: *Contents*, set to *Read and write*
   - Keep it in your password manager. Never commit it.
2. **Computer.** Go to `chrome://extensions`, turn on Developer mode, choose *Load unpacked*, and pick `stash/extension`. Click the Stash icon and paste the key.
3. **Pixel.** Open `tommyhasaresume.online/stash/` in Chrome and paste the key. Then menu → *Add to Home screen* → *Install*. Stash then appears in the share sheet.

When the key expires, or if a device is lost, delete it [on GitHub](https://github.com/settings/personal-access-tokens) and make another.

## Good to know

- The same link saved twice, from any device, is one save.
- Phone shares wait on the phone when it is offline or has no key yet.
- The extension reads a page only when you save it.
- GitHub's history keeps deleted saves.
- Each bare link uses about one of GitHub's free monthly Actions minutes (2,000 on the free plan). If they run out, links still save, without the article text.
- `github.js` is in both `docs/stash/` and `stash/extension/`. Change both.
- After changing the web app, raise the version in `docs/stash/sw.js`.
