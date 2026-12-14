# Floofs — website

The website for **Floofs**, tiny characters that live on your Android phone.
They nap on your clock, hang off your battery and wave when you come back.

Pages:

- `index.html` — the landing page (with the creatures you find in boxes)
- `download.html` — the app itself, straight from this site
- `pricing.html` — free to start; $4.99, once, opens everything
- `pay.html`, `thanks.html` — the way to the checkout and back
- `delete.html` — how to delete your account
- `u.html?h=<name>` — one player's shared collection

The Floofs on the page are drawn live, with the same character art as the app.
Grab one and fling it.

## Putting out a new version of the app

1. Put the new file in `download/` (for example `download/Floofs-0.8.5.apk`).
2. Update `app.json`: `version`, `code` (the app's version code), `apk` and `size` (in bytes).

The download page and the app's "new version" row both read `app.json`.

## Selling the pass

`app.json` also holds the switch:

```json
"selling": true,
"checkout": "the checkout link from Polar"
```

While `selling` is `false` nothing in the app is locked and the pricing button says it isn't on sale yet.

`api/polar.js` is where Polar tells the site that someone paid (or was refunded). It checks that the message
really came from Polar, then unlocks that account. It only runs when this repository is **its own Vercel project**
(Framework Preset: Other); copied into another site's `public` folder the pages work but this doesn't.
Opening `/api/polar` in a browser should say `POST only`.

It needs these set in Vercel, under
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
python3 -m http.server 8000
```

Then open http://localhost:8000. To check the payment hook: `node tools/hook-test.cjs`.

## Credits

Fonts are under the SIL Open Font License; see `assets/fonts/OFL.txt`.
