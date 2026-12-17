// Capture the film frame by frame.
//   node promo/render.cjs stills <outdir> <dpr> <t1> <t2> ...      a few frames, as JPEGs
//   node promo/render.cjs frames <outdir> <dpr> <from> <to> [step]   every frame in [from, to), as JPEGs
//   node promo/render.cjs cues <out.json>                           the sound cues the film fires
// Needs the site served on http://localhost:8000 (node tools/serve.mjs).
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const URL = process.env.FILM_URL || 'http://localhost:8000/promo/film.html'

async function open(dpr) {
  const browser = await chromium.launch({ args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => console.error('page error:', e.message))
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()) })
  await page.goto(`${URL}?dpr=${dpr}`)
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 })
  return { browser, page }
}

async function grab(page, i, file, q = 0.94) {
  const data = await page.evaluate(([i, q]) => { window.film.goto(i); return document.getElementById('c').toDataURL('image/jpeg', q) }, [i, q])
  fs.writeFileSync(file, Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'))
}

async function main() {
  const [mode, ...rest] = process.argv.slice(2)
  if (mode === 'cues') {
    const { browser, page } = await open(0.25)
    const out = await page.evaluate(() => { window.film.sim(window.film.frames - 1); return { cues: window.film.cues, duration: window.film.duration } })
    fs.writeFileSync(rest[0], JSON.stringify(out, null, 1))
    console.log(out.cues.length, 'cues')
    await browser.close()
    return
  }
  const [outdir, dprS, ...nums] = rest
  fs.mkdirSync(outdir, { recursive: true })
  const dpr = Number(dprS)
  const { browser, page } = await open(dpr)
  const fps = await page.evaluate(() => window.film.fps)
  const frames = await page.evaluate(() => window.film.frames)
  if (mode === 'stills') {
    const list = nums.map(Number).map((t) => Math.round(t * fps)).sort((a, b) => a - b)
    for (const i of list) await grab(page, i, path.join(outdir, `t${(i / fps).toFixed(2).padStart(6, '0')}.jpg`), 0.9)
  } else if (mode === 'frames') {
    const from = Number(nums[0]), to = Math.min(Number(nums[1] ?? frames), frames), step = Number(nums[2] ?? 1)
    const t0 = Date.now()
    await page.evaluate((f) => window.film.sim(f - 1), from)
    for (let i = from; i < to; i += step) {
      await grab(page, i, path.join(outdir, `f${String(i).padStart(5, '0')}.jpg`), dpr >= 2 ? 0.95 : 0.9)
      if ((i - from) % 120 === 0) console.log(`frame ${i}/${to}  ${((Date.now() - t0) / Math.max(1, i - from + 1)).toFixed(0)} ms/frame`)
    }
  }
  await browser.close()
}
main().catch((e) => { console.error(e); process.exit(1) })
