// node tools/compare-video/render.cjs [outfit]: renders out/floofs-compare-5s.mp4 and out/floofs-compare-grid.png.
// `outfit` is an id from outfits.js (default santa); "none" leaves the cat bare-headed.
// Needs playwright, ffmpeg and the Inter font.
const { spawn, execFileSync } = require('node:child_process')
const { once } = require('node:events')
const { mkdirSync } = require('node:fs')
const { join } = require('node:path')
const { chromium } = require('playwright')

const root = join(__dirname, '../..'), out = join(root, 'out'), PORT = 8137, FRAMES = 300, CYCLE = 75
const mp4 = join(out, 'floofs-compare-5s.mp4'), grid = join(out, 'floofs-compare-grid.png')

;(async () => {
  mkdirSync(out, { recursive: true })
  const server = spawn('node', [join(root, 'tools/serve.mjs'), String(PORT)])
  await once(server.stdout, 'data')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    page.on('pageerror', (e) => { console.error(e); process.exitCode = 1 })
    await page.goto(`http://localhost:${PORT}/tools/compare-video/index?capture&hat=${process.argv[2] || 'santa'}`)
    await page.waitForFunction('window.ready')
    const cycle = []
    for (let i = 0; i < CYCLE; i++) cycle.push(Buffer.from((await page.evaluate((n) => window.frame(n), i)).split(',')[1], 'base64'))
    // drawn at 2x, averaged down to 1280x720
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'png', '-i', '-',
      '-vf', 'scale=1280:720:flags=area:out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '60',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] })
    for (let i = 0; i < FRAMES; i++) if (!ff.stdin.write(cycle[i % CYCLE])) await once(ff.stdin, 'drain')
    ff.stdin.end()
    const [code] = await once(ff, 'close')
    if (code) throw new Error('ffmpeg ' + code)
    // ten frames, evenly spread over the 5 s; 33 apart so they fall on different moments of the cycle
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', mp4, '-vf',
      "select='not(mod(n,33))',scale=640:360,tile=5x2:padding=6:color=0x444444", '-frames:v', '1', grid])
  } finally { await browser.close(); server.kill() }
})()
