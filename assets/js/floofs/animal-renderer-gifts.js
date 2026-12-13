// Port of app/thematic/character/AnimalRenderer.kt, GIFTS: lines 1057–1839 (wings, clouds, flowers, stars, the newer gifts).
// See tools/PORTING.md. Keep in sync line by line. Mixed into the same object as part A (animal-renderer-a.js)
// and part B (animal-renderer-b.js), so every field and helper is reached through `this`.
import { Paint, Path, RectF, DashPathEffect, ColorMatrix, ColorMatrixColorFilter, clamp, ktInt } from './android.js'
import { Hat, Eyes, Colors, ArtStyle } from './look.js'
import { Gift } from './breeds.js'
import { T_WING, T_CLOUD, T_FLOWER, T_INNER, T_BIB, SIT, LOAF, HANG, DANGLE, WALK } from './animal-renderer-a.js'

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

  // ------------------------------------------------------------------ the newer gifts
  self.ghostPath = new Path()
  self.stonePaints = new Array(9).fill(null)
  self.heart = new Path()
  self.shapeP = new Path()
  self.ears = new Path()
  self.shapeQ = new Path()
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
        // a little crescent moon in the fur of its forehead, glowing softly (brightest at night)
        const hh = this.hh
        const k = (0.6 + 0.4 * z) * (0.9 + 0.1 * Math.sin(time * 2.2))
        c.save(); c.translate(this.hx, this.hy); c.rotate(this.hRot); c.scale(this.hScale, this.hScale)
        const mx0 = 0; const my0 = -hh * 0.42
        fill.color = Colors.alpha(0xFFFFE9A8, 0.28 * k)
        c.drawCircle(mx0, my0, 0.085, fill)
        fill.color = Colors.alpha(0xFFFFF4CC, 0.95 * k)
        c.drawCircle(mx0, my0, 0.045, fill)
        // the bite out of it, in the fur colour
        fill.color = b.base
        c.drawCircle(mx0 + 0.022, my0 - 0.012, 0.037, fill)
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

  // ------------------------------------------------------------------ the newer gifts
  /** Vanish: the shape of the animal as a dotted line, slowly crawling round, like a stencil. */
  ghostOutline(c, z, time) {
    const ghostPath = this.ghostPath, line = this.line, fill = this.fill
    ghostPath.reset()
    let first = true
    for (const p of this.pieces) {
      if (p.tag === T_INNER || p.tag === T_BIB || p.tag === T_CLOUD) continue
      const e = p.edge ?? p.path
      if (e == null) continue
      if (first) { ghostPath.set(e); first = false } else ghostPath.op(e, Path.Op.UNION)
    }
    if (first) return
    const w = Math.max(0.017, 1.5 / this.unitPx)
    line.pathEffect = new DashPathEffect([w * 2.4, w * 2.1], -time * 0.05)
    line.strokeCap = Paint.Cap.ROUND
    line.strokeWidth = w * 2.1; line.color = Colors.alpha(0xFF3B2A26, 0.3 * z); c.drawPath(ghostPath, line)
    line.strokeWidth = w; line.color = Colors.alpha(0xFFFFFFFF, z); c.drawPath(ghostPath, line)
    line.pathEffect = null
    line.strokeCap = Paint.Cap.BUTT
    // a few specks drifting up off it, like dust in a sunbeam
    for (let i = 0; i <= 2; i++) {
      const t = (time * 0.7 + i / 3) % 1
      fill.color = Colors.alpha(0xFFFFFFFF, z * (1 - t) * 0.9)
      c.drawCircle((i - 1) * 0.16 + Math.sin(time * 2 + i) * 0.03, this.torsoTop * 0.6 - t * 0.35, 0.012 * (1 - t * 0.5), fill)
    }
  },

  /** Where the middle of the body is, for things that surround it (shield, rings). */
  bodyMid(b, posture) {
    switch (posture) {
      case WALK: return -0.34
      case HANG: case DANGLE: return -0.48
      case LOAF: return -0.24
      default: return -this.bodyHeight(b) * 0.52
    }
  },

  easeBack(x) { const k = clamp(x, 0, 1) - 1; return 1 + k * k * (2.7 * k + 1.7) },

  /** Shield, Lift, Echo, Freeze time, Quake and Heal: drawn round the animal while the gift is on. */
  giftOverlay3(c, b, pose, time, posture) {
    const fill = this.fill, line = this.line, ow = this.ow, rect = this.rect, hatPt = this.hatPt
    const z = clamp(pose.gift, 0, 1)
    if (z <= 0) return
    switch (b.gift) {
      case Gift.SHIELD: {
        // a round bubble pops up (a little overshoot), wobbles while it holds, pops into dashes
        const cy = this.bodyMid(b, posture)
        const r0 = posture === WALK ? 0.6 : 0.56 + 0.04 * ((this.look?.form ?? 1) - 1)
        const col = 0xFF5BA8DC
        line.strokeCap = Paint.Cap.ROUND
        if (z < 0.86) {
          const k = z / 0.14
          const r = r0 * (k < 1 ? this.easeBack(k) : 1 + 0.018 * Math.sin(time * 6))
          fill.color = Colors.alpha(0xFFBFE4F8, 0.22); c.drawCircle(0, cy, r, fill)
          line.color = col; line.strokeWidth = Math.max(0.02, 2 / this.unitPx); c.drawCircle(0, cy, r, line)
          line.color = 0xE6FFFFFF; line.strokeWidth = Math.max(0.026, 2.4 / this.unitPx)
          rect.set(-r * 0.74, cy - r * 0.74, r * 0.74, cy + r * 0.74)
          c.drawArc(rect, 200, 46, false, line)
        } else {
          const t = (z - 0.86) / 0.14
          const r = r0 * (1 + 0.35 * t)
          line.color = Colors.alpha(col, 1 - t); line.strokeWidth = Math.max(0.02, 2 / this.unitPx)
          rect.set(-r, cy - r, r, cy + r)
          for (let i = 0; i <= 5; i++) c.drawArc(rect, i * 60 + 15, 16, false, line)
        }
        line.strokeCap = Paint.Cap.BUTT
        break
      }
      case Gift.LIFT: {
        // a ball of yarn rises off the paw and hangs in the air, turning; two little swirl marks under it
        const up = this.sstep(z / 0.18) * (1 - this.sstep((z - 0.84) / 0.12))
        const drop = this.sstep((z - 0.84) / 0.12)
        const bx = posture === WALK ? 0.32 : 0.4
        const by = this.torsoTop * 0.55 - 0.34 * up + 0.3 * drop + Math.sin(time * 2.6) * 0.025 * up
        const r = 0.12
        const rot = time * 1.8
        fill.color = 0xFFE88AA4; c.drawCircle(bx, by, r, fill)
        line.color = this.edge(0xFFE88AA4); line.strokeWidth = Math.max(0.012, ow)
        c.drawCircle(bx, by, r, line)
        // the wound strands
        line.strokeWidth = Math.max(0.008, ow * 0.6); line.color = 0xFFC9607F
        for (let k = 0; k <= 2; k++) {
          const a = rot + k * 1.05
          rect.set(bx - r * 0.75, by - r * 0.32, bx + r * 0.75, by + r * 0.32)
          c.save(); c.rotate(a * 180 / Math.PI, bx, by); c.drawArc(rect, 200, 140, false, line); c.restore()
        }
        if (up > 0.6) {
          line.color = Colors.alpha(0xFF3B2A26, 0.45 * up); line.strokeWidth = Math.max(0.01, ow * 0.7)
          line.strokeCap = Paint.Cap.ROUND
          for (let k = 0; k <= 1; k++) {
            const sw = (time * 3 + k * 0.5) % 1
            rect.set(bx - 0.11, by + r + 0.03 + k * 0.035, bx + 0.11, by + r + 0.08 + k * 0.035)
            c.drawArc(rect, 20 + sw * 40, 110, false, line)
          }
          line.strokeCap = Paint.Cap.BUTT
        }
        break
      }
      case Gift.ECHO: if (z > 0.24 && z < 0.86) {
        // one big meow, drawn as rings coming off both sides of the head
        this.headMatrix(0, 0, 0); hatPt[0] = 0; hatPt[1] = this.hh * 0.35; this.mx.mapPoints(hatPt)
        const cx = hatPt[0]; const cy = hatPt[1]
        const env = this.sstep((z - 0.24) / 0.08) * (1 - this.sstep((z - 0.74) / 0.12))
        line.strokeCap = Paint.Cap.ROUND
        const sw = Math.max(0.022, 2.2 / this.unitPx)
        for (let k = 0; k <= 2; k++) {
          const ph = (time * 1.9 + k / 3) % 1
          const r = this.hw * this.hScale * (1.1 + ph * 1.6)
          rect.set(cx - r, cy - r, cx + r, cy + r)
          // a dark edge under a white line, so it reads on any wallpaper
          for (let pass = 0; pass <= 1; pass++) {
            line.strokeWidth = pass === 0 ? sw * 1.9 : sw
            line.color = pass === 0 ? Colors.alpha(0xFF3B2A26, env * (1 - ph) * 0.35)
              : Colors.alpha(0xFFFFFFFF, env * (1 - ph))
            if (posture === WALK) c.drawArc(rect, -32, 64, false, line)
            else { c.drawArc(rect, -30, 60, false, line); c.drawArc(rect, 150, 60, false, line) }
          }
        }
        line.strokeCap = Paint.Cap.BUTT
      } break
      case Gift.STILL: {
        // a little clock over its head: the hands whizz, stop dead while time stands still, then go on
        // beside the head (clear of hats and ears)
        this.headMatrix(0, 0, 0); hatPt[0] = this.hw * 1.55; hatPt[1] = -this.hh * 0.95; this.mx.mapPoints(hatPt)
        const pop = this.easeBack(z / 0.12) * (1 - this.sstep((z - 0.88) / 0.1))
        if (pop <= 0.01) return
        const cx = hatPt[0] + 0.04; const cy = hatPt[1] - 0.06
        const r = 0.1 * pop
        fill.color = 0xFFFFFFFF; c.drawCircle(cx, cy, r, fill)
        line.color = 0xFF3B2A26; line.strokeWidth = Math.max(0.012, ow); c.drawCircle(cx, cy, r, line)
        line.strokeWidth = Math.max(0.007, ow * 0.5)
        for (let k = 0; k <= 3; k++) { const a = k * Math.PI / 2; c.drawLine(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72, cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88, line) }
        const stopped = z > 0.24 && z < 0.8
        const turn = stopped ? 0.3 : time * 9
        line.strokeCap = Paint.Cap.ROUND; line.strokeWidth = Math.max(0.012, ow * 0.9)
        c.drawLine(cx, cy, cx + Math.sin(turn) * r * 0.6, cy - Math.cos(turn) * r * 0.6, line)
        c.drawLine(cx, cy, cx + Math.sin(turn * 0.25 + 2) * r * 0.42, cy - Math.cos(turn * 0.25 + 2) * r * 0.42, line)
        line.strokeCap = Paint.Cap.BUTT
        break
      }
      case Gift.QUAKE: if (z > 0.38 && z < 0.82) {
        // the stomp: a few cracks run out from its feet
        const k = this.sstep((z - 0.38) / 0.08) * (1 - this.sstep((z - 0.7) / 0.12))
        line.color = Colors.alpha(0xFF3B2A26, 0.7 * k); line.strokeWidth = Math.max(0.012, ow)
        line.strokeCap = Paint.Cap.ROUND
        const bolt = this.bolt
        for (const sd of [-1, 1]) {
          bolt.reset(); bolt.moveTo(sd * 0.16, 0)
          bolt.lineTo(sd * 0.26, 0.015); bolt.lineTo(sd * 0.33, -0.01); bolt.lineTo(sd * (0.33 + 0.12 * k), 0.012)
          c.drawPath(bolt, line)
        }
        line.strokeCap = Paint.Cap.BUTT
      } break
      case Gift.HEAL: {
        // soft plus-shaped twinkles rising round it
        for (let i = 0; i <= 3; i++) {
          const t = (time * 0.8 + i / 4) % 1
          const x = (i - 1.5) * 0.17 + Math.sin(time * 1.7 + i) * 0.03
          const y = this.bodyMid(b, posture) + 0.25 - t * 0.6
          fill.color = Colors.alpha(i % 2 === 0 ? 0xFF79CFA6 : 0xFFF29BB0, z * (1 - t))
          const r = 0.022 * (1 - t * 0.4)
          rect.set(x - r * 0.32, y - r, x + r * 0.32, y + r); c.drawRoundRect(rect, r * 0.3, r * 0.3, fill)
          rect.set(x - r, y - r * 0.32, x + r, y + r * 0.32); c.drawRoundRect(rect, r * 0.3, r * 0.3, fill)
        }
        break
      }
      default: break
    }
  },

  /** Rare ones look rare: two motes of their element drift round an epic; a secret twinkles too. */
  aura(c, b, look, time, posture) {
    const fill = this.fill
    const cy = this.bodyMid(b, posture) - 0.05
    const col = look.auraColor
    for (let i = 0; i <= 1; i++) {
      const a = time * 0.9 + i * Math.PI
      const x = Math.cos(a) * 0.5
      const y = cy + Math.sin(a) * 0.16 - 0.12 + Math.sin(time * 1.7 + i * 2) * 0.04
      // behind the body on the far side of the orbit: fainter
      const k = Math.sin(a) < 0 ? 0.45 : 1
      fill.color = Colors.alpha(col, 0.28 * k); c.drawCircle(x, y, 0.038, fill)
      fill.color = Colors.alpha(Colors.mix(col, 0xFFFFFFFF, 0.55), 0.95 * k); c.drawCircle(x, y, 0.018, fill)
    }
    if (look.aura >= 2) for (let i = 0; i <= 2; i++) {
      const ph = (time * 0.45 + i / 3) % 1
      const tw = Math.sin(ph * Math.PI)
      const x = (i - 1) * 0.36 + Math.sin(i * 2.1) * 0.08
      const y = cy - 0.42 - ph * 0.22 + (i % 2) * 0.12
      fill.color = Colors.alpha(i === 1 ? col : 0xFFFFE9A8, 0.9 * tw)
      this.sparkle(c, x, y, 0.035 * (0.6 + 0.4 * tw))
    }
  },

  /** A layer paint that turns colours to pebble grey, [k] of the way (cached in a few steps). */
  stonePaint(k) {
    const i = clamp(ktInt(k * 8 + 0.5), 0, 8)
    const hit = this.stonePaints[i]
    if (hit != null) return hit
    const t = i / 8
    const g = [0.15, 0.295, 0.055]
    const off = [95, 97, 101]
    const m = new Array(20).fill(0)
    for (let r = 0; r <= 2; r++) {
      for (let col = 0; col <= 2; col++) m[r * 5 + col] = (r === col ? 1 - t : 0) + t * g[col]
      m[r * 5 + 4] = t * off[r]
    }
    m[18] = 1
    const p = new Paint(); p.colorFilter = new ColorMatrixColorFilter(new ColorMatrix(m))
    this.stonePaints[i] = p
    return p
  },

  /** A polished pebble catches the light: one soft highlight and a couple of specks. */
  stoneShine(c, b, k, posture) {
    const fill = this.fill, line = this.line, rect = this.rect
    const cy = this.bodyMid(b, posture)
    line.strokeCap = Paint.Cap.ROUND
    line.color = Colors.alpha(0xFFFFFFFF, 0.7 * k); line.strokeWidth = Math.max(0.022, 2 / this.unitPx)
    rect.set(-0.3, cy - 0.3, 0.3, cy + 0.3)
    c.drawArc(rect, 200, 50, false, line)
    line.strokeCap = Paint.Cap.BUTT
    fill.color = Colors.alpha(0xFF6E6A66, 0.5 * k)
    c.drawCircle(0.12, cy + 0.08, 0.012, fill); c.drawCircle(-0.06, cy + 0.15, 0.009, fill)
  },

  heartAt(c, x, y, s) {
    const heart = this.heart, line = this.line
    heart.reset()
    heart.moveTo(x, y + s * 0.9)
    heart.cubicTo(x - s * 1.6, y - s * 0.1, x - s * 0.9, y - s * 1.25, x, y - s * 0.45)
    heart.cubicTo(x + s * 0.9, y - s * 1.25, x + s * 1.6, y - s * 0.1, x, y + s * 0.9)
    heart.close()
    c.drawPath(heart, this.fill)
    line.color = 0xFF3B2A26; line.strokeWidth = Math.max(0.008, this.ow * 0.7)
    c.drawPath(heart, line)
  },

  /** Lucky clover, Fireflies, Charm and Starfall. */
  giftOverlay4(c, b, pose, time, posture) {
    const fill = this.fill, line = this.line, ow = this.ow, hatPt = this.hatPt
    const z = clamp(pose.gift, 0, 1)
    if (z <= 0) return
    switch (b.gift) {
      case Gift.CLOVER: {
        // pops up over its head (a little overshoot), spins to a stop, then floats up and fades
        const pop = this.easeBack((z - 0.1) / 0.14)
        if (z < 0.1) return
        const leave = this.sstep((z - 0.74) / 0.24)
        this.headMatrix(0, 0, 0); hatPt[0] = 0; hatPt[1] = -this.hh * 1.3; this.mx.mapPoints(hatPt)
        const cx = hatPt[0]; const cy = hatPt[1] - 0.12 - 0.25 * leave + Math.sin(time * 2.4) * 0.015
        const spin = 360 * (1 - this.sstep((z - 0.1) / 0.36)) * 2
        const r = 0.05 * pop
        c.save(); c.rotate(spin, cx, cy)
        c.saveLayerAlpha(cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.35, ktInt((1 - leave) * 255))
        line.color = 0xFF3E8F50; line.strokeWidth = Math.max(0.014, ow); line.strokeCap = Paint.Cap.ROUND
        c.drawLine(cx, cy, cx + 0.03 * pop, cy + 0.12 * pop, line)
        line.strokeCap = Paint.Cap.BUTT
        const heart = this.heart
        for (let i = 0; i <= 3; i++) {
          c.save(); c.rotate(i * 90, cx, cy)
          // a heart-shaped leaf pointing out from the middle
          fill.color = i % 2 === 0 ? 0xFF5DB36A : 0xFF6BC078
          heart.reset()
          const lx = cx; const ly = cy - r * 1.15
          heart.moveTo(lx, cy)
          heart.cubicTo(lx - r * 1.5, ly + r * 0.3, lx - r * 1.1, ly - r * 0.9, lx, ly - r * 0.25)
          heart.cubicTo(lx + r * 1.1, ly - r * 0.9, lx + r * 1.5, ly + r * 0.3, lx, cy)
          heart.close()
          c.drawPath(heart, fill)
          line.color = 0xFF2F6B3C; line.strokeWidth = Math.max(0.008, ow * 0.7); c.drawPath(heart, line)
          c.restore()
        }
        c.restore()
        c.restore()
        // a glint beside it
        if (z >= 0.3 && z <= 0.7) {
          fill.color = Colors.alpha(0xFFFFE9A8, 0.9 * (0.5 + 0.5 * Math.sin(time * 9)))
          this.sparkle(c, cx + 0.14, cy - 0.08, 0.03)
        }
        break
      }
      case Gift.FIREFLIES: {
        // five fireflies come in from far off, circle it, then drift away
        const come = this.sstep(z / 0.24)
        const go = this.sstep((z - 0.76) / 0.24)
        const cy = this.bodyMid(b, posture) - 0.08
        for (let i = 0; i <= 4; i++) {
          const a = time * (1.3 + 0.12 * i) + i * 1.2566
          const rr = 0.62 + 0.1 * Math.sin(time * 1.7 + i) + (1 - come) * 1.3 + go * 1.2
          const x = Math.cos(a) * rr
          const y = cy + Math.sin(a) * rr * 0.5 + Math.sin(time * 3.1 + i * 2) * 0.05 - go * 0.4
          const blink = 0.55 + 0.45 * Math.sin(time * 5 + i * 1.9)
          const al = (1 - go) * Math.max(come, 0.2)
          fill.color = Colors.alpha(0xFFF4EE7E, 0.35 * blink * al); c.drawCircle(x, y, 0.06, fill)
          fill.color = Colors.alpha(0xFF4B3A2E, al); c.drawCircle(x - 0.012, y - 0.006, 0.012, fill)
          fill.color = Colors.alpha(0xFFFFF7B8, (0.6 + 0.4 * blink) * al); c.drawCircle(x + 0.008, y + 0.004, 0.016, fill)
        }
        break
      }
      case Gift.CHARM: if (z > 0.14) {
        // a little trail of hearts floats out ahead of it and up
        this.headMatrix(0, 0, 0); hatPt[0] = this.hw * 0.7; hatPt[1] = -this.hh * 0.2; this.mx.mapPoints(hatPt)
        for (let i = 0; i <= 2; i++) {
          const t = ((z - 0.14) * 1.7 - i * 0.22)
          if (t < 0 || t > 1) continue
          const x = hatPt[0] + 0.1 + t * 0.6
          const y = hatPt[1] - t * 0.42 + Math.sin(t * 9 + i) * 0.04
          fill.color = Colors.alpha(0xFFF28BB0, 1 - t * t)
          const al = (1 - t * t)
          if (al > 0.05) this.heartAt(c, x, y, (0.035 + 0.025 * t) * (0.6 + 0.4 * Math.min(1, t * 4)))
        }
      } break
      case Gift.STARFALL: {
        // a star gathers at the raised paw, then a shower of little stars arcs out ahead and comes down
        const px = 0.3; const py = this.torsoTop * 0.55 - 0.2
        if (z < 0.3) {
          const k = this.sstep(z / 0.25)
          fill.color = Colors.alpha(0xFF8E8FE6, 0.35 * k); c.drawCircle(px, py, 0.07 * k, fill)
          fill.color = 0xFFFFE9A8; this.sparkle(c, px, py, 0.05 * k * (0.9 + 0.1 * Math.sin(time * 20)))
        }
        if (z >= 0.26 && z <= 0.75) for (let i = 0; i <= 5; i++) {
          const t = clamp((z - 0.26) / 0.36 - i * 0.05, 0, 1)
          if (t <= 0 || t >= 1) continue
          const dist = 0.6 + 0.18 * i
          for (let k = 2; k >= 0; k--) {
            const tt = Math.max(t - k * 0.04, 0)
            const xx = px + (dist - px) * tt
            const yy = py + (0 - py) * tt - 0.95 * 4 * tt * (1 - tt)
            fill.color = k === 0 ? (i % 2 === 0 ? 0xFFFFE9A8 : 0xFFB9BBF5) : Colors.alpha(0xFF8E8FE6, 0.5 - 0.15 * k)
            this.sparkle(c, xx, yy, k === 0 ? 0.065 : 0.03)
          }
        }
        break
      }
      default: break
    }
  },

  /** Shapeshift: the animal as a bread loaf (1), a teapot (2) or a cloud (3), with its face and ears. */
  shapeBody(c, b, pose, time) {
    const fill = this.fill, line = this.line, rect = this.rect
    const shapeP = this.shapeP, shapeQ = this.shapeQ, ears = this.ears
    const ink = 0xFF3B2A26
    const sw = Math.max(0.02, 1.6 / this.unitPx)
    shapeP.reset(); shapeQ.reset()
    let faceY = -0.28
    let top = -0.5
    let main
    switch (pose.shape) {
      case 1:
        // a loaf: flat bottom, domed top, scored crust
        main = 0xFFD9964F
        rect.set(-0.42, -0.62, 0.42, -0.18); shapeP.addRoundRect(rect, 0.2, 0.2, Path.Direction.CW)
        rect.set(-0.44, -0.34, 0.44, 0); shapeQ.addRoundRect(rect, 0.07, 0.07, Path.Direction.CW)
        shapeP.op(shapeQ, Path.Op.UNION)
        top = -0.6; faceY = -0.22
        break
      case 2:
        // a teapot: round pot, spout ahead, handle behind, lid on top
        main = b.base
        rect.set(-0.36, -0.6, 0.36, -0.02); shapeP.addOval(rect, Path.Direction.CW)
        shapeQ.moveTo(0.28, -0.32); shapeQ.quadTo(0.5, -0.3, 0.56, -0.52)
        shapeQ.lineTo(0.62, -0.5); shapeQ.quadTo(0.56, -0.2, 0.3, -0.16); shapeQ.close()
        shapeP.op(shapeQ, Path.Op.UNION)
        top = -0.66; faceY = -0.3
        break
      default:
        // a puffy cloud
        main = Colors.mix(b.light, 0xFFFFFFFF, 0.5)
        for (const [cx, cy, r] of [[-0.24, -0.2, 0.2], [0, -0.34, 0.27], [0.25, -0.22, 0.2], [-0.06, -0.14, 0.18], [0.12, -0.14, 0.16]]) {
          shapeQ.reset(); shapeQ.addCircle(cx, cy, r, Path.Direction.CW); shapeP.op(shapeQ, Path.Op.UNION)
        }
        top = -0.6; faceY = -0.28
    }
    // its ears on top, so you can still tell who it is
    const earC = b.base
    ears.reset()
    for (const sd of [-1, 1]) {
      const ex = sd * 0.17
      ears.moveTo(ex - 0.08, top + 0.06); ears.lineTo(ex + sd * 0.02, top - 0.12); ears.lineTo(ex + 0.08, top + 0.06); ears.close()
    }
    // sticker halo
    if (this.style === ArtStyle.STICKER && !this.pixel) {
      fill.color = 0xFFFFFFFF; line.color = 0xFFFFFFFF; line.strokeWidth = 0.09 + sw
      c.drawPath(ears, fill); c.drawPath(ears, line); c.drawPath(shapeP, fill); c.drawPath(shapeP, line)
      if (pose.shape === 2) { rect.set(-0.62, -0.48, -0.22, -0.14); c.drawArc(rect, 90, 180, false, line) }
    }
    line.strokeWidth = sw
    fill.color = earC; c.drawPath(ears, fill); line.color = this.edge(earC); c.drawPath(ears, line)
    if (pose.shape === 2) {
      // handle
      line.color = main; line.strokeWidth = 0.06
      rect.set(-0.56, -0.46, -0.24, -0.16); c.drawArc(rect, 90, 180, false, line)
      line.color = this.edge(main); line.strokeWidth = sw
    }
    fill.color = main; c.drawPath(shapeP, fill)
    line.color = this.edge(main); c.drawPath(shapeP, line)
    switch (pose.shape) {
      case 1:
        // the scored top, a little darker
        line.color = Colors.mix(main, ink, 0.45); line.strokeCap = Paint.Cap.ROUND; line.strokeWidth = Math.max(0.016, sw)
        for (let i = -1; i <= 1; i++) c.drawLine(i * 0.16 - 0.05, -0.52, i * 0.16 + 0.05, -0.44, line)
        line.strokeCap = Paint.Cap.BUTT
        break
      case 2:
        // the lid and its knob, in the lighter coat colour
        fill.color = b.light
        rect.set(-0.2, -0.66, 0.2, -0.56); c.drawOval(rect, fill); line.color = this.edge(b.light); c.drawOval(rect, line)
        c.drawCircle(0, -0.69, 0.035, fill); c.drawCircle(0, -0.69, 0.035, line)
        break
      default: break
    }
    // the face
    const blink = pose.blink > 0.5 || pose.eyes === Eyes.CLOSED
    fill.color = 0xFF221C26
    for (const sd of [-1, 1]) {
      const ex = sd * 0.11
      if (blink || pose.eyes === Eyes.HAPPY) {
        line.color = 0xFF221C26; line.strokeWidth = Math.max(0.016, sw); line.strokeCap = Paint.Cap.ROUND
        rect.set(ex - 0.035, faceY - 0.03, ex + 0.035, faceY + 0.02); c.drawArc(rect, 200, 140, false, line)
        line.strokeCap = Paint.Cap.BUTT
      } else {
        rect.set(ex - 0.028, faceY - 0.04, ex + 0.028, faceY + 0.03); c.drawOval(rect, fill)
      }
    }
    fill.color = Colors.alpha(0xFFF29BB0, 0.7)
    for (const sd of [-1, 1]) { rect.set(sd * 0.2 - 0.04, faceY + 0.03, sd * 0.2 + 0.04, faceY + 0.07); c.drawOval(rect, fill) }
    line.color = 0xFF221C26; line.strokeWidth = Math.max(0.012, sw * 0.8); line.strokeCap = Paint.Cap.ROUND
    rect.set(-0.04, faceY + 0.02, 0, faceY + 0.06); c.drawArc(rect, 0, 180, false, line)
    rect.set(0, faceY + 0.02, 0.04, faceY + 0.06); c.drawArc(rect, 0, 180, false, line)
    line.strokeCap = Paint.Cap.BUTT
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
