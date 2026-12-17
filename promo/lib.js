// The film's toolbox: time, easing, words that animate in, floofs that drop, hop, hang and nap, and the cue list
// the soundtrack is built from. Floofs are the app's own characters, drawn by the site's port of the renderer.
import {
  Canvas, Act, Mode, Perch, Prop, Fx, clock, makeEngine, makePet, pose, drawPet, life, lookFor, memberById,
  hangLen, bodyH, halfW, drawProp, renderer, Packs,
} from '../assets/js/world/core.js'

export { Canvas, Act, Mode, Perch, Prop, Fx, clock, makeEngine, hangLen, bodyH, halfW, drawProp, renderer, Packs }

export const W = 1920, H = 1080, FPS = 60, DT = 1 / FPS
export const BEAT = 0.5 // 120 bpm

export const COL = {
  bg: '#F6F3EE', paper: '#FBFAF7', card: '#FFFFFF', ink: '#2B2235', soft: '#6E6478', faint: '#BDB4C6',
  pink: '#F2467D', pinkDeep: '#D02F63', sun: '#FFD24D', sunDeep: '#FFC22E', mint: '#7ED3A8', sky: '#8EC5FF',
  lilac: '#B9A4FF', peach: '#FFB38A', night: '#231B33', plum: '#2B2235',
  blue: '#3F8AF0', green: '#22A06B', orange: '#FF7A2E', purple: '#7B5CFF',
}

// ------------------------------------------------------------------ easing
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v
export const lerp = (a, b, t) => a + (b - a) * t
export const prog = (t, a, d) => clamp01((t - a) / d)
export const E = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  inOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  inQuint: (t) => t ** 5,
  inOutQuint: (t) => t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2,
  outBack: (t, s = 1.70158) => { const c3 = s + 1, x = t - 1; return 1 + c3 * x * x * x + s * x * x },
  inBack: (t, s = 1.70158) => (s + 1) * t * t * t - s * t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inQuad: (t) => t * t,
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
}
/** A damped spring's step response from 0 to 1 (overshoots a little and settles, like the floofs do). */
export function spring(t, f = 2.6, z = 0.38) {
  if (t <= 0) return 0
  const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z)
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t))
}

// ------------------------------------------------------------------ cues for the soundtrack
export const cues = []
export function cue(t, type, o = {}) { cues.push(Object.assign({ t: Math.round(t * 1000) / 1000, type }, o)) }

// ------------------------------------------------------------------ text
export const font = (size, weight = 600, fam = 'Fredoka') => `${weight} ${size}px ${fam}, Nunito, sans-serif`

/**
 * A line of words, each animating on its own: in with a soft blur and a rise (or dropping in, or popping),
 * out with a blur or by falling off. Words dip like a trampoline when a floof lands on them.
 */
export class Line {
  constructor(words, o = {}) {
    this.o = Object.assign({ x: W / 2, y: 540, size: 100, weight: 600, family: 'Fredoka', align: 'center', gap: 0.26, color: COL.ink }, o)
    this.words = words.map((w) => Object.assign({ color: this.o.color, t0: 0, t1: Infinity, in: 'rise', out: 'blur', dip: 0, dipV: 0, x: 0, fx: null, k: 1 }, w))
    this.measured = false
  }
  measure(ctx) {
    ctx.font = font(this.o.size, this.o.weight, this.o.family)
    for (const w of this.words) {
      const m = ctx.measureText(w.text)
      w.w = m.width; w.asc = m.actualBoundingBoxAscent; w.desc = m.actualBoundingBoxDescent
    }
    this.space = this.o.size * this.o.gap
    this.measured = true
  }
  /** How much room a word takes in the line right now (0..1): words that swap in grow, words falling off shrink. */
  room(w, t) {
    let k = 1
    if (w.grow != null) k *= E.inOutCubic(prog(t, w.grow, 0.35))
    if (w.shrink != null) k *= 1 - E.inOutCubic(prog(t, w.shrink, 0.35))
    return k
  }
  layout(t) {
    let total = 0
    const ks = this.words.map((w) => this.room(w, t))
    this.words.forEach((w, i) => { total += (w.w + this.space) * ks[i] })
    total -= this.space
    let x = this.o.align === 'center' ? this.o.x - total / 2 : this.o.align === 'right' ? this.o.x - total : this.o.x
    this.words.forEach((w, i) => { w.x = w.fx ?? x; w.k = ks[i]; x += (w.w + this.space) * ks[i] })
    this.width = total
  }
  step(dt) {
    for (const w of this.words) {
      w.dipV += (-300 * w.dip - 15 * w.dipV) * dt
      w.dip += w.dipV * dt
    }
  }
  hit(i, v = 1) { this.words[i].dipV += 380 * v }
  /** Where to stand on word i (u = 0 left edge .. 1 right edge). */
  top(i, u = 0.5) {
    const w = this.words[i]
    return { x: w.x + w.w * u, y: this.o.y - w.asc * (w.capK ?? 1) + w.dip + (w.oy || 0) }
  }
  wordState(w, t) {
    const s = { dx: 0, dy: w.dip, rot: 0, sc: 1, a: 1, blur: 0 }
    const d = t - w.t0
    if (d < 0) { s.a = 0; return s }
    if (w.in === 'rise') {
      const k = clamp01(d / 0.5)
      s.a = E.outCubic(clamp01(d / 0.28)); s.blur = (1 - E.outCubic(k)) * 16
      s.dy += (1 - spring(d, 2.2, 0.55)) * this.o.size * 0.42
      s.sc = 0.94 + 0.06 * E.outCubic(k)
    } else if (w.in === 'drop') {
      // falls in from above and bounces once
      const k = clamp01(d / 0.32)
      s.dy += -(1 - E.inQuad(k)) * 700 + (k >= 1 ? -Math.exp(-(d - 0.32) * 9) * Math.abs(Math.sin((d - 0.32) * 14)) * 40 : 0)
      s.a = clamp01(d / 0.08)
      if (k >= 1) { const q = d - 0.32; s.sc = 1 + Math.exp(-q * 10) * 0.12 * Math.cos(q * 30) }
    } else if (w.in === 'pop') {
      s.sc = Math.max(0, spring(d, 2.6, 0.32)); s.a = clamp01(d / 0.1)
    }
    const o = t - w.t1
    if (o >= 0) {
      if (w.out === 'blur') {
        const k = clamp01(o / 0.32)
        s.a *= 1 - E.inCubic(k); s.blur += k * 18; s.dy -= E.inCubic(k) * this.o.size * 0.3
      } else if (w.out === 'fall') {
        s.dy += 260 * o + 2600 * o * o
        s.rot += (w.spin ?? 0.9) * o * o * 3 + (w.spin ?? 0.9) * o * 0.8
        s.dx += (w.drift ?? 60) * o
      } else if (w.out === 'up') {
        const k = clamp01(o / 0.4)
        s.dy -= E.inCubic(k) * 900; s.a *= 1 - clamp01((o - 0.25) / 0.15)
      }
    }
    return s
  }
  draw(ctx, t, o = {}) {
    if (!this.measured) this.measure(ctx)
    ctx.font = font(this.o.size, this.o.weight, this.o.family)
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
    for (const w of this.words) {
      const s = this.wordState(w, t)
      if (s.a <= 0.003) continue
      const cx = w.x + w.w / 2, cy = this.o.y - w.asc * 0.4
      ctx.save()
      ctx.globalAlpha = s.a * (o.alpha ?? 1)
      ctx.translate(cx + s.dx, cy + s.dy)
      ctx.rotate(s.rot)
      ctx.scale(s.sc, s.sc)
      if (w.hl && t >= w.hl.t0) {
        // a marker highlight behind the word, drawn left to right
        const k = E.outCubic(prog(t, w.hl.t0, 0.38))
        const pad = this.o.size * 0.16
        ctx.save(); ctx.rotate(-0.018)
        ctx.fillStyle = w.hl.color
        roundRect(ctx, -w.w / 2 - pad, -w.asc * 0.6 - pad * 0.9, (w.w + pad * 2) * k, w.asc + pad * 2.1, this.o.size * 0.2); ctx.fill()
        ctx.restore()
      }
      if (s.blur > 0.3) ctx.filter = `blur(${(s.blur * (o.blurK ?? 1)).toFixed(2)}px)`
      ctx.fillStyle = w.color
      ctx.fillText(w.text, -w.w / 2, w.asc * 0.4)
      ctx.filter = 'none'
      ctx.restore()
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
}

// ------------------------------------------------------------------ floofs
let PIDX = 0
const wrapAng = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/** One floof in the film: the app's Pet, moved by the script instead of by the phone. */
export class Actor {
  constructor(id, size, o = {}) {
    const m = memberById(id)
    if (!m) throw new Error('no member ' + id)
    const p = this.p = makePet(m, PIDX++, size)
    p.plain = !o.dressed; p._lk = null; lookFor(p)
    p.joy = 90
    this.id = id
    this.state = 'hidden'
    this.anchor = null
    this.gaze = null
    this.shadow = o.shadow ?? false
    this.z = o.z ?? 0
    this.lx = NaN; this.lvx = 0
    this.onLand = null
  }
  get x() { return this.p.x }
  get y() { return this.p.y }
  get size() { return this.p.size }
  set size(v) { this.p.size = this.p.targetSize = v }
  /** Approximate middle of the face. */
  head() { const p = this.p; return { x: p.x, y: p.stance === Perch.HANG ? p.y - p.size * 0.55 : p.y - bodyH(p) * 0.62 } }
  top() { const p = this.p; return { x: p.x, y: p.stance === Perch.HANG ? p.y - hangLen(p) : p.y - bodyH(p) * 1.02 } }

  sit(anchor) { this.state = 'sit'; this.anchor = anchor; const p = this.p; p.mode = Mode.PERCH; p.stance = p.perch = Perch.SIT; const a = anchor(); p.x = a.x; p.y = a.y; return this }
  nap(anchor) { this.sit(anchor); this.state = 'nap'; this.p.stance = this.p.perch = Perch.NAP; return this }
  hang(anchor) {
    this.state = 'hang'; this.anchor = anchor
    const p = this.p; p.mode = Mode.PERCH; p.stance = p.perch = Perch.HANG
    const g = anchor(); p.x = g.x; p.y = g.y + hangLen(p)
    return this
  }
  hide() { this.state = 'hidden'; this.p.mode = Mode.HIDDEN; return this }

  /** Fall in from above (tumbling a little) onto a spot that may be moving. */
  drop(t, anchor, o = {}) {
    const a = anchor()
    this.state = 'drop'; this.anchor = anchor
    this.d = { t0: t, x0: o.x0 ?? a.x + (o.dx ?? 0), y0: o.y0 ?? -160, dur: o.dur ?? 0.42, spin: o.spin ?? 0, then: o.then || 'sit', land: o.land }
    const p = this.p; p.mode = Mode.FALL; p.ang = 0; p.bounces = 0; p.x = this.d.x0; p.y = this.d.y0
    return this
  }
  /** Hop from where it is to a spot (with the app's own wind-up crouch and jump pose). */
  jump(t, anchor, o = {}) {
    const p = this.p
    this.state = 'jump'; this.anchor = anchor
    this.d = { t0: t, x0: p.x, y0: p.y, dur: o.dur ?? 0.5, h: o.h ?? 160, pre: o.pre ?? 0.12, then: o.then || 'sit', land: o.land, spin: o.spin ?? 0 }
    p.mode = Mode.JUMP; p.modeT = 0; p.jPre = this.d.pre; p.jDur = this.d.dur; p.leapGrab = this.d.then === 'hang'; p.spin = 0
    p.jy0 = p.y; p.jy1 = anchor().y
    return this
  }
  /** Thrown off: flies with gravity and tumbles, never lands (it leaves the shot). */
  fly(t, vx, vy, o = {}) {
    const p = this.p
    this.state = 'fly'; this.d = { t0: t, vx, vy, g: o.g ?? 2600, spin: o.spin ?? 6, pose: o.pose || 'fall' }
    p.mode = o.pose === 'jump' ? Mode.JUMP : Mode.FALL; p.modeT = 0.3; p.jPre = 0; p.jDur = 10; p.ang = 0
    return this
  }
  act(a, dur, prop = Prop.NONE) { this.p.setAct(a, dur, prop); return this }
  land(t) {
    const p = this.p
    p.mode = Mode.PERCH; p.modeT = 0
    const then = this.d.then
    if (then === 'hang') { this.state = 'hang'; p.stance = p.perch = Perch.HANG; p.swingV += (this.d.x0 < p.x ? 1 : -1) * 2.4 }
    else if (then === 'nap') { this.state = 'nap'; p.stance = p.perch = Perch.NAP }
    else { this.state = 'sit'; p.stance = p.perch = Perch.SIT }
    if (Math.abs(p.ang) > 0.05) { p.getUp = 1; p.getUpFrom = wrapAng(p.ang) }
    p.ang = 0; p.spin = 0
    p.squash = 0.28; p.squashV = 3.5
    this.lx = NaN
    if (this.d.land) this.d.land(t, this)
    if (this.onLand) this.onLand(t, this)
  }

  step(t, dt) {
    const p = this.p
    if (this.state === 'hidden') return
    life(p, dt, this.gaze ? this.gaze(t) : null)
    if (p.getUp > 0) p.getUp = Math.max(0, p.getUp - dt / 0.7)
    switch (this.state) {
      case 'sit': case 'nap': {
        const a = this.anchor(t)
        const vx = Number.isNaN(this.lx) ? 0 : (a.x - this.lx) / dt
        const acc = (vx - this.lvx) / dt
        this.lx = a.x; this.lvx = vx
        p.x = a.x; p.y = a.y
        if (this.noSwing) { p.swing = 0; p.swingV = 0; break }
        p.swingV += (-110 * p.swing - 7 * p.swingV + clamp(acc, -6000, 6000) * 0.011) * dt
        p.swing = clamp(p.swing + p.swingV * dt, -0.45, 0.45)
        break
      }
      case 'hang': {
        const g = this.anchor(t)
        const L = Math.max(hangLen(p), 8)
        const k = 22 * Math.sqrt(56 / L)
        const vx = Number.isNaN(this.lx) ? 0 : (g.x - this.lx) / dt
        const acc = (vx - this.lvx) / dt
        this.lx = g.x; this.lvx = vx
        const drive = 0.35 * Math.sin(t * 1.3 + p.index) - clamp(acc, -30000, 30000) * 0.0004
        p.swingV += (-k * Math.sin(p.swing) - 1.3 * p.swingV + drive) * dt
        p.swing = clamp(p.swing + p.swingV * dt, -1.2, 1.2)
        p.x = g.x; p.y = g.y + hangLen(p)
        const gh = p.gripHalf * p.size
        p.pawL.hold(g.x - gh, g.y); p.pawR.hold(g.x + gh, g.y)
        break
      }
      case 'drop': {
        const d = this.d, a = this.anchor(t)
        const u = clamp01((t - d.t0) / d.dur)
        p.x = lerp(d.x0, a.x, E.outQuad(u))
        p.y = lerp(d.y0, a.y, u * u)
        p.ang = d.spin * u
        if (u >= 1) this.land(t)
        break
      }
      case 'jump': {
        const d = this.d, a = this.anchor(t)
        const tt = t - d.t0
        if (tt < d.pre) { p.x = d.x0; p.y = d.y0; break }
        const u = clamp01((tt - d.pre) / d.dur)
        if (Math.abs(a.x - d.x0) > 6) p.facing = a.x > d.x0 ? 1 : -1
        const ty = d.then === 'hang' ? a.y + hangLen(p) : a.y
        p.x = lerp(d.x0, a.x, u)
        p.y = lerp(d.y0, ty, u) - d.h * 4 * u * (1 - u)
        p.spin = d.spin * 360 * E.inOutCubic(u)
        if (u >= 1) { if (d.then === 'hang') p.swing = 0; this.land(t) }
        break
      }
      case 'fly': {
        const d = this.d
        p.x += d.vx * dt; d.vy += d.g * dt; p.y += d.vy * dt
        p.ang += d.spin * dt
        if (d.pose === 'jump') { p.spin += d.spin * 40 * dt }
        break
      }
    }
  }
  draw(c, eng) {
    if (this.state === 'hidden') return
    pose(this.p, eng)
    drawPet(c, this.p, eng, { shadow: this.shadow })
  }
}

/** Draw a group of actors back to front. */
export function drawAll(c, eng, actors) {
  const list = actors.slice().sort((a, b) => a.z - b.z)
  for (const a of list) a.draw(c, eng)
}

// ------------------------------------------------------------------ a macOS pointer
const ARROW = new Path2D('M0 0 L0 23.5 L5.6 18.2 L9.4 27.2 L13.4 25.5 L9.7 16.7 L17.3 16.7 Z')
export function drawCursor(ctx, x, y, s = 1.6, a = 1, press = 0) {
  if (a <= 0) return
  ctx.save()
  ctx.globalAlpha = a
  ctx.translate(x, y); ctx.scale(s * (1 - press * 0.12), s * (1 - press * 0.12))
  ctx.shadowColor = 'rgba(30,20,40,.28)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s
  ctx.lineJoin = 'round'; ctx.lineWidth = 2.6
  ctx.strokeStyle = '#FFFFFF'; ctx.stroke(ARROW)
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = '#111111'; ctx.fill(ARROW)
  ctx.restore()
}

// ------------------------------------------------------------------ images
export function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('image ' + src)); im.src = src })
}
