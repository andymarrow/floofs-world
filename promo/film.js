// "Floofs for Mac", the film. 42 seconds at 120 bpm, drawn frame by frame on one canvas.
// Every frame is a pure result of the frame number: the clock is stepped by hand and Math.random is seeded
// (see film.html), so the same frame always looks the same, which lets the render run in parallel.
import {
  W, H, FPS, DT, COL, clamp, clamp01, lerp, prog, E, spring, cues, cue, font, Line, roundRect,
  Actor, drawAll, drawCursor, loadImage, Canvas, Act, Mode, Perch, Prop, Fx, clock, makeEngine, hangLen, bodyH,
  drawProp, Packs,
} from './lib.js'

export const DURATION = 42.2

const params = new URLSearchParams(location.search)
const DPR = Number(params.get('dpr') || 1)
const cv = document.getElementById('c')
cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR)
const ctx = cv.getContext('2d')
const C = new Canvas(ctx)
const eng = makeEngine()
let T = 0
const IMG = {}

const scenes = []
const scene = (o) => { o.inited = false; scenes.push(o); return o }
const rnd = () => Math.random()
const pick = (a) => a[(Math.random() * a.length) | 0]

function bg(color) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H) }
function shadowed(blur, oy, color, fn) {
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = blur * DPR; ctx.shadowOffsetY = oy * DPR; fn(); ctx.restore()
}
/** Whip transitions: how far a scene has slid, as a fraction of the frame. */
const whip = (t, t0, dur = 0.46) => E.inOutQuint(prog(t, t0, dur))

// ====================================================================== 1. "Your Mac is a little lonely." → crowded
const S1 = scene({
  a: 0, b: 7.9,
  init() {
    this.fx = new Fx()
    const L = this.line = new Line([
      { text: 'Your', t0: 0.2 },
      { text: 'Mac', t0: 0.33 },
      { text: 'is', t0: 0.46 },
      { text: 'a', t0: 0.56 },
      { text: 'little', t0: 0.66 },
      { text: 'lonely.', t0: 1.0, color: COL.faint, t1: 4.47, out: 'fall', spin: -0.6, drift: -70, shrink: 4.47 },
      { text: 'crowded.', t0: 4.55, color: COL.pink, in: 'drop', grow: 4.42 },
    ], { y: 660, size: 116 })
    L.measure(ctx)
    L.words.forEach((w, i) => { if (i !== 5) { w.t1 = 7.08 + i * 0.03; w.out = 'up' } })
    for (const [i, w] of L.words.entries()) if (i < 5) cue(w.t0, 'word', { n: i })
    cue(1.0, 'word', { n: 5, soft: 1 })

    const at = (i, u) => () => L.top(i, u)
    const mochi = this.mochi = new Actor('midnight.mochi', 124)
    mochi.drop(1.22, at(5, 0.56), { dur: 0.44, spin: 0.5, land: (t) => { L.hit(5, 0.8); cue(t, 'land', { size: 1.1, soft: 1 }); this.dust(mochi) } })
    mochi.p.facing = -1
    this.crowd = []
    const plan = [
      ['midnight.ginger', 108, 0, 0.34], ['pond.lily', 100, 1, 0.5], ['dino.rex', 100, 4, 0.3], ['spooky.boo', 92, 2, 0.5],
      ['bears.cocoa', 104, 4, 0.8], ['bakery.puff', 94, 0, 0.82], ['midnight.tofu', 100, 'lily'], ['cafe.taro', 92, 3, 0.5],
      ['blocks.bolt', 88, 'cocoa'], ['foxden.maple', 96, 6, 0.17], ['dino.pip', 94, 6, 0.86],
    ]
    const byName = {}
    plan.forEach(([id, size, where, u], i) => {
      const a = new Actor(id, size)
      byName[id.split('.')[1]] = a
      a.z = typeof where === 'string' ? 2 : 1
      const anchor = typeof where === 'string' ? () => byName[where].top() : at(where, u)
      const land = 4 + i * 0.125 + (where === 6 ? 0.33 : 0)
      a.dropAt = land - 0.42
      a.go = () => a.drop(a.dropAt, anchor, {
        dur: 0.42, spin: (rnd() - 0.5) * 1.8, dx: (rnd() - 0.5) * 220,
        land: (t) => { if (typeof where === 'number') L.hit(where, 0.9); else byName[where].p.kick(4); cue(t, 'land', { size: size / 100, n: i }); this.dust(a) },
      })
      a.p.facing = rnd() < 0.5 ? -1 : 1
      a.hide()
      this.crowd.push(a)
    })
    this.cast = [mochi, ...this.crowd]
    mochi.gaze = (t) => t > 3.55 && t < 4.4 ? { x: 960, y: -400, reach: 4000 } : null
    cue(4.47, 'fall'); cue(4.87, 'thud')
  },
  dust(a) { this.fx.burst('dust', a.x, a.y, 5, { speed: 90, s: a.size * 0.14, life: 0.45, angle: -Math.PI / 2, spread: Math.PI, color: '#D8CFC4' }) },
  step(t, dt) {
    const L = this.line
    L.layout(t); L.step(dt)
    const w5 = L.words[5]
    if (t >= w5.t1 && w5.fx == null) w5.fx = w5.x
    for (const a of this.crowd) if (a.state === 'hidden' && t >= a.dropAt) a.go()
    const m = this.mochi
    if (this.once('sad', t >= 1.75)) m.act(Act.SAD, 1.9)
    if (this.once('alert', t >= 3.62)) { m.act(Act.ALERT, 0.8) }
    if (this.once('hop', t >= 4.36)) {
      m.act(Act.SURPRISED, 0.5)
      m.jump(t, () => L.top(6, 0.5), { dur: 0.62, h: 300, pre: 0.08, land: (tt) => { L.hit(6, 1); cue(tt, 'land', { size: 1.2 }); m.act(Act.CELEBRATE, 1.4); this.dust(m) } })
      cue(t + 0.08, 'boing')
    }
    if (this.once('party', t >= 5.45)) {
      this.fx.burst('confetti', 960, -40, 70, { speed: 520, angle: Math.PI / 2, spread: 1.6, g: 700, drag: 1.2, s: 18, life: 2.6, color: [COL.pink, COL.sun, COL.mint, COL.sky, COL.lilac, COL.peach] })
      cue(t, 'confetti')
      this.crowd.forEach((a, i) => { a.p.then = null; a.act(i % 3 === 0 ? Act.DANCE : Act.CELEBRATE, 1.3 + (i % 4) * 0.2) })
    }
    if (this.once('wave', t >= 6.25)) { m.act(Act.WAVE, 0.9); this.crowd.forEach((a, i) => { if (i % 2) a.act(Act.GIGGLE, 0.8) }) }
    // everyone leaps up and out of the shot
    this.cast.forEach((a, i) => {
      const go = 7.0 + ((i * 5) % 12) * 0.03
      if (a.state !== 'fly' && a.state !== 'hidden' && t >= go) { a.fly(t, (a.x - 960) * 0.15 + (rnd() - 0.5) * 160, -2600 - rnd() * 500, { g: 2200, spin: 0, pose: 'jump' }); a.act(Act.CELEBRATE, 2) }
    })
    if (this.once('leap', t >= 7.0)) cue(t, 'whooshUp')
    for (const a of this.cast) a.step(t, dt)
    this.fx.step(dt)
  },
  once(k, cond) { this._o ||= {}; if (cond && !this._o[k]) { this._o[k] = true; return true } return false },
  draw(t) {
    bg(COL.bg)
    ctx.save()
    let z = 1 + 0.05 * E.inOutSine(prog(t, 0, 4))
    if (t > 4) z = lerp(1.05, 1.0, E.outCubic(prog(t, 4, 0.6))) + 0.03 * E.inOutSine(prog(t, 4.6, 2.6))
    ctx.translate(W / 2, 600); ctx.scale(z, z); ctx.translate(-W / 2, -600)
    this.line.draw(ctx, t, { blurK: DPR })
    drawAll(C, eng, this.cast)
    this.fx.draw(ctx)
    ctx.restore()
  },
})

// ====================================================================== 2. the name, with the whole crowd piled up below
const LOGO = ['f', 'l', 'o', 'o', 'f', 's']
const S2 = scene({
  a: 7.55, b: 11.25,
  init() {
    this.fx = new Fx()
    ctx.font = font(290)
    this.letters = LOGO.map((ch) => { const m = ctx.measureText(ch); return { ch, w: m.width, asc: m.actualBoundingBoxAscent, dip: 0, dipV: 0 } })
    const total = this.letters.reduce((s, l) => s + l.w, 0) - 8 * (LOGO.length - 1)
    let x = W / 2 - total / 2
    this.base = 540
    this.letters.forEach((l, i) => { l.x = x; x += l.w - 8; l.t0 = 7.98 + i * 0.065; cue(l.t0 + 0.05, 'pop', { n: i }) })
    ctx.font = font(64); this.pillW = ctx.measureText('for Mac').width + 84
    cue(8.55, 'pill')
    const ids = ['midnight.ginger', 'pond.lily', 'dino.rex', 'spooky.boo', 'bears.cocoa', 'bakery.puff', 'midnight.tofu', 'cafe.taro',
      'blocks.bolt', 'foxden.maple', 'dino.pip', 'midnight.sesame', 'bears.bamboo', 'pond.sunny', 'spooky.jelly', 'dino.rosie',
      'arctic.waddle', 'bears.honey', 'cafe.matcha', 'dino.sol', 'bakery.momo', 'spooky.gloop', 'blocks.brick', 'pond.peachy']
    this.pile = []
    const n = ids.length
    ids.forEach((id, i) => {
      const back = i % 2 === 0
      const size = back ? 158 + rnd() * 34 : 140 + rnd() * 30
      const a = new Actor(id, size)
      const x = -30 + (i + 0.5) / n * (W + 60) + (rnd() - 0.5) * 40
      const y = H + (back ? 16 : 62)
      a.z = back ? 0 : 1
      a.p.facing = x < W / 2 ? 1 : -1
      a.dropAt = 7.42 + ((i * 7) % n) * 0.034
      a.go = () => a.drop(a.dropAt, () => ({ x, y }), { y0: -170 - rnd() * 160, dur: 0.5, spin: (rnd() - 0.5) * 2.4, dx: (rnd() - 0.5) * 300, land: (t) => { a.p.kick(2); if (i % 3 === 0) cue(t, 'land', { size: 1.6, soft: 1, n: i }) } })
      a.gaze = (t) => t > 8.7 ? { x: W / 2 + Math.sin(t * 0.7 + i) * 300, y: 420, reach: 3000 } : null
      a.hide()
      this.pile.push(a)
    })
    const L = this.letters[3]
    const m = this.mochi = new Actor('midnight.mochi', 118)
    m.z = 3
    m.dropAt = 8.62
    m.go = () => m.drop(8.62, () => ({ x: L.x + L.w / 2, y: this.base - L.asc + L.dip }), { y0: -200, dur: 0.46, spin: 0.7, land: (t) => { L.dipV += 420; cue(t, 'land', { size: 1.1 }) } })
    m.hide()
    cue(7.42, 'rain')
  },
  step(t, dt) {
    for (const l of this.letters) { l.dipV += (-300 * l.dip - 15 * l.dipV) * dt; l.dip += l.dipV * dt }
    for (const a of [...this.pile, this.mochi]) { if (a.state === 'hidden' && t >= a.dropAt) a.go(); a.step(t, dt) }
    if (this.once('wave', t >= 9.35)) this.mochi.act(Act.WAVE, 1.2)
    if (this.once('cheer', t >= 9.7)) this.pile.forEach((a, i) => { if (i % 3 === 1) a.act(Act.CELEBRATE, 1.0) })
    this.fx.step(dt)
  },
  once: S1.once,
  offset(t) { return -H * whip(t, 10.64, 0.5) },
  draw(t) {
    const oy = this.offset(t)
    ctx.save(); ctx.translate(0, oy)
    if (t >= 7.9) bg(COL.bg)
    // the name: each letter pops up from its baseline
    ctx.font = font(290); ctx.fillStyle = COL.ink; ctx.textBaseline = 'alphabetic'
    for (const [i, l] of this.letters.entries()) {
      const d = t - l.t0
      if (d <= 0) continue
      const s = spring(d, 2.4, 0.34)
      const bob = Math.sin(t * 2.4 + i * 0.9) * 4 * clamp01(d - 0.6)
      ctx.save(); ctx.translate(l.x + l.w / 2, this.base + l.dip + bob)
      ctx.rotate((1 - s) * (i % 2 ? 0.25 : -0.25)); ctx.scale(s, s)
      ctx.fillText(l.ch, -l.w / 2, 0)
      ctx.restore()
    }
    // "for Mac"
    const pd = t - 8.5
    if (pd > 0) {
      const s = spring(pd, 2.6, 0.36)
      ctx.save(); ctx.translate(W / 2, 672); ctx.scale(s, s); ctx.rotate(-0.025)
      shadowed(18, 6, 'rgba(208,47,99,.35)', () => { ctx.fillStyle = COL.pink; roundRect(ctx, -this.pillW / 2, -52, this.pillW, 104, 52); ctx.fill() })
      ctx.font = font(64); ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'
      ctx.fillText('for Mac', 0, 23)
      ctx.textAlign = 'left'
      ctx.restore()
    }
    drawAll(C, eng, [...this.pile, this.mochi])
    this.fx.draw(ctx)
    ctx.restore()
  },
})

// ====================================================================== 3. the Mac: menu bar, windows, Dock, rubs, naps
// Everything here is drawn in the Mac's own screen space (1600 x 1000); the camera moves over it.
const MAC = { w: 1600, h: 1000, s0: 0.78 }
const notesAt = (t) => {
  const u = E.outBack(E.inOutSine(prog(t, 13.58, 1.0)), 0.9)
  return { x: lerp(130, 500, u), y: lerp(160, 250, u) - Math.sin(clamp01(u) * Math.PI) * 90, w: 640, h: 430 }
}
const PHOTOS = { x: 950, y: 330, w: 540, h: 370 }
const DOCK = { x: 800, y: 872, h: 108 }
const CLOCK = { x: 1500, gy: 36 }, BATT = { x: 1348, gy: 35 }
const S3 = scene({
  a: 10.6, b: 23.1,
  init() {
    this.fx = new Fx()
    this.dim = 0
    const mochi = this.mochi = new Actor('midnight.mochi', 84).hang(() => ({ x: CLOCK.x, y: CLOCK.gy }))
    const ginger = this.ginger = new Actor('midnight.ginger', 80).hang(() => ({ x: BATT.x, y: BATT.gy }))
    mochi.p.swingV = 3; ginger.p.swingV = -2.5
    const tofu = this.tofu = new Actor('midnight.tofu', 92).sit(() => { const n = notesAt(T); return { x: n.x + n.w * 0.3, y: n.y } })
    const lily = this.lily = new Actor('pond.lily', 84).sit(() => ({ x: PHOTOS.x + PHOTOS.w * 0.78, y: PHOTOS.y }))
    const sesame = this.sesame = new Actor('midnight.sesame', 88).nap(() => ({ x: DOCK.x - 150, y: DOCK.y }))
    sesame.act(Act.SLEEP, 6.5)
    const cocoa = this.cocoa = new Actor('bears.cocoa', 86).sit(() => ({ x: DOCK.x + 196, y: DOCK.y }))
    tofu.p.facing = 1; lily.p.facing = -1; cocoa.p.facing = -1
    this.cast = [ginger, mochi, lily, tofu, sesame, cocoa]
    this.cast.forEach((a, i) => { a.z = i })
    this.caps = [
      this.cap(['They', 'hang', 'off', 'your', ['menu', COL.pink], ['bar,', COL.pink]], 11.3, 12.92),
      this.cap(['ride', 'your', ['windows,', COL.blue]], 13.05, 14.92),
      this.cap(['and', 'nap', 'on', 'your', ['Dock.', COL.green]], 15.05, 16.92),
      this.cap(['Rub', 'them.', 'They', ['love', COL.pink], 'it.'], 17.05, 18.95),
      this.cap([['Step', COL.soft], ['away…', COL.soft]], 19.3, 20.05),
      this.cap(['they', 'nap', 'till', "you're", 'back…'], 20.15, 21.68),
      this.cap(['then', 'say', ['hi!', COL.pink]], 21.8, 23.2),
    ]
    cue(13.5, 'click'); cue(14.62, 'click', { up: 1 }); cue(13.62, 'slide')
    cue(19.3, 'night'); cue(21.68, 'wake')
  },
  cap(words, t0, t1) {
    const L = new Line(words.map((w, i) => {
      const [text, color] = Array.isArray(w) ? w : [w, COL.ink]
      return { text, color, t0: t0 + i * 0.075, t1: t1 + i * 0.02 }
    }), { y: 118, size: 64 })
    L.measure(ctx); L.layout(0)
    L.t0 = t0; L.t1 = t1
    L.words.forEach((w, i) => cue(w.t0, 'tick', { n: i }))
    return L
  },
  cursor(t) {
    // where the pointer is (mac space), how visible, how pressed
    const n = notesAt(t)
    const grab = { x: n.x + 430, y: n.y + 26 }
    if (t < 13.0) return null
    if (t < 15.0) {
      const enter = E.outCubic(prog(t, 13.0, 0.45))
      const x = lerp(grab.x + 260, grab.x, enter), y = lerp(grab.y + 240, grab.y, enter)
      const press = t > 13.48 && t < 14.64 ? 1 : 0
      const a = 1 - prog(t, 14.75, 0.25)
      return { x, y, a: Math.min(a, prog(t, 13.0, 0.12)), press }
    }
    if (t >= 17.0 && t < 19.0) {
      const h = this.tofu.head()
      const enter = E.outCubic(prog(t, 17.0, 0.35))
      const rub = clamp01((t - 17.3) / 0.15) * (1 - clamp01((t - 18.35) / 0.15))
      const x = lerp(h.x + 220, h.x, enter) + Math.sin((t - 17.3) * 13) * 34 * rub
      const y = lerp(h.y + 160, h.y - 14, enter) + Math.cos((t - 17.3) * 26) * 5 * rub
      return { x, y, a: Math.min(prog(t, 17.0, 0.12), 1 - prog(t, 18.6, 0.25)), press: 0 }
    }
    if (t >= 21.4 && t < 22.6) {
      const u = E.outCubic(prog(t, 21.4, 0.45))
      const x = lerp(1640, 1060, u) + Math.sin(t * 9) * 26 * (1 - u)
      const y = lerp(760, 560, u) + Math.cos(t * 12) * 18 * (1 - u)
      return { x, y, a: Math.min(prog(t, 21.4, 0.1), 1 - prog(t, 22.3, 0.25)), press: 0 }
    }
    return null
  },
  step(t, dt) {
    T = t
    const all = this.cast
    // menu bar beat: a little extra swing
    if (this.once('swing', t >= 11.5)) { this.mochi.p.swingV += 3.2; this.ginger.p.swingV -= 2.6; cue(11.5, 'swing') }
    // windows beat: Tofu enjoys the ride
    if (this.once('ride', t >= 13.62)) this.tofu.act(Act.GIGGLE, 1.1)
    if (this.once('rideEnd', t >= 14.62)) { this.tofu.act(Act.CELEBRATE, 0.7); this.lily.act(Act.SURPRISED, 0.5) }
    // dock beat
    if (this.once('dock', t >= 15.2)) { this.cocoa.act(Act.YAWN, 1.0) }
    if (t > 15 && t < 17.2) this.zzz(t, this.sesame, 0.6)
    // rubs: Tofu falls in love
    for (const [k, at] of [['r1', 17.4], ['r2', 17.62], ['r3', 17.84], ['r4', 18.06]]) if (this.once(k, t >= at)) this.tofu.p.kick(-0.9)
    if (this.once('love', t >= 17.78)) { this.tofu.act(Act.LOVE, 1.9); this.hearts(this.tofu, 5); cue(t, 'love') }
    if (this.once('love2', t >= 18.2)) { this.hearts(this.tofu, 4); cue(t, 'love', { n: 1 }) }
    // night: everyone dozes off, nightcaps on
    if (this.once('night', t >= 19.35)) eng.night = true
    all.forEach((a, i) => { if (this.once('sl' + i, t >= 19.45 + i * 0.13)) a.act(Act.SLEEP, 30) })
    if (t > 19.5 && t < 21.7) for (const a of all) this.zzz(t, a, 0.75)
    // you're back
    if (this.once('wake', t >= 21.7)) {
      eng.night = false
      all.forEach((a, i) => { a.act(Act.SURPRISED, 0.3 + i * 0.03); a.p.then = (p) => p.setAct(Act.WAVE, 1.6); a.p.kick(-2) })
      for (const a of all) { const h = a.head(); this.fx.burst('spark', h.x, h.y - 30, 3, { speed: 140, s: 12, life: 0.6, color: [COL.sun, '#FFFFFF'] }) }
    }
    const gz = this.cursor(t)
    for (const a of all) {
      a.gaze = () => (gz && gz.a > 0.2 ? { x: gz.x, y: gz.y, reach: 900 } : null)
      a.step(t, dt)
    }
    this.dim = t < 19.2 ? 0 : t < 21.65 ? E.inOutCubic(prog(t, 19.25, 0.7)) : 1 - E.outCubic(prog(t, 21.65, 0.3))
    for (const L of this.caps) { L.layout(t); L.step(dt) }
    this.fx.step(dt)
  },
  once: S1.once,
  zzz(t, a, every) {
    const k = Math.floor((t + a.p.index * 0.37) / every)
    a._zk ??= k
    if (k !== a._zk) {
      a._zk = k
      const h = a.head()
      this.fx.spawn('z', h.x + a.size * 0.3, h.y - a.size * 0.25, { vx: 16, vy: -42, life: 1.5, s: a.size * 0.34, color: this.dim > 0.3 ? '#FFFFFF' : '#8A7FA0' })
    }
  },
  hearts(a, n) {
    const h = a.head()
    this.fx.burst('heart', h.x, h.y - a.size * 0.2, n, { speed: 120, s: a.size * 0.12, life: 1.2, color: [COL.pink, '#FF8FB1'] })
  },
  camera(t) {
    const over = () => [800, 560, 0.92]
    const menu = () => [1390, 165, 2.35]
    const win = () => [700, 470, 1.42]
    const dock = () => [800, 840, 2.05]
    const tofu = () => { const h = this.tofu.head(); return [h.x + 40, h.y + 40, 2.5] }
    const night = () => [800, 480, 1.2]
    const nightIn = () => [820, 470, 1.34]
    const hi = () => [1150, 300, 1.9]
    const keys = [[10.6, over], [11.12, over], [11.78, menu], [12.94, menu], [13.42, win], [14.95, win], [15.45, dock],
      [16.95, dock], [17.45, tofu], [18.95, tofu], [19.6, night], [21.62, nightIn], [22.22, hi], [30, hi]]
    let i = 0
    while (i < keys.length - 2 && t >= keys[i + 1][0]) i++
    const [t0, f0] = keys[i], [t1, f1] = keys[i + 1]
    const u = E.inOutCubic(clamp01((t - t0) / (t1 - t0)))
    const A = f0(), B = f1()
    return { x: lerp(A[0], B[0], u), y: lerp(A[1], B[1], u), z: Math.exp(lerp(Math.log(A[2]), Math.log(B[2]), u)) }
  },
  offset(t) { return H - H * whip(t, 10.64, 0.5) },
  draw(t) {
    const oy = this.offset(t)
    ctx.save(); ctx.translate(0, oy)
    bg(COL.bg)
    const cam = this.camera(t)
    const s = MAC.s0 * cam.z
    ctx.save()
    ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-cam.x, -cam.y)
    this.drawMac(t)
    ctx.restore()
    // the caption, in a little paper pill
    this.drawCaption(t)
    ctx.restore()
  },
  drawCaption(t) {
    const started = this.caps.filter((L) => t >= L.t0 - 0.06)
    if (!started.length) return
    const cur = started[started.length - 1]
    const prev = started.length > 1 ? started[started.length - 2] : null
    const k = spring(t - (cur.t0 - 0.06), 2.2, 0.6)
    const w = prev ? lerp(prev.width, cur.width, k) : cur.width * (0.5 + 0.5 * k)
    const vis = prog(t, this.caps[0].t0 - 0.1, 0.2) * (1 - prog(t, 22.9, 0.2))
    if (vis <= 0) return
    const pw = w + 84, ph = 108
    ctx.save(); ctx.globalAlpha = vis
    shadowed(28, 10, 'rgba(43,34,53,.16)', () => { ctx.fillStyle = '#FFFFFF'; roundRect(ctx, W / 2 - pw / 2, 118 - 76, pw, ph, ph / 2); ctx.fill() })
    ctx.restore()
    for (const L of this.caps) if (t >= L.t0 - 0.06 && t < L.t1 + 0.5) L.draw(ctx, t, { blurK: DPR, alpha: vis })
  },
  drawMac(t) {
    const { w, h } = MAC
    // body
    shadowed(60, 26, 'rgba(43,34,53,.22)', () => { ctx.fillStyle = '#1B1720'; roundRect(ctx, -28, -28, w + 56, h + 56, 58); ctx.fill() })
    ctx.fillStyle = '#CFCAD6'; roundRect(ctx, -190, h + 26, w + 380, 38, 18); ctx.fill()
    ctx.fillStyle = '#E4E0E9'; roundRect(ctx, -190, h + 24, w + 380, 22, 12); ctx.fill()
    ctx.fillStyle = '#B7B1BF'; roundRect(ctx, w / 2 - 130, h + 24, 260, 12, 6); ctx.fill()
    ctx.save()
    roundRect(ctx, 0, 0, w, h, 26); ctx.clip()
    // wallpaper
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#C7D9FF'); g.addColorStop(0.55, '#E7DBFF'); g.addColorStop(1, '#FFDDEB')
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
    for (const [x, y, r, c] of [[260, 860, 430, 'rgba(126,211,168,.45)'], [1380, 230, 360, 'rgba(185,164,255,.45)'], [1150, 980, 330, 'rgba(255,179,138,.4)'], [520, 260, 260, 'rgba(255,255,255,.35)']]) {
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    this.drawPhotos(t)
    this.drawNotes(t)
    this.drawDock(t)
    this.drawMenuBar(t)
    // night falls over the screen (the floofs stay bright, sleeping in it)
    if (this.dim > 0) {
      ctx.fillStyle = `rgba(22,16,44,${0.7 * this.dim})`; ctx.fillRect(0, 0, w, h)
      ctx.save(); ctx.globalAlpha = this.dim
      for (let i = 0; i < 26; i++) {
        const x = (i * 337) % w, y = 70 + ((i * 211) % 560), tw = 0.5 + 0.5 * Math.sin(t * 3 + i)
        ctx.fillStyle = `rgba(255,240,200,${0.35 + 0.6 * tw})`
        ctx.beginPath(); ctx.arc(x, y, 2.5 + tw * 2, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
      // the moon, a crescent
      ctx.save(); ctx.globalAlpha = this.dim
      ctx.shadowColor = 'rgba(255,231,163,.6)'; ctx.shadowBlur = 40 * DPR
      ctx.fillStyle = '#FFE7A3'; ctx.beginPath(); ctx.arc(1180, 190, 62, 0, Math.PI * 2); ctx.arc(1210, 168, 54, 0, Math.PI * 2, true); ctx.fill('evenodd')
      ctx.restore()
    }
    drawAll(C, eng, this.cast)
    this.fx.draw(ctx)
    const cu = this.cursor(t)
    if (cu) drawCursor(ctx, cu.x, cu.y, 1.5, cu.a, cu.press)
    ctx.restore()
    // the notch
    ctx.fillStyle = '#1B1720'; roundRect(ctx, w / 2 - 105, -30, 210, 66, 16); ctx.fill()
  },
  drawMenuBar() {
    const { w } = MAC
    ctx.fillStyle = 'rgba(255,255,255,.66)'; ctx.fillRect(0, 0, w, 46)
    ctx.fillStyle = COL.ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'
    ctx.font = font(23, 800, 'Nunito'); ctx.fillText('Floofs', 34, 24)
    ctx.font = font(23, 600, 'Nunito')
    let x = 128
    for (const s of ['File', 'Edit', 'View', 'Window', 'Help']) { ctx.fillText(s, x, 24); x += ctx.measureText(s).width + 30 }
    // wifi
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 3.4; ctx.lineCap = 'round'
    for (const r of [7, 13, 19]) { ctx.beginPath(); ctx.arc(1268, 33, r, -Math.PI * 0.75, -Math.PI * 0.25); ctx.stroke() }
    ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(1268, 32, 2.6, 0, Math.PI * 2); ctx.fill()
    // battery
    ctx.lineWidth = 2.6; roundRect(ctx, BATT.x - 24, 13, 44, 21, 6); ctx.stroke()
    ctx.fillRect(BATT.x + 22, 19, 3.5, 9)
    roundRect(ctx, BATT.x - 21, 16, 30, 15, 3.5); ctx.fill()
    // clock
    ctx.font = font(23, 700, 'Nunito'); ctx.textAlign = 'right'; ctx.fillText('Thu 9:41', 1572, 24)
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  },
  winFrame(x, y, w, h, title) {
    shadowed(34, 14, 'rgba(43,34,53,.22)', () => { ctx.fillStyle = '#FFFFFF'; roundRect(ctx, x, y, w, h, 20); ctx.fill() })
    ctx.save(); roundRect(ctx, x, y, w, h, 20); ctx.clip()
    ctx.fillStyle = '#F4F1F7'; ctx.fillRect(x, y, w, 52)
    ctx.fillStyle = '#E6E1EC'; ctx.fillRect(x, y + 51, w, 1.5)
    ;['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + 28 + i * 27, y + 26, 8.5, 0, Math.PI * 2); ctx.fill() })
    ctx.fillStyle = COL.soft; ctx.font = font(22, 700, 'Nunito'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(title, x + w / 2, y + 27)
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
    ctx.restore()
  },
  drawNotes(t) {
    const n = notesAt(t)
    this.winFrame(n.x, n.y, n.w, n.h, 'Notes')
    ctx.fillStyle = COL.ink; ctx.font = font(42, 600)
    ctx.fillText('Weekend', n.x + 38, n.y + 122)
    ctx.font = font(28, 600, 'Nunito')
    ;['Bake the lemon cake', 'Call Grandma', 'Plant the basil'].forEach((s, i) => {
      const y = n.y + 182 + i * 56
      ctx.strokeStyle = '#C9C1D3'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(n.x + 50, y - 9, 11, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = COL.ink; ctx.fillText(s, n.x + 76, y)
    })
    if (Math.sin(t * 7) > 0) { ctx.fillStyle = COL.pink; ctx.fillRect(n.x + 76, n.y + 182 + 3 * 56 - 28, 3, 32) }
  },
  drawPhotos() {
    const p = PHOTOS
    this.winFrame(p.x, p.y, p.w, p.h, 'Photos')
    ctx.save(); roundRect(ctx, p.x, p.y + 52, p.w, p.h - 52, 20); ctx.clip()
    const g = ctx.createLinearGradient(0, p.y + 52, 0, p.y + p.h); g.addColorStop(0, '#BFE3FF'); g.addColorStop(1, '#EAF7FF')
    ctx.fillStyle = g; ctx.fillRect(p.x, p.y + 52, p.w, p.h)
    ctx.fillStyle = COL.sun; ctx.beginPath(); ctx.arc(p.x + 400, p.y + 150, 42, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#9ED98A'; ctx.beginPath(); ctx.ellipse(p.x + 120, p.y + p.h + 40, 330, 170, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#7CC874'; ctx.beginPath(); ctx.ellipse(p.x + 460, p.y + p.h + 70, 300, 160, 0, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  },
  drawDock() {
    const icons = 8, pitch = 92, dw = icons * pitch + 28
    const x0 = DOCK.x - dw / 2
    ctx.fillStyle = 'rgba(255,255,255,.52)'; roundRect(ctx, x0, DOCK.y, dw, DOCK.h, 30); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke()
    const cols = [['#5AA9FF', '#2F7FF0'], ['#6EDC7E', '#2EBB52'], ['#FFB38A', '#FF7A45'], ['#FFE07A', '#FFC531'], ['#FF8FB1', '#F2467D'], ['#B9A4FF', '#7B5CFF'], ['#9AE3E0', '#2BB7B0'], null]
    cols.forEach((c, i) => {
      const x = x0 + 14 + i * pitch + 10, y = DOCK.y + 18, s = 72
      if (!c) { if (IMG.icon) ctx.drawImage(IMG.icon, x, y, s, s); return }
      const g = ctx.createLinearGradient(0, y, 0, y + s); g.addColorStop(0, c[0]); g.addColorStop(1, c[1])
      ctx.fillStyle = g; roundRect(ctx, x, y, s, s, 17); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round'
      const cx = x + s / 2, cy = y + s / 2
      switch (i) {
        case 0: roundRect(ctx, cx - 20, cy - 12, 40, 28, 6); ctx.fill(); roundRect(ctx, cx - 20, cy - 18, 18, 10, 4); ctx.fill(); break
        case 1: ctx.beginPath(); ctx.ellipse(cx, cy - 2, 22, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx - 14, cy + 8); ctx.lineTo(cx - 20, cy + 20); ctx.lineTo(cx - 4, cy + 12); ctx.fill(); break
        case 2: for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(cx + Math.cos(k) * 11, cy + Math.sin(k) * 11, 9, 9, 0, 0, Math.PI * 2); ctx.fill() } break
        case 3: for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(cx - 18, cy - 12 + k * 12); ctx.lineTo(cx + 18, cy - 12 + k * 12); ctx.stroke() } break
        case 4: ctx.beginPath(); ctx.arc(cx - 8, cy + 12, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(cx - 2, cy - 18, 5, 30); ctx.fillRect(cx - 2, cy - 18, 18, 6); break
        case 5: ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx, cy, 9, 20, 0, 0, Math.PI * 2); ctx.stroke(); break
        case 6: ctx.beginPath(); ctx.arc(cx, cy, 18, 0.3, Math.PI * 2 - 0.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 12, cy - 8); ctx.stroke(); break
      }
    })
  },
})

// ====================================================================== 5. a squad for every mood
const S5 = scene({
  a: 22.6, b: 27.25,
  init() {
    this.packs = []
    const ids = ['midnight', 'pond', 'dino', 'spooky', 'bears', 'cafe', 'blocks', 'bakery', 'foxden', 'arctic', 'catcafe', 'goodboys',
      'smoldogs', 'hoops', 'kickabout', 'heroes', 'pixelstars', 'garage', 'street', 'court', 'parkpals', 'bits', 'habesha', 'fancycats',
      'chillclub', 'pocketpets', 'bigfluffs', 'pixeltown']
    const lum = (c) => { const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255 }
    const all = ids.map((id) => Packs.byId(id)).filter((pk) => pk && lum(pk.color >>> 0) > 0.6)
    this.rows = [{ y: 112, v: 70 }, { y: 336, v: -92 }, { y: 742, v: 92 }, { y: 966, v: -70 }].map((r, ri) => {
      const cards = r.cards = []
      for (let i = 0; i < 8; i++) {
        const pk = all[(ri * 7 + i * 3) % all.length]
        const card = { pk, i, color: '#' + ((pk.color >>> 0) & 0xFFFFFF).toString(16).padStart(6, '0'), actors: [] }
        pk.members.slice(0, 4).forEach((m, k) => {
          const a = new Actor(m.id, 74, { dressed: false })
          a.p.facing = k < 2 ? 1 : -1
          a.sit(() => { const c = this.cardPos(r, card); return { x: c.x - 114 + k * 76, y: c.y + 80 } })
          card.actors.push(a)
        })
        cards.push(card)
      }
      return r
    })
    this.line = new Line([
      { text: 'A', t0: 23.15, color: COL.paper }, { text: 'squad', t0: 23.27, color: COL.paper }, { text: 'for', t0: 23.39, color: COL.paper },
      { text: 'every', t0: 23.51, color: COL.paper }, { text: 'mood.', t0: 23.66, color: COL.sun },
    ], { y: 580, size: 112 })
    this.line.measure(ctx)
    this.line.words.forEach((w, i) => cue(w.t0, 'tick', { n: i }))
    cue(22.62, 'wipe')
  },
  cardPos(r, card) {
    const pitch = 344, span = pitch * r.cards.length
    let x = card.i * pitch + r.v * (T - 22.6) + (r.v < 0 ? 140 : 0)
    x = ((x % span) + span) % span - pitch
    return { x: x + 160, y: r.y }
  },
  step(t, dt) {
    T = t
    this.line.layout(t); this.line.step(dt)
    for (const r of this.rows) for (const c of r.cards) for (const a of c.actors) a.step(t, dt)
    if (this.once('cheer', t >= 24.6)) for (const r of this.rows) for (const c of r.cards) c.actors.forEach((a, k) => { if ((c.i + k) % 3 === 0) a.act(Act.WAVE, 1.4) })
    if (this.once('cheer2', t >= 25.6)) for (const r of this.rows) for (const c of r.cards) c.actors.forEach((a, k) => { if ((c.i + k) % 4 === 1) a.act(Act.CELEBRATE, 1.0) })
  },
  once: S1.once,
  // the circle it opens through: from Mochi on the menu bar clock
  wipe(t) {
    const m = S3.mochi.head()
    const cam = S3.camera(t), s = MAC.s0 * cam.z
    return { x: W / 2 + (m.x - cam.x) * s, y: H / 2 + (m.y - cam.y) * s, r: 2400 * E.inCubic(prog(t, 22.62, 0.45)) }
  },
  offset(t) { return -W * whip(t, 26.74, 0.48) },
  draw(t) {
    ctx.save()
    if (t < 23.1) { const c = this.wipe(t); ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(0.1, c.r), 0, Math.PI * 2); ctx.clip() }
    ctx.translate(this.offset(t), 0)
    T = t
    bg(COL.plum)
    for (const r of this.rows) {
      for (const c of r.cards) {
        const p = this.cardPos(r, c)
        if (p.x < -200 || p.x > W + 200) continue
        ctx.save(); ctx.translate(p.x, p.y)
        const pop = spring(t - 22.75 - Math.abs(p.x - W / 2) / 3000, 2.6, 0.4)
        ctx.scale(pop, pop)
        ctx.fillStyle = c.color; roundRect(ctx, -158, -96, 316, 192, 34); ctx.fill()
        ctx.fillStyle = 'rgba(43,34,53,.07)'; roundRect(ctx, -158, 52, 316, 44, 22); ctx.fill()
        ctx.fillStyle = COL.ink; ctx.font = font(30); ctx.fillText(c.pk.name, -134, -50)
        ctx.restore()
        if (pop > 0.6) drawAll(C, eng, c.actors)
      }
    }
    // a soft band behind the line so it reads over the moving cards
    const g = ctx.createLinearGradient(0, 430, 0, 650)
    g.addColorStop(0, 'rgba(43,34,53,0)'); g.addColorStop(0.25, 'rgba(43,34,53,1)'); g.addColorStop(0.75, 'rgba(43,34,53,1)'); g.addColorStop(1, 'rgba(43,34,53,0)')
    ctx.fillStyle = g; ctx.fillRect(-W, 430, W * 3, 220)
    this.line.draw(ctx, t, { blurK: DPR })
    ctx.restore()
  },
})

// ====================================================================== 6. snacks, baths and cuddles
const S6 = scene({
  a: 26.7, b: 31.2,
  init() {
    this.fx = new Fx()
    this.line = new Line([
      { text: 'Snacks,', t0: 27.12, color: COL.orange }, { text: 'baths', t0: 28.32, color: COL.blue },
      { text: 'and', t0: 29.42 }, { text: 'cuddles.', t0: 29.52, color: COL.pink },
    ], { y: 184, size: 100 })
    this.line.measure(ctx); this.line.layout(0)
    this.line.words.forEach((w, i) => cue(w.t0, 'tick', { n: i }))
    const m = this.mochi = new Actor('midnight.mochi', 286).sit(() => ({ x: W / 2, y: 752 }))
    m.p.facing = 1
    this.btn = [
      { x: 740, label: 'Food', color: '#FFB38A', at: 27.2 },
      { x: 960, label: 'Bath', color: '#8EC5FF', at: 28.4 },
      { x: 1180, label: 'Love', color: '#FF9DB0', at: 29.5 },
    ]
    this.btn.forEach((b) => cue(b.at, 'click'))
    this.berry = null
  },
  cursor(t) {
    const pts = [[26.9, 1500, 1090], [27.18, 740, 930], [28.0, 740, 930], [28.38, 960, 930], [29.1, 960, 930], [29.48, 1180, 930], [30.1, 1180, 930], [30.5, 1520, 1100]]
    if (t < pts[0][0] || t > 30.5) return null
    let i = 0
    while (i < pts.length - 2 && t >= pts[i + 1][0]) i++
    const [t0, x0, y0] = pts[i], [t1, x1, y1] = pts[i + 1]
    const u = E.inOutCubic(clamp01((t - t0) / (t1 - t0)))
    const press = this.btn.some((b) => t > b.at && t < b.at + 0.14) ? 1 : 0
    return { x: lerp(x0, x1, u), y: lerp(y0, y1, u), press }
  },
  step(t, dt) {
    const m = this.mochi
    this.line.layout(t); this.line.step(dt)
    // food: a strawberry flies over and gets eaten
    if (this.once('toss', t >= 27.24)) { this.berry = { t0: t }; cue(t, 'toss') }
    if (this.once('eat', t >= 27.72)) { this.berry = null; m.act(Act.EAT, 1.25, Prop.STRAWBERRY); m.p.kick(2.5); cue(t, 'nom') }
    if (this.once('crumbs', t >= 28.1)) { const h = m.head(); this.fx.burst('crumb', h.x + 30, h.y + 40, 9, { speed: 220, g: 900, s: 12, life: 0.8, color: ['#E8455A', '#FF8FA3', '#5FBF6A'] }) }
    // bath: suds and bubbles
    if (this.once('bath', t >= 28.46)) { m.act(Act.BATH, 1.3); cue(t, 'bubbles') }
    if (t > 28.46 && t < 29.15 && Math.floor(t * 30) !== this._bk) {
      this._bk = Math.floor(t * 30)
      const h = m.head()
      for (let q = 0; q < 2; q++) this.fx.spawn('bubble', h.x + (Math.random() - 0.5) * 380, h.y + 60 + (Math.random() - 0.3) * 200, { vy: -140 - Math.random() * 140, vx: (Math.random() - 0.5) * 80, s: 18 + Math.random() * 30, life: 0.95 })
    }
    if (this.once('clean', t >= 29.3)) { const h = m.head(); this.fx.burst('spark', h.x, h.y - 40, 7, { speed: 260, s: 20, life: 0.7, color: ['#FFFFFF', COL.sun, COL.sky] }); cue(t, 'sparkle') }
    // cuddles
    if (this.once('love', t >= 29.56)) { m.act(Act.LOVE, 1.6); m.p.kick(-3); this.hearts(8); cue(t, 'love') }
    if (this.once('love2', t >= 29.95)) { this.hearts(5); cue(t, 'love', { n: 1 }) }
    if (this.once('love3', t >= 30.35)) { this.hearts(5); m.act(Act.CELEBRATE, 0.8) }
    const cu = this.cursor(t)
    m.gaze = () => this.berry ? this.berryPos(t) : cu ? { x: cu.x, y: cu.y, reach: 2000 } : null
    m.step(t, dt)
    this.fx.step(dt)
  },
  once: S1.once,
  hearts(n) { const h = this.mochi.head(); this.fx.burst('heart', h.x, h.y - 60, n, { speed: 300, s: 22, life: 1.3, color: [COL.pink, '#FF8FB1'] }) },
  berryPos(t) {
    const u = clamp01((t - this.berry.t0) / 0.48)
    const h = this.mochi.head()
    return { x: lerp(740, h.x + 40, u), y: lerp(920, h.y + 84, u) - Math.sin(u * Math.PI) * 360, rot: u * 7 }
  },
  offset(t) {
    if (t < 27.3) return { x: W - W * whip(t, 26.74, 0.48), y: 0 }
    return { x: 0, y: -H * whip(t, 30.72, 0.48) }
  },
  draw(t) {
    const o = this.offset(t)
    ctx.save(); ctx.translate(o.x, o.y)
    bg(COL.bg)
    this.line.draw(ctx, t, { blurK: DPR })
    // the stage, like the app's care screen
    const sx = 490, sy = 250, sw = 940, sh = 590
    shadowed(40, 16, 'rgba(43,34,53,.12)', () => { ctx.fillStyle = '#FFE9A6'; roundRect(ctx, sx, sy, sw, sh, 56); ctx.fill() })
    ctx.save(); roundRect(ctx, sx, sy, sw, sh, 56); ctx.clip()
    const g = ctx.createLinearGradient(0, sy, 0, sy + sh); g.addColorStop(0, '#FFF5D2'); g.addColorStop(1, '#FFE49A')
    ctx.fillStyle = g; ctx.fillRect(sx, sy, sw, sh)
    ctx.fillStyle = 'rgba(255,255,255,.6)'
    for (let y = sy + 30; y < sy + sh * 0.72; y += 38) for (let x = sx + 30 + ((y / 38) % 2) * 19; x < sx + sw; x += 38) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill() }
    ctx.fillStyle = '#FFD86E'; ctx.fillRect(sx, sy + sh * 0.74, sw, sh)
    ctx.fillStyle = 'rgba(255,248,222,.85)'; ctx.beginPath(); ctx.ellipse(W / 2, 756, 300, 46, 0, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    this.mochi.draw(C, eng)
    // buttons
    for (const b of this.btn) {
      const d = t - b.at
      const press = d > 0 && d < 0.6 ? 1 - spring(d, 3, 0.3) : 0
      const s = 1 - 0.14 * Math.max(0, press) + (d > 0 && d < 0.6 ? 0.04 * Math.sin(d * 20) * (1 - d / 0.6) : 0)
      const pop = spring(t - 26.95 - (b.x - 740) / 1500, 2.6, 0.42)
      ctx.save(); ctx.translate(b.x, 920); ctx.scale(s * pop * 1.08, s * pop * 1.08)
      shadowed(20, 8, 'rgba(43,34,53,.16)', () => { ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.fill() })
      ctx.strokeStyle = d > 0 && d < 1.1 ? COL.pink : '#FFFFFF'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.stroke()
      if (b.label === 'Food') drawProp(C, Prop.STRAWBERRY, 0, 0, 62)
      else if (b.label === 'Love') drawProp(C, Prop.HEART, 0, 0, 62)
      else for (const [x, y, r] of [[-12, 8, 17], [14, -6, 13], [10, 18, 9]]) {
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.strokeStyle = '#3F8AF0'; ctx.lineWidth = 3.5
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
      ctx.save(); ctx.globalAlpha = clamp01(pop)
      ctx.fillStyle = COL.ink; ctx.font = font(30, 800, 'Nunito'); ctx.textAlign = 'center'; ctx.fillText(b.label, b.x, 1040); ctx.textAlign = 'left'
      ctx.restore()
    }
    if (this.berry) { const b = this.berryPos(t); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); drawProp(C, Prop.STRAWBERRY, 0, 0, 70); ctx.restore() }
    this.fx.draw(ctx)
    const cu = this.cursor(t)
    if (cu) drawCursor(ctx, cu.x, cu.y, 1.9, 1, cu.press)
    ctx.restore()
  },
})

// ====================================================================== 7. the real app: their own little town
const S7 = scene({
  a: 30.7, b: 34.15,
  init() {
    this.line = new Line([
      { text: 'Their', t0: 31.1 }, { text: 'own', t0: 31.2 }, { text: 'little', t0: 31.3 }, { text: 'town.', t0: 31.42, color: COL.green },
    ], { y: 136, size: 96 })
    this.line.measure(ctx); this.line.layout(0)
    this.line.words.forEach((w, i) => cue(w.t0, 'tick', { n: i }))
    this.win = { cx: W / 2, cy: 668, w: 1000, h: 695 }
    const top = () => { const k = this.winK(T); return { y: this.win.cy - (this.win.h / 2 + 46) * k.s + k.dy, s: k.s } }
    this.cast = [['midnight.mochi', 0.17, 31.55], ['midnight.tofu', 0.5, 31.68], ['midnight.ginger', 0.83, 31.8]].map(([id, u, at], i) => {
      const a = new Actor(id, 84)
      const anchor = () => { const tp = top(); return { x: W / 2 + (u - 0.5) * this.win.w * tp.s, y: tp.y } }
      a.dropAt = at
      a.go = () => a.drop(at, anchor, { y0: -180, dur: 0.4, spin: (i - 1) * 0.6, land: (t) => cue(t, 'land', { size: 0.9, n: i }) })
      a.p.facing = i === 2 ? -1 : 1
      a.hide()
      return a
    })
    this.mochi = this.cast[0]
    cue(30.95, 'swoosh')
  },
  winK(t) {
    const d = t - 30.9
    return { s: 0.82 + 0.18 * spring(d, 1.8, 0.55), dy: (1 - spring(d, 1.8, 0.55)) * 260 }
  },
  step(t, dt) {
    T = t
    this.line.layout(t); this.line.step(dt)
    for (const a of this.cast) { if (a.state === 'hidden' && t >= a.dropAt) a.go(); a.step(t, dt) }
    if (this.once('wave', t >= 32.4)) this.cast.forEach((a, i) => a.act(i === 1 ? Act.CELEBRATE : Act.WAVE, 1.2))
    if (this.once('pose', t >= 33.3)) { this.mochi.act(Act.POSE, 2) }
  },
  once: S1.once,
  offset(t) { return H - H * whip(t, 30.72, 0.48) },
  shot(img, x, y, w, rot, a = 1) {
    const h = w * img.height / img.width
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot)
    shadowed(50, 20, 'rgba(43,34,53,.22)', () => { ctx.fillStyle = '#FFFFFF'; roundRect(ctx, -w / 2 - 8, -h / 2 - 44, w + 16, h + 52, 22); ctx.fill() })
    ;['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(-w / 2 + 18 + i * 22, -h / 2 - 22, 7, 0, Math.PI * 2); ctx.fill() })
    ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, 14); ctx.clip()
    ctx.drawImage(img, -w / 2, -h / 2, w, h)
    ctx.restore()
    ctx.restore()
  },
  draw(t) {
    ctx.save(); ctx.translate(0, this.offset(t))
    bg('#EFEAFB')
    const sl = E.outBack(prog(t, 31.0, 0.6), 1.2)
    if (IMG.packs) this.shot(IMG.packs, lerp(-500, 310, sl), 690, 620, -0.11)
    if (IMG.care) this.shot(IMG.care, lerp(W + 500, W - 310, sl), 690, 620, 0.11)
    // the town, slowly zooming in on the clock tower
    const k = this.winK(t)
    const { w, h } = this.win
    ctx.save(); ctx.translate(W / 2, this.win.cy + k.dy); ctx.scale(k.s, k.s)
    shadowed(60, 24, 'rgba(43,34,53,.28)', () => { ctx.fillStyle = '#FFFFFF'; roundRect(ctx, -w / 2 - 10, -h / 2 - 46, w + 20, h + 56, 26); ctx.fill() })
    ;['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(-w / 2 + 22 + i * 26, -h / 2 - 23, 8, 0, Math.PI * 2); ctx.fill() })
    if (IMG.town) {
      ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, 16); ctx.clip()
      const z = 1 + 0.1 * E.inOutSine(prog(t, 30.9, 3.3))
      const fx = 0.36, fy = 0.52
      ctx.translate((-w / 2) + w * fx, (-h / 2) + h * fy); ctx.scale(z, z); ctx.translate(-w * fx, -h * fy)
      ctx.drawImage(IMG.town, 0, 0, w, h)
      ctx.restore()
    }
    ctx.restore()
    this.line.draw(ctx, t, { blurK: DPR })
    drawAll(C, eng, this.cast.filter((a) => !(a === this.mochi && t >= 33.55)))
    ctx.restore()
  },
})

// ====================================================================== 8. Mochi comes right up to the camera, then: tiny roommates for your Mac
const S8 = scene({
  a: 33.55, b: DURATION + 1,
  init() {
    this.fx = new Fx()
    this.l1 = new Line([{ text: 'Tiny', t0: 34.3 }, { text: 'roommates', t0: 34.42 }], { y: 420, size: 156 })
    this.l2 = new Line([{ text: 'for', t0: 34.6 }, { text: 'your', t0: 34.7 }, { text: 'Mac.', t0: 34.84, hl: { t0: 34.98, color: COL.sun } }], { y: 610, size: 156 })
    for (const L of [this.l1, this.l2]) { L.measure(ctx); L.layout(0); L.words.forEach((w, i) => cue(w.t0, 'tick', { n: i })) }
    cue(34.98, 'marker')
    ctx.font = font(50); this.btnW = ctx.measureText('Download free for Mac').width + 110
    cue(35.55, 'pill')
    // Mochi: from the window top in the town shot, up to the camera, then down onto "Mac."
    const m = this.mochi = new Actor('midnight.mochi', 96)
    m.z = 5
    const src = S7.mochi
    this.from = { x: src.x, y: src.y }
    m.p.facing = 1
    m.sit(() => this.mochiPos(T))
    m.noSwing = true
    m.act(Act.POSE, 0.5)
    cue(33.6, 'riser')
    cue(34.06, 'blink')
    cue(34.62, 'land', { size: 1.0 })
    // words to stand on
    const on = (L, i, u) => () => L.top(i, u)
    this.sitters = [['midnight.tofu', this.l1, 0, 0.36, 34.9], ['pond.lily', this.l1, 1, 0.8, 35.05]].map(([id, L, i, u, at], k) => {
      const a = new Actor(id, 104)
      a.z = 4
      a.dropAt = at
      a.go = () => a.drop(at, on(L, i, u), { y0: -200, dur: 0.42, spin: (k ? 1 : -1) * 0.7, land: (t) => { L.hit(i, 1); cue(t, 'land', { size: 1, n: k }) } })
      a.hide()
      return a
    })
    // and the crowd piles up along the bottom
    const ids = ['midnight.ginger', 'dino.rex', 'spooky.boo', 'bears.cocoa', 'bakery.puff', 'cafe.taro', 'blocks.bolt', 'foxden.maple',
      'dino.pip', 'midnight.sesame', 'bears.bamboo', 'pond.sunny', 'spooky.jelly', 'dino.rosie', 'arctic.waddle', 'bears.honey',
      'cafe.matcha', 'dino.sol', 'bakery.momo', 'spooky.gloop', 'blocks.brick', 'pond.peachy', 'garage.beep', 'street.cottie']
    const n = ids.length
    this.pile = ids.map((id, i) => {
      const back = i % 2 === 0
      const a = new Actor(id, back ? 150 + rnd() * 30 : 132 + rnd() * 26)
      const x = -20 + (i + 0.5) / n * (W + 40) + (rnd() - 0.5) * 36
      const y = H + (back ? 18 : 60)
      a.z = back ? 0 : 1
      a.p.facing = x < W / 2 ? 1 : -1
      a.dropAt = 35.12 + ((i * 7) % n) * 0.03
      a.go = () => a.drop(a.dropAt, () => ({ x, y }), { y0: -220 - rnd() * 200, dur: 0.56, spin: (rnd() - 0.5) * 2.2, dx: (rnd() - 0.5) * 300, land: (t) => { a.p.kick(2); if (i % 3 === 0) cue(t, 'land', { size: 1.5, soft: 1, n: i }) } })
      a.gaze = (t) => t > 36 ? { x: W / 2 + Math.sin(t * 0.6 + i * 1.3) * 400, y: 520, reach: 3000 } : null
      a.hide()
      return a
    })
    cue(35.12, 'rain')
  },
  /** The grip under the right end of the "Mac." highlight. */
  grip() {
    const hl = this.l2.words[2], pad = 156 * 0.16
    return { x: hl.x + hl.w + pad - 46, y: this.l2.o.y - hl.asc * 0.4 + hl.asc * 0.4 + pad * 1.2 + hl.dip - 4 }
  },
  mochiPos(t) {
    // where Mochi's feet go, and how big: up to the camera, then down to hang off "Mac."
    const big = 5600
    if (t < 34.06) {
      const u = E.inCubic(prog(t, 33.55, 0.51))
      const size = lerp(84, big, u)
      return { x: lerp(this.from.x, W / 2, E.outCubic(prog(t, 33.55, 0.4))), y: lerp(this.from.y, 540 + 0.55 * size, u), size }
    }
    const u = E.outCubic(prog(t, 34.06, 0.56))
    const g = this.grip(), m = this.mochi
    const endY = g.y + hangLen(m.p, 104)
    return { x: lerp(W / 2, g.x, u), y: lerp(540 + 0.55 * big, endY, u), size: lerp(big, 104, u) }
  },
  step(t, dt) {
    T = t
    for (const L of [this.l1, this.l2]) { L.layout(t); L.step(dt) }
    const m = this.mochi
    if (m.state === 'sit') m.size = this.mochiPos(t).size
    if (this.once('blink', t >= 34.0)) { m.p.blink = 1; m.act(Act.IDLE, 0) }
    if (this.once('landM', t >= 34.62)) { m.size = 104; m.hang(() => this.grip()); m.p.swingV = 4; this.l2.hit(2, 0.8) }
    if (this.once('sparkles', t >= 35.0)) { const w = this.l2.words[2]; this.fx.burst('spark', w.x + w.w / 2, this.l2.o.y - w.asc / 2, 10, { speed: 360, s: 22, life: 0.8, color: [COL.sun, COL.pink, '#FFFFFF'] }); cue(t, 'sparkle') }
    if (this.once('wave', t >= 36.25)) m.act(Act.WAVE, 1.4)
    if (this.once('cheer', t >= 38.0)) { m.act(Act.CELEBRATE, 1.2); this.pile.forEach((a, i) => { if (i % 3 === 0) a.act(Act.DANCE, 3) }) }
    if (this.once('cheer2', t >= 39.6)) { this.sitters.forEach((a) => a.act(Act.WAVE, 1.3)); this.pile.forEach((a, i) => { if (i % 3 === 1) a.act(Act.WAVE, 1.4) }) }
    if (this.once('love', t >= 40.8)) { m.act(Act.LOVE, 1.4); const h = m.head(); this.fx.burst('heart', h.x, h.y - 30, 5, { speed: 150, s: 14, life: 1.2, color: [COL.pink, '#FF8FB1'] }) }
    m.gaze = (tt) => tt > 34.8 ? { x: 960, y: 560, reach: 3000 } : null
    for (const a of [...this.sitters, ...this.pile]) { if (a.state === 'hidden' && t >= a.dropAt) a.go(); a.step(t, dt) }
    m.step(t, dt)
    this.fx.step(dt)
  },
  once: S1.once,
  draw(t) {
    if (t < 34.06) { this.mochi.draw(C, eng); return }
    bg(COL.bg)
    this.l1.draw(ctx, t, { blurK: DPR }); this.l2.draw(ctx, t, { blurK: DPR })
    // the button and the address
    const bd = t - 35.5
    if (bd > 0) {
      const s = spring(bd, 2.4, 0.38)
      ctx.save(); ctx.translate(W / 2, 742); ctx.scale(s, s)
      shadowed(24, 10, 'rgba(208,47,99,.35)', () => { ctx.fillStyle = COL.pink; roundRect(ctx, -this.btnW / 2, -50, this.btnW, 100, 50); ctx.fill() })
      ctx.fillStyle = '#FFFFFF'; ctx.font = font(50); ctx.textAlign = 'center'; ctx.fillText('Download free for Mac', 0, 18)
      ctx.restore()
    }
    const ud = t - 35.72
    if (ud > 0) {
      ctx.save(); ctx.globalAlpha = E.outCubic(clamp01(ud / 0.4))
      ctx.fillStyle = COL.soft; ctx.font = font(38, 800, 'Nunito'); ctx.textAlign = 'center'
      ctx.fillText('floofs-world.miheretab.space', W / 2, 858 + (1 - E.outCubic(clamp01(ud / 0.5))) * 24)
      ctx.restore()
    }
    drawAll(C, eng, [...this.pile, ...this.sitters])
    this.mochi.draw(C, eng)
    this.fx.draw(ctx)
  },
})

// ====================================================================== the clock
let frame = -1
export function simTo(i) {
  while (frame < i) {
    frame++
    const t = frame / FPS
    clock.time = t; clock.raw = t; clock.dt = DT
    T = t
    for (const s of scenes) if (t >= s.a && t < s.b) { if (!s.inited) { s.inited = true; s.init(t) } s.step(t, DT) }
  }
}
export function render() {
  const t = frame / FPS
  clock.time = t
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
  ctx.filter = 'none'; ctx.globalAlpha = 1
  for (const s of scenes) if (t >= s.a && t < s.b) { T = t; s.draw(t) }
}
export function current() { return frame }
export async function ready() {
  const [icon, town, packs, care] = await Promise.all(['../assets/img/icon.svg', '../assets/img/mac/town.jpg', '../assets/img/mac/packs.jpg', '../assets/img/mac/care.jpg'].map(loadImage))
  Object.assign(IMG, { icon, town, packs, care })
}
export { cues }
