// Port of app/thematic/character/AnimalRenderer.kt, GIFTS: lines 1035–1394 (wings, clouds, flowers, stars).
// See tools/PORTING.md. Keep in sync line by line. Mixed into the same object as part A (animal-renderer-a.js)
// and part B (animal-renderer-b.js), so every field and helper is reached through `this`.
import { Path, RectF, clamp, ktInt } from './android.js'
import { Hat, Colors } from './look.js'
import { Gift } from './breeds.js'
import { T_WING, T_CLOUD, T_FLOWER } from './animal-renderer-a.js'

// Class fields declared in lines 1035–1394, in declaration order.
export function fields(self) {
  // ------------------------------------------------------------------ gifts: wings, clouds, flowers, stars
  self.wingN = 0
  self.wingLine = new Array(4).fill(null)
  self.wingTipArea = new Array(4).fill(null)
  self.wingFar = new Array(4).fill(false)

  self.cloudX = 0; self.cloudY = 0; self.cloudW = 0.2

  self.bolt = new Path()

  self.spark = new Path()
}

export const methods = {

  sstep(t) { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x) },

  /** Wings grow with the creature: small on a little one, grand on a mighty one. */
  wingSize() {
    switch (this.look?.form ?? 1) { case 0: return 0.42; case 2: return 0.56; default: return 0.46 }
  },

  /** 0 = wings down, 1 = wings up. The downstroke is the quick one; gliding holds them out. */
  raise(pose) {
    const tp = 2.0 * Math.PI
    const ph = (((pose.flap % tp) + tp) % tp) / tp
    const beat = ph < 0.38 ? 1 - this.sstep(ph / 0.38) : this.sstep((ph - 0.38) / 0.62)
    return 0.45 + (beat - 0.45) * clamp(pose.flapAmt, 0, 1)
  },

  /** One wing, root at the origin, reaching along +x; the leading edge is up (-y), feathers below. */
  wingShape(out) {
    // long and tapering, about three times as long as it is deep: a wing, not a fan
    out.moveTo(0, 0.05)
    out.cubicTo(0.04, -0.11, 0.26, -0.2, 0.52, -0.19)
    out.cubicTo(0.76, -0.18, 0.96, -0.11, 1.02, -0.02)
    this.lobe(out, 1.02, -0.02, 0.82, 0.07, 0.06)
    this.lobe(out, 0.82, 0.07, 0.62, 0.11, 0.055)
    this.lobe(out, 0.62, 0.11, 0.42, 0.125, 0.05)
    this.lobe(out, 0.42, 0.125, 0.22, 0.115, 0.045)
    out.cubicTo(0.12, 0.11, 0.03, 0.095, 0, 0.05)
    out.close()
  },

  /** A rounded feather end bulging out from the trailing edge. */
  lobe(out, x0, y0, x1, y1, bulge) {
    const dx = x1 - x0; const dy = y1 - y0; const l = Math.sqrt(dx * dx + dy * dy)
    const nx = dy / l; const ny = -dx / l
    out.cubicTo(x0 + dx * 0.08 + nx * bulge, y0 + dy * 0.08 + ny * bulge, x0 + dx * 0.82 + nx * bulge, y0 + dy * 0.82 + ny * bulge, x1, y1)
  },

  addWing(b, rx, ry, angle, len, thick, mirror, far) {
    const s = this.wingSize()
    const mx = this.mx
    mx.reset()
    mx.postScale(len * s, thick * s)
    mx.postRotate(angle)
    if (mirror) mx.postScale(-1, 1)
    mx.postTranslate(rx, ry)
    const local = this.path(); this.wingShape(local)
    const w = this.path(); local.transform(mx, w)
    const i = Math.min(this.wingN, 3)
    // the covert line and the gaps between the long feathers
    const ln = this.path()
    ln.moveTo(0.07, 0.0); ln.cubicTo(0.26, -0.1, 0.56, -0.12, 0.88, -0.06)
    ln.moveTo(0.82, 0.07); ln.lineTo(0.74, -0.055)
    ln.moveTo(0.62, 0.11); ln.lineTo(0.55, -0.07)
    ln.moveTo(0.42, 0.125); ln.lineTo(0.36, -0.06)
    const lw = this.path(); ln.transform(mx, lw); this.wingLine[i] = lw
    // the long outer feathers can be a different colour
    if (b.wingTip !== b.wing) {
      const tip = this.path()
      tip.moveTo(0.4, -0.105); tip.cubicTo(0.56, -0.12, 0.72, -0.1, 0.88, -0.06)
      tip.lineTo(1.3, -0.08); tip.lineTo(1.3, 0.5); tip.lineTo(0.4, 0.5); tip.close()
      const tw = this.path(); tip.transform(mx, tw); this.wingTipArea[i] = tw
    } else this.wingTipArea[i] = null
    this.wingFar[i] = far
    this.add(w, far ? Colors.darken(b.wing, 0.13) : b.wing, T_WING + i, undefined, /* grain = */ false)
    this.wingN++
  },

  /** Seen from the front: wings behind the shoulders, folded up and out, with a ruffle now and then.
   *  Hovering ([Pose.fly] while sitting) they open and beat. */
  frontWings(b, pose, time, sx, sy) {
    const spread = clamp(pose.fly, 0, 1)
    const ph = ((time + b.seed * 1.7) % 7.5)
    const ruffle = ph < 0.7 ? Math.sin(ph / 0.7 * Math.PI) * (0.6 + 0.4 * Math.sin(ph * 38)) : 0
    const r = this.raise(pose)
    const ang = (-30 - ruffle * 12) * (1 - spread) + (-6 - 60 * r) * spread
    const len = (0.84 + ruffle * 0.08) * (1 - spread) + (0.88 + 0.12 * r) * spread
    for (const side of [1, -1]) this.addWing(b, side * sx, sy, ang, len, 1, side < 0, false)
  },

  /** Seen from the side: [r] 0 down .. 1 up while flying ([fly] > 0); folded along the back otherwise. */
  sideWing(b, rx, ry, r, fly, far) {
    const fa = -176; const fl = 0.86; const ft = 0.56
    const aa = -182 + 76 * r + (far ? 15 : 0)
    const al = (0.95 + 0.2 * r) * (far ? 0.9 : 1); const at = 0.92 + 0.08 * r
    const f = clamp(fly, 0, 1)
    // the side view mirrors the wing so the leading edge faces forward
    this.addWing(b, rx, ry, fa + (aa - fa) * f, fl + (al - fl) * f, -(ft + (at - ft) * f), false, far)
  },

  wingMarks(c, p, b, i) {
    const fill = this.fill, line = this.line
    const tip = this.wingTipArea[i]
    if (tip != null) {
      c.save(); c.clipPath(p.path)
      fill.color = this.wingFar[i] ? Colors.darken(b.wingTip, 0.13) : b.wingTip
      c.drawPath(tip, fill)
      c.restore()
    }
    if (this.unitPx > 34) {
      line.color = Colors.alpha(this.edge(p.color), 0.5); line.strokeWidth = this.ow * 0.85
      const it = this.wingLine[i]; if (it != null) c.drawPath(it, line)
    }
  },

  /** A small cloud of its own, floating over the head. It gathers and darkens before thunder. */
  cloud(b, pose, time) {
    const z = clamp(pose.gift, 0, 1)
    const gather = b.gift === Gift.THUNDER ? this.sstep(z / 0.5) * (1 - this.sstep((z - 0.78) / 0.22)) : 0
    const form = this.look?.form ?? 1
    const base = form === 0 ? 0.14 : form === 2 ? 0.22 : 0.18
    const w = base * (1 + 0.22 * gather)
    const hatPt = this.hatPt, hh = this.hh
    this.headMatrix(0, 0, 0)
    hatPt[0] = 0; hatPt[1] = -hh * 1.05
    this.mx.mapPoints(hatPt)
    this.cloudW = w
    this.cloudX = hatPt[0] + Math.sin(time * 0.62 + b.seed) * 0.035 * (1 - gather) + 0.36 * gather
    this.cloudY = hatPt[1] - 0.16 - w * 0.5 + Math.sin(time * 1.05) * 0.014
    const h = w * 0.72
    const cp = this.path()
    const x = this.cloudX; const y = this.cloudY + h * 0.5
    cp.moveTo(x - w * 0.86, y)
    cp.cubicTo(x - w * 1.22, y, x - w * 1.18, y - h * 0.78, x - w * 0.68, y - h * 0.66)
    cp.cubicTo(x - w * 0.62, y - h * 1.32, x + w * 0.02, y - h * 1.42, x + w * 0.12, y - h * 0.9)
    cp.cubicTo(x + w * 0.38, y - h * 1.24, x + w * 0.98, y - h * 1.08, x + w * 0.84, y - h * 0.46)
    cp.cubicTo(x + w * 1.24, y - h * 0.4, x + w * 1.2, y, x + w * 0.86, y)
    cp.close()
    const calm = b.gift === Gift.THUNDER ? 0xFFC5CDD9 : 0xFFDCE4EE
    const storm = 0xFF6E798C
    const strike = b.gift === Gift.THUNDER && z > 0.52 && z < 0.72
    const col = (strike && Math.sin(time * 47) > 0.2) ? 0xFFF4F1E4 : Colors.mix(calm, storm, gather)
    this.add(cp, col, T_CLOUD, undefined, /* grain = */ false)
  },

  cloudMarks(c, b, pose, time) {
    // a flat, slightly darker belly, the way clouds are lit from above
    const h = this.cloudW * 0.72
    const by = this.cloudY + h * 0.5
    this.fill.color = 0x1A1E2A3C
    c.drawRect(this.cloudX - this.cloudW * 1.4, by - h * 0.32, this.cloudX + this.cloudW * 1.4, by + 0.01, this.fill)
  },

  giftOverlay(c, b, pose, time, posture) {
    const fill = this.fill, line = this.line, ow = this.ow
    const z = clamp(pose.gift, 0, 1)
    switch (b.gift) {
      case Gift.THUNDER: {
        const cloudX = this.cloudX, cloudY = this.cloudY, cloudW = this.cloudW
        const by = cloudY + cloudW * 0.36
        if (z > 0.52 && z < 0.72 && Math.sin(time * 47) > -0.4) {
          // one bolt from the cloud to the ground beside it, never at anyone
          const x0 = cloudX + cloudW * 0.2; const x1 = Math.max(0.5, cloudX + 0.12)
          const n = 5
          const bolt = this.bolt
          bolt.reset(); bolt.moveTo(x0, by)
          for (let k = 1; k <= n; k++) {
            const t = k / n
            const zig = k === n ? 0 : (k % 2 === 0 ? -1 : 1) * 0.05
            bolt.lineTo(x0 + (x1 - x0) * t + zig, by + (-0.01 - by) * t)
          }
          line.strokeWidth = 0.05; line.color = 0xFF3B2A26; c.drawPath(bolt, line)
          line.strokeWidth = 0.028; line.color = 0xFFFFD84A; c.drawPath(bolt, line)
        }
        if (z > 0.56 && z < 0.94) {
          // a moment of static: tiny sparks dance on the fur
          line.strokeWidth = Math.max(0.012, ow); line.color = 0xFFFFC93A
          const k = ktInt(time * 9)
          for (let i = 0; i <= 2; i++) {
            const a = (this.h(b.seed + k, i) * 2 - 1) * 2.2 - Math.PI / 2
            const rr = 0.3 + 0.08 * this.h(b.seed + k, i + 7)
            const sx = Math.cos(a) * rr; const sy = this.torsoTop * 0.7 + Math.sin(a) * rr
            c.drawLine(sx, sy, sx + 0.025, sy - 0.03, line)
            c.drawLine(sx + 0.025, sy - 0.03, sx + 0.01, sy - 0.035, line)
            c.drawLine(sx + 0.01, sy - 0.035, sx + 0.035, sy - 0.07, line)
          }
        }
        break
      }
      case Gift.RAIN: {
        // a gentle shower when the gift is on, the odd drop otherwise
        const by = this.cloudY + this.cloudW * 0.4
        const heavy = z > 0.05
        line.strokeWidth = Math.max(0.014, ow); line.color = 0xFF7FB2E5
        const n = heavy ? 5 : 1
        for (let i = 0; i < n; i++) {
          const sp = heavy ? 1.6 : 0.45
          const t = ((time * sp + this.h(b.seed, i)) % 1)
          if (!heavy && t > 0.5) continue
          const dx = this.cloudX + (this.h(b.seed, i + 3) - 0.5) * this.cloudW * 1.5
          const dy = by + t * (heavy ? 0.5 : 0.3)
          line.alpha = ktInt((1 - t) * 255)
          c.drawLine(dx, dy, dx - 0.008, dy + 0.04, line)
        }
        line.alpha = 255
        break
      }
      case Gift.GLOW: {
        // warm little lights in the cheeks, brighter when the gift is on (at night)
        const hw = this.hw, hh = this.hh
        const k = (0.6 + 0.4 * z) * (0.9 + 0.1 * Math.sin(time * 2.2))
        c.save(); c.translate(this.hx, this.hy); c.rotate(this.hRot); c.scale(this.hScale, this.hScale)
        for (const sd of [-1, 1]) {
          fill.color = Colors.alpha(0xFFFFD45E, 0.3 * k)
          c.drawPath(this.oval(sd * hw * 0.6, hh * 0.4, 0.085, 0.07), fill)
          fill.color = Colors.alpha(0xFFFFE58A, 0.75 * k)
          c.drawPath(this.oval(sd * hw * 0.6, hh * 0.4, 0.048, 0.04), fill)
          fill.color = Colors.alpha(0xFFFFFBE6, 0.9 * k)
          c.drawPath(this.oval(sd * hw * 0.6 - 0.01, hh * 0.37, 0.018, 0.015), fill)
        }
        c.restore()
        break
      }
      case Gift.FROST: {
        // a few snowflakes always drift down round it; more, and frosty breath, when the gift is on
        const n = z > 0.05 ? 5 : 2
        line.color = 0xFF9CCBEA; line.strokeWidth = Math.max(0.008, ow * 0.7)
        for (let i = 0; i < n; i++) {
          const t = ((time * 0.22 + this.h(b.seed, i + 20)) % 1)
          const fx = (this.h(b.seed, i + 30) - 0.5) * 0.9 + Math.sin(time * 1.3 + i) * 0.04
          const fy = this.torsoTop - 0.45 + t * 0.6
          line.alpha = ktInt(Math.sin(t * Math.PI) * 255)
          this.flake(c, fx, fy, 0.022 + 0.008 * this.h(b.seed, i), time * 0.8 + i)
        }
        line.alpha = 255
        if (z > 0.05) this.frostBreath(c, z, time)
        break
      }
      case Gift.BUBBLES: {
        // bubbles float up from its mouth: one now and then, a stream when the gift is on
        const hatPt = this.hatPt
        this.headMatrix(0, 0, 0)
        hatPt[0] = this.hw * 0.1; hatPt[1] = this.hh * 0.75
        this.mx.mapPoints(hatPt)
        const n = z > 0.05 ? 4 : 1
        const sp = z > 0.05 ? 0.8 : 0.3
        for (let i = 0; i < n; i++) {
          const t = ((time * sp + i / n) % 1)
          const bx = hatPt[0] + 0.05 + t * 0.12 + Math.sin(time * 3 + i * 2) * 0.025
          const by = hatPt[1] - t * 0.7
          const r = 0.022 + 0.03 * t
          const a = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85 * 0.6
          fill.color = Colors.alpha(0xFFDDF1FF, 0.45 * a)
          c.drawPath(this.oval(bx, by, r, r), fill)
          line.color = Colors.alpha(0xFF7FB8E0, a); line.strokeWidth = Math.max(0.008, ow * 0.8)
          c.drawCircle(bx, by, r, line)
          fill.color = Colors.alpha(0xFFFFFFFF, 0.9 * a)
          c.drawPath(this.oval(bx - r * 0.35, by - r * 0.35, r * 0.22, r * 0.18), fill)
        }
        break
      }
      default: break
    }
  },

  flake(c, x, y, r, rot) {
    for (let k = 0; k <= 2; k++) {
      const a = rot + k * Math.PI / 3
      const dx = Math.cos(a) * r; const dy = Math.sin(a) * r
      c.drawLine(x - dx, y - dy, x + dx, y + dy, this.line)
    }
  },

  frostBreath(c, z, time) {
    {
      // frosty breath: little puffs from the mouth that grow and fade
      const hatPt = this.hatPt, fill = this.fill
      this.headMatrix(0, 0, 0)
      hatPt[0] = this.hw * 0.15; hatPt[1] = this.hh * 0.82
      this.mx.mapPoints(hatPt)
      for (let i = 0; i <= 2; i++) {
        const t = ((time * 1.4 + i / 3) % 1)
        fill.color = Colors.alpha(0xFFF2F8FF, (1 - t) * 0.85 * z)
        const r = 0.02 + 0.05 * t
        c.drawPath(this.oval(hatPt[0] + 0.04 + t * 0.16, hatPt[1] + 0.02 - t * 0.05, r, r * 0.8), fill)
      }
    }
  },

  giftOverlay2(c, b, pose, time, posture) {
    const fill = this.fill
    const z = clamp(pose.gift, 0, 1)
    switch (b.gift) {
      case Gift.SPARKS: if (this.tailOk) {
        const tailX = this.tailX, tailY = this.tailY
        // embers at the tail tip, flickering
        const tx = tailX[8]; const ty2 = tailY[8]
        for (let i = 0; i <= 1; i++) {
          const f = 0.6 + 0.4 * Math.sin(time * (9 + i * 4) + i)
          fill.color = Colors.alpha(i === 0 ? 0xFFFF8A2A : 0xFFFFD36A, f * (0.7 + 0.3 * z))
          c.drawPath(this.oval(tx + (i - 0.5) * 0.03, ty2 - 0.02 * i, 0.034 - i * 0.01, 0.034 - i * 0.01), fill)
        }
        // a spark or two jumping off the tail tip
        const n = z > 0.05 ? 3 : 1
        for (let i = 0; i < n; i++) {
          const t = ((time * 1.1 + i / n) % 1)
          fill.color = Colors.alpha(0xFFFFB347, 1 - t)
          this.sparkle(c, tailX[8] + (this.h(b.seed, i + ktInt(time * 1.1)) - 0.5) * 0.12, tailY[8] - t * 0.18, 0.02 * (1 - t * 0.5))
        }
      } break
      case Gift.BREEZE: {
        // a leaf or two blown round it, a little whirl when the gift is on
        const last = z > 0.05 ? 2 : 0
        for (let i = 0; i <= last; i++) {
          const a = time * 2.4 + i * 2.1
          const lx = Math.cos(a) * 0.42; const ly = this.torsoTop * 0.6 + Math.sin(a) * 0.12 - i * 0.05
          this.leaf(c, lx, ly, a * 1.3, i === 1 ? 0xFFE0A13A : 0xFF8DBF5A, Math.max(z, 0.85))
        }
        break
      }
      default: break
    }
  },

  leaf(c, x, y, rot, col, a) {
    const fill = this.fill, line = this.line
    c.save(); c.translate(x, y); c.rotate(rot * 180 / Math.PI)
    fill.color = Colors.alpha(col, a); c.drawPath(this.oval(0, 0, 0.04, 0.018), fill)
    line.color = Colors.alpha(Colors.darken(col, 0.35), a); line.strokeWidth = Math.max(0.006, this.ow * 0.6)
    c.drawLine(-0.036, 0, 0.036, 0, line)
    c.restore()
  },

  /** Tiny stars scattered in the coat, each twinkling on its own beat. */
  stars(c, clip, b, time, n) {
    if (this.unitPx < 28) return
    const rect = this.rect
    clip.computeBounds(rect, false)
    const more = (this.look?.form ?? 1) === 2 ? 1.6 : (this.look?.form ?? 1) === 0 ? 0.6 : 1
    c.save(); c.clipPath(clip)
    const cnt = ktInt(n * more)
    for (let i = 0; i < cnt; i++) {
      const x = rect.left + rect.width() * (0.12 + 0.76 * this.h(b.seed * 7 + n, i))
      const y = rect.top + rect.height() * (0.15 + 0.7 * this.h(b.seed * 11 + n, i + 40))
      const tw = 0.5 + 0.5 * Math.sin(time * (1.3 + this.h(b.seed, i) * 1.6) + i * 2.3)
      const r = 0.014 + 0.014 * this.h(b.seed, i + 90)
      this.fill.color = Colors.alpha(0xFFFFF1B8, 0.45 + 0.55 * tw)
      this.sparkle(c, x, y, r * (1.1 + 0.4 * tw))
    }
    c.restore()
  },

  sparkle(c, x, y, r) {
    const spark = this.spark
    spark.reset()
    spark.moveTo(x, y - r)
    spark.quadTo(x, y, x + r, y); spark.quadTo(x, y, x, y + r)
    spark.quadTo(x, y, x - r, y); spark.quadTo(x, y, x, y - r)
    spark.close()
    c.drawPath(spark, this.fill)
  },

  /** Bloom: flowers grow in the fur on top of the head, more as it grows up. */
  bloomCrown(b, pose) {
    const hat = pose.hat ?? this.look?.hat
    if (hat != null && hat !== Hat.NONE) return
    const form = this.look?.form ?? 1
    const n = form === 0 ? 1 : form === 2 ? 5 : 3
    const hw = this.hw, hh = this.hh, mx = this.mx
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
      const fx = u * hw * 0.62
      const fy = -hh * (0.98 - 0.16 * u * u)
      this.headMatrix(u * 18, fx, fy)
      const pr = i % 2 === 0 ? 0.024 : 0.02
      const petals = this.path()
      for (let k = 0; k < 5; k++) {
        const a = k * 72 * Math.PI / 180 - Math.PI / 2
        petals.addOval(new RectF(Math.cos(a) * pr * 1.15 - pr, Math.sin(a) * pr * 1.15 - pr, Math.cos(a) * pr * 1.15 + pr, Math.sin(a) * pr * 1.15 + pr), Path.Direction.CW)
      }
      const pw = this.path(); petals.transform(mx, pw)
      this.add(pw, i % 2 === 0 ? 0xFFFFF4F0 : 0xFFFFC2CF, T_FLOWER, undefined, /* grain = */ false)
      const ctr = this.path(); this.oval(0, 0, pr * 0.62, pr * 0.62).transform(mx, ctr)
      this.add(ctr, 0xFFF6C443, T_FLOWER, /* ink = */ false, /* grain = */ false)
    }
  },
}
