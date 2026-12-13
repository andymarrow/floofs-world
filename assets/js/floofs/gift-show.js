// A creature showing its power, for the website: the engine's gift moment (app/thematic/engine/Engine.kt:
// useGift, giftPose, giftMotion, zoomDx, giftFx, drawGifted) and the few Fx particles it throws
// (engine/Fx.kt: POOF, RING, PUFF, SPARK, STAR, HEART, FLOWER), cut down to one creature sitting on a line.
// Not the whole engine: no perches, no travel, no friends to perk up. Names follow the Kotlin so the two
// can be read side by side. See tools/PORTING.md.
import { Paint, Path, RectF, clamp } from './android.js'
import { Pose, Eyes, Mouth } from './look.js'
import { Gift } from './breeds.js'

const PI = Math.PI
const sstep = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k) }
const easeBack = (x) => { const k = clamp(x, 0, 1) - 1; return 1 + k * k * (2.7 * k + 1.7) }
const rnd = Math.random

/** How long each gift lasts (useGift). */
export function giftDur(g) {
  switch (g) {
    case Gift.THUNDER: return 3.4
    case Gift.RAIN: return 5
    case Gift.BLINK: return 2.6
    case Gift.FLY: return 3.4
    case Gift.SPARKS: return 2.6
    case Gift.VANISH: return 4.4
    case Gift.TELEPORT: return 3.8
    case Gift.GIANT: return 3.6
    case Gift.TINY: return 3.6
    case Gift.SHIELD: return 3.2
    case Gift.ZOOM: return 2.4
    case Gift.QUAKE: return 2.4
    case Gift.HEAL: return 3
    case Gift.LIFT: return 3.8
    case Gift.ECHO: return 2.2
    case Gift.STILL: return 3.4
    case Gift.CLOVER: return 2.8
    case Gift.FIREFLIES: return 3.8
    case Gift.CHARM: return 2.6
    case Gift.STRETCH: return 2.6
    case Gift.FLOAT: return 3.4
    case Gift.STONE: return 3.2
    case Gift.STARFALL: return 3
    case Gift.SHAPESHIFT: return 3.2
    case Gift.NONE: return 1.1 // no gift: a happy little hop
    default: return 3.6
  }
}

/**
 * One creature on a line. Set x, y (its feet), size (px a unit), room (px free on each side) and look; call
 * play() to use its gift once, step(dt) every frame, then draw(c, time).
 */
export class GiftShow {
  constructor(renderer) {
    this.renderer = renderer
    this.look = null
    this.x = 0; this.y = 0; this.size = 60; this.room = 200
    this.facing = 1
    this.pose = new Pose()
    this.acting = false; this.actT = 0; this.actDur = 1
    this.giftStep = 0
    this.giftAlpha = 1; this.giftScale = 1; this.giftDx = 0; this.giftDy = 0; this.copies = 0; this.trailT = 0; this.giftSX = 1
    this.trailX = [0, 0, 0]
    this.teleDx = 0; this.shapeNo = 0; this.frozenAt = -1
    this.fx = []
    this.blinkAt = 2 + rnd() * 3
    this.time = 0
    this.hopping = false
    this.hidden = false // only its particles are drawn (say, while a box opens)
  }

  /** The gift being shown (NONE while it only hops). */
  get gift() { return this.hopping ? Gift.NONE : this.look?.breed?.gift ?? Gift.NONE }
  get dp() { return this.size / 56 }
  bodyH() { return this.renderer.bodyHeight(this.look.species) * this.size }
  halfW() { return this.renderer.bodyWidth(this.look.species) * this.size * 0.5 }

  setLook(look) {
    if (this.look === look) return
    this.look = look
    this.acting = false; this.fx.length = 0; this.frozenAt = -1
  }

  /** Just a happy hop (out of a box, say), whatever its gift. */
  hop() { this.hopping = true; this.actDur = giftDur(Gift.NONE); this.acting = true; this.actT = 0; this.giftStep = 0 }

  /** useGift(): start the moment. */
  play() {
    this.hopping = false
    const g = this.gift
    this.actDur = giftDur(g)
    if (g === Gift.SHAPESHIFT) this.shapeNo = this.shapeNo % 3 + 1
    if (g === Gift.FLOAT) this.teleDx = this.facing * Math.min(1.1 * this.size, this.room * 0.5)
    if (g === Gift.TELEPORT) {
      // pops up a good way off, to one side, on the same line
      const d = this.room * (0.62 + rnd() * 0.25)
      this.teleDx = (rnd() < 0.5 ? -1 : 1) * d
    }
    this.acting = true; this.actT = 0; this.giftStep = 0
  }

  get busy() { return this.acting }

  step(dt) {
    this.time += dt
    if (this.acting) {
      this.actT += dt
      this.giftFx()
      if (this.actT >= this.actDur) { this.acting = false; this.actT = 0; this.hopping = false }
    }
    for (let i = 0; i < this.fx.length;) {
      const p = this.fx[i]
      p.life += dt
      p.vy += p.gravity * dt
      p.x += p.vx * dt; p.y += p.vy * dt
      p.rot += p.vr * dt
      if (p.kind === 'HEART') { p.vx *= 0.98; p.x += Math.sin(p.life * 5) * p.size * 0.6 * dt }
      if (p.life >= p.max) this.fx.splice(i, 1); else i++
    }
  }

  // ------------------------------------------------------------------ the pose (buildPose, the gift parts)
  buildPose(t) {
    const po = this.pose
    po.reset()
    po.facing = this.facing
    po.blush = 0.6
    if (!this.acting) {
      // now and then a slow blink
      const bt = (t + this.blinkAt) % 5.3
      if (bt < 0.14) po.blink = 1
    }
    const g = this.gift
    if (this.acting) {
      if (g === Gift.NONE) this.hopPose(po, t)
      else this.giftPose(po, this.actT, t)
    }
    this.giftAlpha = 1
    if (this.acting && g === Gift.BLINK) {
      const u = clamp(this.actT / Math.max(0.01, this.actDur), 0, 1)
      this.giftAlpha = u < 0.32 ? 1 - u / 0.32 : u < 0.62 ? 0 : Math.min((u - 0.62) / 0.3, 1)
    }
    this.giftScale = 1; this.giftDx = 0; this.giftDy = 0; this.copies = 0; this.trailT = 0; this.giftSX = 1
    if (this.acting) this.giftMotion(po, t)
    if (po.stone <= 0) this.frozenAt = -1
    return po
  }

  /** A creature with no gift just hops for joy. */
  hopPose(po, t) {
    const u = clamp(this.actT / this.actDur, 0, 1)
    if (u < 0.18) { po.squash += 0.16 * sstep(u / 0.18); po.eyes = Eyes.CLOSED }
    else if (u < 0.82) { const k = (u - 0.18) / 0.64; po.lift = 0.32 * Math.sin(k * PI); po.squash -= 0.1 * Math.sin(k * PI); po.eyes = Eyes.HAPPY; po.mouth = Mouth.BIG; po.armL = 120; po.armR = 120; po.blush = 1 }
    else { po.squash += 0.12 * (1 - (u - 0.82) / 0.18); po.eyes = Eyes.HAPPY; po.mouth = Mouth.CAT }
  }

  /** Zoom: out to one side and back, then the other side. Returns px from home at u. */
  zoomDx(u) {
    const half = u < 0.5 ? 0 : 1
    const k = (u * 2) % 1
    const dir = this.facing * (half === 0 ? 1 : -1)
    const far = Math.min(2.8 * this.size, this.room * 0.9) * dir
    const size = this.size
    if (k < 0.14) return -0.06 * size * dir * sstep(k / 0.14)
    if (k < 0.3) return -0.06 * size * dir + (far + 0.06 * size * dir) * sstep((k - 0.14) / 0.16)
    if (k < 0.58) return far
    if (k < 0.74) return far * (1 - sstep((k - 0.58) / 0.16))
    return 0
  }

  /** Where a gift moves, grows, shrinks or copies the creature (drawing only: it never really leaves its spot). */
  giftMotion(po, time) {
    const u = clamp(this.actT / Math.max(0.01, this.actDur), 0, 1)
    const size = this.size
    switch (this.gift) {
      case Gift.VANISH:
        po.ghost = sstep(u / 0.16) * (1 - sstep((u - 0.8) / 0.12))
        this.giftDx = Math.sin(time * 23) * 0.006 * size * po.ghost
        break
      case Gift.TELEPORT: {
        this.giftAlpha = u < 0.1 ? 1 : u < 0.14 ? 1 - (u - 0.1) / 0.04 : u < 0.19 ? 0 : u < 0.66 ? 1 : u < 0.7 ? 1 - (u - 0.66) / 0.04 : u < 0.75 ? 0 : 1
        this.giftDx = u >= 0.165 && u < 0.725 ? this.teleDx : 0
        const pin = u >= 0.19 && u < 0.3 ? (u - 0.19) / 0.11 : u >= 0.75 ? Math.min((u - 0.75) / 0.11, 1) : 1
        this.giftScale = 0.6 + 0.4 * easeBack(pin)
        break
      }
      case Gift.GIANT: {
        const big = 1.75
        this.giftScale = u < 0.1 ? 1
          : u < 0.22 ? 1 + (big - 1) * easeBack((u - 0.1) / 0.12)
          : u < 0.8 ? big
          : u < 0.9 ? big - (big - 0.92) * sstep((u - 0.8) / 0.1)
          : 0.92 + 0.08 * sstep((u - 0.9) / 0.06)
        break
      }
      case Gift.TINY: {
        const small = 0.42
        this.giftScale = u < 0.12 ? 1 - (1 - small) * sstep(u / 0.12) : u < 0.8 ? small : small + (1 - small) * easeBack((u - 0.8) / 0.12)
        if (u >= 0.14 && u <= 0.8) {
          const k = (u - 0.14) / 0.66
          this.giftDx = Math.sin(k * 2 * PI) * Math.min(0.95 * size, this.room * 0.8)
          po.facing = Math.cos(k * 2 * PI) >= 0 ? 1 : -1
        }
        break
      }
      case Gift.ZOOM: {
        this.giftDx = this.zoomDx(u)
        for (let k = 0; k <= 2; k++) this.trailX[k] = this.zoomDx(Math.max(u - 0.022 * (k + 1), 0))
        this.trailT = clamp(Math.abs(this.giftDx - this.trailX[0]) / (0.5 * size), 0, 1)
        const moving = Math.abs(this.giftDx - this.trailX[0]) > 0.02 * size
        if (moving) {
          po.facing = this.giftDx - this.trailX[0] > 0 ? 1 : -1
          po.walkAmt = 1; po.walk = time * 30; po.tilt = 8 * po.facing
          po.legsHidden = false; po.earDroop = 0.6
        }
        break
      }
      case Gift.COPIES: this.copies = sstep(u / 0.14) * (1 - sstep((u - 0.84) / 0.12)); break
      case Gift.STRETCH: {
        // a little crouch, then long like warm toffee; it wobbles there and snaps back
        const far = 1.85
        this.giftSX = u < 0.12 ? 1 - 0.08 * sstep(u / 0.12)
          : u < 0.3 ? 0.92 + (far - 0.92) * easeBack((u - 0.12) / 0.18)
          : u < 0.62 ? far + 0.04 * Math.sin((u - 0.3) * 40)
          : u < 0.72 ? far - (far - 0.86) * sstep((u - 0.62) / 0.1)
          : 0.86 + 0.14 * easeBack((u - 0.72) / 0.16)
        break
      }
      case Gift.FLOAT: {
        // one slow hop: up, a moment hanging in the air, then drifting down like a feather
        const h = 1.2 * size
        const k = u < 0.1 ? 0 : u < 0.42 ? sstep((u - 0.1) / 0.32) : u < 0.6 ? 1 + 0.04 * Math.sin((u - 0.42) * 30) : u < 0.92 ? 1 - sstep((u - 0.6) / 0.32) : 0
        this.giftDy = -h * k
        break
      }
      case Gift.STONE:
        po.stone = sstep((u - 0.08) / 0.14) * (1 - sstep((u - 0.8) / 0.06))
        // a statue doesn't breathe: drawn at the moment it set
        if (u >= 0.22 && u <= 0.8) { if (this.frozenAt < 0) this.frozenAt = time } else this.frozenAt = -1
        if (u >= 0.76 && u <= 0.84) po.shiver = 0.6
        break
      case Gift.SHAPESHIFT:
        if (u >= 0.15 && u <= 0.8) {
          po.shape = clamp(this.shapeNo, 1, 3)
          po.squash += 0.05 * Math.sin(time * 5)
        }
        break
      default: break
    }
  }

  /** How each gift looks while it's being used (sitting). */
  giftPose(po, at, t) {
    const u = clamp(at / Math.max(0.01, this.actDur), 0, 1)
    const sitting = true
    switch (this.gift) {
      case Gift.THUNDER:
        po.gift = u
        if (u < 0.5) { po.lookY = -1; po.eyes = Eyes.WIDE; po.mouth = Mouth.CAT; if (sitting) po.armR = 40 + 110 * sstep(u / 0.35) }
        else if (u < 0.6) { po.eyes = Eyes.CLOSED; po.mouth = Mouth.OPEN; po.squash += 0.06 }
        else { po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG; po.blush = 1 }
        if (u > 0.56 && u < 0.9) po.shiver = 0.35
        break
      case Gift.RAIN: po.gift = 1; po.eyes = Eyes.HAPPY; po.mouth = Mouth.CAT; po.lookY = -0.6; po.blush = 1; break
      case Gift.BLINK: po.eyes = (u < 0.3 || u > 0.62) ? Eyes.CLOSED : Eyes.OPEN; po.mouth = Mouth.CAT; po.gift = 1; break
      case Gift.FROST: po.gift = 1; po.mouth = Mouth.OPEN; po.eyes = Eyes.HAPPY; po.lookX = 1; break
      case Gift.BLOOM: po.gift = 1; po.eyes = Eyes.SPARKLE; po.mouth = Mouth.CAT; po.blush = 1; break
      case Gift.GLOW: po.gift = 1; po.eyes = Eyes.HAPPY; po.mouth = Mouth.SMILE; break
      case Gift.BUBBLES: po.gift = 1; po.mouth = Mouth.OPEN; po.eyes = Eyes.HAPPY; po.lookY = -0.5; break
      case Gift.SPARKS: po.gift = 1; po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG; po.tail = 1; break
      case Gift.BREEZE: po.gift = 1; po.eyes = Eyes.CLOSED; po.mouth = Mouth.SMILE; po.earWiggle = Math.sin(t * 18) * 0.6; break
      case Gift.FLY: {
        // up off its seat for a little hover, wings going, then softly back down
        const e = Math.sin(u * PI)
        po.fly = Math.min(e * 2.2, 1); po.flapAmt = 1; po.flap = t * 12
        if (sitting) po.lift = 0.34 * sstep(e * 1.5) + Math.sin(t * 12) * 0.012 * e
        po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG
        break
      }
      case Gift.VANISH: po.eyes = Eyes.HAPPY; po.mouth = Mouth.CAT; po.lookX = Math.sin(t * 1.3); break
      case Gift.TELEPORT:
        po.gift = u
        if (u < 0.12) { po.eyes = Eyes.CLOSED; po.squash += 0.12 * sstep(u / 0.1); po.mouth = Mouth.CAT }
        else if (u < 0.68) {
          po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG; po.lookX = this.teleDx > 0 ? -1 : 1
          if (sitting && u >= 0.3 && u <= 0.6) po.armR = 130 + 25 * Math.sin(t * 12)
        } else { po.eyes = Eyes.HAPPY; po.mouth = Mouth.CAT }
        break
      case Gift.GIANT:
        po.gift = u
        if (u < 0.1) { po.squash += 0.14 * sstep(u / 0.1); po.eyes = Eyes.CLOSED }
        else if (u < 0.8) {
          po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG; po.blush = 1
          // two heavy happy stomps
          const st = Math.max(0, 1 - Math.abs(u - 0.38) / 0.05, 1 - Math.abs(u - 0.55) / 0.05)
          po.squash += 0.16 * st
        } else { po.eyes = Eyes.HAPPY; po.mouth = Mouth.CAT }
        break
      case Gift.TINY:
        po.eyes = Eyes.WIDE; po.mouth = Mouth.OPEN
        if (u >= 0.14 && u <= 0.8) { po.walkAmt = 1; po.walk = t * 22; po.legsHidden = false; po.earDroop = 0.3 }
        break
      case Gift.SHIELD:
        po.gift = u; po.eyes = u < 0.12 ? Eyes.CLOSED : Eyes.HAPPY; po.mouth = Mouth.SMILE
        if (sitting && u < 0.86) { const k = sstep(u / 0.12); po.armL = 18 + 80 * k; po.armR = 18 + 80 * k }
        break
      case Gift.ZOOM: po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG; po.blush = 1; break
      case Gift.COPIES:
        po.eyes = Eyes.HAPPY; po.mouth = Mouth.BIG
        // a little dance the copies copy
        po.squash += 0.06 * Math.sin(t * 9)
        if (sitting) { po.armL = 60 + 60 * Math.sin(t * 4.5); po.armR = 60 - 60 * Math.sin(t * 4.5) }
        break
      case Gift.QUAKE:
        po.gift = u
        if (u < 0.36) {
          const k = sstep(u / 0.3); po.lift = 0.1 * k; po.squash -= 0.14 * k; po.eyes = Eyes.CLOSED; po.mouth = Mouth.CAT
          if (sitting) { po.armL = 18 + 130 * k; po.armR = 18 + 130 * k }
        } else if (u < 0.46) { po.squash += 0.24 * (1 - (u - 0.36) / 0.1); po.eyes = Eyes.WIDE; po.mouth = Mouth.BIG }
        else { po.eyes = Eyes.HAPPY; po.mouth = Mouth.SMILE }
        break
      case Gift.HEAL:
        po.gift = 1; po.eyes = Eyes.CLOSED; po.mouth = Mouth.SMILE; po.blush = 1
        if (sitting) { po.armL = 70; po.armR = 70 }
        break
      case Gift.LIFT:
        po.gift = u; po.eyes = u < 0.84 ? Eyes.WIDE : Eyes.HAPPY; po.mouth = Mouth.CAT; po.lookY = -0.6; po.lookX = 0.6
        if (sitting && u < 0.86) po.armR = 40 + 100 * sstep(u / 0.16)
        break
      case Gift.ECHO:
        po.gift = u
        if (u < 0.24) { po.squash -= 0.1 * sstep(u / 0.2); po.mouth = Mouth.OPEN; po.eyes = Eyes.OPEN }
        else if (u < 0.8) { po.mouth = Mouth.BIG; po.eyes = Eyes.CLOSED; po.shiver = 0.2; po.earDroop = -0.2 }
        else { po.mouth = Mouth.CAT; po.eyes = Eyes.HAPPY }
        break
      case Gift.STILL:
        po.gift = u; po.mouth = Mouth.CAT
        po.eyes = u >= 0.24 && u <= 0.8 ? Eyes.HAPPY : Eyes.SPARKLE
        if (sitting && u < 0.24) po.armR = 40 + 100 * sstep(u / 0.2)
        break
      case Gift.CLOVER:
        po.gift = u; po.lookY = -1; po.blush = 1
        po.eyes = u < 0.15 ? Eyes.CLOSED : Eyes.SPARKLE; po.mouth = u < 0.15 ? Mouth.CAT : Mouth.BIG
        if (sitting && u > 0.1 && u < 0.7) po.armR = 120 + 20 * Math.sin(t * 8)
        break
      case Gift.FIREFLIES:
        po.gift = u; po.mouth = Mouth.OPEN; po.eyes = Eyes.SPARKLE; po.blush = 1
        // follows them round with its eyes
        po.lookX = Math.cos(t * 1.6); po.lookY = -0.3 + 0.3 * Math.sin(t * 1.6)
        if (sitting && u >= 0.3 && u <= 0.7) po.armR = 90 + 40 * Math.sin(t * 3)
        break
      case Gift.CHARM:
        po.gift = u; po.blush = 1; po.mouth = Mouth.CAT
        po.eyes = u < 0.12 ? Eyes.CLOSED : Eyes.HEART
        po.tilt += 6 * Math.sin(t * 3) * sstep(u / 0.2)
        break
      case Gift.STRETCH:
        po.legsHidden = false
        if (u < 0.12) { po.eyes = Eyes.CLOSED; po.mouth = Mouth.CAT }
        else if (u < 0.62) { po.eyes = Eyes.WIDE; po.mouth = Mouth.OPEN; po.earDroop = 0.4 }
        else { po.eyes = Eyes.HAPPY; po.mouth = Mouth.BIG }
        break
      case Gift.FLOAT: {
        const up = u >= 0.12 && u <= 0.9
        if (u < 0.12) { po.squash += 0.12 * sstep(u / 0.1); po.eyes = Eyes.CLOSED }
        else if (up) {
          po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG; po.blush = 1
          // limbs out, drifting, ears up
          po.legsHidden = false; po.dangle = 0.4; po.earDroop = -0.3
          po.armL = 110 + 15 * Math.sin(t * 2.5); po.armR = 110 - 15 * Math.sin(t * 2.5)
          po.tilt += 8 * Math.sin(t * 1.4)
        } else { po.squash += 0.1 * (1 - (u - 0.9) / 0.1); po.eyes = Eyes.HAPPY }
        break
      }
      case Gift.STONE:
        if (u < 0.08) { po.eyes = Eyes.CLOSED; po.squash += 0.06 }
        else if (u < 0.8) { po.eyes = Eyes.CLOSED; po.mouth = Mouth.CAT; po.blush = 0; po.earWiggle = 0 }
        else { po.eyes = Eyes.HAPPY; po.mouth = Mouth.BIG }
        break
      case Gift.STARFALL:
        po.gift = u; po.lookX = 1
        po.eyes = u < 0.2 ? Eyes.CLOSED : Eyes.SPARKLE; po.mouth = u < 0.25 ? Mouth.CAT : Mouth.BIG
        po.lookY = u < 0.5 ? -0.8 : 0.2
        if (sitting && u < 0.62) po.armR = 40 + 120 * sstep(u / 0.22)
        break
      case Gift.SHAPESHIFT: po.eyes = Eyes.HAPPY; po.mouth = Mouth.CAT; po.blush = 1; break
      default: break
    }
  }

  // ------------------------------------------------------------------ effects (giftFx)
  spawn(kind, x, y, size, o = {}) {
    const p = Object.assign({ kind, x, y, vx: 0, vy: 0, life: 0, max: 1.2, size, rot: 0, vr: 0, color: 0, gravity: 0 }, o)
    this.fx.push(p)
    return p
  }

  burst(kind, x, y, size, n, speed, colors) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 2 * PI
      const sp = speed * (0.5 + rnd() * 0.7)
      this.spawn(kind, x, y, size * (0.7 + rnd() * 0.6), {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - speed * 0.4,
        vr: (rnd() - 0.5) * 8, rot: rnd() * 6, max: 0.8 + rnd() * 0.6,
        color: colors ? colors[i % colors.length] : 0,
      })
    }
  }

  poof(x, y, size) { this.spawn('POOF', x, y, size, { max: 0.45, rot: rnd() * 6 }) }
  twinkles(n) { this.burst('SPARK', this.x + this.giftDx, this.y - this.bodyH() * 0.5, this.size * 0.12, n, 60 * this.dp, [0xFFFFFFFF, 0xFFE8F3FF]) }
  dust(k, n) {
    const dp = this.dp
    for (let i = 0; i < n; i++) {
      const sd = i % 2 === 0 ? 1 : -1
      this.spawn('PUFF', this.x + sd * this.halfW() * this.giftScale * (0.6 + rnd() * 0.5), this.y - 2 * dp, this.size * 0.16 * k, {
        vx: sd * (40 + rnd() * 40) * dp * k, vy: -20 * dp, max: 0.6,
      })
    }
  }

  giftFx() {
    const u = clamp(this.actT / Math.max(0.01, this.actDur), 0, 1)
    const dp = this.dp, size = this.size, x = this.x, y = this.y
    switch (this.gift) {
      case Gift.THUNDER: if (this.giftStep === 0 && u > 0.54) {
        // where the bolt lands, beside it: a little burst of sparks on the ground
        this.giftStep = 1
        const gx = x + this.facing * 0.52 * size
        this.burst('SPARK', gx, y - 2 * dp, size * 0.16, 7, 170 * dp, [0xFFFFD84A, 0xFFFFF1A8])
        this.spawn('PUFF', gx, y - 4 * dp, size * 0.16, { vy: -30 * dp, max: 0.7 })
      } break
      case Gift.BLINK:
        if (this.giftStep === 0 && u > 0.18) { this.giftStep = 1; this.burst('STAR', x, y - this.bodyH() * 0.5, size * 0.16, 8, 150 * dp, [0xFFFFF1B8, 0xFFFFD36A]) }
        if (this.giftStep === 1 && u > 0.6) { this.giftStep = 2; this.facing = -this.facing; this.burst('STAR', x, y - this.bodyH() * 0.5, size * 0.14, 6, 110 * dp, [0xFFFFF1B8, 0xFFFFD36A]) }
        break
      case Gift.BLOOM: if (u < 0.85 && rnd() < 0.1) { // (the engine: 0.4 a step; fewer here, at 60 frames a second)
        const fx0 = x + (rnd() - 0.5) * size * 1.3
        const cols = [0xFFFFF4F0, 0xFFFFC2CF, 0xFFFFE08A]
        this.spawn('FLOWER', fx0, y - 1 * dp, size * (0.14 + rnd() * 0.06), { max: 2.4, color: cols[Math.floor(rnd() * 3)] })
      } break
      case Gift.SPARKS: if (rnd() < 0.35) {
        this.spawn('SPARK', x - this.facing * size * 0.35, y - this.bodyH() * 0.4, size * 0.12, { vy: -70 * dp, vx: -this.facing * 30 * dp, max: 0.7, color: 0xFFFFB347 })
      } break
      case Gift.FLY: if (this.giftStep === 0 && u > 0.15) {
        this.giftStep = 1
        this.spawn('PUFF', x, y - 2 * dp, size * 0.18, { max: 0.6 })
      } break
      case Gift.TELEPORT: {
        const mid = y - this.bodyH() * 0.45
        const at = [0.1, 0.165, 0.66, 0.725]
        if (this.giftStep < 4 && u > at[this.giftStep]) {
          const there = this.giftStep === 1 || this.giftStep === 2
          this.poof(x + (there ? this.teleDx : 0), mid, size * (this.giftStep % 2 === 0 ? 0.55 : 0.42))
          this.giftStep++
        }
        break
      }
      case Gift.VANISH:
        if (this.giftStep === 0 && u > 0.04) { this.giftStep = 1; this.twinkles(4) }
        if (this.giftStep === 1 && u > 0.82) { this.giftStep = 2; this.twinkles(4) }
        break
      case Gift.GIANT:
        if (this.giftStep === 0 && u > 0.11) { this.giftStep = 1; this.dust(0.5, 3) }
        if (this.giftStep === 1 && u > 0.38) { this.giftStep = 2; this.dust(1.1, 4) }
        if (this.giftStep === 2 && u > 0.55) { this.giftStep = 3; this.dust(1.1, 4) }
        if (this.giftStep === 3 && u > 0.82) { this.giftStep = 4; this.poof(x, y - this.bodyH() * 0.6, size * 0.6) }
        break
      case Gift.TINY:
        if (this.giftStep === 0 && u > 0.06) { this.giftStep = 1; this.poof(x, y - this.bodyH() * 0.4, size * 0.4) }
        if (this.giftStep === 1 && u > 0.82) { this.giftStep = 2; this.poof(x, y - this.bodyH() * 0.4, size * 0.45) }
        if (u >= 0.14 && u <= 0.8 && rnd() < 0.4) this.spawn('PUFF', x + this.giftDx, y - 1 * dp, size * 0.08, { max: 0.4 })
        break
      case Gift.ZOOM: if (this.trailT > 0.3 && rnd() < 0.7) {
        this.spawn('PUFF', x + this.trailX[2], y - 2 * dp, size * 0.14, { max: 0.5, vx: -(this.giftDx - this.trailX[0]) * 0.5 })
      } break
      case Gift.COPIES: {
        const off = 1.15 * size
        if (this.giftStep === 0 && u > 0.03) { this.giftStep = 1; this.poof(x - off, y - this.bodyH() * 0.45, size * 0.4); this.poof(x + off, y - this.bodyH() * 0.45, size * 0.4) }
        if (this.giftStep === 1 && u > 0.9) { this.giftStep = 2; this.poof(x, y - this.bodyH() * 0.45, size * 0.35) }
        break
      }
      case Gift.QUAKE: if (this.giftStep === 0 && u > 0.38) {
        this.giftStep = 1
        this.spawn('RING', x, y, size * 0.5, { max: 0.9 })
        this.dust(1, 4)
      } break
      case Gift.HEAL: if (this.giftStep === 0 && u > 0.15) {
        this.giftStep = 1
        this.burst('HEART', x, y - this.bodyH() * 0.9, size * 0.16, 4, 70 * dp, [0xFFF29BB0, 0xFF79CFA6])
      } break
      case Gift.CLOVER: if (this.giftStep === 0 && u > 0.14) {
        this.giftStep = 1
        this.burst('SPARK', x, y - this.bodyH() * 1.35, size * 0.12, 5, 80 * dp, [0xFF7CC783, 0xFFFFE9A8])
      } break
      case Gift.STRETCH:
        if (this.giftStep === 0 && u > 0.14) { this.giftStep = 1; this.dust(0.6, 2) }
        if (this.giftStep === 1 && u > 0.7) { this.giftStep = 2; this.dust(0.5, 2) }
        break
      case Gift.FLOAT:
        if (this.giftStep === 0 && u > 0.1) { this.giftStep = 1; this.dust(0.8, 4) }
        if (this.giftStep === 1 && u > 0.91) { this.giftStep = 2; this.dust(0.6, 2); this.spawn('RING', x, y, size * 0.35, { max: 0.6 }) }
        if (u >= 0.15 && u <= 0.85 && rnd() < 0.25) {
          // little pebbles float up off the ground under it
          this.spawn('PUFF', x + (rnd() - 0.5) * size, y - 1 * dp, size * 0.05, { vy: -36 * dp, max: 1.1, color: 0xFFB9AE9F })
        }
        break
      case Gift.STONE:
        if (this.giftStep === 0 && u > 0.2) { this.giftStep = 1; this.twinkles(3) }
        if (this.giftStep === 1 && u > 0.8) {
          this.giftStep = 2
          // shakes it off: grey flakes fly
          this.burst('SPARK', x, y - this.bodyH() * 0.5, size * 0.1, 6, 120 * dp, [0xFF9E9A96, 0xFFC9C4BE])
          this.dust(0.6, 2)
        }
        break
      case Gift.STARFALL: if (this.giftStep === 0 && u > 0.6) {
        this.giftStep = 1
        // where the stars come down: a few twinkles on the ground ahead of it
        for (let k = 0; k <= 2; k++) {
          const gx = x + this.facing * (0.7 + 0.35 * k) * size
          this.burst('SPARK', gx, y - 2 * dp, size * 0.1, 3, 60 * dp, [0xFFFFE9A8, 0xFF8E8FE6])
        }
      } break
      case Gift.SHAPESHIFT: {
        const mid = y - this.bodyH() * 0.45
        if (this.giftStep === 0 && u > 0.13) { this.giftStep = 1; this.poof(x, mid, size * 0.6) }
        if (this.giftStep === 1 && u > 0.78) { this.giftStep = 2; this.poof(x, mid, size * 0.6) }
        break
      }
      case Gift.NONE: if (this.giftStep === 0 && u > 0.84) { this.giftStep = 1; this.dust(0.5, 2) } break
      default: break
    }
  }

  // ------------------------------------------------------------------ drawing (drawGifted, then the particles)
  draw(c, time) {
    if (!this.look) return
    if (this.hidden) { for (const p of this.fx) drawParticle(c, p); return }
    const po = this.buildPose(time)
    const y = this.y, s = this.size * this.giftScale
    const r = this.renderer
    const tm = this.frozenAt >= 0 ? this.frozenAt : time
    if (this.giftSX !== 1) {
      // Stretch: longer and a little flatter, from its back end
      const sx = this.giftSX
      const back = this.x + this.giftDx - po.facing * this.halfW() * 0.7
      c.save(); c.scale(sx, 1 - (sx - 1) * 0.16, back, y + this.giftDy)
      po.alpha = this.giftAlpha
      r.draw(c, this.look, po, this.x + this.giftDx, y + this.giftDy, s, tm)
      c.restore()
    } else {
      const a = this.giftAlpha
      if (this.trailT > 0.05) for (let k = 2; k >= 0; k--) {
        po.alpha = a * this.trailT * (0.32 - 0.09 * k)
        r.draw(c, this.look, po, this.x + this.trailX[k], y + this.giftDy, s, tm)
      }
      if (this.copies > 0.01) for (const sd of [-1, 1]) {
        po.alpha = a * Math.min(1, this.copies * 1.6)
        r.draw(c, this.look, po, this.x + sd * 1.15 * this.size * this.copies, y + this.giftDy, s * (0.7 + 0.3 * this.copies), tm)
      }
      po.alpha = a
      if (a > 0.003) r.draw(c, this.look, po, this.x + this.giftDx, y + this.giftDy, s, tm)
    }
    for (const p of this.fx) drawParticle(c, p)
  }
}

// ------------------------------------------------------------------ Fx.kt particles
const fxFill = new Paint(Paint.ANTI_ALIAS_FLAG)
const fxStroke = (() => { const p = new Paint(Paint.ANTI_ALIAS_FLAG); p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; p.strokeJoin = Paint.Join.ROUND; return p })()
const fxPath = new Path()
const fxRect = new RectF()

function withA(c, a) {
  const base = (c >>> 24) & 0xFF
  return ((c & 0x00FFFFFF) | (clamp(Math.trunc(base * a), 0, 255) << 24)) >>> 0
}
function fade(p) {
  const t = p.life / p.max
  const inT = Math.min(p.life / 0.12, 1)
  return (t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1) * inT
}
function heartPath() {
  fxPath.reset()
  fxPath.moveTo(0, 0.4)
  fxPath.cubicTo(-0.7, -0.05, -0.3, -0.52, 0, -0.18)
  fxPath.cubicTo(0.3, -0.52, 0.7, -0.05, 0, 0.4)
  fxPath.close()
}
function star(points, outer, inner) {
  fxPath.reset()
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = -PI / 2 + i * PI / points
    const px = Math.cos(a) * r, py = Math.sin(a) * r
    if (i === 0) fxPath.moveTo(px, py); else fxPath.lineTo(px, py)
  }
  fxPath.close()
}
function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1, x = t - 1; return 1 + c3 * x * x * x + c1 * x * x }

function drawParticle(c, p) {
  const a = clamp(fade(p), 0, 1)
  const s = p.size
  const fill = fxFill, stroke = fxStroke
  const ink = ((0xFF2B2235 & 0x00FFFFFF) | (Math.trunc(a * 255) << 24)) >>> 0
  switch (p.kind) {
    case 'HEART':
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot * 6); c.scale(s, s)
      fill.color = withA(p.color !== 0 ? p.color : 0xFFFF4D6D, a)
      heartPath(); c.drawPath(fxPath, fill)
      stroke.color = ink; stroke.strokeWidth = 0.09; c.drawPath(fxPath, stroke)
      c.restore()
      break
    case 'SPARK': case 'STAR': {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot * 30)
      const col = p.color !== 0 ? p.color : p.kind === 'STAR' ? 0xFFFFC93C : 0xFFFFE27A
      fill.color = withA(col, a)
      star(p.kind === 'STAR' ? 5 : 4, s * 0.5, s * (p.kind === 'STAR' ? 0.22 : 0.12))
      c.drawPath(fxPath, fill)
      if (p.kind === 'STAR') { stroke.color = ink; stroke.strokeWidth = s * 0.06; c.drawPath(fxPath, stroke) }
      c.restore()
      break
    }
    case 'POOF': {
      // a cartoon poof: a puff, a ring of little clouds, then dots that shrink away
      const t = p.life / p.max
      const ringR = s * (0.18 + 0.62 * Math.sqrt(t))
      const blob = s * 0.2 * (t < 0.12 ? t / 0.12 : 1 - 0.85 * ((t - 0.12) / 0.88))
      const inkA = clamp(0.45 * (1 - t), 0, 1)
      stroke.color = withA(0xFF2B2235, inkA); stroke.strokeWidth = Math.max(1, s * 0.025)
      fill.color = 0xFFFBF8F3
      if (t < 0.35) {
        const cr = s * 0.32 * (1 - t / 0.35)
        c.drawCircle(p.x, p.y, cr, fill); c.drawCircle(p.x, p.y, cr, stroke)
      }
      const n = 7
      for (let i = 0; i < n; i++) {
        const ang = p.rot + i * 2 * PI / n
        const bx = p.x + Math.cos(ang) * ringR, by = p.y + Math.sin(ang) * ringR * 0.82
        const br = blob * (0.8 + 0.35 * ((i * 37) % 5) / 4)
        if (br > 0.4) { c.drawCircle(bx, by, br, fill); c.drawCircle(bx, by, br, stroke) }
      }
      break
    }
    case 'RING': {
      // a ripple along the ground: a flat ring that spreads and fades
      const t = p.life / p.max
      const r = s * (0.4 + 3.2 * t)
      stroke.color = withA(0xFF2B2235, 0.45 * (1 - t)); stroke.strokeWidth = Math.max(1, s * 0.05 * (1 - t * 0.5))
      fxRect.set(p.x - r, p.y - r * 0.16, p.x + r, p.y + r * 0.16)
      c.drawOval(fxRect, stroke)
      break
    }
    case 'PUFF': {
      // a soft dust wisp: small, translucent, no hard outline
      const t = p.life / p.max
      fill.color = withA(p.color !== 0 ? p.color : 0xFFF4F0FA, a * 0.55 * (1 - t))
      const r = s * (0.22 + t * 0.3)
      c.drawCircle(p.x, p.y, r, fill)
      break
    }
    case 'FLOWER': {
      // a little flower pops up from the ground, then wilts away
      const t = p.life / p.max
      const grow = easeOutBack(Math.min(t / 0.18, 1))
      c.save(); c.translate(p.x, p.y); c.scale(s * grow, s * grow)
      fill.color = withA(p.color !== 0 ? p.color : 0xFFFFF4F0, a)
      for (let k = 0; k < 5; k++) { const an = k * 1.2566 - 1.5708; c.drawCircle(Math.cos(an) * 0.2, Math.sin(an) * 0.2, 0.17, fill) }
      stroke.color = withA(0xFF8E6E5A, a * 0.7); stroke.strokeWidth = 0.05
      for (let k = 0; k < 5; k++) { const an = k * 1.2566 - 1.5708; c.drawCircle(Math.cos(an) * 0.2, Math.sin(an) * 0.2, 0.17, stroke) }
      fill.color = withA(0xFFF6C443, a)
      c.drawCircle(0, 0, 0.11, fill)
      c.restore()
      break
    }
    default: break
  }
}
