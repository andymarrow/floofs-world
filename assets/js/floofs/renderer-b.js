// CharacterRenderer.kt, PART B: lines 800-1383 (buildHat .. cupBody), translated line by line.
// Hats, hat details, body details (tonal, softShade, markings), the face (drawFace, drawEye,
// drawMouth, drawBeak), sweat, and the v0.4 body shapes (car, block, house, cup).
import { Paint, Path, RectF, Rect, Matrix, Canvas, Bitmap, PorterDuff, Typeface, clamp, ktInt } from './android.js'
import { Species, ArtStyle, Hat, Eyes, Mouth, Marking, Colors } from './look.js'

// fields declared inside this part's line range
export function fields(self) {
    self.opA = new Path()
    self.opB = new Path()

    /** Bottom of the toy block's cube: its legs show below (it sits right down when they're tucked away). */
    self.blockBottom = -0.17
}

export const methods = {

    buildHat(look, g, pose, time) {
        const hat = pose.hat ?? look.hat
        const top = -g.h
        const hw = g.w / 2
        switch (hat) {
            case Hat.NIGHTCAP: {
                const p = this.path()
                p.moveTo(-hw * 0.62, top + 0.12)
                p.quadTo(-0.05, top - 0.32, hw * 0.95 + Math.sin(time * 2) * 0.03, top - 0.12)
                p.quadTo(hw * 0.3, top - 0.02, hw * 0.62, top + 0.12)
                p.quadTo(0, top + 0.02, -hw * 0.62, top + 0.12)
                p.close()
                this.front.push(this.piece(p, look.hatColor))
                const pom = this.path(); pom.addCircle(hw * 0.95 + Math.sin(time * 2) * 0.03, top - 0.12, 0.06, Path.Direction.CW)
                this.front.push(this.piece(pom, 0xFFFFFFFF))
                break
            }
            case Hat.PARTY: {
                const p = this.path()
                p.moveTo(-0.13, top + 0.04); p.lineTo(0.04, top - 0.3); p.lineTo(0.15, top + 0.04); p.close()
                this.front.push(this.piece(p, look.hatColor))
                const pom = this.path(); pom.addCircle(0.04, top - 0.31, 0.045, Path.Direction.CW)
                this.front.push(this.piece(pom, 0xFFFFD84D))
                break
            }
            case Hat.CROWN: {
                const p = this.path()
                const y0 = top + 0.03
                p.moveTo(-0.17, y0); p.lineTo(-0.19, y0 - 0.16); p.lineTo(-0.09, y0 - 0.08)
                p.lineTo(0, y0 - 0.2); p.lineTo(0.09, y0 - 0.08); p.lineTo(0.19, y0 - 0.16)
                p.lineTo(0.17, y0); p.close()
                this.front.push(this.piece(p, 0xFFFFC93C))
                break
            }
            case Hat.BOW: {
                const bx = -hw * 0.5; const by = top + 0.08
                const l = this.path(); l.moveTo(bx, by); l.lineTo(bx - 0.14, by - 0.08); l.lineTo(bx - 0.13, by + 0.08); l.close()
                const r = this.path(); r.moveTo(bx, by); r.lineTo(bx + 0.14, by - 0.08); r.lineTo(bx + 0.13, by + 0.08); r.close()
                const k = this.path(); k.addCircle(bx, by, 0.04, Path.Direction.CW)
                this.front.push(this.piece(l, look.hatColor)); this.front.push(this.piece(r, look.hatColor)); this.front.push(this.piece(k, Colors.darken(look.hatColor, 0.15)))
                break
            }
            case Hat.HEADPHONES: {
                for (const side of [-1, 1]) {
                    const cup = this.path()
                    this.rect.set(-0.065, -0.1, 0.065, 0.1)
                    cup.addRoundRect(this.rect, 0.06, 0.06, Path.Direction.CW)
                    this.m.setTranslate(side * (hw * 0.96), -g.h * 0.56)
                    cup.transform(this.m)
                    this.front.push(this.piece(cup, look.hatColor))
                }
                break
            }
            case Hat.LEAF: {
                const p = this.path()
                p.moveTo(0, top + 0.02)
                p.quadTo(-0.16, top - 0.12, -0.02, top - 0.2)
                p.quadTo(0.12, top - 0.08, 0, top + 0.02)
                p.close()
                this.front.push(this.piece(p, 0xFF6CC86A))
                break
            }
            case Hat.FLOWER: {
                const cx = hw * 0.45; const cy = top + 0.08
                for (let i = 0; i < 5; i++) {
                    const a = i * 72 * (Math.PI / 180)
                    const pt = this.path(); pt.addCircle(cx + Math.cos(a) * 0.055, cy + Math.sin(a) * 0.055, 0.045, Path.Direction.CW)
                    this.front.push(this.piece(pt, look.hatColor))
                }
                const c = this.path(); c.addCircle(cx, cy, 0.035, Path.Direction.CW)
                this.front.push(this.piece(c, 0xFFFFD84D))
                break
            }
            case Hat.GOGGLES: {
                for (const side of [-1, 1]) {
                    const lens = this.path(); lens.addCircle(side * 0.13, top + 0.12, 0.075, Path.Direction.CW)
                    this.front.push(this.piece(lens, 0xFF8FD3FF))
                }
                break
            }
            case Hat.BEANIE: {
                const p = this.path()
                this.rect.set(-hw * 0.78, top - 0.12, hw * 0.78, top + 0.3)
                p.addArc(this.rect, 180, 180)
                p.lineTo(-hw * 0.78, top + 0.09)
                p.close()
                this.front.push(this.piece(p, look.hatColor))
                const band = this.path()
                this.rect.set(-hw * 0.82, top + 0.04, hw * 0.82, top + 0.13)
                band.addRoundRect(this.rect, 0.04, 0.04, Path.Direction.CW)
                this.front.push(this.piece(band, Colors.darken(look.hatColor, 0.12)))
                const pom = this.path(); pom.addCircle(0, top - 0.13, 0.055, Path.Direction.CW)
                this.front.push(this.piece(pom, 0xFFFFFFFF))
                break
            }
            case Hat.NONE: break
            default: this.buildNewHat(hat, look, g, pose, time)
        }
    },

    drawHatDetails(c, look, g, pose, ink, ow, inked) {
        const hat = pose.hat ?? look.hat
        const top = -g.h
        const hw = g.w / 2
        switch (hat) {
            case Hat.HEADPHONES: {
                this.line.color = Colors.darken(look.hatColor, 0.35)
                this.line.strokeWidth = 0.045
                this.rect.set(-hw * 0.96, top - 0.12, hw * 0.96, top + 0.5)
                c.drawArc(this.rect, 200, 140, false, this.line)
                break
            }
            case Hat.GOGGLES: {
                this.line.color = 0xFF6B4A3A; this.line.strokeWidth = 0.035
                c.drawLine(-hw * 0.95, top + 0.14, -0.2, top + 0.12, this.line)
                c.drawLine(0.2, top + 0.12, hw * 0.95, top + 0.14, this.line)
                this.fill.color = 0xAAFFFFFF
                c.drawCircle(-0.15, top + 0.1, 0.022, this.fill); c.drawCircle(0.11, top + 0.1, 0.022, this.fill)
                break
            }
            case Hat.PARTY: {
                this.line.color = 0xFFFFFFFF; this.line.strokeWidth = 0.025
                c.drawLine(-0.08, top - 0.04, 0.1, top - 0.04, this.line)
                c.drawLine(-0.02, top - 0.16, 0.07, top - 0.16, this.line)
                break
            }
            case Hat.GELE: {
                this.line.color = Colors.darken(look.hatColor, 0.22); this.line.strokeWidth = 0.016
                for (let k = -3; k <= 3; k++) {
                    const x = k * hw * 0.26
                    const p = this.path(); p.moveTo(x * 0.5, top + 0.06); p.quadTo(x * 1.05, top - 0.14, x * 1.18, top - 0.33 + Math.abs(k) * 0.03)
                    c.drawPath(p, this.line)
                }
                break
            }
            case Hat.KUFI: {
                this.fill.color = Colors.lighten(look.hatColor, 0.45)
                for (let k = -2; k <= 2; k++) c.drawCircle(k * hw * 0.24, top - 0.005, 0.018, this.fill)
                this.line.color = Colors.lighten(look.hatColor, 0.45); this.line.strokeWidth = 0.012
                c.drawLine(-hw * 0.6, top + 0.05, hw * 0.6, top + 0.05, this.line)
                break
            }
            case Hat.HEADBAND: {
                this.line.color = 0xFFFFFFFF; this.line.strokeWidth = 0.012
                const y = top + (look.species === Species.BLOCK ? 0.17 : 0.142)
                c.drawLine(-hw * 0.6, y, hw * 0.6, y, this.line)
                break
            }
            case Hat.SPACE: {
                // the visor glint
                this.line.color = 0xCCFFFFFF; this.line.strokeWidth = 0.022
                const eyeY = top + g.h * g.eyeY
                this.rect.set(-hw * 0.7, eyeY - 0.2, hw * 0.7, eyeY + 0.26)
                c.drawArc(this.rect, 200, 50, false, this.line)
                break
            }
            default: break
        }
    },

    // ======================================================================
    // Body details
    // ======================================================================

    tonal(col) { return Colors.alpha(Colors.darken(col, Colors.luminance(col) > 0.85 ? 0.22 : 0.38), 0.75) },

    softShade(c, body, g, col) {
        const s = c.save()
        c.clipPath(body)
        this.fill.color = Colors.alpha(Colors.darken(col, 0.22), 0.35)
        this.rect.set(-g.w, -g.h * 0.34, g.w, g.h * 0.5)
        c.drawOval(this.rect, this.fill)
        this.fill.color = Colors.alpha(0xFFFFFFFF, 0.35)
        this.rect.set(-g.w * 0.34, -g.h * 0.96, -g.w * 0.08, -g.h * 0.8)
        c.drawOval(this.rect, this.fill)
        c.restoreToCount(s)
    },

    drawMarkings(c, look, g, body, pose, ink, ow, inked) {
        const top = -g.h
        const hw = g.w / 2
        const s = c.save()
        c.clipPath(body)
        const eyeY = top + g.h * g.eyeY
        this.drawSpeciesDetails(c, look, g, ink, ow)
        switch (look.species) {
            case Species.PENGUIN: {
                this.fill.color = 0xFFFFFFFF
                this.rect.set(-hw * 0.72, eyeY - 0.16, hw * 0.72, 0.1)
                c.drawOval(this.rect, this.fill)
                break
            }
            case Species.FROG: case Species.DINO: case Species.CHICK: case Species.AXOLOTL: {
                // look.accent.takeIf { species != AXOLOTL } ?: lighten(body, 0.35)
                this.fill.color = (look.species !== Species.AXOLOTL ? look.accent : null) ?? Colors.lighten(look.body, 0.35)
                this.rect.set(-hw * 0.56, -g.h * 0.44, hw * 0.56, 0.12)
                if (look.species !== Species.CHICK && look.species !== Species.AXOLOTL) c.drawOval(this.rect, this.fill)
                break
            }
            default: break
        }
        if (look.species !== Species.CAR && look.species !== Species.HOUSE && look.species !== Species.CUP) {
            switch (look.marking) {
                case Marking.BELLY: {
                    this.fill.color = look.mark
                    this.rect.set(-hw * 0.5, -g.h * 0.42, hw * 0.5, 0.08)
                    c.drawOval(this.rect, this.fill)
                    break
                }
                case Marking.MUZZLE: {
                    this.fill.color = look.mark
                    this.rect.set(-0.17, eyeY + 0.02, 0.17, eyeY + 0.2)
                    c.drawOval(this.rect, this.fill)
                    break
                }
                case Marking.TUXEDO: {
                    this.fill.color = look.mark
                    this.rect.set(-0.18, eyeY + 0.02, 0.18, eyeY + 0.19)
                    c.drawOval(this.rect, this.fill)
                    const bib = this.path()
                    bib.moveTo(-0.16, -g.h * 0.32); bib.quadTo(0, -g.h * 0.36, 0.16, -g.h * 0.32)
                    bib.lineTo(0, 0.02); bib.close()
                    c.drawPath(bib, this.fill)
                    break
                }
                case Marking.PANDA: {
                    this.fill.color = look.mark
                    for (const side of [-1, 1]) {
                        const sx = side * g.eyeX
                        c.save()
                        c.rotate(side * -24, sx, eyeY)
                        this.rect.set(sx - 0.085, eyeY - 0.07, sx + 0.085, eyeY + 0.08)
                        c.drawOval(this.rect, this.fill)
                        c.restore()
                    }
                    break
                }
                case Marking.TABBY: {
                    this.line.color = look.mark; this.line.strokeWidth = 0.035
                    c.drawLine(0, top + 0.02, 0, top + 0.11, this.line)
                    c.drawLine(-0.08, top + 0.03, -0.07, top + 0.09, this.line)
                    c.drawLine(0.08, top + 0.03, 0.07, top + 0.09, this.line)
                    c.drawLine(-hw, -g.h * 0.42, -hw + 0.1, -g.h * 0.4, this.line)
                    c.drawLine(-hw, -g.h * 0.3, -hw + 0.09, -g.h * 0.29, this.line)
                    c.drawLine(hw, -g.h * 0.42, hw - 0.1, -g.h * 0.4, this.line)
                    c.drawLine(hw, -g.h * 0.3, hw - 0.09, -g.h * 0.29, this.line)
                    break
                }
                case Marking.SPOTS: {
                    this.fill.color = look.mark
                    c.drawCircle(-hw * 0.55, -g.h * 0.75, 0.07, this.fill)
                    c.drawCircle(hw * 0.6, -g.h * 0.62, 0.05, this.fill)
                    c.drawCircle(hw * 0.35, -g.h * 0.18, 0.06, this.fill)
                    c.drawCircle(-hw * 0.75, -g.h * 0.28, 0.045, this.fill)
                    break
                }
                case Marking.SOCKS: case Marking.NONE: break
            }
        }
        if (look.species === Species.BLOB) {
            this.fill.color = 0x88FFFFFF
            this.rect.set(-hw * 0.62, -g.h * 0.82, -hw * 0.3, -g.h * 0.62)
            c.drawOval(this.rect, this.fill)
        }
        if (look.wear.length > 0) this.drawBodyWear(c, look, g, pose, ink, ow)
        c.restoreToCount(s)
    },

    drawFace(c, look, g, pose, time, ink, ow, pixel) {
        const top = -g.h
        const eyeY = top + g.h * g.eyeY + pose.lookY * 0.02
        const ex = g.eyeX
        const lx = pose.lookX * 0.03
        const es = g.eyeScale * (pixel ? 1.35 : 1)
        const faceInk = look.style === ArtStyle.LINE ? 0xFF5B4636 : look.faceInk

        // frog: white sclera on bumps
        if (look.species === Species.FROG) {
            for (const side of [-1, 1]) {
                this.fill.color = 0xFFFFFFFF
                c.drawCircle(side * ex, top + 0.04, 0.1, this.fill)
            }
        }

        // cheeks
        const blush = clamp(pose.blush, 0, 1)
        if (blush > 0.02) {
            this.fill.color = Colors.alpha(look.cheek, 0.45 + 0.4 * blush)
            const cy = look.species === Species.FROG ? top + g.h * 0.5 : eyeY + 0.07
            const cx = look.species === Species.FROG ? g.w * 0.31 : ex + 0.085
            for (const side of [-1, 1]) {
                this.rect.set(side * cx - 0.05, cy - 0.028, side * cx + 0.05, cy + 0.028)
                c.drawOval(this.rect, this.fill)
            }
        }

        const eyesKind = (pose.blink > 0.85 && new Set([Eyes.OPEN, Eyes.SPARKLE, Eyes.DOT, Eyes.WIDE, Eyes.SAD]).has(pose.eyes)) ? Eyes.CLOSED : pose.eyes
        for (const side of [-1, 1]) {
            const cx = side * ex + lx
            const cy = look.species === Species.FROG ? top + 0.05 + pose.lookY * 0.02 : eyeY
            const kind = eyesKind === Eyes.WINK ? (side === 1 ? Eyes.HAPPY : Eyes.OPEN) : eyesKind
            this.drawEye(c, kind, cx, cy, es, look.eye, faceInk, pose.blink, time, side, pixel)
        }

        // mouth / beak
        const my = look.species === Species.FROG ? top + g.h * 0.46 : eyeY + 0.085
        const mx = pose.lookX * 0.02
        if (look.species === Species.CHICK || look.species === Species.PENGUIN) {
            this.drawBeak(c, mx, my - 0.015, pose.mouth, time, faceInk)
        } else {
            this.drawMouth(c, pose.mouth, mx, my, faceInk, time, /* wide = */ look.species === Species.FROG || look.species === Species.AXOLOTL)
        }

        // whiskers for line-art cats
        if ((look.species === Species.CAT) && look.style === ArtStyle.LINE) {
            this.line.color = faceInk; this.line.strokeWidth = 0.012
            for (const side of [-1, 1]) {
                const wx = side * (g.w / 2 - 0.02)
                c.drawLine(wx, eyeY + 0.05, wx + side * 0.09, eyeY + 0.03, this.line)
                c.drawLine(wx, eyeY + 0.09, wx + side * 0.09, eyeY + 0.1, this.line)
            }
        }
        // chick tuft
        if (look.species === Species.CHICK) {
            this.line.color = Colors.darken(look.body, 0.25); this.line.strokeWidth = 0.03
            const p = this.path()
            p.moveTo(0, top + 0.01); p.quadTo(-0.02, top - 0.1, 0.06, top - 0.12)
            p.moveTo(0, top + 0.01); p.quadTo(-0.08, top - 0.07, -0.1, top - 0.02)
            c.drawPath(p, this.line)
        }
    },

    drawEye(
        c, kind, cx, cy, es, eyeCol, ink,
        blink, time, side, pixel,
    ) {
        const w = 0.054 * es
        const h = 0.07 * es
        this.line.color = ink
        this.line.strokeWidth = 0.022 * es
        switch (kind) {
            case Eyes.OPEN: case Eyes.SPARKLE: case Eyes.SAD: {
                const hh = h * (1 - clamp(blink, 0, 0.85))
                this.fill.color = eyeCol
                this.rect.set(cx - w, cy - hh, cx + w, cy + hh)
                c.drawOval(this.rect, this.fill)
                if (!pixel || es > 1) {
                    this.fill.color = 0xFFFFFFFF
                    c.drawCircle(cx + w * 0.3, cy - hh * 0.38, w * 0.42, this.fill)
                    if (kind === Eyes.SPARKLE) c.drawCircle(cx - w * 0.35, cy + hh * 0.4, w * 0.22, this.fill)
                }
                if (kind === Eyes.SAD) {
                    this.line.strokeWidth = 0.018
                    c.drawLine(cx - side * w * 1.1, cy - h * 1.55, cx + side * w * 0.9, cy - h * 1.95, this.line)
                    this.fill.color = 0xFF7CC8FF
                    const ty = cy + h + 0.02 + ((time * 0.6) % 1) * 0.06
                    c.drawCircle(cx + side * w * 0.6, ty, 0.022, this.fill)
                }
                break
            }
            case Eyes.DOT: {
                this.fill.color = eyeCol
                c.drawCircle(cx, cy, w * 0.62 * (1 - blink * 0.8), this.fill)
                break
            }
            case Eyes.HAPPY: {
                const p = this.path()
                p.moveTo(cx - w, cy + h * 0.25); p.quadTo(cx, cy - h * 1.2, cx + w, cy + h * 0.25)
                c.drawPath(p, this.line)
                break
            }
            case Eyes.CLOSED: {
                const p = this.path()
                p.moveTo(cx - w, cy - h * 0.1); p.quadTo(cx, cy + h * 0.9, cx + w, cy - h * 0.1)
                c.drawPath(p, this.line)
                break
            }
            case Eyes.TIRED: {
                this.fill.color = eyeCol
                this.rect.set(cx - w, cy - h * 0.2, cx + w, cy + h)
                c.drawArc(this.rect, 0, 180, true, this.fill)
                c.drawLine(cx - w * 1.15, cy + h * 0.25, cx + w * 1.15, cy + h * 0.25, this.line)
                break
            }
            case Eyes.WIDE: {
                this.fill.color = 0xFFFFFFFF
                c.drawCircle(cx, cy, h * 1.05, this.fill)
                this.line.strokeWidth = 0.016
                c.drawCircle(cx, cy, h * 1.05, this.line)
                this.fill.color = eyeCol
                c.drawCircle(cx, cy, h * 0.5, this.fill)
                this.fill.color = 0xFFFFFFFF
                c.drawCircle(cx + h * 0.18, cy - h * 0.18, h * 0.18, this.fill)
                break
            }
            case Eyes.DIZZY: {
                const p = this.path()
                const turns = 2.2
                const n = 26
                for (let i = 0; i <= n; i++) {
                    const t = i / n
                    const a = t * turns * 2 * Math.PI + time * 8 * side
                    const r = t * h * 1.05
                    const px = cx + Math.cos(a) * r
                    const py = cy + Math.sin(a) * r
                    if (i === 0) p.moveTo(px, py); else p.lineTo(px, py)
                }
                this.line.strokeWidth = 0.014
                c.drawPath(p, this.line)
                break
            }
            case Eyes.X: {
                c.drawLine(cx - w, cy - w, cx + w, cy + w, this.line)
                c.drawLine(cx - w, cy + w, cx + w, cy - w, this.line)
                break
            }
            case Eyes.ANGRY: {
                const p = this.path()
                p.moveTo(cx - side * w, cy - h * 0.6); p.lineTo(cx + side * w, cy); p.lineTo(cx - side * w, cy + h * 0.6)
                c.drawPath(p, this.line)
                break
            }
            case Eyes.HEART: {
                const s = h * 1.1 * (1 + 0.12 * Math.sin(time * 10))
                const p = this.path()
                p.moveTo(cx, cy + s * 0.75)
                p.cubicTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.55, cy - s * 1.0, cx, cy - s * 0.35)
                p.cubicTo(cx + s * 0.55, cy - s * 1.0, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.75)
                p.close()
                this.fill.color = 0xFFFF4D6D
                c.drawPath(p, this.fill)
                this.fill.color = 0xCCFFFFFF
                c.drawCircle(cx - s * 0.35, cy - s * 0.35, s * 0.14, this.fill)
                break
            }
            case Eyes.STAR: {
                const s = h * 1.25
                const p = this.path()
                for (let i = 0; i < 10; i++) {
                    const r = i % 2 === 0 ? s : s * 0.45
                    const a = -Math.PI / 2 + i * Math.PI / 5 + Math.sin(time * 4) * 0.15
                    const px = cx + Math.cos(a) * r; const py = cy + Math.sin(a) * r
                    if (i === 0) p.moveTo(px, py); else p.lineTo(px, py)
                }
                p.close()
                this.fill.color = 0xFFFFC93C
                c.drawPath(p, this.fill)
                this.line.strokeWidth = 0.012
                c.drawPath(p, this.line)
                break
            }
            case Eyes.WINK: break
        }
    },

    drawMouth(c, mouth, mx, my, ink, time, wide) {
        this.line.color = ink
        this.line.strokeWidth = 0.018
        const k = wide ? 1.6 : 1
        const real = mouth === Mouth.NOM ? (Math.sin(time * 14) > 0 ? Mouth.CAT : Mouth.OPEN) : mouth
        switch (real) {
            case Mouth.SMILE: {
                const p = this.path(); p.moveTo(mx - 0.03 * k, my); p.quadTo(mx, my + 0.035, mx + 0.03 * k, my); c.drawPath(p, this.line)
                break
            }
            case Mouth.CAT: {
                const p = this.path()
                p.moveTo(mx - 0.05 * k, my - 0.004)
                p.quadTo(mx - 0.025 * k, my + 0.035, mx, my)
                p.quadTo(mx + 0.025 * k, my + 0.035, mx + 0.05 * k, my - 0.004)
                c.drawPath(p, this.line)
                break
            }
            case Mouth.OPEN: {
                this.fill.color = 0xFF8C3B4A
                this.rect.set(mx - 0.026, my - 0.012, mx + 0.026, my + 0.04)
                c.drawOval(this.rect, this.fill); this.line.strokeWidth = 0.012; c.drawOval(this.rect, this.line)
                break
            }
            case Mouth.YAWN: {
                this.fill.color = 0xFF8C3B4A
                this.rect.set(mx - 0.035, my - 0.02, mx + 0.035, my + 0.07)
                c.drawOval(this.rect, this.fill); this.line.strokeWidth = 0.012; c.drawOval(this.rect, this.line)
                break
            }
            case Mouth.BIG: {
                const p = this.path()
                p.moveTo(mx - 0.055 * k, my - 0.008)
                p.quadTo(mx, my + 0.11, mx + 0.055 * k, my - 0.008)
                p.close()
                this.fill.color = 0xFF8C3B4A
                c.drawPath(p, this.fill)
                const s = c.save(); c.clipPath(p)
                this.fill.color = 0xFFFF8FA3
                c.drawCircle(mx, my + 0.065, 0.035, this.fill)
                c.restoreToCount(s)
                this.line.strokeWidth = 0.014
                c.drawPath(p, this.line)
                break
            }
            case Mouth.FLAT: c.drawLine(mx - 0.028, my + 0.01, mx + 0.028, my + 0.01, this.line); break
            case Mouth.FROWN: {
                const p = this.path(); p.moveTo(mx - 0.03, my + 0.02); p.quadTo(mx, my - 0.012, mx + 0.03, my + 0.02); c.drawPath(p, this.line)
                break
            }
            case Mouth.WAVY: {
                const p = this.path()
                p.moveTo(mx - 0.045, my + 0.01)
                p.quadTo(mx - 0.03, my - 0.01, mx - 0.015, my + 0.01)
                p.quadTo(mx, my + 0.03, mx + 0.015, my + 0.01)
                p.quadTo(mx + 0.03, my - 0.01, mx + 0.045, my + 0.01)
                c.drawPath(p, this.line)
                break
            }
            case Mouth.TONGUE: {
                this.fill.color = 0xFFFF8FA3
                this.rect.set(mx - 0.02, my + 0.0, mx + 0.02, my + 0.05)
                c.drawRoundRect(this.rect, 0.02, 0.02, this.fill)
                const p = this.path()
                p.moveTo(mx - 0.045, my - 0.004); p.quadTo(mx - 0.022, my + 0.03, mx, my)
                p.quadTo(mx + 0.022, my + 0.03, mx + 0.045, my - 0.004)
                c.drawPath(p, this.line)
                break
            }
            case Mouth.NOM: case Mouth.NONE: break
        }
    },

    drawBeak(c, mx, my, mouth, time, ink) {
        const open = (() => {
            switch (mouth) {
                case Mouth.OPEN: case Mouth.BIG: case Mouth.YAWN: return 1
                case Mouth.NOM: return Math.sin(time * 14) > 0 ? 1 : 0
                default: return 0
            }
        })()
        this.fill.color = 0xFFFFA94D
        this.line.color = ink; this.line.strokeWidth = 0.014
        const top = this.path()
        top.moveTo(mx - 0.05, my); top.quadTo(mx, my - 0.04, mx + 0.05, my); top.lineTo(mx, my + 0.035); top.close()
        c.drawPath(top, this.fill); c.drawPath(top, this.line)
        if (open > 0) {
            const bot = this.path()
            bot.moveTo(mx - 0.035, my + 0.035); bot.lineTo(mx + 0.035, my + 0.035); bot.lineTo(mx, my + 0.075); bot.close()
            this.fill.color = 0xFFFF8F3D
            c.drawPath(bot, this.fill); c.drawPath(bot, this.line)
        }
    },

    drawSweat(c, g, pose, time, ink, ow, inked) {
        const x = g.w / 2 * 0.7
        const y = -g.h * 0.85 + ((time * 0.5) % 1) * 0.08
        const p = this.path()
        p.moveTo(x, y - 0.07)
        p.quadTo(x + 0.055, y + 0.0, x, y + 0.03)
        p.quadTo(x - 0.055, y + 0.0, x, y - 0.07)
        p.close()
        this.fill.color = Colors.alpha(0xFF8FD3FF, pose.sweat)
        c.drawPath(p, this.fill)
        if (inked) { this.line.color = Colors.alpha(ink, pose.sweat); this.line.strokeWidth = ow * 0.6; c.drawPath(p, this.line) }
    },

    // ======================================================================
    // v0.4: new bodies (people, cars, houses, cups) and the wardrobe
    // ======================================================================

    // (fields opA, opB: see fields() above)

    /** Half the width of the "head" a hat sits on (cars and houses have narrow tops). */
    headHalf(look, g) {
        switch (look.species) {
            case Species.CAR: return 0.3
            case Species.HOUSE: return 0.26
            case Species.CUP: return 0.4
            default: return g.w / 2
        }
    },

    /** Just under the mouth: where scarves, collars and bow ties go. */
    neckY(look, g) {
        const top = -g.h
        const mouth = look.species === Species.FROG ? top + g.h * 0.46 : top + g.h * g.eyeY + 0.085
        return mouth + 0.05
    },

    /** A bubble car seen from the front: a rounded body with a domed cabin on top. */
    // Kotlin: cachedOp(opKey(tag = 1), p) { carBodyOp(it) }  (no floats, only the tag)
    carBody(p) { return this.cachedOp(this.opKey(1), p, (it) => { this.carBodyOp(it) }) },

    carBodyOp(p) {
        this.opA.reset(); this.opB.reset()
        this.rect.set(-0.5, -0.48, 0.5, -0.05)
        this.opA.addRoundRect(this.rect, 0.16, 0.16, Path.Direction.CW)
        this.opB.moveTo(-0.37, -0.42)
        this.opB.lineTo(-0.29, -0.68)
        this.opB.quadTo(-0.27, -0.78, -0.16, -0.78)
        this.opB.lineTo(0.16, -0.78)
        this.opB.quadTo(0.27, -0.78, 0.29, -0.68)
        this.opB.lineTo(0.37, -0.42)
        this.opB.close()
        p.op(this.opA, this.opB, Path.Op.UNION)
    },

    // (field blockBottom: see fields() above)

    /** A toy block: one rounded cube for head and body. */
    blockBody(p, g) {
        this.rect.set(-g.w / 2, -g.h, g.w / 2, this.blockBottom)
        p.addRoundRect(this.rect, 0.11, 0.11, Path.Direction.CW)
    },

    /** A cottage: walls and a gable; the roof band goes on top as its own piece. */
    houseBody(p) {
        p.moveTo(-0.36, 0); p.lineTo(0.36, 0)
        p.quadTo(0.4, 0, 0.4, -0.04)
        p.lineTo(0.4, -0.58); p.lineTo(0.05, -0.94)
        p.quadTo(0, -0.99, -0.05, -0.94)
        p.lineTo(-0.4, -0.58); p.lineTo(-0.4, -0.04)
        p.quadTo(-0.4, 0, -0.36, 0)
        p.close()
    },

    /** A take-away cup: wider at the top, rounded at the bottom. */
    cupBody(p) {
        p.moveTo(-0.4, -0.8); p.lineTo(0.4, -0.8)
        p.lineTo(0.335, -0.09)
        p.quadTo(0.325, 0, 0.24, 0)
        p.lineTo(-0.24, 0)
        p.quadTo(-0.325, 0, -0.335, -0.09)
        p.close()
    },
}
