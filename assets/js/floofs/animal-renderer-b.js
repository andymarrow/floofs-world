// Port of app/thematic/character/AnimalRenderer.kt, PART B: lines 1395–2691 (tail, head, ears, markings, face).
// See tools/PORTING.md. Keep in sync line by line. Mixed into the same object as part A (animal-renderer-a.js)
// and the gifts part (animal-renderer-gifts.js).
import { Path, Matrix, clamp, ktInt } from './android.js'
import { Hat, Eyes, Mouth, Wear, Colors } from './look.js'
import { Kind, Ears, Tail, Coat, Fur, Gift } from './breeds.js'
import {
  T_BODY, T_HEAD, T_LEG, T_TAIL, T_EAR, T_FOOT, T_INNER, T_BIB, T_WEAR, T_BELL, T_WING, T_CLOUD,
  SIT, LOAF, HANG, DANGLE, WALK,
} from './animal-renderer-a.js'

// Class fields declared in lines 1395–2691, in declaration order.
export function fields(self) {
  self.tailX = new Array(12).fill(0)
  self.tailY = new Array(12).fill(0)
  self.hideOp = new Path()
  self.hideRect = new Path()

  self.wag = 0

  // right half of the head, as quads: control, point (in head widths/heights); k = cheek fluff
  self.headQ = new Array(48).fill(0)

  self.look = null
  self.headM = new Matrix()

  self.tailN = 0
  self.tailW = 0.07

  self.headLocal = new Path()

  // ---------------- dogs: a muzzle you can boop, a big nose, a happy panting tongue
  self.mzY = 0; self.mzRX = 0; self.mzRY = 0
}

export const methods = {

  // ------------------------------------------------------------------ tail
  tailColor(b) {
    switch (b.fur) {
      case Fur.POINTS: case Fur.MITTED: return b.dark
      case Fur.BICOLOR: return b.dark
      default: return b.base
    }
  },

  /** The part of [body] above [y]: what a tail lying on the floor disappears behind. */
  behind(body, y) {
    this.hideRect.reset()
    this.hideRect.addRect(-2, -3, 2, y, Path.Direction.CW)
    const out = this.path()
    out.op(body, this.hideRect, Path.Op.INTERSECT)
    return out
  },

  tail(b, pose, mo, time, ch, up, posture) {
    if (b.tail === Tail.TINY) return null
    if (b.tail === Tail.STUB && posture !== WALK) return null
    const n = 9
    const tailX = this.tailX, tailY = this.tailY
    const sway = clamp(pose.tail * 0.6 + mo.tip * 0.4, -1, 1)
    const tw = mo.tip
    if (b.tail === Tail.COTTON) {
      // a bunny's cotton puff
      const px = posture === WALK ? -0.3 * b.long : 0.26
      const py = posture === WALK ? -0.3 : -0.1
      return this.furry(this.oval(px, py, 0.07, 0.065), 0.02, 0.025, b.seed + 91, null, /* sweep = */ 0.3, /* lock = */ 0.9)
    }
    if (b.tail === Tail.CURL && posture !== HANG && posture !== DANGLE) {
      // curled up over the back: a fluffy loop that bounces as they move
      let cx; let cy
      if (posture === WALK) { cx = -0.22 * b.long; cy = this.torsoTop - 0.07 } else { cx = 0.25 * ch; cy = -0.36 + (posture === LOAF ? 0.08 : 0) }
      const r = 0.08 + this.wag * 0.006
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1)
        const a = (posture === WALK ? 0.3 : 2.6) - t * 4.6
        const rr = r * (1 - 0.35 * t)
        tailX[i] = cx + Math.cos(a) * rr * (posture === WALK ? -1 : 1)
        tailY[i] = cy + Math.sin(a) * rr - 0.01 * t
      }
      const p = this.path()
      this.tailN = n; this.tailW = 0.05
      this.tube(tailX, tailY, n, 0.085, 0.05, p)
      const a = this.coatAmp(b) * 0.7 + 0.008
      return this.furry(p, a, 0.034, b.seed * 17 + posture, null, /* sweep = */ 0.2, /* lock = */ 0.95)
    }
    if ((posture === SIT || posture === LOAF) && up > 0.5) {
      // raised like a question mark behind the shoulder, the tip curling with the mood
      const pts = [
        0.2, -0.2, 0.34, -0.28, 0.4, -0.42, 0.41, -0.56, 0.39, -0.68,
        0.35, -0.78, 0.29, -0.84, 0.23, -0.85, 0.2, -0.81,
      ]
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1)
        tailX[i] = pts[i * 2] * (0.9 + 0.1 * ch) + sway * 0.05 * t * t + Math.sin(time * 1.8) * 0.012 * t
        tailY[i] = pts[i * 2 + 1]
      }
    } else if (posture === SIT || posture === LOAF) {
      // resting: out from behind the right haunch, along the floor, tip curled up
      const w = this.haunchW
      const pts = [
        0.55, -0.26, 0.86, -0.2, 1.04, -0.11, 1.04, -0.04, 0.88, -0.02,
        0.66, -0.022, 0.46, -0.03, 0.33, -0.055, 0.31, -0.1,
      ]
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1)
        tailX[i] = pts[i * 2] * w + (i >= n - 2 ? tw * 0.025 : 0)
        tailY[i] = pts[i * 2 + 1] - (i === n - 1 ? Math.max(0, tw) * 0.02 : 0)
        if (posture === LOAF) tailY[i] += 0.004
        // a dog sweeps the floor with it
        if (i >= 3) { const k = (i - 3) / (n - 4); tailX[i] += this.wag * 0.07 * k; tailY[i] -= Math.abs(this.wag) * 0.035 * k * k }
      }
    } else if (posture === HANG || posture === DANGLE) {
      for (let i = 0; i < n; i++) {
        // hanging straight down between the legs, swinging behind the body
        const t = i / (n - 1)
        tailX[i] = 0.05 + 0.04 * t + (pose.legSwing * 1.8 + Math.sin(time * 1.7) * 0.03) * t * t
        tailY[i] = -0.2 + 0.34 * t - 0.04 * t * t * (1 + tw)
      }
    } else {
      for (let i = 0; i < n; i++) {
        // walking: up and back, a soft S that sways with each step
        const t = i / (n - 1)
        const bx = -0.27 * b.long - 0.02
        const by = -(0.24 * b.legs + 0.22)
        tailX[i] = bx - 0.1 * t - 0.06 * Math.sin(t * 3) + Math.sin(time * 2.4 + t * 2) * 0.03 * t + sway * 0.04 * t + this.wag * 0.08 * t
        tailY[i] = by - 0.36 * t + 0.1 * t * t
      }
    }
    const p = this.path()
    let w0, w1
    switch (b.tail) {
      case Tail.PLUME: w0 = 0.1; w1 = 0.11; break
      case Tail.RINGED: w0 = 0.13; w1 = 0.1; break
      case Tail.OTTER: w0 = 0.12; w1 = 0.04; break
      case Tail.WHIP: w0 = 0.06; w1 = 0.03; break
      case Tail.STUB: w0 = 0.075; w1 = 0.07; break
      default: w0 = 0.07; w1 = 0.058
    }
    const count = b.tail === Tail.STUB ? 3 : n
    this.tailN = count; this.tailW = w1
    this.tube(tailX, tailY, count, w0, w1, p)
    const a = b.tail === Tail.PLUME ? this.coatAmp(b) * 0.65 + 0.008 : this.coatAmp(b) * 0.6
    return this.furry(p, a, b.tail === Tail.PLUME ? 0.036 : 0.024, b.seed * 17 + posture,
      (_x, _y, _nx, _ny) => b.tail === Tail.PLUME ? 1 : this.coatAll(b) + 0.2, /* sweep = */ 0.2, /* lock = */ b.tail === Tail.PLUME ? 0.95 : 0.45)
  },

  // ------------------------------------------------------------------ head
  /** The head with its cheek ruff: three soft flicks of fur on each side below the eyes. */
  headOutline(b, out) {
    const hw = this.hw, hh = this.hh
    if (b.kind === Kind.CAPYBARA) {
      // a soft long face: a rounded forehead, full cheeks, then a big blunt snout
      out.moveTo(0, -hh)
      out.cubicTo(hw * 0.62, -hh, hw * 0.92, -hh * 0.86, hw * 0.97, -hh * 0.36)
      out.cubicTo(hw * 1.02, hh * 0.08, hw * 1.0, hh * 0.42, hw * 0.9, hh * 0.68)
      out.cubicTo(hw * 0.8, hh * 0.98, hw * 0.5, hh * 1.1, 0, hh * 1.1)
      out.cubicTo(-hw * 0.5, hh * 1.1, -hw * 0.8, hh * 0.98, -hw * 0.9, hh * 0.68)
      out.cubicTo(-hw * 1.0, hh * 0.42, -hw * 1.02, hh * 0.08, -hw * 0.97, -hh * 0.36)
      out.cubicTo(-hw * 0.92, -hh * 0.86, -hw * 0.62, -hh, 0, -hh)
      out.close()
      return
    }
    const coatK = b.coat === Coat.BALD ? 0 : b.coat === Coat.SHORT ? 0.62 : b.coat === Coat.FLUFFY ? 0.95 : 1.25
    let k
    switch (b.kind) {
      case Kind.DOG: k = (b.coat === Coat.SHORT || b.coat === Coat.BALD) ? 0.22 : b.coat === Coat.FLUFFY ? 0.8 : 1.25; break
      case Kind.RED_PANDA: k = 1.3; break
      case Kind.HAMSTER: k = 0.85; break
      case Kind.OTTER: k = 0.3; break
      case Kind.BUNNY: k = 0.5; break
      default: k = coatK * (b.flat > 0.5 ? 1.15 : 1)
    }
    const chin = (b.kind === Kind.CAT && b.ears === Ears.BIG && b.fur === Fur.POINTS) ? 0.8
      : b.kind === Kind.HAMSTER ? 1.18
      : b.kind === Kind.OTTER ? 1.1
      : b.kind === Kind.DOG ? 0.94 + 0.1 * b.flat
      : b.flat > 0.5 ? 1.08
      : 1
    const longFace = b.kind === Kind.DOG ? 1 + 0.16 * b.muzzle : 1
    const q = [
      0.55, -1.0, 0.82, -0.72,
      1.02, -0.48, 0.99, -0.12,
      1.0 + 0.07 * k, 0.06, 1.0 + 0.16 * k, 0.24 + 0.06 * k,
      1.0, 0.18, 0.97, 0.3,
      1.0 + 0.08 * k, 0.4, 1.0 + 0.12 * k, 0.58 + 0.05 * k,
      0.93, 0.52, 0.86, 0.6,
      0.87 + 0.04 * k, 0.7, 0.84 + 0.07 * k, 0.86 + 0.03 * k,
      0.74, 0.8, 0.6, 0.86,
      0.32, 1.02, 0, 1.0,
    ]
    const headQ = this.headQ
    const n = ktInt(q.length / 4)
    for (let i = 0; i < n; i++) {
      const cy = q[i * 4 + 1]; const py = q[i * 4 + 3]
      headQ[i * 4] = q[i * 4] * hw * (cy > 0.5 ? chin : 1)
      headQ[i * 4 + 1] = cy * hh * (cy > 0.3 ? longFace : 1)
      headQ[i * 4 + 2] = q[i * 4 + 2] * hw * (py > 0.5 ? chin : 1)
      headQ[i * 4 + 3] = py * hh * (py > 0.3 ? longFace : 1)
    }
    out.moveTo(0, -hh)
    for (let i = 0; i < n; i++) out.quadTo(headQ[i * 4], headQ[i * 4 + 1], headQ[i * 4 + 2], headQ[i * 4 + 3])
    // the left half: the same quads mirrored and walked backwards
    for (let i = n - 1; i >= 0; i--) {
      const px = i === 0 ? 0 : -headQ[(i - 1) * 4 + 2]
      const py = i === 0 ? -hh : headQ[(i - 1) * 4 + 3]
      out.quadTo(-headQ[i * 4], headQ[i * 4 + 1], px, py)
    }
    out.close()
  },

  headShape(b, out) {
    const w = this.hw; const hgt = this.hh
    const chin = (b.kind === Kind.CAT && b.ears === Ears.BIG && b.fur === Fur.POINTS) ? 0.75  // wedge
      : b.flat > 0.5 ? 1.08
      : 1
    out.moveTo(0, -hgt)
    out.cubicTo(w * 0.56, -hgt, w * 0.92, -hgt * 0.78, w * 0.98, -hgt * 0.16)
    out.cubicTo(w * 1.03, hgt * 0.28, w * 0.86 * chin, hgt * 0.72, w * 0.52 * chin, hgt * 0.9)
    out.cubicTo(w * 0.28 * chin, hgt * 1.0, -w * 0.28 * chin, hgt * 1.0, -w * 0.52 * chin, hgt * 0.9)
    out.cubicTo(-w * 0.86 * chin, hgt * 0.72, -w * 1.03, hgt * 0.28, -w * 0.98, -hgt * 0.16)
    out.cubicTo(-w * 0.92, -hgt * 0.78, -w * 0.56, -hgt, 0, -hgt)
    out.close()
  },

  headMatrix(rot, ex, ey, flip = 1) {
    const mx = this.mx
    mx.reset()
    mx.postScale(flip, 1)
    mx.postRotate(rot)
    mx.postTranslate(ex, ey)
    mx.postScale(this.hScale, this.hScale)
    mx.postRotate(this.hRot)
    mx.postTranslate(this.hx, this.hy)
  },

  hangingEars(b) {
    return b.ears === Ears.DROP || b.ears === Ears.FLOP || b.ears === Ears.FLUFFY ||
      b.ears === Ears.LOP || b.ears === Ears.ROSE || b.ears === Ears.FOLD
  },

  /** Collars, bells, scarves and bow ties: the pet versions of the wardrobe. */
  neckwear(look) {
    const l = look
    if (l == null) return
    const bell = l.worn(Wear.BELL); const scarf = l.worn(Wear.SCARF); const bow = l.worn(Wear.BOWTIE)
    if (bell == null && scarf == null && bow == null) return
    const hw = this.hw, hh = this.hh, mx = this.mx
    const ny = hh * 0.86
    const nw = hw * 0.62
    if (scarf != null) {
      // a knitted scarf wrapped under the chin, one end hanging down the chest
      const band = this.path()
      band.moveTo(-nw * 1.05, ny - 0.01)
      band.quadTo(0, ny + 0.06, nw * 1.05, ny - 0.01)
      band.lineTo(nw * 1.08, ny + 0.055)
      band.quadTo(0, ny + 0.135, -nw * 1.08, ny + 0.055)
      band.close()
      const tailP = this.path()
      tailP.moveTo(nw * 0.3, ny + 0.07)
      tailP.lineTo(nw * 0.7, ny + 0.06)
      tailP.lineTo(nw * 0.76, ny + 0.24)
      tailP.lineTo(nw * 0.36, ny + 0.24)
      tailP.close()
      this.headMatrix(0, 0, 0)
      const t2 = this.path(); tailP.transform(mx, t2); this.add(t2, scarf.color2, T_WEAR, undefined, /* grain = */ false)
      const b2 = this.path(); band.transform(mx, b2); this.add(b2, scarf.color, T_WEAR, undefined, /* grain = */ false)
    }
    if (bell != null || bow != null) {
      const band = this.path()
      band.moveTo(-nw, ny - 0.02)
      band.quadTo(0, ny + 0.035, nw, ny - 0.02)
      band.lineTo(nw, ny + 0.012)
      band.quadTo(0, ny + 0.068, -nw, ny + 0.012)
      band.close()
      this.headMatrix(0, 0, 0)
      const b2 = this.path(); band.transform(mx, b2); this.add(b2, (bell ?? bow).color, T_WEAR, undefined, /* grain = */ false)
      if (bell != null) {
        const bp = this.oval(0, ny + 0.075, 0.036, 0.034)
        const b3 = this.path(); bp.transform(mx, b3); this.add(b3, 0xFFF2C641, T_BELL, undefined, /* grain = */ false)
      }
      if (bow != null) {
        const bw = this.path()
        bw.moveTo(0, ny + 0.05)
        bw.lineTo(-0.06, ny + 0.02); bw.lineTo(-0.06, ny + 0.085); bw.close()
        bw.moveTo(0, ny + 0.05)
        bw.lineTo(0.06, ny + 0.02); bw.lineTo(0.06, ny + 0.085); bw.close()
        const b3 = this.path(); bw.transform(mx, b3); this.add(b3, bow.color2, T_WEAR, undefined, /* grain = */ false)
      }
    }
  },

  head(b, pose, mo, time, cx, cy, rot, scale = 1) {
    this.hScale = b.head * scale
    const flatK = b.flat > 0.5 ? 1.05 : 1
    switch (b.kind) {
      case Kind.CAPYBARA: this.hw = 0.208; this.hh = 0.212; break
      case Kind.OTTER: this.hw = 0.215; this.hh = 0.165; break
      case Kind.HAMSTER: this.hw = 0.25; this.hh = 0.18; break
      case Kind.DOG: this.hw = 0.235 * (0.94 + 0.12 * b.chonk) * flatK; this.hh = 0.19 * flatK; break
      default: this.hw = 0.245 * (0.92 + 0.16 * b.chonk) * flatK; this.hh = 0.19 * flatK
    }
    this.hx = cx; this.hy = cy
    this.hRot = rot + pose.lookX * 3
    const amp = this.coatAmp(b)

    const droop = this.hanging ? Math.max(pose.earDroop, 0.62) : pose.earDroop
    const flickL = mo.flickL > 0 ? Math.sin(mo.flickL / 0.32 * Math.PI) : 0
    const flickR = mo.flickR > 0 ? Math.sin(mo.flickR / 0.32 * Math.PI) : 0
    const wig = pose.earWiggle * 8

    // standing ears go behind the head
    if (!this.hangingEars(b)) {
      for (const side of [-1, 1]) {
        const flick = side === -1 ? flickL : flickR
        this.standingEar(b, side, droop, flick, wig)
      }
    }

    // the head itself
    const hp = this.path()
    this.headOutline(b, hp)
    const all = this.coatAll(b)
    const hw = this.hw, hh = this.hh
    // long coats get a little more fluff all round; the cheek ruff is already in the outline
    const fh = (b.coat === Coat.LONG || b.coat === Coat.FLUFFY) ? this.furry(hp, amp * 0.6, 0.02, b.seed * 31 + 5, (x, y, _nx, _ny) =>
      (y > -hh * 0.1 && y < hh * 0.9 && Math.abs(x) > hw * 0.8) ? 0
      : y >= hh * 0.8 ? 0.8
      : all * 0.5,
    /* sweep = */ 0.7, this.furLock(b)) : hp
    this.headMatrix(0, 0, 0)
    this.headM.set(this.mx)
    this.neckwear(this.look)
    const head = this.path()
    this.headMatrix(0, 0, 0)
    fh.transform(this.mx, head)
    if (fh !== hp) { const hs = this.path(); hp.transform(this.mx, hs); this.grew(head, hs, amp * 0.6 * 1.3 * this.hScale) }
    this.headPath = head
    this.add(head, this.headColor(b), T_HEAD)
    if (b.yuzu) this.yuzu(pose)
    if (b.gift === Gift.BLOOM) this.bloomCrown(b, pose)

    // hanging and folded ears sit in front, swinging a beat behind the head
    if (this.hangingEars(b)) {
      for (const side of [-1, 1]) {
        const flick = side === -1 ? flickL : flickR
        this.hangingEar(b, side, droop, flick, wig, mo, time)
      }
    }
  },

  /** A yuzu balanced on top of the head, a leaf on top; it makes way for any hat. */
  yuzu(pose) {
    const hat = pose.hat ?? this.look?.hat
    if (hat != null && hat !== Hat.NONE) return
    this.headMatrix(0, 0, -this.hh * 1.0)
    const fruit = this.path(); this.oval(0, -0.05, 0.064, 0.058).transform(this.mx, fruit)
    this.add(fruit, 0xFFF3A93B, T_WEAR, undefined, /* grain = */ false)
    const leaf = this.path()
    leaf.moveTo(0, -0.104)
    leaf.cubicTo(0.018, -0.142, 0.052, -0.146, 0.07, -0.13)
    leaf.cubicTo(0.05, -0.104, 0.022, -0.098, 0, -0.104)
    leaf.close()
    const l2 = this.path(); leaf.transform(this.mx, l2)
    this.add(l2, 0xFF6E9A4B, T_WEAR, undefined, /* grain = */ false)
  },

  standingEar(b, side, droop, flick, wig) {
    const s = side
    const sizeK = b.earSize
    const hw = this.hw, hh = this.hh
    // base width, height, roundness of the tip, and where it sits on the head
    let eb = 0.086; let eh = 0.145; let round = 0
    let ex = s * hw * 0.58; let ey = -hh * 0.7; let lean = 20
    switch (b.ears) {
      case Ears.BIG: eb = 0.1; eh = 0.19; break
      case Ears.SMALL: eb = 0.072; eh = 0.1; round = 0.3; break
      case Ears.TUFT: eb = 0.088; eh = 0.16; break
      case Ears.PRICK: eb = 0.094; eh = 0.15; round = 0.35; ex = s * hw * 0.6; lean = 16; break
      case Ears.BAT: eb = 0.11; eh = 0.17; round = 0.85; ex = s * hw * 0.62; lean = 26; break
      case Ears.ROUND:
        eb = 0.058; eh = 0.062; round = 1
        if (b.kind === Kind.OTTER) { ex = s * hw * 0.86; ey = -hh * 0.45; lean = 50 } else { ex = s * hw * 0.66; ey = -hh * 0.82; lean = 24 }
        break
      case Ears.PANDA: eb = 0.1; eh = 0.125; round = 0.9; ex = s * hw * 0.66; ey = -hh * 0.66; lean = 30; break
      default: break
    }
    const ebs = eb * sizeK; const ehs = eh * sizeK
    const ear = this.path()
    ear.moveTo(-ebs, 0.02)
    ear.cubicTo(-ebs * 0.9, -ehs * 0.42, -ebs * (0.4 + 0.5 * round), -ehs * (0.95 + 0.05 * round), -ebs * 0.04 * (1 - round), -ehs)
    ear.cubicTo(ebs * (0.3 + 0.55 * round), -ehs * (0.98 + 0.02 * round), ebs * (0.86 + 0.1 * round), -ehs * 0.5, ebs, 0.02)
    ear.close()
    const rot0 = s * (lean + droop * 55 + flick * 22 + wig * s)
    this.headMatrix(rot0, ex, ey)
    const e2 = this.path()
    ear.transform(this.mx, e2)
    const earCol = this.earColor(b)
    this.add(e2, earCol, T_EAR)
    // inner ear (a red panda's ear is the other way round: white fur round a dark middle)
    const inner = this.path()
    const k = b.ears === Ears.ROUND ? 0.55 : 0.6
    inner.moveTo(-ebs * k, 0.0)
    inner.cubicTo(-ebs * k * 0.86, -ehs * 0.38, -ebs * (0.25 + 0.3 * round), -ehs * 0.8, -ebs * 0.02, -ehs * 0.84)
    inner.cubicTo(ebs * (0.2 + 0.35 * round), -ehs * 0.82, ebs * k * 0.84, -ehs * 0.42, ebs * k, 0.0)
    inner.close()
    const i2 = this.path()
    inner.transform(this.mx, i2)
    this.add(i2, b.innerEar, T_INNER, /* ink = */ false, /* grain = */ false)
    if (b.ears === Ears.TUFT) {
      // lynx tips
      const tuft = this.path()
      tuft.moveTo(-ebs * 0.12, -ehs * 0.92)
      tuft.quadTo(-ebs * 0.05, -ehs * 1.25, ebs * 0.1, -ehs * 1.42)
      tuft.quadTo(ebs * 0.04, -ehs * 1.2, ebs * 0.14, -ehs * 0.92)
      tuft.close()
      const t2 = this.path(); tuft.transform(this.mx, t2)
      this.add(t2, earCol, T_EAR, /* ink = */ false)
    }
  },

  hangingEar(b, side, droop, flick, wig, mo, time) {
    const s = side
    const sizeK = b.earSize
    const hw = this.hw, hh = this.hh
    const ear = this.path()
    let ex = s * hw * 0.78; let ey = -hh * 0.62
    // ears swing a little behind the head's own movement
    // positive turns clockwise, so -s swings the bottom of either ear outwards
    let rot = -s * (5 + flick * 9 - droop * 3) + wig * 2 - mo.headX * 400
    switch (b.ears) {
      case Ears.FOLD: {
        const e = 0.075 * sizeK
        ear.moveTo(-e, 0.01)
        ear.cubicTo(-e * 0.8, -0.07, e * 0.8, -0.08, e, 0.0)
        ear.cubicTo(e * 0.4, 0.035, -e * 0.4, 0.035, -e, 0.01)
        ear.close()
        ex = s * hw * 0.5; ey = -hh * 0.84; rot = s * (14 + droop * 30)
        this.headMatrix(rot, ex, ey)
        break
      }
      case Ears.ROSE: {
        // a pug's little folded-over ears
        const e = 0.07 * sizeK
        ear.moveTo(-e * 0.6, 0.01)
        ear.cubicTo(-e * 0.1, -e * 0.9, e * 1.0, -e * 0.8, e * 1.4, e * 0.25)
        ear.cubicTo(e * 1.0, e * 0.6, e * 0.4, e * 0.6, 0, e * 0.45)
        ear.cubicTo(-e * 0.4, e * 0.35, -e * 0.6, e * 0.2, -e * 0.6, 0.01)
        ear.close()
        ex = s * hw * 0.66; ey = -hh * 0.8
        this.headMatrix(rot * 0.5 + s * 8, ex, ey, s)
        break
      }
      case Ears.FLOP: {
        // a golden's soft triangle, folded over at the top
        const L = 0.17 * sizeK
        ear.moveTo(-0.045, -0.01)
        ear.cubicTo(0.03, -0.045, 0.095, -0.015, 0.105, 0.04)
        ear.cubicTo(0.11, 0.1, 0.075, L * 0.82, 0.03, L)
        ear.cubicTo(0, L * 1.03, -0.03, L * 0.8, -0.05, L * 0.48)
        ear.cubicTo(-0.06, 0.1, -0.055, 0.02, -0.045, -0.01)
        ear.close()
        ex = s * hw * 0.8; ey = -hh * 0.64
        this.headMatrix(rot, ex, ey, s)
        break
      }
      default: {
        // long hanging ears: beagles, dachshunds, cavaliers, lop bunnies
        const L = (b.ears === Ears.FLUFFY ? 0.3 : b.ears === Ears.LOP ? 0.33 : 0.27) * sizeK
        const W = b.ears === Ears.LOP ? 0.095 : 0.1
        ex = s * hw * 0.86; ey = -hh * 0.52
        ear.moveTo(-0.035, -0.012)
        ear.cubicTo(0.02, -0.045, W * 0.85, -0.03, W * 0.95, 0.05)
        ear.cubicTo(W * 1.05, 0.15, W * 0.95, L * 0.84, W * 0.55, L)
        ear.cubicTo(W * 0.25, L * 1.07, -W * 0.3, L * 1.05, -W * 0.42, L * 0.9)
        ear.cubicTo(-W * 0.55, L * 0.6, -W * 0.5, 0.1, -0.035, -0.012)
        ear.close()
        if (b.ears === Ears.LOP) { ex = s * hw * 0.62; ey = -hh * 0.9; rot -= s * 24 }
        rot += Math.sin(time * 1.3 + s) * 1.5
        this.headMatrix(rot, ex, ey, s)
      }
    }
    const e2 = this.path()
    const src = b.ears === Ears.FLUFFY ? this.furry(ear, 0.03, 0.03, b.seed + side * 7, null, /* sweep = */ 0.6, /* lock = */ 0.95) : ear
    src.transform(this.mx, e2)
    if (src !== ear) { const es = this.path(); ear.transform(this.mx, es); this.grew(e2, es, 0.03 * 1.3) }
    this.add(e2, this.earColor(b), T_EAR)
  },

  headColor(b) { return b.base },
  earColor(b) {
    switch (b.fur) {
      case Fur.POINTS: case Fur.MITTED: case Fur.CALICO: case Fur.MASK: return b.dark
      case Fur.PANDA_FACE: return b.light
      case Fur.BICOLOR: return b.kind === Kind.CAT ? b.dark : b.base
      default: return b.base
    }
  },

  // ------------------------------------------------------------------ decoration (markings + face)
  decorate(c, p, b, look, pose, mo, time, posture) {
    // markings are clipped to the shape; when small, the smooth shape under the fur does the
    // same job for far less (the tufts are a pixel or two)
    const clip = this.unitPx < 140 ? p.edge ?? p.path : p.path
    const tag = p.tag
    if (tag === T_BODY) { this.bodyMarks(c, clip, b, posture); this.sweater(c, clip, posture); if (b.starry) this.stars(c, clip, b, time, 10) }
    else if (tag === T_HEAD) {
      c.save()
      c.translate(this.hx, this.hy); c.rotate(this.hRot); c.scale(this.hScale, this.hScale)
      this.headMarks(c, b)
      this.face(c, b, pose, mo, time)
      c.restore()
    }
    else if (tag === T_TAIL) { this.tailMarks(c, clip, b); if (b.starry) this.stars(c, clip, b, time, 3) }
    else if (tag >= T_WING && tag <= T_WING + 3) this.wingMarks(c, p, b, p.tag - T_WING)
    else if (tag === T_CLOUD) this.cloudMarks(c, b, pose, time)
    else if (tag === T_BIB) { if (this.unitPx > 60) this.bibStrokes(c, b) }
    else if (tag === T_BELL) {
      // the bell's slot and shine
      c.save(); c.concat(this.headM)
      this.line.color = 0xFF8A6A1E; this.line.strokeWidth = 0.008
      const y = this.hh * 0.86 + 0.075
      c.drawLine(-0.022, y + 0.008, 0.022, y + 0.008, this.line)
      this.fill.color = 0xCCFFFFFF
      c.drawPath(this.oval(-0.012, y - 0.014, 0.009, 0.006), this.fill)
      c.restore()
    }
    else if (tag === T_LEG) this.legMarks(c, p.path, b)
    else if (tag === T_LEG + 20 || tag === T_LEG + 21) { this.legMarks(c, p.path, b); this.legLines(c, b, p.tag - T_LEG - 20) }
    else if (tag >= T_FOOT + 10 && tag <= T_FOOT + 13) {
      const i = p.tag - T_FOOT - 10
      if (i < 2 && this.pawUp[i]) this.beans(c, this.pawX[i], this.pawY[i], b)
      else this.toes(c, this.pawX[i], this.pawY[i], b, i)
    }
  },

  softFur(c, col, alpha, xs) {
    // xs = [x0,y0,x1,y1, ...] short strokes
    this.line.color = Colors.alpha(col, alpha)
    this.line.strokeWidth = 0.012
    let i = 0
    while (i + 3 < xs.length) { c.drawLine(xs[i], xs[i + 1], xs[i + 2], xs[i + 3], this.line); i += 4 }
  },

  /** A knitted holiday sweater: the coat's colour over the chest, a pale patterned band, a ribbed hem. */
  sweater(c, body, posture) {
    const sw = this.look?.worn(Wear.SWEATER)
    if (sw == null) return
    const fill = this.fill, line = this.line
    c.save()
    c.clipPath(body)
    const rib = Colors.darken(sw.color, 0.16)
    const detail = this.unitPx > 60
    if (posture === WALK) {
      // seen from the side: it covers the front of the body, the hem round the middle
      const x0 = -this.haunchW * 0.12
      fill.color = sw.color; c.drawRect(x0, -2, 2, 1, fill)
      fill.color = rib; c.drawRect(x0, -2, x0 + 0.04, 1, fill)
      fill.color = sw.color2; c.drawRect(x0 + 0.1, -2, x0 + 0.16, 1, fill)
      if (detail) { fill.color = sw.color; for (let k = 0; k <= 6; k++) c.drawPath(this.oval(x0 + 0.13, this.torsoTop + k * 0.045, 0.012, 0.012), fill) }
    } else {
      const hem = posture === SIT ? -0.15 : posture === LOAF ? -0.17 : -0.3
      fill.color = sw.color; c.drawRect(-2, -2, 2, hem, fill)
      fill.color = rib; c.drawRect(-2, hem - 0.04, 2, hem, fill)
      if (detail) {
        line.color = Colors.darken(sw.color, 0.3); line.strokeWidth = 0.008
        let x = -0.4
        while (x < 0.4) { c.drawLine(x, hem - 0.036, x, hem - 0.004, line); x += 0.03 }
      }
      // the pale band across the chest, with little knitted diamonds
      const by = (posture === SIT || posture === LOAF) ? this.chestY + 0.02 : this.chestY + 0.04
      fill.color = sw.color2; c.drawRect(-2, by - 0.035, 2, by + 0.035, fill)
      if (detail) {
        fill.color = sw.color
        let x = -0.36
        while (x < 0.4) {
          const d = this.path()
          d.moveTo(x, by - 0.02); d.lineTo(x + 0.018, by); d.lineTo(x, by + 0.02); d.lineTo(x - 0.018, by); d.close()
          c.drawPath(d, fill)
          x += 0.06
        }
      }
    }
    c.restore()
  },

  bodyMarks(c, body, b, posture) {
    const fill = this.fill, line = this.line
    c.save()
    c.clipPath(body)
    const w = this.haunchW
    const torsoTop = this.torsoTop
    switch (b.fur) {
      case Fur.TABBY:
        fill.color = Colors.alpha(b.dark, 0.85)
        if (posture === WALK) {
          for (let k = 0; k <= 4; k++) {
            const x = -w * 0.7 + k * w * 0.33
            this.stripe(c, x, torsoTop - 0.02, x - 0.03, torsoTop + 0.13, 0.05)
          }
        } else {
          // curved stripes on the haunches and flanks
          for (const s of [-1, 1]) {
            for (let k = 0; k <= 2; k++) {
              const y = -0.12 - k * 0.075
              this.stripe(c, s * w * 1.05, y, s * w * 0.55, y + 0.035, 0.042 - k * 0.006)
            }
            this.stripe(c, s * 0.19, torsoTop + 0.08, s * 0.11, torsoTop + 0.1, 0.035)
          }
        }
        break
      case Fur.CALICO: case Fur.TORTIE: {
        const sd = b.seed
        this.patch(c, -w * 0.55, -0.15, 0.2, 0.15, b.third, sd)
        this.patch(c, w * 0.6, -0.28, 0.16, 0.13, b.dark, sd + 3)
        this.patch(c, w * 0.2, -0.05, 0.1, 0.07, b.third, sd + 5)
        if (posture === WALK) this.patch(c, 0, torsoTop + 0.02, 0.2, 0.09, b.dark, sd + 9)
        break
      }
      case Fur.SPOTS:
        for (let k = 0; k < 12; k++) {
          const x = (this.h(b.seed, k) - 0.5) * w * 2
          const y = -0.04 - this.h(b.seed + 1, k) * (Math.abs(torsoTop) - 0.05)
          this.rosette(c, x, y, 0.028 + 0.012 * this.h(b.seed + 2, k), b)
        }
        break
      case Fur.POINTS: case Fur.MITTED:
        // the body is a touch darker along the back
        fill.color = Colors.alpha(b.dark, 0.18)
        c.drawPath(this.oval(0, torsoTop + 0.05, w * 0.9, 0.12), fill)
        break
      default: break
    }
    if (posture === WALK) {
      const bc = this.bibColor(b)
      if (bc !== 0) { fill.color = bc; c.drawPath(this.oval(this.haunchW * 0.4, this.chestY + 0.1, 0.17, 0.055), fill) }
    }
    // haunch crease: shows the thigh under the fur (front sit only)
    if (posture === SIT) {
      line.color = Colors.alpha(this.edge(b.base), 0.3)
      line.strokeWidth = 0.011
      for (const s of [-1, 1]) {
        const pth = this.path()
        pth.moveTo(s * w * 0.5, -0.035)
        pth.quadTo(s * w * 0.4, -0.16, s * w * 0.66, -0.22)
        c.drawPath(pth, line)
      }
    }
    c.restore()
  },

  /** The chest: white, cream, a lighter ruff, or just the coat (to hide where coloured legs join). */
  bibColor(b) {
    switch (b.fur) {
      case Fur.PANDA_FACE: return b.dark
      case Fur.MASK: return Colors.mix(b.base, 0xFFFFFFFF, 0.2)
      case Fur.DALMATIAN: return 0
      case Fur.TUXEDO: case Fur.CALICO: case Fur.MITTED: case Fur.BICOLOR: case Fur.URAJIRO: case Fur.HUSKY: case Fur.TRICOLOR: case Fur.BLAZE: case Fur.TABBY: case Fur.SPOTS: return b.light
      default:
        return (b.coat === Coat.LONG || b.coat === Coat.FLUFFY) ? Colors.mix(b.base, 0xFFFFFFFF, 0.22)
          : this.legCol(b) !== b.base ? b.base
          : 0
    }
  },

  /** The chest ruff, laid over the tops of the front legs so they grow out of the fur. */
  addBib(b, posture) {
    const col = this.bibColor(b)
    if (col === 0 || this.look?.wears(Wear.SWEATER) === true) return
    const chestY = this.chestY
    const ry = posture === LOAF ? 0.11 : posture === SIT ? 0.165 : 0.19
    const rx = 0.122 * (0.9 + 0.2 * b.chonk)
    const bp = this.path()
    // a shield: round at the top, a soft point of fur at the bottom
    const top = chestY - ry * 0.9; const bot = chestY + ry
    bp.moveTo(0, top)
    bp.cubicTo(rx * 0.9, top, rx * 1.1, chestY - ry * 0.2, rx * 0.8, chestY + ry * 0.45)
    bp.cubicTo(rx * 0.55, bot - ry * 0.15, rx * 0.2, bot, 0, bot)
    bp.cubicTo(-rx * 0.2, bot, -rx * 0.55, bot - ry * 0.15, -rx * 0.8, chestY + ry * 0.45)
    bp.cubicTo(-rx * 1.1, chestY - ry * 0.2, -rx * 0.9, top, 0, top)
    bp.close()
    const fl = 0.016 + this.coatAmp(b) * 0.7
    const fbp = this.furry(bp, fl, 0.02, b.seed * 5 + 9, (_x, y, _nx, _ny) => y < chestY - ry * 0.3 ? 0 : 1, /* sweep = */ 1.1)
    this.add(fbp, col, T_BIB, /* ink = */ false)
  },

  bibStrokes(c, b) {
    const col = this.bibColor(b)
    this.line.color = Colors.alpha(Colors.darken(col, 0.3), 0.3)
    this.line.strokeWidth = 0.008
    for (let k = 0; k <= 2; k++) {
      const x = (k - 1) * 0.04
      const y0 = this.chestY + 0.01 + (k % 2) * 0.03
      c.drawLine(x, y0, x + 0.003, y0 + 0.03, this.line)
    }
  },

  stripe(c, x0, y0, x1, y1, w) {
    const p = this.path()
    const dx = x1 - x0; const dy = y1 - y0
    const l = Math.max(Math.sqrt(dx * dx + dy * dy), 1e-4)
    const nx = -dy / l; const ny = dx / l
    p.moveTo(x0 + nx * w / 2, y0 + ny * w / 2)
    p.quadTo((x0 + x1) / 2 + nx * w * 0.2, (y0 + y1) / 2 + ny * w * 0.2, x1, y1)
    p.quadTo((x0 + x1) / 2 - nx * w * 0.2, (y0 + y1) / 2 - ny * w * 0.2, x0 - nx * w / 2, y0 - ny * w / 2)
    p.close()
    c.drawPath(p, this.fill)
  },

  patch(c, x, y, rx, ry, col, seed) {
    const p = this.path()
    const n = 7
    for (let i = 0; i <= n; i++) {
      const a = i * 2 * Math.PI / n
      const r = 0.75 + 0.45 * this.h(seed, i % n)
      const px = x + Math.cos(a) * rx * r; const py = y + Math.sin(a) * ry * r
      if (i === 0) p.moveTo(px, py)
      else {
        const am = (i - 0.5) * 2 * Math.PI / n
        const rm = 0.8 + 0.5 * this.h(seed + 11, i % n)
        p.quadTo(x + Math.cos(am) * rx * rm * 1.05, y + Math.sin(am) * ry * rm * 1.05, px, py)
      }
    }
    p.close()
    this.fill.color = col
    c.drawPath(this.furry(p, 0.01, 0.02, seed * 3, null, /* sweep = */ 0.3), this.fill)
  },

  rosette(c, x, y, r, b) {
    this.fill.color = b.dark
    c.drawPath(this.oval(x, y, r * 1.15, r), this.fill)
    this.fill.color = b.third
    c.drawPath(this.oval(x + r * 0.1, y + r * 0.05, r * 0.62, r * 0.55), this.fill)
  },

  tailMarks(c, tail, b) {
    const ringed = b.fur === Fur.TABBY || b.tail === Tail.RINGED
    const tipped = b.fur === Fur.TUXEDO || b.fur === Fur.TRICOLOR || b.fur === Fur.BLAZE
    const tailN = this.tailN, tailW = this.tailW, tailX = this.tailX, tailY = this.tailY
    if ((!ringed && !tipped) || tailN < 3) return
    c.save(); c.clipPath(tail)
    if (ringed) {
      this.fill.color = b.kind === Kind.RED_PANDA ? b.third : Colors.alpha(b.dark, 0.9)
      // rings across the tail, closer together towards the tip, the tip itself dark
      let t = 0.28
      while (t < 0.98) {
        const f = t * (tailN - 1); const i = Math.min(ktInt(f), tailN - 2); const u = f - i
        const x = tailX[i] + (tailX[i + 1] - tailX[i]) * u; const y = tailY[i] + (tailY[i + 1] - tailY[i]) * u
        let dx = tailX[i + 1] - tailX[i]; let dy = tailY[i + 1] - tailY[i]
        const l = Math.max(Math.sqrt(dx * dx + dy * dy), 1e-4); dx /= l; dy /= l
        const half = tailW * 0.9
        this.stripe(c, x - dy * half - dx * 0.008, y + dx * half - dy * 0.008, x + dy * half + dx * 0.008, y - dx * half + dy * 0.008, 0.028)
        t += 0.19
      }
    }
    // a dipped tip
    const i = tailN - 1
    this.fill.color = tipped ? b.light : ringed ? Colors.alpha(b.dark, 0.9) : 0
    if (this.fill.color !== 0) c.drawPath(this.oval(tailX[i], tailY[i], tailW * 0.9, tailW * 0.9), this.fill)
    c.restore()
  },

  /** Tabby legs get two soft bars across. */
  legMarks(c, leg, b) {
    if (b.fur !== Fur.TABBY) return
    c.save(); c.clipPath(leg)
    const bounds = this.rect
    leg.computeBounds(bounds, true)
    this.fill.color = Colors.alpha(b.dark, 0.75)
    const x0 = bounds.left - 0.02; const x1 = bounds.right + 0.02
    const h0 = bounds.height()
    for (let k = 1; k <= 2; k++) {
      const y = bounds.top + h0 * (0.18 + 0.22 * k)
      this.stripe(c, x0, y, x1, y + 0.012, 0.028)
    }
    c.restore()
  },

  /** A front leg resting under the chest: a line down its inner side and the lower outer side. */
  legLines(c, b, i) {
    const s = i === 0 ? -1 : 1
    const x0 = this.legTop[i]; const y0 = this.legTopY[i]; const x1 = this.pawX[i]; const y1 = this.pawY[i]
    const hw2 = 0.048
    const line = this.line
    line.color = Colors.alpha(this.edge(this.legCol(b)), 0.8)
    line.strokeWidth = Math.max(this.ow * 0.85, 0.012)
    const inner = this.path()
    const ys = y0 + 0.11
    inner.moveTo(x0 - s * hw2 + (x1 - x0) * 0.35, ys)
    inner.quadTo(x1 - s * hw2 * 0.9, (ys + y1) / 2, x1 - s * hw2 * 0.85, y1 - 0.025)
    c.drawPath(inner, line)
    const outer = this.path()
    const yo = y1 - 0.15
    outer.moveTo(x1 + s * hw2 * 1.02, yo)
    outer.quadTo(x1 + s * hw2 * 1.05, (yo + y1) / 2, x1 + s * hw2 * 0.95, y1 - 0.025)
    c.drawPath(outer, line)
  },

  /** Toe lines on a paw resting on the ground. */
  toes(c, x, y, b, i) {
    this.line.color = Colors.alpha(this.edge(this.pawCol(b, i < 2)), 0.55)
    this.line.strokeWidth = 0.01
    c.drawLine(x - 0.016, y + 0.008, x - 0.016, y + 0.03, this.line)
    c.drawLine(x + 0.016, y + 0.008, x + 0.016, y + 0.03, this.line)
  },

  /** A raised paw shows its toe beans. */
  beans(c, x, y, b) {
    const bean = Colors.luminance(this.pawCol(b, true)) < 0.25 ? 0xFF5A4650 : 0xFFF49AA8
    this.fill.color = bean
    c.drawPath(this.oval(x, y + 0.012, 0.024, 0.019), this.fill)
    for (let k = -1; k <= 1; k++) c.drawPath(this.oval(x + k * 0.022, y - 0.022 - (k === 0 ? 0.006 : 0), 0.011, 0.012), this.fill)
  },

  // ------------------------------------------------------------------ head markings
  headMarks(c, b) {
    const hp = this.headLocal
    hp.reset(); this.headShape(b, hp)
    c.save(); c.clipPath(hp)
    const fill = this.fill, line = this.line
    const w = this.hw; const hgt = this.hh
    switch (b.fur) {
      case Fur.TABBY:
        fill.color = Colors.alpha(b.dark, 0.9)
        // the forehead "M"
        this.stripe(c, -0.05, -hgt * 1.02, -0.04, -hgt * 0.42, 0.026)
        this.stripe(c, 0, -hgt * 1.02, 0, -hgt * 0.5, 0.03)
        this.stripe(c, 0.05, -hgt * 1.02, 0.04, -hgt * 0.42, 0.026)
        // cheek stripes from the outer eye corners
        for (const s of [-1, 1]) {
          this.stripe(c, s * w * 0.62, 0.0, s * w * 1.05, -0.02, 0.022)
          this.stripe(c, s * w * 0.7, 0.05, s * w * 1.05, 0.06, 0.018)
        }
        break
      case Fur.TUXEDO: {
        // white muzzle and chin, a soft inverted V
        fill.color = b.light
        const p = this.path()
        p.moveTo(0, -0.01)
        p.cubicTo(-0.05, 0.02, -0.13, 0.08, -0.15, hgt * 1.1)
        p.lineTo(0.15, hgt * 1.1)
        p.cubicTo(0.13, 0.08, 0.05, 0.02, 0, -0.01)
        p.close()
        c.drawPath(this.furry(p, 0.008, 0.02, b.seed + 21), fill)
        break
      }
      case Fur.CALICO:
        this.patch(c, -w * 0.6, -hgt * 0.65, 0.13, 0.1, b.third, b.seed + 31)
        this.patch(c, w * 0.62, -hgt * 0.7, 0.11, 0.09, b.dark, b.seed + 37)
        break
      case Fur.POINTS: case Fur.MITTED: {
        // the mask: darkest on the nose, spreading out round the eyes like a soft heart
        const mitted = b.fur === Fur.MITTED
        const col = mitted ? Colors.mix(b.base, b.dark, 0.5) : Colors.mix(b.base, b.dark, 0.75)
        fill.color = col
        const mp = this.path()
        mp.moveTo(0, -hgt * 0.38)
        mp.cubicTo(w * 0.28, -hgt * 0.42, w * 0.62, -hgt * 0.2, w * 0.6, hgt * 0.22)
        mp.cubicTo(w * 0.58, hgt * 0.62, w * 0.3, hgt * 0.86, 0, hgt * 0.88)
        mp.cubicTo(-w * 0.3, hgt * 0.86, -w * 0.58, hgt * 0.62, -w * 0.6, hgt * 0.22)
        mp.cubicTo(-w * 0.62, -hgt * 0.2, -w * 0.28, -hgt * 0.42, 0, -hgt * 0.38)
        mp.close()
        c.drawPath(this.furry(mp, 0.012, 0.02, b.seed + 41, null, /* sweep = */ 0.2), fill)
        fill.color = Colors.mix(col, b.dark, 0.5)
        c.drawPath(this.oval(0, hgt * 0.42, w * 0.26, hgt * 0.3), fill)
        if (mitted) {
          // the ragdoll's white blaze down the nose to the chin
          fill.color = b.light
          const p = this.path()
          p.moveTo(0, -hgt * 0.1)
          p.cubicTo(-0.02, 0.02, -0.06, hgt * 0.5, -0.085, hgt * 1.05)
          p.lineTo(0.085, hgt * 1.05)
          p.cubicTo(0.06, hgt * 0.5, 0.02, 0.02, 0, -hgt * 0.1)
          p.close()
          c.drawPath(p, fill)
        }
        break
      }
      case Fur.URAJIRO: case Fur.BICOLOR: {
        // cream cheeks and chin (shiba, corgi, hamster, otter)
        fill.color = b.light
        const p = this.path()
        p.moveTo(-w * 1.1, -hgt * 0.02)
        p.cubicTo(-w * 0.75, hgt * 0.1, -w * 0.4, -hgt * 0.08, 0, -hgt * 0.12)
        p.cubicTo(w * 0.4, -hgt * 0.08, w * 0.75, hgt * 0.1, w * 1.1, -hgt * 0.02)
        p.lineTo(w * 1.1, hgt * 1.4); p.lineTo(-w * 1.1, hgt * 1.4); p.close()
        c.drawPath(this.furry(p, 0.01, 0.02, b.seed + 61, null, /* sweep = */ 0.4), fill)
        break
      }
      case Fur.HUSKY: {
        // a white face under a dark cap with a widow's peak
        fill.color = b.light
        c.drawRect(-w * 1.3, -hgt * 1.3, w * 1.3, hgt * 1.4, fill)
        fill.color = b.base
        const p = this.path()
        p.moveTo(-w * 1.3, -hgt * 0.02)
        p.quadTo(-w * 0.62, -hgt * 0.62, -w * 0.16, -hgt * 0.4)
        p.lineTo(0, -hgt * 0.08)
        p.lineTo(w * 0.16, -hgt * 0.4)
        p.quadTo(w * 0.62, -hgt * 0.62, w * 1.3, -hgt * 0.02)
        p.lineTo(w * 1.3, -hgt * 1.4); p.lineTo(-w * 1.3, -hgt * 1.4); p.close()
        c.drawPath(p, fill)
        break
      }
      case Fur.TRICOLOR: case Fur.BLAZE: {
        // a white blaze from the forehead down to the muzzle
        fill.color = b.light
        const p = this.path()
        p.moveTo(-0.018, -hgt * 1.1)
        p.lineTo(0.018, -hgt * 1.1)
        p.cubicTo(0.022, -hgt * 0.4, 0.05, hgt * 0.1, w * 0.5, hgt * 0.5)
        p.lineTo(w * 0.5, hgt * 1.4); p.lineTo(-w * 0.5, hgt * 1.4); p.lineTo(-w * 0.5, hgt * 0.5)
        p.cubicTo(-0.05, hgt * 0.1, -0.022, -hgt * 0.4, -0.018, -hgt * 1.1)
        p.close()
        c.drawPath(p, fill)
        break
      }
      case Fur.PANDA_FACE: {
        // red panda: white muzzle and cheeks, white brow spots, dark tear lines
        fill.color = b.light
        const p = this.path()
        p.moveTo(-w * 1.1, hgt * 0.15)
        p.cubicTo(-w * 0.7, hgt * 0.3, -w * 0.45, hgt * 0.12, -w * 0.25, hgt * 0.22)
        p.cubicTo(-w * 0.12, hgt * 0.05, w * 0.12, hgt * 0.05, w * 0.25, hgt * 0.22)
        p.cubicTo(w * 0.45, hgt * 0.12, w * 0.7, hgt * 0.3, w * 1.1, hgt * 0.15)
        p.lineTo(w * 1.1, hgt * 1.4); p.lineTo(-w * 1.1, hgt * 1.4); p.close()
        c.drawPath(this.furry(p, 0.012, 0.02, b.seed + 71, null, /* sweep = */ 0.4), fill)
        for (const sd of [-1, 1]) c.drawPath(this.oval(sd * w * 0.42, -hgt * 0.48, 0.04, 0.026), fill)
        fill.color = Colors.mix(b.base, b.dark, 0.55)
        for (const sd of [-1, 1]) this.stripe(c, sd * w * 0.44, hgt * 0.1, sd * w * 0.36, hgt * 0.62, 0.04)
        break
      }
      case Fur.DALMATIAN:
        fill.color = b.dark
        for (let k = 0; k < 7; k++) {
          const x = (this.h(b.seed + 80, k) - 0.5) * w * 1.8
          const y = -hgt * 0.95 + this.h(b.seed + 81, k) * hgt * 1.6
          if (Math.abs(x) < w * 0.55 && y > -hgt * 0.2 && y < hgt * 0.3) continue
          c.drawPath(this.oval(x, y, 0.02, 0.017), fill)
        }
        break
      case Fur.SPOTS:
        for (let k = 0; k < 6; k++) {
          const x = (this.h(b.seed + 50, k) - 0.5) * w * 1.6
          const y = -hgt * 0.9 + this.h(b.seed + 51, k) * hgt * 0.5
          fill.color = b.dark
          c.drawPath(this.oval(x, y, 0.016, 0.013), fill)
        }
        break
      default: break
    }
    if (b.wrinkles) {
      line.color = Colors.alpha(this.edge(b.base), 0.35)
      line.strokeWidth = 0.01
      for (let k = 0; k <= 2; k++) {
        const y = -hgt * 0.75 + k * 0.03
        const p = this.path(); p.moveTo(-0.07 + k * 0.01, y); p.quadTo(0, y - 0.018, 0.07 - k * 0.01, y)
        c.drawPath(p, line)
      }
    }
    // a few soft fur strokes at the cheeks (hand-drawn feel)
    if (b.coat !== Coat.BALD && this.unitPx > 60) {
      line.color = Colors.alpha(this.edge(b.base), 0.22)
      line.strokeWidth = 0.008
      for (const s of [-1, 1]) {
        c.drawLine(s * w * 0.86, hgt * 0.2, s * w * 0.95, hgt * 0.32, line)
        c.drawLine(s * w * 0.8, hgt * 0.38, s * w * 0.86, hgt * 0.5, line)
      }
    }
    c.restore()
  },

  // ------------------------------------------------------------------ face
  face(c, b, pose, mo, time) {
    const fill = this.fill, line = this.line
    const hw = this.hw, hh = this.hh
    const fx = clamp(pose.lookX * 0.024, -0.03, 0.03)
    const fy = clamp(pose.lookY * 0.012, -0.016, 0.016)
    const flat = b.flat
    const ex = b.kind === Kind.CAPYBARA ? 0.104
      : b.kind === Kind.OTTER ? 0.088
      : b.kind === Kind.HAMSTER ? 0.098
      : (0.1 + 0.02 * flat) * (hw / 0.245)
    const ey = b.kind === Kind.CAPYBARA ? -hh * 0.3 + fy
      : b.kind === Kind.DOG ? -0.012 + fy
      : b.kind === Kind.OTTER ? -0.01 + fy
      : 0.008 + fy
    const er = 0.054 * b.eyeSize * (1 + 0.08 * flat)
    const ink = 0xFF221C26

    // muzzle pads + chin
    const my = 0.085 + fy - flat * 0.012
    let muzzleCol
    switch (b.fur) {
      case Fur.TUXEDO: case Fur.CALICO: case Fur.MITTED: case Fur.URAJIRO: case Fur.HUSKY: case Fur.BLAZE: muzzleCol = b.light; break
      case Fur.POINTS: muzzleCol = Colors.mix(b.dark, 0xFFFFFFFF, 0.1); break
      default: muzzleCol = Colors.mix(b.base, 0xFFFFFFFF, Colors.luminance(b.base) < 0.3 ? 0.08 : 0.28)
    }
    switch (b.kind) {
      case Kind.DOG: this.dogMuzzle(c, b, fx, fy, b.fur === Fur.MASK ? b.dark : muzzleCol); break
      case Kind.CAPYBARA: break
      case Kind.OTTER: case Kind.HAMSTER:
        fill.color = b.kind === Kind.OTTER ? b.light : muzzleCol
        for (const s of [-1, 1]) c.drawPath(this.oval(fx + s * 0.036, my + 0.02, 0.044, 0.032), fill)
        break
      default:
        fill.color = muzzleCol
        for (const s of [-1, 1]) c.drawPath(this.oval(fx + s * 0.03, my + 0.022, 0.036, 0.027), fill)
    }

    // cheeks
    const blush = clamp(pose.blush, 0, 1)
    if (blush > 0.05 && Colors.luminance(b.base) > 0.2) {
      fill.color = Colors.alpha(0xFFFF8E9E, 0.32 * blush)
      for (const s of [-1, 1]) c.drawPath(this.oval(fx + s * (ex + 0.05), ey + 0.06, 0.04, 0.02), fill)
    }

    // eyes
    const lid = Math.max(pose.blink, (mo.slow > 0 && pose.eyes === Eyes.OPEN) ? Math.sin(mo.slow / 1.6 * Math.PI) * 0.62 : 0)
    for (const s of [-1, 1]) this.eye(c, b, pose, fx + s * ex, ey, er, s, lid, ink, time)
    if (b.brows) {
      // the little tan "eyebrow" dots of shibas, rottweilers and dobermanns
      fill.color = (b.fur === Fur.URAJIRO || b.fur === Fur.HUSKY) ? b.light : b.third
      for (const s of [-1, 1]) c.drawPath(this.oval(fx + s * (ex + 0.008), ey - er * 1.75, 0.024, 0.015), fill)
    }
    if (this.noseK > 0) { c.translate(0, Math.sin(time * 30) * 0.005 * this.noseK) }
    if (b.kind === Kind.DOG) { this.dogNoseMouth(c, b, pose, fx, fy, ink, time); return }
    if (b.kind === Kind.CAPYBARA) { this.capyNoseMouth(c, b, pose, fx, fy, ink, time); return }

    // nose
    const ny = my - 0.012
    fill.color = b.nose
    const np = this.path()
    const nw = 0.026 * (1 + 0.2 * flat)
    np.moveTo(fx - nw, ny - 0.012)
    np.quadTo(fx, ny - 0.02, fx + nw, ny - 0.012)
    np.quadTo(fx + nw * 0.9, ny + 0.002, fx, ny + 0.014)
    np.quadTo(fx - nw * 0.9, ny + 0.002, fx - nw, ny - 0.012)
    np.close()
    c.drawPath(np, fill)
    fill.color = Colors.alpha(0xFFFFFFFF, 0.5)
    c.drawPath(this.oval(fx - nw * 0.35, ny - 0.01, nw * 0.3, 0.004), fill)

    // mouth
    line.color = Colors.alpha(ink, 0.85)
    line.strokeWidth = 0.011
    const mtop = ny + 0.014
    switch (pose.mouth) {
      case Mouth.OPEN: case Mouth.BIG: case Mouth.YAWN: case Mouth.NOM: {
        const big = pose.mouth === Mouth.YAWN ? 1.6 : pose.mouth === Mouth.BIG ? 1.25 : pose.mouth === Mouth.NOM ? 0.8 + 0.3 * Math.abs(Math.sin(time * 12)) : 1
        const mp = this.path()
        mp.moveTo(fx - 0.03 * big, mtop + 0.012)
        mp.quadTo(fx, mtop + 0.005, fx + 0.03 * big, mtop + 0.012)
        mp.quadTo(fx + 0.024 * big, mtop + 0.05 * big, fx, mtop + 0.056 * big)
        mp.quadTo(fx - 0.024 * big, mtop + 0.05 * big, fx - 0.03 * big, mtop + 0.012)
        mp.close()
        fill.color = 0xFF7A3443
        c.drawPath(mp, fill)
        fill.color = 0xFFF38C9C
        c.drawPath(this.oval(fx, mtop + 0.042 * big, 0.018 * big, 0.012 * big), fill)
        c.drawLine(fx, mtop - 0.004, fx, mtop + 0.008, line)
        break
      }
      case Mouth.TONGUE:
        this.wmouth(c, fx, mtop)
        fill.color = 0xFFF38C9C
        c.drawPath(this.oval(fx + 0.006, mtop + 0.03, 0.013, 0.016), fill)
        break
      case Mouth.FROWN: {
        c.drawLine(fx, mtop - 0.004, fx, mtop + 0.01, line)
        const p = this.path(); p.moveTo(fx - 0.026, mtop + 0.026); p.quadTo(fx, mtop + 0.008, fx + 0.026, mtop + 0.026)
        c.drawPath(p, line)
        break
      }
      case Mouth.FLAT: case Mouth.WAVY:
        c.drawLine(fx, mtop - 0.004, fx, mtop + 0.01, line)
        c.drawLine(fx - 0.022, mtop + 0.016, fx + 0.022, mtop + 0.016, line)
        break
      case Mouth.NONE: break
      default: this.wmouth(c, fx, mtop)
    }

    // whiskers: two a side, they twitch now and then
    if (b.kind === Kind.CAT || b.kind === Kind.OTTER || b.kind === Kind.HAMSTER || b.kind === Kind.BUNNY) {
      const tw = mo.whisker > 0 ? Math.sin(mo.whisker / 0.25 * Math.PI * 2) * 0.008 : 0
      const dark = Colors.luminance(b.base) < 0.3
      line.color = dark ? 0xB3EDE7F0 : Colors.alpha(ink, 0.38)
      line.strokeWidth = 0.006
      for (const s of [-1, 1]) {
        for (let k = 0; k <= 1; k++) {
          const y0 = my + 0.014 + k * 0.016
          const p = this.path()
          p.moveTo(fx + s * 0.07, y0)
          p.quadTo(fx + s * 0.15, y0 - 0.008 + tw, fx + s * 0.22, y0 - 0.012 + k * 0.022 + tw)
          c.drawPath(p, line)
        }
      }
    }
  },

  dogMuzzle(c, b, fx, fy, col) {
    const hw = this.hw, hh = this.hh
    const m = b.muzzle
    this.mzRX = hw * (0.4 + 0.05 * (1 - m)) * (1 + 0.1 * b.flat)
    this.mzRY = hh * (0.32 + 0.18 * m) * (1 - 0.25 * b.flat)
    this.mzY = hh * (0.4 + 0.14 * m - 0.12 * b.flat) + fy * 0.5
    const mzRX = this.mzRX, mzRY = this.mzRY, mzY = this.mzY
    const p = this.path()
    const x = fx * 0.6; const t = mzY - mzRY; const btm = mzY + mzRY
    // a soft rounded square: the bridge of the nose up top, the chin below
    p.moveTo(x, t)
    p.cubicTo(x + mzRX * 0.7, t, x + mzRX, mzY - mzRY * 0.6, x + mzRX, mzY)
    p.cubicTo(x + mzRX, mzY + mzRY * 0.75, x + mzRX * 0.55, btm, x, btm)
    p.cubicTo(x - mzRX * 0.55, btm, x - mzRX, mzY + mzRY * 0.75, x - mzRX, mzY)
    p.cubicTo(x - mzRX, mzY - mzRY * 0.6, x - mzRX * 0.7, t, x, t)
    p.close()
    this.fill.color = col
    c.drawPath(p, this.fill)
    if (b.wrinkles) {
      this.line.color = Colors.alpha(this.edge(col), 0.45)
      this.line.strokeWidth = 0.009
      for (const s of [-1, 1]) {
        const w = this.path()
        w.moveTo(x + s * mzRX * 0.3, t + mzRY * 0.1)
        w.quadTo(x + s * mzRX * 0.75, mzY - mzRY * 0.3, x + s * mzRX * 0.62, mzY + mzRY * 0.2)
        c.drawPath(w, this.line)
      }
    }
  },

  dogNoseMouth(c, b, pose, fx, fy, ink, time) {
    const fill = this.fill, line = this.line
    const mzRX = this.mzRX, mzRY = this.mzRY, mzY = this.mzY
    const x = fx * 0.8
    const nw = 0.034 * (1 + 0.18 * b.flat) * (0.9 + 0.2 * b.muzzle)
    const nh = nw * 0.68
    const ny = mzY - mzRY * (0.55 - 0.15 * b.flat)
    // the nose: a rounded triangle, a shine on top
    fill.color = b.nose
    const np = this.path()
    np.moveTo(x - nw, ny - nh * 0.55)
    np.cubicTo(x - nw * 0.6, ny - nh * 1.05, x + nw * 0.6, ny - nh * 1.05, x + nw, ny - nh * 0.55)
    np.cubicTo(x + nw * 1.05, ny + nh * 0.1, x + nw * 0.3, ny + nh * 0.75, x, ny + nh * 0.8)
    np.cubicTo(x - nw * 0.3, ny + nh * 0.75, x - nw * 1.05, ny + nh * 0.1, x - nw, ny - nh * 0.55)
    np.close()
    c.drawPath(np, fill)
    fill.color = Colors.alpha(0xFFFFFFFF, 0.55)
    c.drawPath(this.oval(x - nw * 0.3, ny - nh * 0.55, nw * 0.32, nh * 0.16), fill)

    line.color = Colors.alpha(ink, 0.85)
    line.strokeWidth = 0.011
    const mt = ny + nh * 0.8
    const mw = Math.min(mzRX * 0.62, 0.07)
    const mb = mt + Math.min(0.034, mzRY * 0.55)
    switch (pose.mouth) {
      case Mouth.OPEN: case Mouth.BIG: case Mouth.YAWN: case Mouth.NOM: {
        // mouth open, tongue out: the happiest face a dog can make
        const big = pose.mouth === Mouth.YAWN ? 1.35 : pose.mouth === Mouth.BIG ? 1.12 : pose.mouth === Mouth.NOM ? 0.75 + 0.25 * Math.abs(Math.sin(time * 12)) : 1
        const pant = Math.sin(time * 9) * 0.004
        const mp = this.path()
        mp.moveTo(x - mw * big, mt + 0.006)
        mp.quadTo(x, mt + 0.016, x + mw * big, mt + 0.006)
        mp.cubicTo(x + mw * big * 0.9, mb + 0.03 * big, x - mw * big * 0.9, mb + 0.03 * big, x - mw * big, mt + 0.006)
        mp.close()
        fill.color = 0xFF6E2E3A
        c.drawPath(mp, fill)
        // the tongue hangs out past the chin
        const tw = mw * 0.55 * big
        const ty = mb + 0.04 * big + pant
        const tg = this.path()
        tg.moveTo(x - tw, mt + 0.02)
        tg.lineTo(x + tw, mt + 0.02)
        tg.cubicTo(x + tw * 1.05, ty - 0.01, x + tw * 0.6, ty + 0.012, x, ty + 0.012)
        tg.cubicTo(x - tw * 0.6, ty + 0.012, x - tw * 1.05, ty - 0.01, x - tw, mt + 0.02)
        tg.close()
        fill.color = 0xFFF2849A
        c.drawPath(tg, fill)
        line.strokeWidth = 0.007
        line.color = Colors.alpha(0xFFB84F66, 0.7)
        c.drawLine(x, mt + 0.03, x, ty - 0.006, line)
        line.color = Colors.alpha(ink, 0.85)
        line.strokeWidth = 0.011
        c.drawLine(x, ny + nh * 0.6, x, mt + 0.008, line)
        break
      }
      case Mouth.FROWN: case Mouth.FLAT: case Mouth.WAVY: {
        c.drawLine(x, ny + nh * 0.6, x, mt + 0.012, line)
        const p = this.path(); p.moveTo(x - mw * 0.8, mt + 0.026); p.quadTo(x, mt + 0.008, x + mw * 0.8, mt + 0.026)
        c.drawPath(p, line)
        break
      }
      case Mouth.NONE: break
      default: {
        // a little smile under the nose (and a blep of tongue if asked)
        c.drawLine(x, ny + nh * 0.6, x, mt + 0.008, line)
        if (pose.mouth === Mouth.TONGUE) {
          fill.color = 0xFFF2849A
          c.drawPath(this.oval(x + 0.004, mt + 0.028, 0.016, 0.02), fill)
        }
        const p = this.path()
        p.moveTo(x - mw, mt - 0.004)
        p.quadTo(x - mw * 0.5, mt + 0.026, x, mt + 0.008)
        p.quadTo(x + mw * 0.5, mt + 0.026, x + mw, mt - 0.004)
        c.drawPath(p, line)
      }
    }
  },

  // ---------------- capybaras: the calmest face in the world
  capyNoseMouth(c, b, pose, fx, fy, ink, time) {
    const fill = this.fill, line = this.line
    const hw = this.hw, hh = this.hh
    const x = fx * 0.6
    const sy = hh * 0.6
    // the big blunt snout: a slightly darker pad with two nostrils
    fill.color = Colors.mix(b.base, b.dark, 0.24)
    c.drawPath(this.oval(x, sy + hh * 0.06, hw * 0.66, hh * 0.42), fill)
    line.color = Colors.alpha(ink, 0.8)
    line.strokeWidth = 0.012
    for (const s of [-1, 1]) {
      const p = this.path()
      p.moveTo(x + s * 0.03, sy - 0.02)
      p.quadTo(x + s * 0.042, sy - 0.004, x + s * 0.032, sy + 0.008)
      c.drawPath(p, line)
    }
    line.strokeWidth = 0.01
    switch (pose.mouth) {
      case Mouth.OPEN: case Mouth.BIG: case Mouth.YAWN: case Mouth.NOM:
        fill.color = 0xFF6E2E3A
        c.drawPath(this.oval(x, sy + 0.05, 0.026, 0.016 + (pose.mouth === Mouth.NOM ? Math.abs(Math.sin(time * 10)) * 0.01 : 0.008)), fill)
        break
      default: {
        c.drawLine(x, sy + 0.012, x, sy + 0.034, line)
        const p = this.path(); p.moveTo(x - 0.036, sy + 0.04); p.quadTo(x, sy + 0.058, x + 0.036, sy + 0.04)
        c.drawPath(p, line)
      }
    }
  },

  wmouth(c, fx, mtop) {
    c.drawLine(fx, mtop - 0.004, fx, mtop + 0.008, this.line)
    const p = this.path()
    p.moveTo(fx - 0.032, mtop + 0.004)
    p.quadTo(fx - 0.016, mtop + 0.024, fx, mtop + 0.008)
    p.quadTo(fx + 0.016, mtop + 0.024, fx + 0.032, mtop + 0.004)
    c.drawPath(p, this.line)
  },

  eye(c, b, pose, x, y, r, s, lid, ink, time) {
    const fill = this.fill, line = this.line
    line.color = ink
    switch (pose.eyes) {
      case Eyes.CLOSED: {
        line.strokeWidth = 0.013
        const p = this.path(); p.moveTo(x - r * 0.95, y - r * 0.05); p.quadTo(x, y + r * 0.6, x + r * 0.95, y - r * 0.05)
        c.drawPath(p, line); return
      }
      case Eyes.HAPPY: {
        line.strokeWidth = 0.014
        const p = this.path(); p.moveTo(x - r * 0.9, y + r * 0.25); p.quadTo(x, y - r * 0.75, x + r * 0.9, y + r * 0.25)
        c.drawPath(p, line); return
      }
      case Eyes.X:
        line.strokeWidth = 0.013
        c.drawLine(x - r * 0.6, y - r * 0.6, x + r * 0.6, y + r * 0.6, line)
        c.drawLine(x - r * 0.6, y + r * 0.6, x + r * 0.6, y - r * 0.6, line); return
      case Eyes.DIZZY: {
        line.strokeWidth = 0.01
        const p = this.path()
        let a = time * 8 * s
        let rr = 0.004
        p.moveTo(x, y)
        for (let k = 0; k <= 18; k++) { a += 0.6; rr += r * 0.05; p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) }
        c.drawPath(p, line); return
      }
      case Eyes.WINK:
        if (s > 0) {
          line.strokeWidth = 0.014
          const p = this.path(); p.moveTo(x - r * 0.9, y + r * 0.25); p.quadTo(x, y - r * 0.75, x + r * 0.9, y + r * 0.25)
          c.drawPath(p, line); return
        }
        break
      default: break
    }
    const wide = pose.eyes === Eyes.WIDE || pose.eyes === Eyes.SPARKLE || pose.eyes === Eyes.HEART || pose.eyes === Eyes.STAR
    const rx = r * (wide ? 1.08 : 1)
    const ry = r * (wide ? 1.08 : 0.96)
    let cover = lid
    if (pose.eyes === Eyes.TIRED) cover = Math.max(cover, 0.45)
    if (pose.eyes === Eyes.SAD) cover = Math.max(cover, 0.18)
    if (cover > 0.92) {
      line.strokeWidth = 0.012
      const p = this.path(); p.moveTo(x - rx, y + ry * 0.2); p.quadTo(x, y + ry * 0.55, x + rx, y + ry * 0.2)
      c.drawPath(p, line); return
    }
    c.save()
    const top = y - ry + cover * 2 * ry
    c.clipRect(x - rx * 1.5, top, x + rx * 1.5, y + ry * 1.5)
    c.rotate(-s * 7, x, y)
    // eye white rim (just a sliver) and iris
    const eyeP = this.oval(x, y, rx, ry)
    fill.color = Colors.mix(b.iris, 0xFFFFFFFF, 0.15)
    c.drawPath(eyeP, fill)
    fill.color = Colors.darken(b.iris, 0.22)
    c.drawPath(this.oval(x, y + ry * 0.12, rx * 0.86, ry * 0.8), fill)
    fill.color = b.iris
    c.drawPath(this.oval(x, y + ry * 0.18, rx * 0.72, ry * 0.62), fill)
    // pupil: big and round reads as happy/cute; a slit for grumpy; hearts and stars for joy
    const px = x + clamp(pose.lookX * 0.012, -0.012, 0.012)
    const py = y + clamp(pose.lookY * 0.008, -0.008, 0.008)
    fill.color = 0xFF17131B
    switch (pose.eyes) {
      case Eyes.HEART: {
        fill.color = 0xFFE8435F
        const hp = this.path()
        const k = rx * 0.62
        hp.moveTo(px, py + k * 0.8)
        hp.cubicTo(px - k * 1.3, py - k * 0.1, px - k * 0.6, py - k * 1.1, px, py - k * 0.35)
        hp.cubicTo(px + k * 0.6, py - k * 1.1, px + k * 1.3, py - k * 0.1, px, py + k * 0.8)
        hp.close(); c.drawPath(hp, fill)
        break
      }
      case Eyes.ANGRY: c.drawPath(this.oval(px, py, rx * 0.2, ry * 0.78), fill); break
      case Eyes.DOT: c.drawPath(this.oval(px, py, rx * 0.3, ry * 0.32), fill); break
      default: {
        const big = wide ? 0.72 : 0.6
        c.drawPath(this.oval(px, py, rx * big * 0.86, ry * big * 1.05), fill)
      }
    }
    // shine
    fill.color = 0xFFFFFFFF
    c.drawPath(this.oval(x - rx * 0.32, y - ry * 0.34, rx * 0.27, ry * 0.27), fill)
    fill.color = 0xDDFFFFFF
    c.drawPath(this.oval(x + rx * 0.34, y + ry * 0.36, rx * 0.12, ry * 0.12), fill)
    if (pose.eyes === Eyes.SPARKLE || pose.eyes === Eyes.STAR) c.drawPath(this.oval(x + rx * 0.1, y - ry * 0.5, rx * 0.1, ry * 0.1), fill)
    c.restore()
    // the lid: a soft dark rim hugging the top of the eye (a straight lid when half closed)
    line.color = ink
    line.strokeWidth = 0.012
    if (cover > 0.04) {
      c.drawLine(x - rx * 0.98, top, x + rx * 0.98, top, line)
    } else {
      this.rect.set(x - rx * 1.01, y - ry * 1.01, x + rx * 1.01, y + ry * 1.01)
      c.save(); c.rotate(-s * 7, x, y)
      c.drawArc(this.rect, 192, 156, false, line)
      c.restore()
    }
    if (pose.eyes === Eyes.SAD) {
      line.strokeWidth = 0.01
      c.drawLine(x - s * rx * 0.9, y - ry * 1.35, x + s * rx * 0.6, y - ry * 1.55, line)
    }
    if (pose.eyes === Eyes.ANGRY) {
      line.strokeWidth = 0.012
      c.drawLine(x - s * rx, y - ry * 1.5, x + s * rx * 0.8, y - ry * 1.05, line)
    }
  },
}
