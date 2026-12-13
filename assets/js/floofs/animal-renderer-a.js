// Port of app/thematic/character/AnimalRenderer.kt, PART A: lines 1–1033 (top of the class through buildWalk).
// See tools/PORTING.md. Keep in sync line by line. The gifts part (animal-renderer-gifts.js) and part B
// (animal-renderer-b.js) are mixed into the same object, so every field and helper (also those from the
// other parts) is reached through `this`.
import {
  Paint, Path, RectF, Matrix, Bitmap, PathMeasure, BitmapShader, Shader, PorterDuff, PorterDuffColorFilter, clamp, ktInt,
} from './android.js'
import { ArtStyle, Eyes, Mouth, Prop, Wear, Pose, Colors } from './look.js'
import { Kind, Coat, Fur, Tail, Gift } from './breeds.js'
import { PropPainter } from './props.js'

/**
 * Real animals (cats, dogs, capybaras...) drawn like a cut-out puppet: each body part is a shape in
 * its own frame, put in place every frame by a little skeleton. Edges get fur tufts, fills get a
 * hand-drawn grain, and markings (stripes, patches, points, masks) are painted inside the shapes.
 *
 * Same frame as [CharacterRenderer]: units, feet at (0, 0), up is negative y, [Pose] drives it.
 * Natural little motions (breathing, ear flicks, slow blinks, the tail tip) live here, so every
 * screen that shows an animal gets them for free.
 */

// ------------------------------------------------------------------ private classes

export class Piece {
  constructor() {
    this.path = null
    this.color = 0
    this.tag = 0
    this.ink = true
    this.grain = true
    this.hide = null   // the part of this piece that is behind something
    this.edge = null   // the smooth shape under the fur: the sticker's die-cut follows this
    this.pad = 0       // how far the fur reaches past it
  }
}

// System.identityHashCode(pose): a stable small number per object
const idCodes = new WeakMap()
let nextIdCode = 0x2F1D3A7
function identityHashCode(o) {
  let v = idCodes.get(o)
  if (v === undefined) { nextIdCode = (Math.imul(nextIdCode, 1103515245) + 12345) | 0; v = (nextIdCode >>> 1); idCodes.set(o, v) }
  return v
}

// ------------------------------------------------------------------ natural motion
export class Motion {
  constructor() {
    this.last = NaN
    this.rng = 1
    this.earL = 0; this.earR = 0
    this.flickL = 0; this.flickR = 0
    this.nextL = 3; this.nextR = 5.5
    this.tip = 0; this.tipV = 0; this.nextTip = 2.5
    this.slow = 0; this.nextSlow = 8
    this.headX = 0; this.headY = 0; this.headVX = 0; this.headVY = 0
    this.prevTilt = 0; this.prevLift = 0
    this.whisker = 0; this.nextWhisker = 4
    // little things animals do when nothing else is going on
    this.act = 0; this.actT = 0; this.actDur = 0; this.nextAct = 5; this.actSide = 1
  }
  rand() { this.rng = (Math.imul(this.rng, 1103515245) + 12345) | 0; return ((this.rng >>> 8) & 0xFFFF) / 65535 }
}

// ------------------------------------------------------------------ companion object
let grainBmp = null
/** Crayon tooth: sparse little flecks, tiled. Made once, shared by every animal. */
function grainBitmap() {
  if (grainBmp != null) return grainBmp
  const n = 96
  const b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888)
  const px = new Array(n * n).fill(0)
  let s = 1234567
  const r = () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return (s >>> 8) & 0xFFFF }
  for (let i = 0; i < 900; i++) {
    const x = r() % n; const y = r() % n
    const len = 1 + r() % 3
    const a = 40 + r() % 120
    for (let k = 0; k < len; k++) {
      const xx = (x + k) % n; const yy = (y + (k === 2 ? 1 : 0)) % n
      px[yy * n + xx] = (a << 24) | 0xFFFFFF
    }
  }
  b.setPixels(px, 0, n, 0, 0, n, n)
  grainBmp = b
  return b
}

export const T_BODY = 1
export const T_HEAD = 2
export const T_LEG = 3
export const T_TAIL = 4
export const T_EAR = 5
export const T_FOOT = 6
export const T_INNER = 7
export const T_MUZZLE = 8
export const T_BIB = 9
export const T_WEAR = 30
export const T_BELL = 31
export const T_WING = 40      // 40..43
export const T_CLOUD = 44
export const T_BOLT = 45
export const T_FLOWER = 46

export const GROOM = 1
export const TILT = 2
export const YAWN = 3
export const NOSE = 4
export const PANT = 5

export const SIT = 0
export const LOAF = 1
export const HANG = 2
export const DANGLE = 3
export const WALK = 4

/** Draws a hat on an animal's head: canvas in body space, head-top centre, head width, rotation. */
// fun interface HatPainter { fun paint(c, cx, top, width, rot) }: new HatPainter((c, cx, top, width, rot) => ...)
export class HatPainter {
  constructor(paint) { this.paint = paint }
}

export const companion = {
  T_BODY, T_HEAD, T_LEG, T_TAIL, T_EAR, T_FOOT, T_INNER, T_MUZZLE, T_BIB, T_WEAR, T_BELL,
  T_WING, T_CLOUD, T_BOLT, T_FLOWER,
  GROOM, TILT, YAWN, NOSE, PANT,
  SIT, LOAF, HANG, DANGLE, WALK,
  HatPainter,
}

// Class fields declared in lines 1–1033, in declaration order.
export function fields(self) {
  // ------------------------------------------------------------------ paints & pools
  self.fill = (() => { const p = new Paint(Paint.ANTI_ALIAS_FLAG); p.style = Paint.Style.FILL; return p })()
  self.line = (() => {
    const p = new Paint(Paint.ANTI_ALIAS_FLAG)
    p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; p.strokeJoin = Paint.Join.ROUND
    return p
  })()
  self.grainPaint = new Paint(Paint.ANTI_ALIAS_FLAG)
  self.pm = new PathMeasure()
  self.pt = new Array(2).fill(0)
  self.tn = new Array(2).fill(0)
  self.mx = new Matrix()
  self.rect = new RectF()

  self.pool = []
  self.poolIdx = 0

  self.pieces = []
  self.piecePool = []
  self.pieceIdx = 0
  self.tailOk = false

  // fur outlines made this frame, and the smooth shapes they grew from
  self.furOut = new Array(48).fill(null)
  self.furIn = new Array(48).fill(null)
  self.furA = new Array(48).fill(0)
  self.furN = 0

  // IdentityHashMap<Pose, Motion>
  self.motions = new Map()

  self.scratch = new Pose()
  self.groomK = 0
  self.tiltK = 0
  self.noseK = 0

  self.tints = new Map()
  let gs = null
  Object.defineProperty(self, 'grainShader', {
    get: () => gs ?? (gs = new BitmapShader(grainBitmap(), Shader.TileMode.REPEAT, Shader.TileMode.REPEAT)),
    enumerable: false,
  })

  self.fxs = new Array(400).fill(0)
  self.fys = new Array(400).fill(0)
  self.fnx = new Array(400).fill(0)
  self.fny = new Array(400).fill(0)

  self.txs = new Array(16).fill(0)
  self.tys = new Array(16).fill(0)

  self.hats = null // HatPainter?
  self.hatPt = new Array(2).fill(0)

  // ------------------------------------------------------------------ drawing
  self.ow = 0.022
  self.style = ArtStyle.STICKER
  self.pixel = false
  self.grainOn = true
  self.unitPx = 100

  // ------------------------------------------------------------------ the skeleton
  // filled by build() for decorate()
  self.hx = 0; self.hy = 0; self.hRot = 0; self.hScale = 1
  self.hw = 0.25; self.hh = 0.19
  self.bodyPath = null
  self.headPath = null
  self.chestY = -0.34
  self.haunchW = 0.3
  self.torsoTop = -0.5
  self.legTop = new Array(4).fill(0); self.legTopY = new Array(4).fill(0)
  self.pawX = new Array(4).fill(0); self.pawY = new Array(4).fill(0)
  self.pawUp = new Array(4).fill(false)

  self.hanging = false
}

export const methods = {

  path() {
    if (this.poolIdx >= this.pool.length) this.pool.push(new Path())
    const it = this.pool[this.poolIdx++]
    it.reset()
    return it
  },

  add(p, color, tag = 0, ink = true, grain = true, hide = null) {
    if (this.pieceIdx >= this.piecePool.length) this.piecePool.push(new Piece())
    const pc = this.piecePool[this.pieceIdx++]
    pc.path = p; pc.color = color; pc.tag = tag; pc.ink = ink; pc.grain = grain; pc.hide = hide
    pc.edge = null; pc.pad = 0
    for (let i = 0; i < this.furN; i++) if (this.furOut[i] === p) { pc.edge = this.furIn[i]; pc.pad = this.furA[i]; break }
    this.pieces.push(pc)
    if (tag === T_TAIL) this.tailOk = true
  },

  grew(out, src, amp) {
    if (out === src || this.furN >= this.furOut.length) return
    this.furOut[this.furN] = out; this.furIn[this.furN] = src; this.furA[this.furN] = amp; this.furN++
  },

  /** For pictures and tests: freeze an idle moment ([act] is GROOM..PANT, [at] 0..1 through it). */
  rehearse(pose, b, act, at) {
    const m = new Motion(); m.rng = b.seed
    m.act = act
    m.actDur = 2
    m.actT = at * 2
    m.actSide = 1
    this.motions.set(pose, m)
  },

  pickIdle(b, m) {
    const r = m.rand()
    switch (b.kind) {
      case Kind.CAT: return r < 0.5 ? GROOM : r < 0.75 ? YAWN : TILT
      case Kind.DOG: return r < 0.4 ? TILT : r < 0.8 ? PANT : YAWN
      case Kind.RED_PANDA: case Kind.OTTER: return r < 0.4 ? GROOM : r < 0.7 ? TILT : YAWN
      case Kind.HAMSTER: case Kind.BUNNY: return r < 0.6 ? NOSE : r < 0.8 ? TILT : YAWN
      case Kind.CAPYBARA: return r < 0.5 ? NOSE : YAWN
    }
  },

  motion(pose, breed, time) {
    let m = this.motions.get(pose)
    if (m == null) {
      if (this.motions.size > 48) this.motions.clear()
      m = new Motion(); m.rng = (Math.imul(breed.seed, 7919) + identityHashCode(pose)) | 0
      this.motions.set(pose, m)
    }
    const dt = Number.isNaN(m.last) ? 0 : clamp(time - m.last, 0, 0.1)
    m.last = time
    if (dt <= 0) return m
    // one ear flicks now and then, on its own (cats and dogs do this all day)
    m.nextL -= dt; m.nextR -= dt
    if (m.nextL <= 0) { m.flickL = 0.32; m.nextL = 3.5 + m.rand() * 7 }
    if (m.nextR <= 0) { m.flickR = 0.32; m.nextR = 4 + m.rand() * 8 }
    m.flickL = Math.max(0, m.flickL - dt); m.flickR = Math.max(0, m.flickR - dt)
    // the tail tip has a mind of its own
    m.nextTip -= dt
    if (m.nextTip <= 0) { m.tipV += (m.rand() < 0.5 ? -1 : 1) * (3 + 4 * m.rand()); m.nextTip = 1.5 + m.rand() * 4 }
    m.tipV += (-26 * m.tip - 4.5 * m.tipV) * dt
    m.tip = clamp(m.tip + m.tipV * dt, -1.2, 1.2)
    // a slow blink: the cat way of saying "I trust you"
    m.nextSlow -= dt
    if (m.nextSlow <= 0) { m.slow = 1.6; m.nextSlow = 9 + m.rand() * 12 }
    m.slow = Math.max(0, m.slow - dt)
    m.nextWhisker -= dt
    if (m.nextWhisker <= 0) { m.whisker = 0.25; m.nextWhisker = 3 + m.rand() * 6 }
    m.whisker = Math.max(0, m.whisker - dt)
    if (m.act === 0) {
      m.nextAct -= dt
      if (m.nextAct <= 0) {
        m.act = this.pickIdle(breed, m)
        m.actT = 0
        switch (m.act) { case GROOM: m.actDur = 3.4; break; case TILT: m.actDur = 2.2; break; case YAWN: m.actDur = 2.4; break; case NOSE: m.actDur = 1.6; break; case PANT: m.actDur = 4; break; default: m.actDur = 2 }
        m.actSide = m.rand() < 0.5 ? -1 : 1
      }
    } else {
      m.actT += dt
      if (m.actT >= m.actDur) { m.act = 0; m.nextAct = 6 + m.rand() * 10 }
    }
    // the head lags a beat behind the body (follow-through)
    const dTilt = pose.tilt - m.prevTilt; const dLift = pose.lift - m.prevLift
    m.prevTilt = pose.tilt; m.prevLift = pose.lift
    m.headVX += (-dTilt * 0.004) / Math.max(dt, 0.008) * 0.02
    m.headVY += (dLift * 0.6) / Math.max(dt, 0.008) * 0.02
    m.headVX += (-140 * m.headX - 13 * m.headVX) * dt
    m.headVY += (-140 * m.headY - 13 * m.headVY) * dt
    m.headX = clamp(m.headX + m.headVX * dt, -0.04, 0.04)
    m.headY = clamp(m.headY + m.headVY * dt, -0.04, 0.04)
    return m
  },

  /** Nothing else going on: let them groom, tilt their head, yawn, wiggle a nose or pant. */
  idle(p, b, mo) {
    this.groomK = 0; this.tiltK = 0; this.noseK = 0
    const calm = !p.gripL && !p.gripR && p.dangle < 0.05 && p.walkAmt < 0.3 && !p.legsHidden && p.prop === Prop.NONE &&
      !p.holding && (p.armL >= -10 && p.armL <= 40) && (p.armR >= -10 && p.armR <= 40) && p.eyes === Eyes.OPEN && Math.abs(p.tilt) < 20 &&
      p.lift < 0.01 && p.alpha > 0.9
    if (!calm) {
      if (mo.act !== 0) { mo.act = 0; mo.nextAct = Math.max(mo.nextAct, 4) }
      return p
    }
    if (mo.act === 0) return p
    const t = mo.actT
    const k = clamp(Math.min(1, t / 0.4) * Math.min(1, (mo.actDur - t) / 0.4), 0, 1)
    const ease = k * k * (3 - 2 * k)
    const q = this.scratch
    q.copyFrom(p)
    switch (mo.act) {
      case GROOM:
        this.groomK = ease
        this.tiltK = 0.35 * ease
        if (ease > 0.6) { q.eyes = Eyes.CLOSED; q.mouth = Mouth.TONGUE }
        break
      case TILT: this.tiltK = ease * mo.actSide; q.earWiggle = 0; q.lookY = 0.2 * ease; break
      case YAWN:
        if (ease > 0.3) q.mouth = Mouth.YAWN
        if (ease > 0.55) q.eyes = Eyes.CLOSED
        q.squash -= 0.06 * ease
        q.lookY -= 0.6 * ease
        break
      case NOSE: this.noseK = ease; if (b.kind === Kind.CAPYBARA && ease > 0.3) q.mouth = Mouth.NOM; break
      case PANT: if (ease > 0.25) q.mouth = Mouth.BIG; break
    }
    return q
  },

  tint(c) {
    let f = this.tints.get(c)
    if (f === undefined) { if (this.tints.size > 64) this.tints.clear(); f = new PorterDuffColorFilter(c, PorterDuff.Mode.SRC_IN); this.tints.set(c, f) }
    return f
  },

  // ------------------------------------------------------------------ geometry helpers
  /** A pseudo-random number in [0, 1) that never changes for the same inputs (stable fur). */
  h(seed, i) {
    let x = (Math.imul(seed, 374761393) + Math.imul(i, 668265263)) | 0
    x = Math.imul(x ^ (x >>> 13), 1274126177)
    x = x ^ (x >>> 16)
    return (x & 0xFFFFFF) / 16777216
  },

  /** Where fur sticks out more (cheeks, chest, tail) and where it lies flat. */
  // fun interface Mask { fun at(x, y, nx, ny): Float } -> a plain function (x, y, nx, ny) => Float

  /**
   * Fur: follow a smooth outline and pull out little pointed flicks along the outward normal,
   * swept down the way fur lies. Flicks come in small clumps where the [mask] says fur sticks out
   * (cheeks, chest, tail) and the outline stays clean elsewhere. Same seed, same fur, every frame.
   */
  furry(src, amp, step, seed, mask = null, sweep = 0.35, lock = 0.45) {
    if (amp < 0.002) return src
    const pm = this.pm, pt = this.pt, tn = this.tn
    const fxs = this.fxs, fys = this.fys, fnx = this.fnx, fny = this.fny
    pm.setPath(src, true)
    const len = pm.length
    if (len <= 0) return src
    // tufts closer than a few pixels apart can't be seen, only paid for
    const n = clamp(ktInt(len / Math.max(step, 3.2 / this.unitPx)), 12, fxs.length - 1)
    let area = 0
    for (let i = 0; i < n; i++) {
      pm.getPosTan(len * i / n, pt, tn)
      fxs[i] = pt[0]; fys[i] = pt[1]; fnx[i] = tn[1]; fny[i] = -tn[0]
    }
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; area += fxs[i] * fys[k] - fxs[k] * fys[i] }
    // y points down, so a positive shoelace area runs clockwise on screen: (ty, -tx) points out
    const sgn = area >= 0 ? 1 : -1
    const out = this.path()
    out.moveTo((fxs[0] + fxs[1]) / 2, (fys[0] + fys[1]) / 2)
    for (let q = 1; q <= n; q++) {
      const i = q % n
      const k = (q + 1) % n
      const mx0 = (fxs[i] + fxs[k]) / 2; const my0 = (fys[i] + fys[k]) / 2
      const nx = fnx[i] * sgn; const ny = fny[i] * sgn
      const m = mask != null ? mask(fxs[i], fys[i], nx, ny) : 1
      // clumps: a slow noise decides where tufts grow, a fast one how long each is
      const clump = 0.5 + 0.5 * Math.sin(i * 0.9 + seed * 1.7) * Math.sin(i * 0.37 + seed)
      const r = this.h(seed, i)
      let tl = amp * m * (0.25 + 0.75 * clump) * (0.5 + 0.8 * r)
      // broad locks need gaps between them or they line up like saw teeth
      if (lock > 0.6 && this.h(seed + 11, i) < 0.32) tl *= 0.15
      if (tl < 0.006) {
        out.quadTo(fxs[i], fys[i], mx0, my0)
      } else {
        // a flick: out to a point, swept a little downwards and to one side, then back
        const side = (this.h(seed + 3, i) - 0.5) * 0.6
        const tx = fxs[i] + nx * tl + (-ny) * tl * side
        const ty = fys[i] + ny * tl + nx * tl * side + sweep * tl * 0.6
        const pv = (i + n - 1) % n
        const pmx = (fxs[pv] + fxs[i]) / 2; const pmy = (fys[pv] + fys[i]) / 2
        // base of the flick: a little before and after this sample point
        const ax = fxs[i] + (pmx - fxs[i]) * lock; const ay = fys[i] + (pmy - fys[i]) * lock
        const bx = fxs[i] + (mx0 - fxs[i]) * lock; const by = fys[i] + (my0 - fys[i]) * lock
        out.lineTo(ax, ay)
        out.quadTo(ax + nx * tl * 0.55, ay + ny * tl * 0.55, tx, ty)
        out.quadTo(bx + nx * tl * 0.25, by + ny * tl * 0.25, bx, by)
        out.lineTo(mx0, my0)
      }
    }
    out.close()
    this.grew(out, src, amp * 1.3)
    return out
  },

  /** A tapered tube through points (legs, tails), round at both ends. */
  tube(xs, ys, n, w0, w1, out, tipRound = true) {
    // left side forward, right side back
    const lx = new Array(n).fill(0); const ly = new Array(n).fill(0); const rx = new Array(n).fill(0); const ry = new Array(n).fill(0)
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1); const i1 = Math.min(n - 1, i + 1)
      let dx = xs[i1] - xs[i0]; let dy = ys[i1] - ys[i0]
      const l = Math.max(Math.sqrt(dx * dx + dy * dy), 1e-5)
      dx /= l; dy /= l
      const t = i / (n - 1)
      const w = (w0 + (w1 - w0) * t) / 2
      lx[i] = xs[i] - dy * w; ly[i] = ys[i] + dx * w
      rx[i] = xs[i] + dy * w; ry[i] = ys[i] - dx * w
    }
    out.moveTo(lx[0], ly[0])
    for (let i = 1; i < n; i++) {
      const cx = (lx[i - 1] + lx[i]) / 2; const cy = (ly[i - 1] + ly[i]) / 2
      out.quadTo(lx[i - 1], ly[i - 1], cx, cy)
    }
    out.lineTo(lx[n - 1], ly[n - 1])
    // round tip
    const w1h = w1 / 2
    if (tipRound) {
      let dx = xs[n - 1] - xs[n - 2]; let dy = ys[n - 1] - ys[n - 2]
      const l = Math.max(Math.sqrt(dx * dx + dy * dy), 1e-5); dx /= l; dy /= l
      out.cubicTo(lx[n - 1] + dx * w1h * 1.3, ly[n - 1] + dy * w1h * 1.3, rx[n - 1] + dx * w1h * 1.3, ry[n - 1] + dy * w1h * 1.3, rx[n - 1], ry[n - 1])
    } else out.lineTo(rx[n - 1], ry[n - 1])
    for (let i = n - 2; i >= 0; i--) {
      const cx = (rx[i + 1] + rx[i]) / 2; const cy = (ry[i + 1] + ry[i]) / 2
      out.quadTo(rx[i + 1], ry[i + 1], cx, cy)
    }
    out.lineTo(rx[0], ry[0])
    // round base
    let dx = xs[1] - xs[0]; let dy = ys[1] - ys[0]
    const l = Math.max(Math.sqrt(dx * dx + dy * dy), 1e-5); dx /= l; dy /= l
    const w0h = w0 / 2
    out.cubicTo(rx[0] - dx * w0h * 1.3, ry[0] - dy * w0h * 1.3, lx[0] - dx * w0h * 1.3, ly[0] - dy * w0h * 1.3, lx[0], ly[0])
    out.close()
  },

  /** A leg from (x0,y0) to the paw at (x1,y1): a soft tapered tube. */
  leg(x0, y0, x1, y1, w0, w1, bend = 0) {
    const p = this.path()
    const n = 5
    const dx = x1 - x0; const dy = y1 - y0
    const l = Math.max(Math.sqrt(dx * dx + dy * dy), 1e-4)
    const nx = -dy / l; const ny = dx / l
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const b = Math.sin(t * Math.PI) * bend
      this.txs[i] = x0 + dx * t + nx * b; this.tys[i] = y0 + dy * t + ny * b
    }
    this.tube(this.txs, this.tys, n, w0, w1, p)
    return p
  },

  oval(cx, cy, rx, ry) {
    const p = this.path(); this.rect.set(cx - rx, cy - ry, cx + rx, cy + ry); p.addOval(this.rect, Path.Direction.CW); return p
  },

  // ------------------------------------------------------------------ public measures
  /** Height of the sitting body to the top of the head (not the ears). */
  bodyHeight(b) {
    switch (b.kind) {
      case Kind.HAMSTER: return 0.7
      case Kind.CAPYBARA: return 0.82
      default: return 0.84
    }
  },

  // ------------------------------------------------------------------ drawing
  draw(c, look, b, pose, x, y, size, time, pixel) {
    this.poolIdx = 0; this.pieceIdx = 0; this.pieces.length = 0; this.furN = 0; this.wingN = 0; this.tailOk = false
    this.pixel = pixel
    this.style = look.style
    this.unitPx = size
    this.grainOn = !pixel && size > 40 && this.style !== ArtStyle.PIXEL
    this.fill.isAntiAlias = !pixel; this.line.isAntiAlias = !pixel
    this.ow = pixel ? 0.05
      : this.style === ArtStyle.STICKER ? Math.max(0.019, 1.5 / size)
      : this.style === ArtStyle.LINE ? Math.max(0.016, 1.2 / size)
      : Math.max(0.01, 0.9 / size)   // soft: a faint pencil edge so pale fur never melts into the page
    const mo = this.motion(pose, b, time)
    pose = this.idle(pose, b, mo)
    const fill = this.fill, line = this.line, ow = this.ow, style = this.style

    const save = c.save()
    c.translate(x, y)
    c.scale(size, size)
    if (pose.shiver > 0) c.translate(Math.sin(time * 70) * 0.012 * pose.shiver, 0)
    c.translate(0, -pose.lift)
    c.rotate(pose.tilt, 0, -pose.pivotY)
    const sq = clamp(pose.squash, -0.8, 0.8)
    const sx = 1 + sq * 0.3
    c.scale(sx * pose.facing, 1 / sx)
    const alphaLayer = pose.alpha < 0.99
    if (alphaLayer) c.saveLayerAlpha(-2, -2.6, 2, 1.2, ktInt(pose.alpha * 255))

    const posture = (pose.gripL || pose.gripR || (pose.dangle > 0.5 && pose.armL > 150 && pose.armR > 150)) ? HANG
      : pose.dangle > 0.3 ? DANGLE
      : pose.walkAmt > 0.5 ? WALK
      : pose.legsHidden ? LOAF
      : SIT
    this.look = look
    if (pose.shape > 0) {
      // Shapeshift: a bread loaf, a teapot or a cloud, still with its own face and colours
      this.shapeBody(c, b, pose, time)
      if (alphaLayer) c.restore()
      c.restoreToCount(save)
      return
    }
    this.build(b, look, pose, mo, time, posture)
    if (b.cloudy) this.cloud(b, pose, time)

    // Vanish: everything fades to a whisper inside its own layer; a dotted outline stays
    const ghost = clamp(pose.ghost, 0, 1)
    const ghostLayer = ghost > 0.01
    if (ghostLayer) c.saveLayerAlpha(-2.2, -2.8, 2.2, 1.3, ktInt((1 - 0.94 * ghost) * 255))
    // Stone: everything inside turns to smooth grey pebble
    const stone = clamp(pose.stone, 0, 1)
    const stoneLayer = stone > 0.01
    if (stoneLayer) c.saveLayer(-2.2, -2.8, 2.2, 1.3, this.stonePaint(stone))

    // ---------- sticker halo: a white die-cut border round everything ----------
    if (style === ArtStyle.STICKER && !pixel) {
      // a real die-cut runs smooth round the fur, not into every tuft: cut along the shape
      // under the fur, far enough out to clear the longest tuft. Parts that sit inside the
      // outline (inner ears, bibs) never reach the edge, so they're left out.
      const border = 0.045
      for (let pass = 0; pass <= 1; pass++) {
        if (pass === 0) { c.save(); c.translate(0.02, 0.035); fill.color = 0x2A000000; line.color = 0x2A000000 }
        else { fill.color = 0xFFFFFFFF; line.color = 0xFFFFFFFF }
        for (const p of this.pieces) {
          if (p.tag === T_INNER || p.tag === T_BIB) continue
          const e = p.edge ?? p.path
          line.strokeWidth = (border + p.pad) * 2 + ow
          c.drawPath(e, fill); c.drawPath(e, line)
        }
        if (pass === 0) c.restore()
      }
    } else if (style === ArtStyle.SOFT && !pixel && posture !== HANG && posture !== DANGLE) {
      fill.color = 0x1E000000
      this.rect.set(-0.34, -0.035, 0.34, 0.035)
      c.drawOval(this.rect, fill)
    }

    for (const p of this.pieces) {
      const hid = p.hide
      if (hid != null) { c.save(); c.clipOutPath(hid) }
      fill.color = p.color
      c.drawPath(p.path, fill)
      if (p.grain && this.grainOn && p.tag !== T_FOOT && p.tag !== T_INNER) this.grain(c, this.unitPx < 140 ? p.edge ?? p.path : p.path, p.color)
      this.decorate(c, p, b, look, pose, mo, time, posture)
      if (p.ink && ow > 0) {
        switch (style) {
          case ArtStyle.LINE: line.color = 0xFF5B4636; break
          case ArtStyle.SOFT: line.color = Colors.alpha(this.edge(p.color), Colors.luminance(p.color) > 0.75 ? 0.4 : 0.22); break
          default: line.color = this.edge(p.color)
        }
        line.strokeWidth = ow
        c.drawPath(p.path, line)
      }
      if (hid != null) c.restore()
    }
    if (stoneLayer) { c.restore(); this.stoneShine(c, b, stone, posture) }
    if (ghostLayer) { c.restore(); this.ghostOutline(c, ghost, time) }
    if (b.gift !== Gift.NONE) {
      this.giftOverlay(c, b, pose, time, posture); this.giftOverlay2(c, b, pose, time, posture)
      this.giftOverlay3(c, b, pose, time, posture); this.giftOverlay4(c, b, pose, time, posture)
    }
    if (look.aura > 0 && pose.shape === 0 && this.unitPx >= 24) this.aura(c, b, look, time, posture)
    // something to hold: paws round it (sitting), or carried in the mouth (walking)
    if (pose.prop !== Prop.NONE) {
      let px; let py
      const hatPt = this.hatPt
      switch (posture) {
        case WALK: this.headMatrix(0, 0, 0); hatPt[0] = 0; hatPt[1] = this.hh * 1.05; this.mx.mapPoints(hatPt); px = hatPt[0]; py = hatPt[1]; break
        case HANG: case DANGLE: px = 0; py = -0.42; break
        case LOAF: px = 0; py = -0.12; break
        default: px = 0; py = (b.kind === Kind.CAPYBARA || b.kind === Kind.HAMSTER || b.kind === Kind.BUNNY) ? this.torsoTop * 0.6 : -0.27
      }
      const ps = pose.prop === Prop.SIGN ? (pixel ? 0.4 : 0.34) : pixel ? 0.32 : 0.28
      PropPainter.draw(
        c, pose.prop, px, py, ps, pose.propTint, pose.propIcon, pose.propText, time, pose.facing,
        /* ink = */ 0xFF3B2A26, /* ow = */ ow > 0 ? ow * 0.9 : 0.018, /* aa = */ !pixel, /* unitPx = */ size,
      )
      // the front paws go back over it, so it's held
      if (posture !== WALK) {
        for (const p of this.pieces) {
          if ((p.tag === T_FOOT + 10 || p.tag === T_FOOT + 11) && this.pawUp[p.tag - T_FOOT - 10]) {
            fill.color = p.color
            c.drawPath(p.path, fill)
            this.decorate(c, p, b, look, pose, mo, time, posture)
            if (ow > 0) { line.color = this.edge(p.color); line.strokeWidth = ow; c.drawPath(p.path, line) }
          }
        }
      }
    }
    // a hat (seasonal outfits, the wardrobe) sits on the head, whatever the animal is doing
    const hp = this.hats
    if (hp != null) {
      this.headMatrix(0, 0, 0)
      this.hatPt[0] = 0; this.hatPt[1] = -this.hh * 1.04
      this.mx.mapPoints(this.hatPt)
      hp.paint(c, this.hatPt[0], this.hatPt[1], this.hw * 2 * this.hScale, this.hRot)
    }
    if (alphaLayer) c.restore()
    c.restoreToCount(save)
  },

  /** The outline is a deep tone of the fur itself, like a pencil line in the same colour family. */
  edge(c) {
    const lum = Colors.luminance(c)
    return lum < 0.25 ? Colors.mix(c, 0xFF0E0C12, 0.7) : Colors.mix(c, 0xFF3B2A26, 0.66)
  },

  grain(c, p, col) {
    const mx = this.mx, grainPaint = this.grainPaint
    mx.setScale(1.15 / this.unitPx, 1.15 / this.unitPx)
    this.grainShader.setLocalMatrix(mx)
    grainPaint.shader = this.grainShader
    const lum = Colors.luminance(col)
    grainPaint.colorFilter = this.tint(Colors.mix(col, lum > 0.5 ? 0xFF3A2E2A : 0xFFFFFFFF, 0.35))
    grainPaint.alpha = lum > 0.5 ? 70 : 55
    c.drawPath(p, grainPaint)
    // a second, lighter pass offset half a tile: crayon highlights (too fine to see when small)
    if (this.unitPx < 140) { grainPaint.shader = null; grainPaint.colorFilter = null; return }
    mx.postTranslate(0.37, 0.23)
    this.grainShader.setLocalMatrix(mx)
    grainPaint.colorFilter = this.tint(Colors.mix(col, 0xFFFFFFFF, 0.5))
    grainPaint.alpha = 40
    c.drawPath(p, grainPaint)
    grainPaint.shader = null; grainPaint.colorFilter = null
  },

  // ------------------------------------------------------------------ the skeleton
  coatAmp(b) {
    switch (b.coat) {
      case Coat.BALD: return 0
      case Coat.SHORT: return 0.016 + 0.012 * b.fluff
      case Coat.FLUFFY: return 0.024 + 0.012 * b.fluff
      case Coat.LONG: return 0.03 + 0.016 * b.fluff
      case Coat.CURLY: return 0.02
    }
  },
  furStep(b) { return b.coat === Coat.LONG ? 0.04 : b.coat === Coat.FLUFFY ? 0.03 : 0.024 },
  furLock(b) { return b.coat === Coat.LONG ? 0.95 : b.coat === Coat.FLUFFY ? 0.7 : 0.45 },

  /** How much of the body outline gets fur (short coats: only the chest and shoulders). */
  coatAll(b) {
    switch (b.coat) {
      case Coat.SHORT: case Coat.BALD: return 0.15
      case Coat.FLUFFY: return 0.45
      default: return 0.8
    }
  },

  build(b, look, pose, mo, time, posture) {
    this.hanging = posture === HANG || posture === DANGLE
    const ch = 0.86 + 0.3 * b.chonk
    const breath = Math.sin(time * 1.65 + b.seed) * (posture === WALK ? 0.004 : 0.009)
    const amp = this.coatAmp(b)
    const tailUp = posture === WALK ? 1
      : (pose.eyes === Eyes.HAPPY || pose.eyes === Eyes.SPARKLE || pose.mouth === Mouth.BIG || pose.eyes === Eyes.HEART) ? 1
      : pose.eyes === Eyes.WIDE ? 0.8
      : 0
    const happy = tailUp > 0.5 && pose.eyes !== Eyes.WIDE
    this.wag = b.kind === Kind.DOG ? (happy ? Math.sin(time * 15) : Math.sin(time * 2.2) * 0.12) : 0
    const blob = b.kind === Kind.CAPYBARA || b.kind === Kind.HAMSTER || b.kind === Kind.BUNNY
    switch (posture) {
      case SIT: case LOAF:
        if (b.kind === Kind.CAPYBARA) { if (posture === SIT) this.buildCapy(b, pose, mo, time, breath, amp); else this.buildLoaf(b, pose, mo, time, 0.86 + 0.3 * 0.55, breath, amp) }
        else if (blob) this.buildBlob(b, pose, mo, time, ch, breath, amp, posture)
        else if (posture === SIT) this.buildSit(b, pose, mo, time, ch, breath, amp, b.kind === Kind.CAT ? tailUp : 0)
        else this.buildLoaf(b, pose, mo, time, ch, breath, amp)
        break
      case HANG: case DANGLE: this.buildHang(b, pose, mo, time, ch, breath, amp, posture); break
      case WALK: this.buildWalk(b, pose, mo, time, ch, breath, amp); break
    }
  },

  bodyCol(b) {
    switch (b.fur) {
      case Fur.CALICO: return b.base
      default: return b.base
    }
  },

  /** Paws: white socks, dark points or the coat colour. */
  pawCol(b, front) {
    if (b.kind === Kind.OTTER) return b.dark
    switch (b.fur) {
      case Fur.TUXEDO: case Fur.MITTED: case Fur.BICOLOR: case Fur.URAJIRO: case Fur.HUSKY: case Fur.TRICOLOR: case Fur.BLAZE: return b.light
      case Fur.POINTS: return b.dark
      case Fur.PANDA_FACE: return b.dark
      default: return b.base
    }
  },

  legCol(b) {
    switch (b.fur) {
      case Fur.POINTS: case Fur.PANDA_FACE: return b.dark
      case Fur.URAJIRO: case Fur.HUSKY: return b.light
      default: return b.base
    }
  },

  // ---------------- sitting, seen from the front: the pose people love most
  buildSit(b, pose, mo, time, ch, breath, amp, tailUp) {
    const sw = 0.15 * ch
    const hwB = 0.31 * ch
    this.haunchW = hwB
    const neckY = -0.5
    this.torsoTop = neckY
    this.chestY = -0.34
    const body = this.path()
    body.moveTo(-sw, neckY)
    body.cubicTo(-sw * 1.18, -0.37, -0.2 * ch, -0.28, -hwB * 0.92, -0.17)
    body.cubicTo(-hwB * 1.1, -0.085, -hwB * 1.02, -0.004, -hwB * 0.68, 0)
    body.lineTo(hwB * 0.68, 0)
    body.cubicTo(hwB * 1.02, -0.004, hwB * 1.1, -0.085, hwB * 0.92, -0.17)
    body.cubicTo(0.2 * ch, -0.28, sw * 1.18, -0.37, sw, neckY)
    body.cubicTo(sw * 0.5, neckY - 0.07, -sw * 0.5, neckY - 0.07, -sw, neckY)
    body.close()
    this.mx.setScale(1 + breath, 1 + breath * 0.7, 0, 0)
    body.transform(this.mx)
    const all = this.coatAll(b)
    const fb = this.furry(body, amp, this.furStep(b), b.seed * 13 + 1, (_x, y, _nx, _ny) =>
      y > -0.03 ? 0
      : y < -0.36 ? 0.9          // the shoulders under the cheeks
      : all,
    undefined, this.furLock(b))
    this.bodyPath = fb

    // the tail: a raised one waves behind, a resting one wraps round the feet
    const behindTail = tailUp > 0.5 || b.tail === Tail.CURL
    if (b.winged) this.frontWings(b, pose, time, sw * 0.7, -0.37)
    if (behindTail) { const t = this.tail(b, pose, mo, time, ch, tailUp, SIT); if (t != null) this.add(t, this.tailColor(b), T_TAIL) }
    this.add(fb, this.bodyCol(b), T_BODY)

    // hind feet peeking out at the sides
    for (const s of [-1, 1]) {
      const f = this.oval(s * hwB * 0.72, -0.028, 0.066, 0.03)
      this.add(f, this.pawCol(b, false), T_FOOT)
    }
    if (!behindTail) { const t = this.tail(b, pose, mo, time, ch, tailUp, SIT); if (t != null) this.add(t, this.tailColor(b), T_TAIL, undefined, undefined, this.behind(fb, -0.07)) }

    // front legs: straight columns, unless the engine lifts a paw
    this.frontLegs(b, pose, mo, ch, -0.33, 0.3, 0.1, SIT)
    this.addBib(b, SIT)

    this.head(b, pose, mo, time, 0 + mo.headX, -0.615 + breath * 0.35 + mo.headY, pose.lookX * 2 + this.tiltK * 14)
    if (this.groomK > 0.02) this.groomPaw(b, time, ch)
  },

  /** Grooming: the right paw comes up to the mouth for a lick, then wipes over the face. */
  groomPaw(b, time, ch) {
    const i = 1
    const k = this.groomK
    const sx0 = 0.078 * ch; const sy0 = -0.33
    const restX = 0.086 * ch; const restY = -0.032
    this.headMatrix(0, 0, 0)
    const hatPt = this.hatPt
    hatPt[0] = 0.035; hatPt[1] = this.hh * 0.7 + Math.sin(time * 9) * 0.012
    this.mx.mapPoints(hatPt)
    const px = restX + (hatPt[0] - restX) * k
    const py = restY + (hatPt[1] - restY) * k
    this.legTop[i] = sx0; this.legTopY[i] = sy0; this.pawX[i] = px; this.pawY[i] = py; this.pawUp[i] = true
    this.add(this.leg(sx0, sy0, px, py + 0.02, 0.1, 0.088), this.legCol(b), T_LEG)
    this.add(this.oval(px, py, 0.056, 0.052), this.pawCol(b, true), T_FOOT + 10 + i)
  },

  frontLegs(b, pose, mo, ch, shoulderY, len, w, posture) {
    for (const side of [-1, 1]) {
      if (side === 1 && this.groomK > 0.02 && posture === SIT) continue
      const s = side
      const i = side === -1 ? 0 : 1
      const sx0 = s * 0.078 * ch
      const ang = side === -1 ? pose.armL : pose.armR
      const grip = side === -1 ? pose.gripL : pose.gripR
      let px; let py
      let raised
      if (grip) {
        px = side === -1 ? pose.gLX : pose.gRX
        py = side === -1 ? pose.gLY : pose.gRY
        raised = true
      } else if (b.kind === Kind.OTTER && posture === SIT && ang <= 40) {
        // otters sit up with their little hands together at the chest
        px = s * 0.035; py = shoulderY + 0.07
        raised = true
      } else if (posture === DANGLE && ang > 140 && pose.splay < 0.01) {
        // floating on a string, reaching for something: one paw stays up, out beside the head
        px = s * 0.28 * ch; py = -0.98
        raised = true
      } else if ((pose.holding && ang <= 40) || ang < -20) {
        // paws come together in front of the chest round whatever they hold
        const a = clamp(ang, -90, 40) * Math.PI / 180
        const l = len * 0.92 + (side === -1 ? pose.armLenL : pose.armLenR) * 0.6
        px = sx0 + s * Math.sin(a) * l
        py = shoulderY + Math.cos(a) * l
        raised = true
      } else if (posture === DANGLE) {
        if (pose.splay > 0.01) {
          // falling: legs spread out and down like a little parachute, paws fluttering a touch
          const f = clamp(pose.splay, 0, 1)
          const flutter = clamp((ang - 120) / 40, -1, 1) * 0.02
          px = sx0 + s * (0.04 + 0.16 * f) * ch
          py = shoulderY + len * (0.9 - 0.34 * f) + flutter
        } else {
          // picked up or carried: the front legs just hang, a little apart, and sway with the body
          const sway = clamp((ang - 15) / 30, -1, 1) * 0.012 + pose.legSwing * 0.25
          px = sx0 + s * 0.012 + sway
          py = shoulderY + len * 0.94
        }
        raised = true
      } else if (ang > 40) {
        // a paw raised the way cats really do it: up in front, toward you, then beside the cheek,
        // with the toe beans showing. Never a stiff leg swung out to the side.
        const r = clamp((ang - 40) / 125, 0, 1)
        const e = r * r * (3 - 2 * r)
        px = s * (0.1 + 0.165 * e) * ch
        py = -0.08 - 0.52 * e
        raised = true
      } else {
        px = s * 0.086 * ch; py = -0.032
        raised = false
      }
      this.legTop[i] = sx0; this.legTopY[i] = shoulderY; this.pawX[i] = px; this.pawY[i] = py; this.pawUp[i] = raised
      const lp = this.leg(sx0, shoulderY, px, py, w, w * 0.86)
      // a resting front leg grows out of the chest: no hard outline, just the contour lines
      this.add(lp, this.legCol(b), raised ? T_LEG : T_LEG + 20 + i, /* ink = */ raised)
      const near = (raised && posture === SIT && !grip && ang > 40) ? 1 + 0.22 * Math.sin(clamp((ang - 40) / 125, 0, 1) * Math.PI) : 1
      const paw = raised ? this.oval(px, py, 0.056 * near, 0.052 * near) : this.oval(px, py, 0.062, 0.038)
      this.add(paw, this.pawCol(b, true), T_FOOT + 10 + i)
    }
  },

  // ---------------- round bodies: a capybara barrel, a hamster ball, a bunny bun
  buildBlob(b, pose, mo, time, ch, breath, amp, posture) {
    const capy = b.kind === Kind.CAPYBARA
    const ham = b.kind === Kind.HAMSTER
    const w = (capy ? 0.34 : ham ? 0.3 : 0.3) * ch * (posture === LOAF ? 1.08 : 1)
    const top = (capy ? -0.56 : ham ? -0.5 : -0.54) * (posture === LOAF ? 0.8 : 1)
    this.haunchW = w
    this.torsoTop = top
    this.chestY = top * 0.55
    const body = this.path()
    body.moveTo(-w * 0.78, 0)
    body.cubicTo(-w * 1.08, -0.02, -w * 1.08, top * 0.55, -w * 0.88, top * 0.8)
    body.cubicTo(-w * 0.66, top * 1.02, w * 0.66, top * 1.02, w * 0.88, top * 0.8)
    body.cubicTo(w * 1.08, top * 0.55, w * 1.08, -0.02, w * 0.78, 0)
    body.close()
    this.mx.setScale(1 + breath * 1.3, 1 + breath, 0, 0)
    body.transform(this.mx)
    const fb = this.furry(body, amp, this.furStep(b), b.seed * 13 + 5, (_x, y, _nx, _ny) => y > -0.03 ? 0 : this.coatAll(b) + 0.2, undefined, this.furLock(b))
    this.bodyPath = fb
    { const t = this.tail(b, pose, mo, time, ch, 0, posture); if (t != null) this.add(t, this.tailColor(b), T_TAIL) }
    if (b.winged) this.frontWings(b, pose, time, w * 0.5, top * 0.78)
    this.add(fb, this.bodyCol(b), T_BODY)
    // a pale tummy
    if (!capy && this.look?.wears(Wear.SWEATER) !== true) {
      const bel = this.path()
      this.rect.set(-w * 0.5, top * 0.6, w * 0.5, -0.012)
      bel.addOval(this.rect, Path.Direction.CW)
      this.add(this.furry(bel, 0.012, 0.02, b.seed + 5, null, /* sweep = */ 0.6), b.light, T_BIB, /* ink = */ false)
    }
    // big hind feet for a bunny, little ones otherwise
    for (const side of [-1, 1]) {
      const s = side
      const i = side === -1 ? 2 : 3
      const fw = b.kind === Kind.BUNNY ? 0.1 : 0.06
      this.pawX[i] = s * w * 0.66; this.pawY[i] = -0.026; this.pawUp[i] = false
      this.add(this.oval(s * w * 0.66, -0.026, fw, 0.03), this.pawCol(b, false), T_FOOT + 10 + i)
    }
    // front paws: tucked at the chest (hamster, bunny) or short legs on the ground (capybara)
    const armL = pose.armL; const armR = pose.armR
    for (const side of [-1, 1]) {
      const s = side
      const i = side === -1 ? 0 : 1
      const ang = side === -1 ? armL : armR
      const up = ang > 40 || pose.holding
      if (capy && !up) {
        const x0 = s * 0.12
        this.legTop[i] = x0; this.legTopY[i] = top * 0.45; this.pawX[i] = x0; this.pawY[i] = -0.03; this.pawUp[i] = false
        this.add(this.leg(x0, top * 0.45, x0, -0.03, 0.1, 0.09), this.legCol(b), T_LEG + 20 + i, /* ink = */ false)
        this.add(this.oval(x0, -0.03, 0.058, 0.032), this.pawCol(b, true), T_FOOT + 10 + i)
      } else {
        const sx0 = s * w * 0.42; const sy0 = top * 0.62
        let px; let py
        if (up && (ang < -20 || (pose.holding && ang <= 40))) {
          // little hands together round what they hold
          const a = clamp(ang, -90, 40) * Math.PI / 180
          px = sx0 + s * Math.sin(a) * 0.16; py = sy0 + Math.cos(a) * 0.16
        } else if (up) {
          // a little hand comes up beside the cheek
          const r = clamp((ang - 40) / 125, 0, 1)
          const e = r * r * (3 - 2 * r)
          px = s * (0.075 + 0.225 * e); py = top * (0.74 + 0.28 * e)
        } else { px = s * 0.075; py = top * 0.74 }
        this.legTop[i] = sx0; this.legTopY[i] = sy0; this.pawX[i] = px; this.pawY[i] = py; this.pawUp[i] = true
        if (up) this.add(this.leg(sx0, sy0, px, py, 0.075, 0.065), this.legCol(b), T_LEG)
        this.add(this.oval(px, py, 0.034, 0.028), ham ? 0xFFF3B3B8 : this.pawCol(b, true), T_FOOT)
      }
    }
    const hy = posture === LOAF ? top - 0.02 : top - (capy ? 0.02 : 0.03)
    this.head(b, pose, mo, time, mo.headX, hy + breath * 0.4 + mo.headY, this.tiltK * 12)
  },

  // ---------------- capybaras: a calm pear with short sturdy legs and a big gentle head
  buildCapy(b, pose, mo, time, breath, amp) {
    const baby = b.head > 1.05    // a baby: a shorter body under a bigger head
    const k = (0.95 + 0.1 * b.chonk) * (baby ? 0.94 : 1)
    const hip = 0.29 * k          // half-width at the haunches: the same family as the cats, never a box
    const sh = 0.19 * k           // the shoulders are narrower, so the head reads as the widest thing
    const top = baby ? -0.44 : -0.52
    this.haunchW = hip
    this.torsoTop = top
    this.chestY = -0.34
    const body = this.path()
    body.moveTo(-sh, top)
    body.cubicTo(-sh * 1.2, -0.4, -hip * 0.98, -0.3, -hip, -0.15)
    body.cubicTo(-hip * 1.02, -0.06, -hip * 0.94, -0.004, -hip * 0.7, 0)
    body.lineTo(hip * 0.7, 0)
    body.cubicTo(hip * 0.94, -0.004, hip * 1.02, -0.06, hip, -0.15)
    body.cubicTo(hip * 0.98, -0.3, sh * 1.2, -0.4, sh, top)
    body.cubicTo(sh * 0.5, top - 0.05, -sh * 0.5, top - 0.05, -sh, top)
    body.close()
    this.mx.setScale(1 + breath, 1 + breath * 0.7, 0, 0)
    body.transform(this.mx)
    const fb = this.furry(body, amp, this.furStep(b), b.seed * 13 + 6, (_x, y, _nx, _ny) => y > -0.03 ? 0 : 0.55, undefined, this.furLock(b))
    this.bodyPath = fb
    this.add(fb, this.bodyCol(b), T_BODY)
    // hind feet tucked at the sides
    for (const side of [-1, 1]) {
      const i = side === -1 ? 2 : 3
      this.pawX[i] = side * hip * 0.72; this.pawY[i] = -0.026; this.pawUp[i] = false
      this.add(this.oval(side * hip * 0.72, -0.026, 0.062, 0.03), this.pawCol(b, false), T_FOOT + 10 + i)
    }
    // short, sturdy front legs, a little apart
    if (baby) this.frontLegs(b, pose, mo, 1.02, -0.26, 0.23, 0.1, SIT)
    else this.frontLegs(b, pose, mo, 1.08, -0.31, 0.28, 0.108, SIT)
    this.head(b, pose, mo, time, mo.headX, (baby ? -0.53 : -0.6) + breath * 0.35 + mo.headY, pose.lookX * 2 + this.tiltK * 12)
    if (this.groomK > 0.02) this.groomPaw(b, time, 1.08)
  },

  // ---------------- loafing / napping: legs tucked, a warm bread shape
  buildLoaf(b, pose, mo, time, ch, breath, amp) {
    const w = 0.36 * ch
    this.haunchW = w
    this.torsoTop = -0.4
    this.chestY = -0.22
    const body = this.path()
    body.moveTo(-w, 0)
    body.cubicTo(-w * 1.06, -0.2, -w * 0.62, -0.4, 0, -0.41)
    body.cubicTo(w * 0.62, -0.4, w * 1.06, -0.2, w, 0)
    body.close()
    this.mx.setScale(1 + breath * 1.2, 1 + breath, 0, 0)
    body.transform(this.mx)
    const all = this.coatAll(b)
    const fb = this.furry(body, amp, this.furStep(b), b.seed * 13 + 2, (_x, y, _nx, _ny) => y > -0.03 ? 0 : y < -0.3 ? 0.7 : all, undefined, this.furLock(b))
    this.bodyPath = fb
    if (b.winged) this.frontWings(b, pose, time, w * 0.4, -0.28)
    this.add(fb, this.bodyCol(b), T_BODY)
    // paw tips peek out in front
    for (const side of [-1, 1]) {
      const i = side === -1 ? 0 : 1
      this.pawX[i] = side * 0.075; this.pawY[i] = -0.02; this.pawUp[i] = false
      this.legTop[i] = this.pawX[i]; this.legTopY[i] = -0.1
      this.add(this.oval(side * 0.075, -0.022, 0.055, 0.03), this.pawCol(b, true), T_FOOT + 10 + i)
    }
    { const t = this.tail(b, pose, mo, time, ch, 0, LOAF); if (t != null) this.add(t, this.tailColor(b), T_TAIL, undefined, undefined, this.behind(fb, -0.075)) }
    this.addBib(b, LOAF)
    this.head(b, pose, mo, time, mo.headX, -0.43 + breath * 0.5 + mo.headY, this.tiltK * 10)
  },

  // ---------------- hanging from the paws ("hang in there"): head between the arms, legs loose
  buildHang(b, pose, mo, time, ch, breath, amp, posture) {
    const swing = pose.legSwing
    const bw = 0.165 * ch
    this.haunchW = bw * 1.25
    this.torsoTop = -0.6
    this.chestY = -0.46
    const body = this.path()
    body.moveTo(-bw * 0.9, -0.6)
    body.cubicTo(-bw * 1.2, -0.46, -bw * 1.3, -0.3, -bw * 0.95 + swing * 0.3, -0.16)
    body.cubicTo(-bw * 0.5 + swing * 0.5, -0.08, bw * 0.5 + swing * 0.5, -0.08, bw * 0.95 + swing * 0.3, -0.16)
    body.cubicTo(bw * 1.3, -0.3, bw * 1.2, -0.46, bw * 0.9, -0.6)
    body.cubicTo(bw * 0.4, -0.66, -bw * 0.4, -0.66, -bw * 0.9, -0.6)
    body.close()
    const all = this.coatAll(b)
    const fb = this.furry(body, amp, this.furStep(b), b.seed * 13 + 3, (_x, y, _nx, ny) => ny > 0.7 ? 0.9 : y < -0.45 ? 0.8 : all, undefined, this.furLock(b))
    this.bodyPath = fb
    { const t = this.tail(b, pose, mo, time, ch, 0, HANG); if (t != null) this.add(t, this.tailColor(b), T_TAIL) }
    // back legs dangle from the hips, swinging a beat behind the body
    for (const side of [-1, 1]) {
      const s = side
      const i = side === -1 ? 2 : 3
      const hx0 = s * bw * 0.62 + swing * 0.4
      const kick = Math.sin(time * 2.2 + s * 1.3) * 0.012
      const fx = s * bw * 0.72 + swing * 1.5 + kick
      const fy = -0.02 + Math.abs(kick)
      this.legTop[i] = hx0; this.legTopY[i] = -0.22; this.pawX[i] = fx; this.pawY[i] = fy; this.pawUp[i] = false
      this.add(this.leg(hx0, -0.22, fx, fy, 0.11, 0.08), this.legCol(b), T_LEG)
      this.add(this.oval(fx, fy, 0.052, 0.036), this.pawCol(b, false), T_FOOT + 10 + i)
    }
    if (b.winged) this.frontWings(b, pose, time, bw * 0.6, -0.48)
    this.add(fb, this.bodyCol(b), T_BODY)
    this.addBib(b, HANG)
    if (posture === HANG) {
      // front legs reach up and out to the hold, the head sits between them
      for (const side of [-1, 1]) {
        const s = side
        const i = side === -1 ? 0 : 1
        const sx0 = s * 0.11 * ch
        const gx = (side === -1 && pose.gripL) ? pose.gLX : (side === 1 && pose.gripR) ? pose.gRX : s * 0.2
        const gy = (side === -1 && pose.gripL) ? pose.gLY : (side === 1 && pose.gripR) ? pose.gRY : -1.04
        this.legTop[i] = sx0; this.legTopY[i] = -0.56; this.pawX[i] = gx; this.pawY[i] = gy; this.pawUp[i] = true
        this.add(this.leg(sx0, -0.56, gx, gy + 0.02, 0.1, 0.082, s * 0.02), this.legCol(b), T_LEG)
        this.add(this.oval(gx, gy, 0.056, 0.05), this.pawCol(b, true), T_FOOT + 10 + i)
      }
    } else {
      this.frontLegs(b, pose, mo, ch, -0.55, 0.3, 0.095, DANGLE)
    }
    this.head(b, pose, mo, time, mo.headX * 0.5, -0.7 + mo.headY, 0, 0.96)
  },

  // ---------------- walking, seen from the side (the head still looks at you)
  buildWalk(b, pose, mo, time, ch, breath, amp) {
    // on a wall the legs bend and the body hugs it, the way a cat goes up a tree
    const legL = 0.24 * b.legs * (1 - 0.3 * pose.headLevel)
    const half = 0.27 * b.long
    const th = 0.135 * (0.92 + 0.2 * b.chonk)
    const ty = -(legL + th * 0.9)
    const ph = pose.walk
    const bob = Math.abs(Math.sin(ph)) * 0.012
    this.haunchW = half
    this.torsoTop = ty - th
    this.chestY = ty
    const body = this.path()
    body.moveTo(-half - 0.04, ty + 0.01 - bob)
    body.cubicTo(-half - 0.04, ty - th * 1.05 - bob, -half * 0.55, ty - th * 1.08 - bob, 0, ty - th * 0.98 - bob)
    body.cubicTo(half * 0.6, ty - th * 0.95 - bob, half + 0.06, ty - th * 1.0 - bob, half + 0.06, ty - 0.01 - bob)
    body.cubicTo(half + 0.06, ty + th * 0.9 - bob, half * 0.5, ty + th * 1.05 - bob, 0, ty + th * 1.02 - bob)
    body.cubicTo(-half * 0.6, ty + th * 1.05 - bob, -half - 0.04, ty + th * 0.9 - bob, -half - 0.04, ty + 0.01 - bob)
    body.close()
    const fb = this.furry(body, amp, this.furStep(b), b.seed * 13 + 4, (_x, _y, _nx, ny) => ny < -0.5 ? 0.5 : 1, undefined, this.furLock(b))
    this.bodyPath = fb
    const stride = 0.075 * (1 - pose.fly)
    // phases: far hind, far front go behind the body
    const phases = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]
    const xsLeg = [-half * 0.62, half * 0.7, -half * 0.62, half * 0.7]
    // wings: in the air they beat (the far one shows above the back), on the ground they lie folded along it
    const fly = b.winged ? pose.fly : 0
    const wx = -half * 0.05; const wy = ty - th * 0.86 - bob
    const r = this.raise(pose)
    if (fly > 0.01) this.sideWing(b, wx + 0.015, wy - 0.01, r * 0.94 + 0.03, fly, true)
    { const t = this.tail(b, pose, mo, time, ch, 1 - 0.5 * fly, WALK); if (t != null) this.add(t, this.tailColor(b), T_TAIL) }
    for (let pass = 0; pass <= 1; pass++) {
      if (pass === 1) this.add(fb, this.bodyCol(b), T_BODY)
      for (let k = 0; k <= 3; k++) {
        const far = k === 0 || k === 1
        if ((pass === 0) !== far) continue
        const f = ph + phases[k]
        const hind = k === 0 || k === 2
        const hx0 = xsLeg[k] + (far ? 0.025 : 0)
        const hy0 = ty + th * 0.4 - bob
        // flying: front paws fold up under the chest, back legs trail out behind
        const tuckX = hind ? -0.17 : 0.07
        const tuckY = hy0 + (hind ? 0.085 : 0.1) + Math.sin(time * 2.1 + k) * 0.008
        const gx = xsLeg[k] + Math.sin(f) * stride + (far ? 0.025 : 0)
        const lift = Math.max(0, Math.cos(f)) * 0.045
        const fx = gx + (hx0 + tuckX - gx) * fly
        const fy = (-0.025 - lift) + (tuckY - (-0.025 - lift)) * fly
        const col = far ? Colors.darken(this.legCol(b), 0.12) : this.legCol(b)
        this.legTop[k] = hx0; this.legTopY[k] = hy0; this.pawX[k] = fx; this.pawY[k] = fy + 0.005; this.pawUp[k] = false
        this.add(this.leg(hx0, hy0, fx, fy, hind ? 0.12 : 0.1, 0.078, hind ? -0.025 : 0.012), col, T_LEG)
        this.add(this.oval(fx + 0.012, fy + 0.003, 0.05, 0.03), far ? Colors.darken(this.pawCol(b, !hind), 0.1) : this.pawCol(b, !hind), T_FOOT + 10 + k)
      }
    }
    if (b.winged) {
      if (fly > 0.01) this.sideWing(b, wx, wy, r, fly, false)
      else this.sideWing(b, wx + 0.02, wy + 0.02, 0, 0, false)
    }
    // on a wall the head comes forward over the shoulders and stays level, so the face looks at you upright
    const lv = pose.headLevel
    const level = -pose.tilt * pose.facing * lv
    this.head(b, pose, mo, time, half + 0.02 + 0.07 * lv + mo.headX, ty - th - 0.13 + 0.1 * lv - bob + mo.headY, -6 * (1 - lv) + level, 0.94)
  },
}
