# Floofs — website

The website for **Floofs**, tiny characters that live on your Android phone.
They nap on your clock, hang off your battery and wave when you come back.

Two pages:

- `index.html` — the landing page
- `pricing.html` — one price, $4.99, once (not on sale yet)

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
