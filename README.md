# Floofs — website

The website for **Floofs**, tiny characters that live on your Android phone.
They nap on your clock, hang off your battery and wave when you come back.

Pages (each `name.html` is served at `/name`; the old `/name.html` addresses move there):

- `/` (`index.html`) — the landing page (with the creatures you find in boxes)
- `/download` — the app itself, straight from this site
- `/pricing` — free to start; $4.99, once, opens everything
- `/pay`, `/thanks` — the way to the checkout and back
- `/delete` — how to delete your account
- `/u?h=<name>` — one player's shared collection

Link to pages as `/pricing`, never `pricing.html`.

The Floofs on the page are drawn live, with the same character art as the app.
Grab one and fling it.

## Putting out a new version of the app

1. Put the new file in `download/` (for example `download/Floofs-0.8.5.apk`).
2. Update `app.json`: `version`, `code` (the app's version code), `apk`, `size` (in bytes) and `sha256`
   (`sha256sum download/Floofs-x.y.z.apk`). Upload the APK at virustotal.com; once the report is clean,
   set `"virustotal": true` and the download page links to it.

The download page and the app's "new version" row both read `app.json`.

## Selling the pass

`app.json` also holds the switch:

```json
"selling": true,
"checkout": "the checkout link from Polar"
```

While `selling` is `false` nothing in the app is locked and the pricing button says it isn't on sale yet.

Today the site is served by the portfolio project (`andy-works`): its `scripts/sync-floofs-world.sh` copies
these pages into `public/floofs-world/`, and `app/floofs-world/api/polar/route.ts` there does the job of
`api/polar.js`. That's where Polar tells the site that someone paid (or was refunded): it checks that the message
really came from Polar, then unlocks that account. `api/polar.js` is the same thing for when this repository is
deployed as its own Vercel project. Either way, opening `/api/polar` in a browser should say `POST only`.

It needs these set in Vercel (on whichever project serves the site), under
**Settings → Environment Variables**, and nowhere else:

- `POLAR_WEBHOOK_SECRET` — the secret Polar shows for the webhook
- `FLOOFS_HOOK_KEY` — the same long random text given to `private.set_hook_key(...)` in the database
- `POLAR_PRODUCT_ID` — optional; only this product unlocks Floofs

The full steps are in the app repository, `supabase/SETUP.md`.

`assets/js/config.js` and `api/_site.js` hold the database address and its **publishable** key, which is meant
to be public. Never put any other key in this repository.

## Run it locally

It is a plain static site, no build step:

```sh
node tools/serve.mjs
```

Then open http://localhost:8000. It uses the same addresses as the live site. To check the payment hook: `node tools/hook-test.cjs`. To check the visit
counter: `node tools/count-test.mjs`.

Visits are counted by `assets/js/site/count.js`: the page, the site someone came from and whether it's their
first visit, with no cookies. Browsers that ask not to be tracked, and local copies, aren't counted.

## Credits

Fonts are under the SIL Open Font License; see `assets/fonts/OFL.txt`.
