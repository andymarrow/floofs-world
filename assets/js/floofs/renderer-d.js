// CharacterRenderer.kt, PART D: lines 1978-2556 (drawBodyWear .. end of class).
// Translated line by line from Kotlin; see tools/PORTING.md. Methods are mixed into the one renderer class,
// so every field and helper (including those from other parts) is reached through `this`.
import { Path, ktInt } from './android.js'
import { Species, Hat, Wear, Colors } from './look.js'

// No fields are declared in lines 1892-2470.
export function fields(self) {
}

export const methods = {

  /** Clothes painted onto the body (clipped): sweaters, aprons, sashes, masks, emblems. */
  drawBodyWear(c, look, g, pose, ink, ow) {
    const top = -g.h
    const hw = g.w / 2
    const eyeY = top + g.h * g.eyeY
    const ny = this.neckY(look, g)
    for (const w of look.wear) switch (w.wear) {
      case Wear.SWEATER: {
        const sw = this.path()
        sw.moveTo(-1, ny); sw.quadTo(0, ny + 0.06, 1, ny); sw.lineTo(1, 0.3); sw.lineTo(-1, 0.3); sw.close()
        this.fill.color = w.color; c.drawPath(sw, this.fill)
        // ribbed collar & hem
        this.line.color = Colors.darken(w.color, 0.2); this.line.strokeWidth = 0.035
        const nl = this.path(); nl.moveTo(-1, ny + 0.015); nl.quadTo(0, ny + 0.075, 1, ny + 0.015); c.drawPath(nl, this.line)
        this.fill.color = Colors.darken(w.color, 0.15); this.rect.set(-1, -0.06, 1, 0.3); c.drawRect(this.rect, this.fill)
        // a row of stitched diamonds and dots
        this.fill.color = w.color2
        const y = (ny + 0.06 + -0.06) / 2
        // Kotlin steps x as a 32-bit Float: Math.fround keeps the diamond count identical
        // (in doubles a body 0.84 wide gets 8 diamonds, in the app it gets 7)
        let x = Math.fround(-hw)
        while (x <= Math.fround(hw)) {
          const d = this.path()
          d.moveTo(x, y - 0.04); d.lineTo(x + 0.035, y); d.lineTo(x, y + 0.04); d.lineTo(x - 0.035, y); d.close()
          c.drawPath(d, this.fill)
          c.drawCircle(x + 0.06, y, 0.013, this.fill)
          x = Math.fround(x + Math.fround(0.12))
        }
        break
      }
      case Wear.APRON: {
        this.fill.color = w.color
        this.rect.set(-hw * 0.55, ny + 0.02, hw * 0.55, 0.05); c.drawRoundRect(this.rect, 0.05, 0.05, this.fill)
        this.line.color = w.color2; this.line.strokeWidth = 0.02
        this.rect.set(-hw * 0.3, -0.17, hw * 0.3, -0.06); c.drawRoundRect(this.rect, 0.02, 0.02, this.line)
        this.line.color = w.color; this.line.strokeWidth = 0.03
        c.drawLine(-hw * 0.5, ny + 0.03, -hw * 0.75, -g.h * 0.75, this.line)
        c.drawLine(hw * 0.5, ny + 0.03, hw * 0.75, -g.h * 0.75, this.line)
        break
      }
      case Wear.SASH: {
        const s = this.path()
        s.moveTo(-hw * 1.1, ny + 0.05); s.lineTo(-hw * 1.1, ny + 0.15); s.lineTo(hw * 1.1, 0.02); s.lineTo(hw * 1.1, -0.08); s.close()
        this.fill.color = w.color; c.drawPath(s, this.fill)
        this.fill.color = 0xFFFFC93C; c.drawCircle(-hw * 0.45, ny + 0.1, 0.035, this.fill)
        break
      }
      case Wear.MASK: {
        this.fill.color = w.color
        this.rect.set(-hw * 1.1, eyeY - 0.075, hw * 1.1, eyeY + 0.06); c.drawRect(this.rect, this.fill)
        // eye holes the eyes look out of
        this.fill.color = Colors.lighten(look.body, 0.25)
        for (const side of [-1, 1]) {
          this.rect.set(side * g.eyeX - 0.07, eyeY - 0.055, side * g.eyeX + 0.07, eyeY + 0.045)
          c.drawOval(this.rect, this.fill)
        }
        break
      }
      case Wear.KIT:
      case Wear.TANK: {
        const tank = w.wear === Wear.TANK
        const bottom = look.species === Species.BLOCK ? this.blockBottom : 0
        const waist = bottom - (tank ? 0.42 : 0.3) * (bottom - ny)
        // shirt
        this.fill.color = w.color
        this.rect.set(-1, ny, 1, waist); c.drawRect(this.rect, this.fill)
        if (tank) {
          // arm holes show the shoulders
          this.fill.color = look.body
          for (const sd of [-1, 1]) { this.rect.set(sd * hw * 0.9 - 0.12, ny - 0.04, sd * hw * 0.9 + 0.12, ny + 0.12); c.drawOval(this.rect, this.fill) }
          this.line.color = w.color2; this.line.strokeWidth = 0.028
          const nl = this.path(); nl.moveTo(-hw * 0.45, ny - 0.01); nl.quadTo(0, ny + 0.16, hw * 0.45, ny - 0.01); c.drawPath(nl, this.line)
        } else {
          // a V collar in the trim colour
          this.fill.color = w.color2
          const v = this.path(); v.moveTo(-0.09, ny - 0.01); v.lineTo(0, ny + 0.07); v.lineTo(0.09, ny - 0.01); v.close(); c.drawPath(v, this.fill)
          this.fill.color = look.body
          const v2 = this.path(); v2.moveTo(-0.06, ny - 0.02); v2.lineTo(0, ny + 0.04); v2.lineTo(0.06, ny - 0.02); v2.close(); c.drawPath(v2, this.fill)
        }
        // shorts
        this.fill.color = w.color2
        this.rect.set(-1, waist, 1, 1); c.drawRect(this.rect, this.fill)
        this.line.color = Colors.darken(w.color2, 0.25); this.line.strokeWidth = 0.016
        c.drawLine(-1, waist, 1, waist, this.line)
        c.drawLine(0, waist + 0.02, 0, bottom, this.line)
        // a star roundel, never a number or a real club's crest
        const bx = tank ? 0 : hw * 0.36
        const by = (ny + waist) / 2 + 0.01
        this.fill.color = tank ? w.color2 : 0xFFFFFFFF; c.drawCircle(bx, by, 0.045, this.fill)
        this.fill.color = tank ? w.color : w.color2
        const st = this.path(); this.star(st, bx, by + 0.003, 0.032); c.drawPath(st, this.fill)
        break
      }
      case Wear.SUIT: {
        this.fill.color = w.color
        this.rect.set(-1, ny - 0.01, 1, 1); c.drawRect(this.rect, this.fill)
        // white shirt in the V, the tie down the middle
        this.fill.color = 0xFFFAFAF7
        const v = this.path(); v.moveTo(-0.13, ny - 0.02); v.lineTo(0, ny + 0.17); v.lineTo(0.13, ny - 0.02); v.close(); c.drawPath(v, this.fill)
        this.fill.color = w.color2
        const t = this.path(); t.moveTo(-0.025, ny); t.lineTo(0.025, ny); t.lineTo(0.035, ny + 0.12); t.lineTo(0, ny + 0.16); t.lineTo(-0.035, ny + 0.12); t.close(); c.drawPath(t, this.fill)
        this.line.color = Colors.darken(w.color, 0.35); this.line.strokeWidth = 0.016
        c.drawLine(-0.13, ny - 0.02, -0.02, ny + 0.19, this.line); c.drawLine(0.13, ny - 0.02, 0.02, ny + 0.19, this.line)
        this.fill.color = Colors.darken(w.color, 0.35); c.drawCircle(0, ny + 0.22, 0.014, this.fill)
        break
      }
      case Wear.MEDALS: {
        this.fill.color = w.color
        this.rect.set(-1, ny - 0.01, 1, 1); c.drawRect(this.rect, this.fill)
        // stand collar, gold buttons, a belt and a row of ribbons
        this.fill.color = Colors.darken(w.color, 0.18)
        this.rect.set(-0.12, ny - 0.02, 0.12, ny + 0.03); c.drawRoundRect(this.rect, 0.02, 0.02, this.fill)
        this.fill.color = 0xFFFFC93C
        for (let k = 0; k < 3; k++) c.drawCircle(0, ny + 0.07 + k * 0.06, 0.014, this.fill)
        this.fill.color = Colors.darken(w.color, 0.4); this.rect.set(-1, -0.08, 1, -0.045); c.drawRect(this.rect, this.fill)
        this.fill.color = 0xFFFFC93C; this.rect.set(-0.03, -0.085, 0.03, -0.04); c.drawRect(this.rect, this.fill)
        const ribbons = [0xFFD7263D, 0xFF2E6FB0, 0xFFFFC93C, 0xFF3F9E5A]
        for (const [k, col] of ribbons.entries()) {
          this.fill.color = col
          this.rect.set(-hw * 0.62 + (k % 2) * 0.065, ny + 0.06 + ktInt(k / 2) * 0.035, -hw * 0.62 + (k % 2) * 0.065 + 0.06, ny + 0.088 + ktInt(k / 2) * 0.035)
          c.drawRect(this.rect, this.fill)
        }
        this.fill.color = 0xFFFFC93C; c.drawCircle(-hw * 0.55, ny + 0.16, 0.026, this.fill)
        break
      }
      case Wear.KEMIS: {
        // white cotton, colour only in the tibeb: a strip down the front and round the neck
        this.fill.color = w.color
        this.rect.set(-1, ny - 0.01, 1, 1); c.drawRect(this.rect, this.fill)
        this.tibeb(c, -0.055, ny + 0.03, 0.055, 1, w.color2, w.color3, true)
        this.line.color = w.color2; this.line.strokeWidth = 0.022
        const nl = this.path(); nl.moveTo(-0.11, ny - 0.005); nl.quadTo(0, ny + 0.06, 0.11, ny - 0.005); c.drawPath(nl, this.line)
        break
      }
      case Wear.YUKATA: {
        this.fill.color = w.color
        this.rect.set(-1, ny - 0.01, 1, 1); c.drawRect(this.rect, this.fill)
        // a soft print, the crossed collar (left over right) and the obi
        this.fill.color = Colors.alpha(Colors.lighten(w.color, 0.55), 0.8)
        for (const [dx, dy] of [[-0.22, 0.05], [0.18, 0.1], [-0.05, 0.2], [0.28, 0.24], [-0.3, 0.22]]) c.drawCircle(dx, ny + dy, 0.022, this.fill)
        this.fill.color = Colors.lighten(w.color, 0.7)
        const col = this.path(); col.moveTo(-0.16, ny - 0.02); col.lineTo(0.1, ny + 0.17); col.lineTo(0.16, ny + 0.13); col.lineTo(-0.08, ny - 0.02); col.close(); c.drawPath(col, this.fill)
        const col2 = this.path(); col2.moveTo(0.16, ny - 0.02); col2.lineTo(0.04, ny + 0.08); col2.lineTo(0.0, ny + 0.05); col2.lineTo(0.08, ny - 0.02); col2.close(); c.drawPath(col2, this.fill)
        const obiTop = ny + 0.15
        this.fill.color = w.color2; this.rect.set(-1, obiTop, 1, obiTop + 0.085); c.drawRect(this.rect, this.fill)
        this.fill.color = w.color3; this.rect.set(-1, obiTop + 0.035, 1, obiTop + 0.05); c.drawRect(this.rect, this.fill)
        break
      }
      case Wear.HANBOK: {
        // jeogori: a short jacket with a white collar band; the skirt is its own piece
        this.fill.color = w.color
        this.rect.set(-1, ny - 0.01, 1, 1); c.drawRect(this.rect, this.fill)
        this.fill.color = 0xFFFFFFFF
        const col = this.path(); col.moveTo(-0.12, ny - 0.02); col.lineTo(0.06, ny + 0.1); col.lineTo(0.1, ny + 0.07); col.lineTo(-0.06, ny - 0.02); col.close(); c.drawPath(col, this.fill)
        break
      }
      case Wear.LEHENGA: {
        this.fill.color = w.color
        this.rect.set(-1, ny - 0.01, 1, 1); c.drawRect(this.rect, this.fill)
        // the dupatta across the chest, gold edged
        const d = this.path()
        d.moveTo(-hw * 1.1, ny + 0.02); d.lineTo(-hw * 1.1, ny + 0.12); d.lineTo(hw * 1.1, ny + 0.26); d.lineTo(hw * 1.1, ny + 0.16); d.close()
        this.fill.color = w.color2; c.drawPath(d, this.fill)
        this.line.color = w.color3; this.line.strokeWidth = 0.02
        c.drawLine(-hw * 1.1, ny + 0.12, hw * 1.1, ny + 0.26, this.line)
        this.fill.color = w.color3
        for (let k = 0; k < 4; k++) c.drawCircle(-hw * 0.7 + k * hw * 0.48, ny + 0.085 + k * 0.034, 0.014, this.fill)
        break
      }
      case Wear.KILT:
      case Wear.FIESTA: {
        // a white shirt above the skirt
        this.fill.color = w.wear === Wear.KILT ? 0xFFF6F3EC : 0xFFFFFBF2
        this.rect.set(-1, ny - 0.01, 1, 1); c.drawRect(this.rect, this.fill)
        if (w.wear === Wear.FIESTA) {
          // embroidered flowers round the neckline
          for (const [k, x] of [-0.12, -0.04, 0.04, 0.12].entries()) {
            this.fill.color = k % 2 === 0 ? w.color : w.color3
            c.drawCircle(x, ny + 0.035 + Math.abs(x) * 0.15, 0.018, this.fill)
          }
        }
        break
      }
      case Wear.EMBLEM_BOLT:
      case Wear.EMBLEM_STAR:
      case Wear.EMBLEM_HEART: {
        // on a little human it's a chest badge on the suit; on animals it sits on the tummy
        const cy = look.species === Species.PERSON ? -g.h * 0.12 : -g.h * 0.16
        const er = look.species === Species.PERSON ? 0.075 : 0.085
        this.fill.color = w.color2; c.drawCircle(0, cy, er, this.fill)
        this.line.color = ink; this.line.strokeWidth = ow * 0.7; c.drawCircle(0, cy, er, this.line)
        this.fill.color = w.color
        const gp = this.path()
        switch (w.wear) {
          case Wear.EMBLEM_BOLT: { gp.moveTo(0.02, cy - 0.06); gp.lineTo(-0.035, cy + 0.01); gp.lineTo(0, cy + 0.01); gp.lineTo(-0.02, cy + 0.06); gp.lineTo(0.04, cy - 0.01); gp.lineTo(0.005, cy - 0.01); gp.close(); break }
          case Wear.EMBLEM_STAR: this.star(gp, 0, cy + 0.005, 0.06); break
          default: { gp.moveTo(0, cy + 0.05); gp.cubicTo(-0.08, cy - 0.005, -0.04, cy - 0.065, 0, cy - 0.025); gp.cubicTo(0.04, cy - 0.065, 0.08, cy - 0.005, 0, cy + 0.05); gp.close(); break }
        }
        c.drawPath(gp, this.fill)
        break
      }
      default: break
    }
    const unused = pose
  },

  /**
   * Tibeb, the woven border of Ethiopian cotton: a band in [band] with a chain of little
   * diamonds in [motif] down (or along) it.
   */
  tibeb(c, l, t, r, b, band, motif, vertical) {
    this.fill.color = band
    this.rect.set(l, t, r, b); c.drawRect(this.rect, this.fill)
    this.fill.color = motif
    if (vertical) {
      const cx = (l + r) / 2; const d = (r - l) * 0.34
      let y = t + d * 1.3
      while (y < b) {
        const dp = this.path(); dp.moveTo(cx, y - d); dp.lineTo(cx + d, y); dp.lineTo(cx, y + d); dp.lineTo(cx - d, y); dp.close()
        c.drawPath(dp, this.fill)
        y += d * 2.6
      }
      this.line.color = motif; this.line.strokeWidth = 0.008
      c.drawLine(l + 0.008, t, l + 0.008, b, this.line); c.drawLine(r - 0.008, t, r - 0.008, b, this.line)
    } else {
      const cy = (t + b) / 2; const d = (b - t) * 0.34
      let x = l + d * 1.3
      while (x < r) {
        const dp = this.path(); dp.moveTo(x, cy - d); dp.lineTo(x + d, cy); dp.lineTo(x, cy + d); dp.lineTo(x - d, cy); dp.close()
        c.drawPath(dp, this.fill)
        x += d * 2.6
      }
    }
  },

  /** The bedsheet ghost: drawn over the body (not clipped), the face then goes on top. */
  drawSheet(c, look, g, time, ink, ow, inked) {
    const w = look.worn(Wear.SHEET); if (w == null) return
    const hw = g.w / 2 + 0.05
    const top = -g.h - 0.05
    const wave = Math.sin(time * 3) * 0.02
    const s = this.path()
    s.moveTo(-hw, -g.h * 0.45)
    s.cubicTo(-hw, top - 0.02, hw, top - 0.02, hw, -g.h * 0.45)
    s.lineTo(hw + 0.04, -0.05)
    for (let i = 0; i < 4; i++) {
      const x0 = hw + 0.04 - i * (2 * hw + 0.08) / 4
      s.quadTo(x0 - (2 * hw + 0.08) / 8, 0.04 + (i % 2 === 0 ? wave : -wave), x0 - (2 * hw + 0.08) / 4, -0.05)
    }
    s.close()
    this.fill.color = w.color; c.drawPath(s, this.fill)
    if (inked) { this.line.color = ink; this.line.strokeWidth = ow; c.drawPath(s, this.line) }
    // dark eye holes behind the eyes
    const eyeY = -g.h + g.h * g.eyeY
    this.fill.color = 0xFF2B2235
    for (const side of [-1, 1]) {
      this.rect.set(side * g.eyeX - 0.06, eyeY - 0.07, side * g.eyeX + 0.06, eyeY + 0.06)
      c.drawOval(this.rect, this.fill)
    }
  },

  /** Hats from the v0.4 wardrobe. Returns true if it drew one. */
  buildNewHat(hat, look, g, pose, time) {
    const top = -g.h
    const hw = this.headHalf(look, g)
    switch (hat) {
      case Hat.SANTA: {
        const b = hw * 0.82
        const y0 = top + 0.1
        const flop = Math.sin(time * 2) * 0.02
        const cone = this.path()
        cone.moveTo(-b, y0)
        cone.quadTo(-0.06, top - 0.44, 0.2, top - 0.36)
        cone.quadTo(0.38, top - 0.3, b + 0.06 + flop, top - 0.12)
        cone.quadTo(0.26, top - 0.16, b, y0)
        cone.close()
        const band = this.path()
        this.rect.set(-b - 0.04, y0 - 0.06, b + 0.04, y0 + 0.05)
        band.addRoundRect(this.rect, 0.055, 0.055, Path.Direction.CW)
        const pom = this.path(); pom.addCircle(b + 0.06 + flop, top - 0.12, 0.065, Path.Direction.CW)
        this.m.setRotate(-12, 0, top)
        cone.transform(this.m); band.transform(this.m); pom.transform(this.m)
        this.front.push(this.piece(cone, look.hatColor)); this.front.push(this.piece(band, 0xFFFFFFFF)); this.front.push(this.piece(pom, 0xFFFFFFFF))
        break
      }
      case Hat.ELF: {
        const b = hw * 0.78
        const y0 = top + 0.08
        const cone = this.path()
        cone.moveTo(-b, y0)
        cone.quadTo(-0.08, top - 0.3, 0.04, top - 0.44)
        cone.quadTo(0.16, top - 0.5, 0.2, top - 0.38)
        cone.quadTo(0.1, top - 0.36, 0.06, top - 0.26)
        cone.quadTo(b * 0.6, top - 0.06, b, y0)
        cone.close()
        this.front.push(this.piece(cone, look.hatColor))
        const brim = this.path()
        brim.moveTo(-b - 0.04, y0 - 0.05); brim.lineTo(b + 0.04, y0 - 0.05)
        const n = 6
        for (let i = 0; i <= n; i++) {
          const x = b + 0.04 - i * (2 * b + 0.08) / n
          brim.lineTo(x, i % 2 === 0 ? y0 + 0.07 : y0 + 0.01)
        }
        brim.close()
        this.front.push(this.piece(brim, 0xFFD7263D))
        const bell = this.path(); bell.addCircle(0.2, top - 0.36, 0.05, Path.Direction.CW)
        this.front.push(this.piece(bell, 0xFFFFC93C))
        break
      }
      case Hat.ANTLERS: {
        // behind the head
        this.line.strokeWidth = 0.055
        for (const side of [-1, 1]) {
          const s = side
          const src = this.path()
          src.moveTo(s * hw * 0.42, top + 0.08)
          src.quadTo(s * hw * 0.5, top - 0.14, s * hw * 0.95, top - 0.3)
          src.moveTo(s * hw * 0.55, top - 0.08); src.lineTo(s * hw * 0.35, top - 0.22)
          src.moveTo(s * hw * 0.78, top - 0.22); src.lineTo(s * hw * 0.72, top - 0.38)
          const dst = this.path()
          this.line.getFillPath(src, dst)
          this.back.splice(0, 0, this.piece(dst, look.hatColor))
        }
        break
      }
      case Hat.WITCH: {
        const brim = this.path()
        this.rect.set(-hw * 1.32, top + 0.02, hw * 1.32, top + 0.15)
        brim.addOval(this.rect, Path.Direction.CW)
        this.front.push(this.piece(brim, look.hatColor))
        const cone = this.path()
        cone.moveTo(-hw * 0.6, top + 0.08)
        cone.quadTo(-0.12, top - 0.26, 0.0, top - 0.42)
        cone.quadTo(0.08, top - 0.54, 0.28, top - 0.48)
        cone.quadTo(0.1, top - 0.4, 0.12, top - 0.26)
        cone.quadTo(hw * 0.5, top - 0.02, hw * 0.6, top + 0.08)
        cone.close()
        this.front.push(this.piece(cone, look.hatColor))
        const band = this.path()
        band.moveTo(-hw * 0.6, top + 0.08); band.lineTo(-hw * 0.53, top - 0.0)
        band.lineTo(hw * 0.53, top - 0.0); band.lineTo(hw * 0.6, top + 0.08); band.close()
        this.front.push(this.piece(band, 0xFFFFC93C))
        break
      }
      case Hat.PUMPKIN: {
        const p = this.path()
        this.rect.set(-hw * 0.78, top - 0.2, hw * 0.78, top + 0.1)
        p.addOval(this.rect, Path.Direction.CW)
        this.front.push(this.piece(p, look.hatColor))
        const stem = this.path(); this.rect.set(-0.025, top - 0.29, 0.03, top - 0.16)
        stem.addRoundRect(this.rect, 0.02, 0.02, Path.Direction.CW)
        this.front.push(this.piece(stem, 0xFF4E8A3A))
        const leaf = this.path()
        leaf.moveTo(0.02, top - 0.24); leaf.quadTo(0.1, top - 0.33, 0.17, top - 0.25); leaf.quadTo(0.09, top - 0.2, 0.02, top - 0.24); leaf.close()
        this.front.push(this.piece(leaf, 0xFF6CC86A))
        break
      }
      case Hat.TIARA: {
        const p = this.path()
        const y0 = top + 0.1
        const w = 0.21
        p.moveTo(-w, y0); p.lineTo(-w, y0 - 0.08); p.lineTo(-w * 0.55, y0 - 0.04)
        p.lineTo(-w * 0.3, y0 - 0.13); p.lineTo(0, y0 - 0.21); p.lineTo(w * 0.3, y0 - 0.13)
        p.lineTo(w * 0.55, y0 - 0.04); p.lineTo(w, y0 - 0.08); p.lineTo(w, y0); p.close()
        this.front.push(this.piece(p, 0xFFFFD45C))
        const gem = this.path(); gem.addCircle(0, y0 - 0.085, 0.045, Path.Direction.CW)
        this.front.push(this.piece(gem, look.hatColor))
        break
      }
      case Hat.ROSES: {
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * (0.15 + 0.175 * i)
          const x = -Math.cos(a) * hw * 0.82
          const y = top + 0.13 - Math.sin(a) * 0.15
          const lf = this.path()
          this.rect.set(x - 0.06, y - 0.025, x + 0.06, y + 0.025)
          lf.addOval(this.rect, Path.Direction.CW)
          this.m.setRotate(30 + i * 25, x, y); lf.transform(this.m)
          this.front.push(this.piece(lf, 0xFF6CC86A, false))
          const r = this.path(); r.addCircle(x, y, 0.05, Path.Direction.CW)
          this.front.push(this.piece(r, i % 2 === 0 ? look.hatColor : Colors.lighten(look.hatColor, 0.35)))
        }
        break
      }
      case Hat.HELMET: {
        const eyeY = top + g.h * g.eyeY
        const hp = this.path()
        this.cachedOp(this.opKey([g.w, g.h, g.kTop, g.kBot, g.sideY, eyeY, top], 2), hp, (hp) => {
          this.opA.reset(); this.opB.reset()
          this.blob(this.opA, 0, 0.02, g.w * 1.09, g.h * 1.07, g.kTop, g.kBot, g.sideY)
          this.rect.set(-1, top - 0.6, 1, eyeY - 0.1)
          this.opB.addRect(this.rect, Path.Direction.CW)
          hp.op(this.opA, this.opB, Path.Op.INTERSECT)
        })
        this.front.push(this.piece(hp, look.hatColor))
        // a ridge and a plume
        const ridge = this.path(); this.rect.set(-0.03, top - 0.04, 0.03, eyeY - 0.1)
        ridge.addRoundRect(this.rect, 0.03, 0.03, Path.Direction.CW)
        this.front.push(this.piece(ridge, Colors.darken(look.hatColor, 0.15)))
        const plume = this.path()
        const sw = Math.sin(time * 3) * 0.02
        plume.moveTo(0, top - 0.02)
        plume.quadTo(-0.05, top - 0.24, -0.22 + sw, top - 0.2)
        plume.quadTo(-0.12, top - 0.12, 0, top - 0.02)
        plume.close()
        this.front.push(this.piece(plume, 0xFFE0464E))
        break
      }
      case Hat.WHIP: {
        // whipped cream swirl
        const ys = [-0.8, -0.9, -0.98]
        const rs = [0.36, 0.26, 0.15]
        for (let i = 0; i < 3; i++) {
          const w = this.path()
          this.rect.set(-rs[i], ys[i] - 0.09, rs[i], ys[i] + 0.05)
          w.addOval(this.rect, Path.Direction.CW)
          this.front.push(this.piece(w, 0xFFFFFBF2))
        }
        const tip = this.path()
        tip.moveTo(-0.05, -1.02); tip.quadTo(0, -1.12, 0.07, -1.1); tip.quadTo(0.04, -1.04, 0.05, -1.0); tip.close()
        this.front.push(this.piece(tip, 0xFFFFFBF2))
        break
      }
      case Hat.EARMUFFS: {
        for (const side of [-1, 1]) {
          const cup = this.path(); cup.addCircle(side * (g.w / 2 * 0.98), -g.h * 0.6, 0.095, Path.Direction.CW)
          this.front.push(this.piece(cup, look.hatColor))
        }
        break
      }
      case Hat.HEADBAND: {
        const y0 = top + (look.species === Species.BLOCK ? 0.13 : 0.1)
        const hb = this.path()
        if (look.species === Species.BLOCK) {
          this.rect.set(-hw - 0.01, y0, hw + 0.01, y0 + 0.08); hb.addRect(this.rect, Path.Direction.CW)
        } else this.cachedOp(this.opKey([g.w, g.h, g.kTop, g.kBot, g.sideY, y0], 320), hb, (h) => {
          this.opA.reset(); this.opB.reset()
          this.blob(this.opA, 0, 0.015, g.w * 1.04, g.h * 1.03, g.kTop, g.kBot, g.sideY)
          this.rect.set(-2, y0, 2, y0 + 0.085); this.opB.addRect(this.rect, Path.Direction.CW)
          h.op(this.opA, this.opB, Path.Op.INTERSECT)
        })
        this.front.push(this.piece(hb, look.hatColor))
        break
      }
      case Hat.CHEF: {
        for (const [x, y, r] of [[-0.13, top - 0.14, 0.13], [0.13, top - 0.14, 0.13], [0, top - 0.22, 0.15]]) {
          const puff = this.path(); puff.addCircle(x, y, r, Path.Direction.CW)
          this.front.push(this.piece(puff, look.hatColor))
        }
        const band = this.path(); this.rect.set(-hw * 0.62, top - 0.08, hw * 0.62, top + 0.08)
        band.addRoundRect(this.rect, 0.04, 0.04, Path.Direction.CW)
        this.front.push(this.piece(band, look.hatColor))
        break
      }
      case Hat.CAP: {
        // a peaked dress cap: wide crown, dark band, shiny visor, gold badge
        const crown = this.path(); this.rect.set(-hw * 0.88, top - 0.15, hw * 0.88, top + 0.04)
        crown.addOval(this.rect, Path.Direction.CW)
        this.front.push(this.piece(crown, look.hatColor))
        const band = this.path(); this.rect.set(-hw * 0.66, top - 0.04, hw * 0.66, top + 0.09)
        band.addRoundRect(this.rect, 0.03, 0.03, Path.Direction.CW)
        this.front.push(this.piece(band, Colors.darken(look.hatColor, 0.45)))
        const visor = this.path(); this.rect.set(-hw * 0.62, top + 0.04, hw * 0.62, top + 0.15)
        visor.addArc(this.rect, 0, 180); visor.close()
        this.front.push(this.piece(visor, 0xFF2B2235))
        const badge = this.path(); this.star(badge, 0, top - 0.04, 0.05)
        this.front.push(this.piece(badge, 0xFFFFC93C))
        break
      }
      case Hat.HARDHAT: {
        const dome = this.path(); this.rect.set(-hw * 0.8, top - 0.16, hw * 0.8, top + 0.2)
        dome.addArc(this.rect, 180, 180); dome.close()
        this.front.push(this.piece(dome, look.hatColor))
        const brim = this.path(); this.rect.set(-hw * 0.98, top - 0.0, hw * 0.98, top + 0.065)
        brim.addRoundRect(this.rect, 0.03, 0.03, Path.Direction.CW)
        this.front.push(this.piece(brim, look.hatColor))
        const ridge = this.path(); this.rect.set(-0.035, top - 0.16, 0.035, top + 0.0)
        ridge.addRoundRect(this.rect, 0.03, 0.03, Path.Direction.CW)
        this.front.push(this.piece(ridge, Colors.darken(look.hatColor, 0.12)))
        break
      }
      case Hat.SPACE: {
        // a space suit hood with a ring round the face, and a little antenna light
        this.buildHood(look, g, look.hatColor, 0xFFB9C3D3, 0xFFFF8A3D, this.front, true)
        const stalk = this.path(); this.rect.set(-0.015, top - 0.2, 0.015, top - 0.02)
        stalk.addRect(this.rect, Path.Direction.CW)
        this.front.push(this.piece(stalk, 0xFFB9C3D3))
        const bulb = this.path(); bulb.addCircle(0, top - 0.22, 0.04, Path.Direction.CW)
        this.front.push(this.piece(bulb, Math.sin(time * 4) > 0 ? 0xFFFF5A6E : 0xFFFFB3BE))
        break
      }
      case Hat.KUFI: {
        const k = this.path(); this.rect.set(-hw * 0.64, top - 0.1, hw * 0.64, top + 0.1)
        k.addRoundRect(this.rect, 0.06, 0.06, Path.Direction.CW)
        this.front.push(this.piece(k, look.hatColor))
        break
      }
      case Hat.GELE: {
        // a tall pleated wrap that fans out above the head
        const gw = this.path()
        gw.moveTo(-hw * 0.86, top + 0.12)
        gw.quadTo(-hw * 1.2, top - 0.12, -hw * 0.95, top - 0.3)
        gw.quadTo(-hw * 0.5, top - 0.42, 0, top - 0.36)
        gw.quadTo(hw * 0.5, top - 0.46, hw * 1.02, top - 0.32)
        gw.quadTo(hw * 1.24, top - 0.1, hw * 0.86, top + 0.12)
        gw.quadTo(0, top + 0.02, -hw * 0.86, top + 0.12)
        gw.close()
        this.front.push(this.piece(gw, look.hatColor))
        break
      }
      case Hat.FLOWER_CROWN: {
        // a ring of flowers over the top of the head (Adey Abeba, if yellow)
        const n = 5
        for (let i = 0; i < n; i++) {
          const a = Math.PI * (1.12 + 0.76 * i / (n - 1))
          const cx = Math.cos(a) * hw * 0.86
          const cy = top + 0.24 + Math.sin(a) * 0.27
          if (i % 2 === 0) {
            const lf = this.path(); this.rect.set(cx - 0.02, cy - 0.11, cx + 0.04, cy - 0.02); lf.addOval(this.rect, Path.Direction.CW)
            this.front.push(this.piece(lf, 0xFF5EA35A))
          }
          // one merged flower shape, so it gets one clean outline instead of a knot of circles
          const pt = this.path()
          this.cachedOp(this.opKey([cx, cy], 330), pt, (fl) => {
            for (let k = 0; k < 5; k++) {
              const b = k * 2 * Math.PI / 5 - Math.PI / 2
              this.opA.reset(); this.opA.addCircle(cx + Math.cos(b) * 0.04, cy + Math.sin(b) * 0.04, 0.036, Path.Direction.CW)
              if (k === 0) fl.set(this.opA); else fl.op(this.opA, Path.Op.UNION)
            }
          })
          this.front.push(this.piece(pt, look.hatColor))
          const ctr = this.path(); ctr.addCircle(cx, cy, 0.022, Path.Direction.CW)
          this.front.push(this.piece(ctr, 0xFFC2701E, false))
        }
        break
      }
      default: return false
    }
    return true
  },

  /** Line work for the new hats and the wardrobe (fringes, ribs, bands). */
  drawWearDetails(c, look, g, pose, time, ink) {
    const top = -g.h
    const hw = this.headHalf(look, g)
    switch (pose.hat ?? look.hat) {
      case Hat.PUMPKIN: {
        this.line.color = Colors.darken(look.hatColor, 0.25); this.line.strokeWidth = 0.018
        for (const x of [-0.33, 0, 0.33]) {
          const r = this.path(); r.moveTo(x * hw * 1.5, top - 0.19); r.quadTo(x * hw * 2.1, top - 0.05, x * hw * 1.5, top + 0.09)
          c.drawPath(r, this.line)
        }
        break
      }
      case Hat.EARMUFFS: {
        this.line.color = Colors.darken(look.hatColor, 0.3); this.line.strokeWidth = 0.04
        this.rect.set(-g.w / 2 * 0.98, top - 0.1, g.w / 2 * 0.98, top + 0.6)
        c.drawArc(this.rect, 200, 140, false, this.line)
        break
      }
      default: break
    }
    // chimney smoke
    if (look.species === Species.HOUSE) {
      for (let k = 0; k < 3; k++) {
        const t = ((time * 0.35 + k / 3) % 1)
        this.fill.color = Colors.alpha(0xFFE7E3EC, 0.7 * (1 - t))
        c.drawCircle(0.24 + Math.sin(t * 5 + k) * 0.04, -1.08 - t * 0.32, 0.035 + t * 0.05, this.fill)
      }
    }
    const eyeY = top + g.h * g.eyeY
    { const w = look.worn(Wear.SHADES); if (w != null) {
      this.fill.color = w.color
      for (const side of [-1, 1]) {
        this.rect.set(side * g.eyeX - 0.085, eyeY - 0.06, side * g.eyeX + 0.085, eyeY + 0.05)
        c.drawRoundRect(this.rect, 0.035, 0.035, this.fill)
        this.line.color = ink; this.line.strokeWidth = 0.014; c.drawRoundRect(this.rect, 0.035, 0.035, this.line)
      }
      this.line.color = ink; this.line.strokeWidth = 0.018
      c.drawLine(-g.eyeX + 0.08, eyeY - 0.03, g.eyeX - 0.08, eyeY - 0.03, this.line)
      this.fill.color = 0x88FFFFFF
      for (const side of [-1, 1]) c.drawCircle(side * g.eyeX - 0.035, eyeY - 0.025, 0.016, this.fill)
    } }
    { const w = look.worn(Wear.GLASSES); if (w != null) {
      this.line.color = w.color; this.line.strokeWidth = 0.016
      for (const side of [-1, 1]) c.drawCircle(side * g.eyeX, eyeY, 0.075, this.line)
      c.drawLine(-g.eyeX + 0.072, eyeY - 0.01, g.eyeX - 0.072, eyeY - 0.01, this.line)
    } }
    { const w = look.worn(Wear.CHAIN); if (w != null) {
      const ny = this.neckY(look, g)
      this.fill.color = w.color
      for (let k = 0; k <= 8; k++) {
        const t = k / 8
        const x = (t - 0.5) * g.w * 0.62
        const y = ny + 0.01 + (1 - (2 * t - 1) * (2 * t - 1)) * 0.1
        c.drawCircle(x, y, 0.017, this.fill)
      }
      c.drawCircle(0, ny + 0.14, 0.038, this.fill)
      this.line.color = Colors.darken(w.color, 0.3); this.line.strokeWidth = 0.01; c.drawCircle(0, ny + 0.14, 0.038, this.line)
      this.fill.color = 0xAAFFFFFF; c.drawCircle(-0.012, ny + 0.128, 0.01, this.fill)
    } }
    { const w = look.worn(Wear.GABI); if (w != null) {
      const ny = this.neckY(look, g)
      this.line.color = Colors.darken(w.color, 0.12); this.line.strokeWidth = 0.014
      for (const x of [-0.28, -0.17, 0.2, 0.3]) c.drawLine(x, ny + 0.02, x * 1.12, ny + 0.19, this.line)
    } }
    { const w = look.worn(Wear.SCARF); if (w != null) {
      // fringe on the scarf's tail
      const ny = this.neckY(look, g)
      const sway = Math.sin(time * 2.6) * 3 + pose.wind * 18
      c.save(); c.translate(g.w / 2 * 0.42, ny + 0.06); c.rotate(-8 + sway)
      this.line.color = Colors.darken(w.color, 0.15); this.line.strokeWidth = 0.016
      for (const x of [-0.035, 0, 0.035]) c.drawLine(x, 0.24, x, 0.29, this.line)
      c.restore()
    } }
    const unused = ink
  },

}
