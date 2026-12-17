# Floofs for Mac: the film

A 42-second promo for Floofs on the Mac, drawn frame by frame with the site's own Floofs (the app's renderer,
ported to JavaScript in `assets/js/floofs/`), the site's fonts and the real Mac app screens in `assets/img/mac/`.
120 bpm, 3840 × 2160 at 60 fps.

| Time | Beat |
| --- | --- |
| 0–4 s | "Your Mac is a little *lonely.*" Mochi lands on the last word, sad |
| 4–7.5 s | Floofs rain onto the words, *lonely* falls off, "*crowded.*" drops in; party; everyone leaps out |
| 7.5–10.6 s | **floofs** · *for Mac*, the whole crowd piled up below |
| 10.6–19 s | A MacBook: they hang off the menu bar, ride your windows, nap on the Dock; rub them, they love it |
| 19–23 s | Step away… night, nightcaps, z's. You're back: they wake up and say hi |
| 23–27 s | "A squad for every mood": every pack on cards, scrolling |
| 27–31 s | Snacks, baths and cuddles, with the care buttons |
| 31–34 s | Their own little town: the real app's Pocketville, packs and care screens |
| 34–42 s | Mochi comes right up to the camera, then: "Tiny roommates for your Mac." · Download free · the address |

## Files

- `film.html`, `film.js`: the film. Open `film.html?play` on the local server to watch it live
  (`&t=12` to start at 12 s, `&dpr=0.5` for a lighter canvas).
- `lib.js`: words that animate in, floofs that drop, hop, hang and nap, the pointer, the sound cues.
- `render.cjs`, `render-all.sh`: capture frames with Playwright.
- `music.py`: the soundtrack and sound effects, synthesised with numpy from the film's cues (nothing to license).
  No drum rolls or shakers: section changes run up on the marimba, and whooshes are smooth noise sweeps.

Frames are a pure result of the frame number (a stepped clock and a seeded `Math.random`), so any range can be
rendered on its own and the parallel workers agree.

## Render it

```sh
node tools/serve.mjs &                                   # the site on :8000
promo/render-all.sh /tmp/film 2 4                        # 2532 frames at 4K (dpr 2), 4 workers
node promo/render.cjs cues /tmp/film/cues.json           # what happens when, for the sound
python3 promo/music.py /tmp/film/cues.json /tmp/film/music.wav
ffmpeg -framerate 60 -i /tmp/film/f%05d.jpg -i /tmp/film/music.wav \
  -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -c:a aac -b:a 256k \
  -af volume=-3.6dB -movflags +faststart -shortest floofs-for-mac-4k.mp4   # about -14 LUFS, peaks near -4 dB
```

`promo/render.cjs stills <dir> 0.5 4.3 12 35` grabs a few frames for a quick look.
