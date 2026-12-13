# Floofs — website

The website for **Floofs**, tiny characters that live on your Android phone.
They nap on your clock, hang off your battery and wave when you come back.

Pages:

- `index.html` — the landing page (with the creatures you find in boxes)
- `pricing.html` — one price, $4.99, once (not on sale yet)
- `delete.html` — how to delete your account
- `u.html?h=<name>` — one player's shared collection

`u.html` asks the collection server set in `assets/js/config.js`. Both values stay empty in this repo
(never commit a real key); while they are empty the page says it can't show a collection right now.

The Floofs on the page are drawn live, with the same character art as the app.
Grab one and fling it.

## Run it locally

It is a plain static site, no build step:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits

Fonts are under the SIL Open Font License; see `assets/fonts/OFL.txt`.
