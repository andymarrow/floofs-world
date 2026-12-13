// CharacterRenderer.kt, PART C: lines 1298-1891 (buildBackWear .. drawSpeciesDetails), translated line by line.
// Back wear (capes, cloaks, swords, vampire collars, hair behind the head), stars, front wear (roofs, lids,
// hair caps, skirts, scarves, world clothes), diamonds, dots, hoods, drapes, bows and the species details
// painted on the body (windshields, doors, sleeves, block faces, suits).
import { Path, clamp } from './android.js'
import { Species, Hat, Wear, Marking, Hair, Colors } from './look.js'

// No class fields are declared inside this part's line range.
export function fields(self) {
    void self
}

export const methods = {

    /** Things that sit behind the body: capes, cloaks, swords, tall collars, long hair, antlers. Call before the body. */
    buildBackWear(look, g, pose, time) {
        const hw = g.w / 2
        const top = -g.h
        let at = 0
        // species parts that live behind the body
        switch (look.species) {
            case Species.HOUSE: {
                const ch = this.path()
                this.rect.set(0.17, -1.0, 0.3, -0.66)
                ch.addRect(this.rect, Path.Direction.CW)
                this.back.splice(at++, 0, this.piece(ch, Colors.darken(look.accent, 0.18)))
                const cap = this.path()
                this.rect.set(0.145, -1.04, 0.325, -0.98)
                cap.addRoundRect(this.rect, 0.02, 0.02, Path.Direction.CW)
                this.back.splice(at++, 0, this.piece(cap, Colors.darken(look.accent, 0.3)))
                break
            }
            case Species.CUP:
                if (look.hat !== Hat.WHIP) {
                    // the straw, then the domed lid it pokes through
                    const st = this.path()
                    this.rect.set(-0.04, -0.5, 0.04, 0)
                    st.addRoundRect(this.rect, 0.03, 0.03, Path.Direction.CW)
                    this.m.setRotate(12); this.m.postTranslate(0.1, -0.74)
                    st.transform(this.m)
                    this.back.splice(at++, 0, this.piece(st, look.mark))
                    const dome = this.path()
                    this.rect.set(-0.37, -1.02, 0.37, -0.66)
                    dome.addArc(this.rect, 180, 180)
                    dome.close()
                    this.back.splice(at++, 0, this.piece(dome, Colors.lighten(look.accent, 0.55)))
                }
                break
            case Species.CAR: {
                // side mirrors: little ears
                for (const side of [-1, 1]) {
                    const mi = this.path()
                    this.rect.set(-0.07, -0.045, 0.07, 0.045)
                    mi.addRoundRect(this.rect, 0.04, 0.04, Path.Direction.CW)
                    this.m.setRotate(side * -18); this.m.postTranslate(side * 0.42, -0.5)
                    mi.transform(this.m)
                    this.back.splice(at++, 0, this.piece(mi, look.body))
                }
                break
            }
            default: break
        }
        // hair behind the head
        if (!look.wears(Wear.SHEET)) {
            switch (look.hair) {
                case Hair.LONG: {
                    const h = this.path()
                    this.rect.set(-hw * 1.04, top + 0.06, hw * 1.04, -g.h * 0.16)
                    h.addRoundRect(this.rect, hw * 0.9, hw * 0.9, Path.Direction.CW)
                    this.back.splice(at++, 0, this.piece(h, look.hairColor))
                    break
                }
                case Hair.PIGTAILS:
                    for (const side of [-1, 1]) {
                        const t = this.path()
                        this.rect.set(-0.085, 0, 0.085, 0.3)
                        t.addOval(this.rect, Path.Direction.CW)
                        const sway = Math.sin(time * 2.4 + side) * 5
                        this.m.setRotate(side * (-28) + sway); this.m.postTranslate(side * (hw * 0.86), top + g.h * 0.3)
                        t.transform(this.m)
                        this.back.splice(at++, 0, this.piece(t, look.hairColor))
                        const tie = this.path(); tie.addCircle(side * (hw * 0.86), top + g.h * 0.3, 0.045, Path.Direction.CW)
                        this.back.splice(at++, 0, this.piece(tie, look.accent))
                    }
                    break
                case Hair.BUN: {
                    const b = this.path(); b.addCircle(0, top - 0.02, 0.12, Path.Direction.CW)
                    this.back.splice(at++, 0, this.piece(b, look.hairColor))
                    break
                }
                case Hair.CURLY:
                    for (let i = 0; i < 5; i++) {
                        const a = (Math.PI * (0.1 + 0.2 * i))
                        const c = this.path(); c.addCircle(-Math.cos(a) * hw * 0.95, top + 0.2 - Math.sin(a) * 0.2, 0.13, Path.Direction.CW)
                        this.back.splice(at++, 0, this.piece(c, look.hairColor))
                    }
                    break
                default: break
            }
        }
        for (const w of look.wear) {
            switch (w.wear) {
                case Wear.CAPE:
                case Wear.CLOAK: {
                    const long = w.wear === Wear.CLOAK
                    const sh = -g.h * 0.55
                    const wave = Math.sin(time * 3.2) * 0.025
                    const up = clamp(pose.windUp, 0, 1)
                    const trail = clamp(pose.wind, -1, 1) * 0.32
                    const flare = (long ? hw * 1.25 : hw * 1.42) + up * 0.12
                    const hem = (long ? 0.035 : -0.02) - up * (g.h * 0.45)
                    // at rest it hangs and flares; in flight (windUp) the hem swings out behind like a flag
                    const dir = pose.wind < 0 ? -1 : 1
                    const far = dir * (hw * 1.9 + 0.25)
                    const lx = (a, b) => a + (b - a) * up
                    const rX = lx(flare + trail, dir < 0 ? far * 0.9 : far)
                    const rY = lx(hem + wave, dir < 0 ? sh - 0.04 + wave : sh + 0.42 - wave)
                    const mX = lx(trail, far * 0.95 + wave)
                    const mY = lx(hem + wave * 0.5, sh + 0.2)
                    const lX = lx(-flare + trail, dir < 0 ? far : far * 0.9)
                    const lY = lx(hem - wave, dir < 0 ? sh + 0.42 + wave : sh - 0.04 - wave)
                    const c = this.path()
                    c.moveTo(-hw * 0.6, sh)
                    c.lineTo(hw * 0.6, sh)
                    c.quadTo(lx(flare * 0.85 + trail * 0.4, (hw * 0.6 + rX) / 2), lx(sh * 0.45, (sh + rY) / 2 - 0.05), rX, rY)
                    c.quadTo((rX + mX) / 2 + dir * 0.03, (rY + mY) / 2 + 0.05 - wave, mX, mY)
                    c.quadTo((mX + lX) / 2 + dir * 0.03, (mY + lY) / 2 + 0.05 + wave, lX, lY)
                    c.quadTo(lx(-flare * 0.85 + trail * 0.4, (-hw * 0.6 + lX) / 2), lx(sh * 0.45, (sh + lY) / 2 + 0.05), -hw * 0.6, sh)
                    c.close()
                    this.back.splice(at++, 0, this.piece(c, w.color))
                    // (Int comparison: `| 0` so a signed and an unsigned spelling of one colour compare equal)
                    if (long && (w.color2 | 0) !== (w.color | 0)) {
                        // a witch's cloak: little stars on the edges that show
                        for (const [k, f] of [0.85, 0.55].entries()) for (const side of [-1, 1]) {
                            const st = this.path()
                            this.star(st, side * (flare * 0.86) + trail * f, hem - 0.08 - k * 0.2, 0.035)
                            this.back.splice(at++, 0, this.piece(st, w.color2, false))
                        }
                    }
                    break
                }
                case Wear.SWORD: {
                    // slung across the back: the hilt pokes up over the right shoulder, the tip out at the left hip
                    const blade = this.path()
                    blade.moveTo(-0.035, -0.5); blade.lineTo(0.035, -0.5); blade.lineTo(0.035, 0.5); blade.lineTo(0, 0.58); blade.lineTo(-0.035, 0.5); blade.close()
                    const guard = this.path(); this.rect.set(-0.11, -0.54, 0.11, -0.49); guard.addRoundRect(this.rect, 0.025, 0.025, Path.Direction.CW)
                    const grip = this.path(); this.rect.set(-0.026, -0.68, 0.026, -0.53); grip.addRoundRect(this.rect, 0.02, 0.02, Path.Direction.CW)
                    grip.addCircle(0, -0.7, 0.038, Path.Direction.CW)
                    this.m.setRotate(42); this.m.postTranslate(0, -g.h * 0.5)
                    blade.transform(this.m); guard.transform(this.m); grip.transform(this.m)
                    this.back.splice(at++, 0, this.piece(blade, w.color))
                    this.back.splice(at++, 0, this.piece(grip, 0xFF6B4A3A))
                    this.back.splice(at++, 0, this.piece(guard, w.color2))
                    break
                }
                case Wear.VAMPIRE:
                    for (const side of [-1, 1]) {
                        const s = side
                        const o = this.path()
                        o.moveTo(s * hw * 0.5, -g.h * 0.5)
                        o.lineTo(s * hw * 1.12, -g.h * 0.98)
                        o.quadTo(s * hw * 0.98, -g.h * 0.72, s * hw * 1.02, -g.h * 0.42)
                        o.close()
                        this.back.splice(at++, 0, this.piece(o, w.color))
                        const i = this.path()
                        i.moveTo(s * hw * 0.62, -g.h * 0.52)
                        i.lineTo(s * hw * 1.02, -g.h * 0.86)
                        i.quadTo(s * hw * 0.92, -g.h * 0.68, s * hw * 0.95, -g.h * 0.48)
                        i.close()
                        this.back.splice(at++, 0, this.piece(i, w.color2, false))
                    }
                    break
                default: break
            }
        }
    },

    /** A soft five-point star. */
    star(p, cx, cy, r) {
        for (let i = 0; i < 10; i++) {
            const rr = i % 2 === 0 ? r : r * 0.45
            const a = -Math.PI / 2 + i * Math.PI / 5
            const x = cx + Math.cos(a) * rr; const y = cy + Math.sin(a) * rr
            if (i === 0) p.moveTo(x, y); else p.lineTo(x, y)
        }
        p.close()
    },

    /** Pieces that sit on the body but over the face's surroundings: hair, roofs, lids, skirts, scarves. Call after the body. */
    buildFrontWear(look, g, pose, time) {
        const hw = g.w / 2
        const top = -g.h
        const eyeY = top + g.h * g.eyeY
        switch (look.species) {
            case Species.HOUSE: {
                const r = this.path()
                r.moveTo(-0.53, -0.49); r.lineTo(0, -1.02); r.lineTo(0.53, -0.49)
                r.lineTo(0.43, -0.39); r.lineTo(0, -0.82); r.lineTo(-0.43, -0.39)
                r.close()
                this.back.push(this.piece(r, look.accent))
                if (look.marking === Marking.SPOTS) {
                    // snow on the roof
                    const sn = this.path()
                    sn.moveTo(-0.55, -0.5); sn.lineTo(0, -1.05); sn.lineTo(0.55, -0.5)
                    sn.quadTo(0.5, -0.44, 0.44, -0.47)
                    sn.quadTo(0.36, -0.5, 0.3, -0.6)
                    sn.quadTo(0.16, -0.74, 0.08, -0.84)
                    sn.quadTo(0, -0.9, -0.1, -0.82)
                    sn.quadTo(-0.22, -0.68, -0.34, -0.58)
                    sn.quadTo(-0.44, -0.46, -0.55, -0.5)
                    sn.close()
                    this.back.push(this.piece(sn, 0xFFFFFFFF))
                }
                break
            }
            case Species.CUP: {
                const lid = this.path()
                this.rect.set(-0.45, -0.86, 0.45, -0.75)
                lid.addRoundRect(this.rect, 0.05, 0.05, Path.Direction.CW)
                this.back.push(this.piece(lid, look.accent))
                break
            }
            default: break
        }
        if (look.hair !== Hair.NONE && !look.wears(Wear.SHEET)) {
            // the hair cap: the head's own outline, a touch bigger, above a hairline with bangs
            const hp = this.path()
            // Kotlin: opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, eyeY, top, hw, tag = 100 + look.hair.ordinal)
            this.cachedOp(this.opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, eyeY, top, hw, 100 + look.hair.ordinal), hp, (hp) => {
                this.opA.reset(); this.opB.reset()
                this.blob(this.opA, 0, 0.02, g.w * 1.07, g.h * 1.06, g.kTop, g.kBot, g.sideY)
                // the fringe stops well above the eyes: the face is the star
                const fringe = eyeY - 0.17
                const side =
                    (look.hair === Hair.BOB || look.hair === Hair.LONG || look.hair === Hair.CURLY) ? eyeY + 0.06
                    : look.hair === Hair.PIGTAILS ? eyeY - 0.04
                    : eyeY - 0.08
                this.opB.moveTo(-1, top - 0.6); this.opB.lineTo(1, top - 0.6); this.opB.lineTo(1, side)
                this.opB.lineTo(hw * 0.78, side)
                this.opB.quadTo(hw * 0.76, fringe + 0.02, hw * 0.6, fringe)
                if (look.hair === Hair.SPIKY) {
                    for (let i = 0; i < 4; i++) {
                        const x0 = hw * 0.6 - i * hw * 0.3
                        this.opB.lineTo(x0 - hw * 0.15, fringe + 0.055)
                        this.opB.lineTo(x0 - hw * 0.3, fringe)
                    }
                } else {
                    for (let i = 0; i < 3; i++) {
                        const x0 = hw * 0.6 - i * hw * 0.4
                        this.opB.quadTo(x0 - hw * 0.2, fringe + 0.075, x0 - hw * 0.4, fringe)
                    }
                }
                this.opB.quadTo(-hw * 0.76, fringe + 0.02, -hw * 0.78, side)
                this.opB.lineTo(-1, side); this.opB.close()
                hp.op(this.opA, this.opB, Path.Op.INTERSECT)
                if (look.hair === Hair.SPIKY) {
                    // a few spikes on top
                    for (let i = -1; i <= 1; i++) {
                        const sp = this.path()
                        sp.moveTo(i * 0.16 - 0.09, top + 0.05); sp.lineTo(i * 0.2, top - 0.13 + Math.abs(i) * 0.04); sp.lineTo(i * 0.16 + 0.09, top + 0.05); sp.close()
                        hp.op(sp, Path.Op.UNION)
                    }
                }
            })
            this.back.push(this.piece(hp, look.hairColor))
        }
        const ny = this.neckY(look, g)
        for (const w of look.wear) {
            switch (w.wear) {
                case Wear.SKIRT: {
                    const waist = -g.h * 0.2
                    const sk = this.path()
                    sk.moveTo(-hw * 0.95, waist)
                    sk.quadTo(0, waist + 0.03, hw * 0.95, waist)
                    sk.quadTo(hw * 1.12, waist * 0.4, hw * 1.18, 0.02)
                    for (let i = 0; i < 4; i++) {
                        const x0 = hw * 1.18 - i * hw * 0.59
                        sk.quadTo(x0 - hw * 0.295, 0.075, x0 - hw * 0.59, 0.02)
                    }
                    sk.quadTo(-hw * 1.12, waist * 0.4, -hw * 0.95, waist)
                    sk.close()
                    this.back.push(this.piece(sk, w.color))
                    this.bow(0, waist + 0.01, 0.09, w.color2, this.back)
                    break
                }
                case Wear.SCARF:
                case Wear.BELL: {
                    const thick = w.wear === Wear.SCARF ? 0.1 : 0.055
                    const band = this.path()
                    this.rect.set(-hw * 0.98, ny, hw * 0.98, ny + thick)
                    band.addRoundRect(this.rect, thick / 2, thick / 2, Path.Direction.CW)
                    this.back.push(this.piece(band, w.color))
                    if (w.wear === Wear.SCARF) {
                        const sway = Math.sin(time * 2.6) * 3 + pose.wind * 18
                        const tail = this.path()
                        this.rect.set(-0.055, 0, 0.055, 0.24)
                        tail.addRoundRect(this.rect, 0.03, 0.03, Path.Direction.CW)
                        this.m.setRotate(-8 + sway); this.m.postTranslate(hw * 0.42, ny + thick * 0.6)
                        tail.transform(this.m)
                        this.back.push(this.piece(tail, w.color))
                        if ((w.color2 | 0) !== (w.color | 0)) {
                            for (let k = 0; k < 2; k++) {
                                const st = this.path()
                                this.rect.set(-0.055, 0.08 + k * 0.07, 0.055, 0.11 + k * 0.07)
                                st.addRect(this.rect, Path.Direction.CW)
                                st.transform(this.m)
                                this.back.push(this.piece(st, w.color2, false))
                            }
                        }
                        const knot = this.path(); knot.addCircle(hw * 0.42, ny + thick * 0.5, 0.06, Path.Direction.CW)
                        this.back.push(this.piece(knot, Colors.darken(w.color, 0.12)))
                    } else {
                        const bell = this.path(); bell.addCircle(0, ny + thick + 0.04, 0.055, Path.Direction.CW)
                        this.back.push(this.piece(bell, w.color2))
                    }
                    break
                }
                case Wear.BOWTIE: this.bow(0, ny + 0.03, 0.1, w.color, this.back); break
                case Wear.KEMIS: {
                    // the skirt falls to the ankles with a broad tibeb hem
                    const waist = -g.h * 0.2
                    const sk = this.path()
                    sk.moveTo(-hw * 0.96, waist); sk.quadTo(0, waist + 0.02, hw * 0.96, waist)
                    sk.lineTo(hw * 1.1, 0.03); sk.quadTo(0, 0.065, -hw * 1.1, 0.03); sk.close()
                    this.back.push(this.piece(sk, w.color))
                    const hem = this.path()
                    hem.moveTo(-hw * 1.07, -0.03); hem.quadTo(0, 0.0, hw * 1.07, -0.03)
                    hem.lineTo(hw * 1.1, 0.03); hem.quadTo(0, 0.065, -hw * 1.1, 0.03); hem.close()
                    this.back.push(this.piece(hem, w.color2, false))
                    for (let k = -3; k <= 3; k++) this.back.push(this.piece(this.diamond(k * hw * 0.3, 0.012 + 0.006 * (1 - Math.abs(k) / 3), 0.02), w.color3, false))
                    const strip = this.path(); this.rect.set(-0.055, waist, 0.055, -0.028); strip.addRect(this.rect, Path.Direction.CW)
                    this.back.push(this.piece(strip, w.color2, false))
                    for (let k = 0; k < 3; k++) this.back.push(this.piece(this.diamond(0, waist + 0.035 + k * 0.045, 0.018), w.color3, false))
                    break
                }
                case Wear.NETELA: this.buildHood(look, g, w.color, w.color2, w.color3, this.front, /* shoulders = */ true); break
                case Wear.SHAMMA: this.buildDrape(look, g, w.color, w.color2, w.color3, /* thick = */ 0.15, /* border = */ true); break
                case Wear.GABI: this.buildDrape(look, g, w.color, w.color2, w.color3, /* thick = */ 0.22, /* border = */ false); break
                case Wear.YUKATA: this.bow(hw * 0.62, ny + 0.19, 0.075, w.color2, this.back); break
                case Wear.HANBOK: {
                    // chima: a full skirt from high under the arms
                    const hi = ny + 0.09
                    const sk = this.path()
                    sk.moveTo(-hw * 0.9, hi); sk.quadTo(0, hi - 0.03, hw * 0.9, hi)
                    sk.quadTo(hw * 1.2, hi * 0.4, hw * 1.26, 0.04); sk.quadTo(0, 0.08, -hw * 1.26, 0.04)
                    sk.quadTo(-hw * 1.2, hi * 0.4, -hw * 0.9, hi); sk.close()
                    this.back.push(this.piece(sk, w.color2))
                    // otgoreum: the long ribbon bow
                    const sway = Math.sin(time * 2.2) * 2 + pose.wind * 10
                    for (const [k, len] of [0.2, 0.26].entries()) {
                        const rb = this.path(); this.rect.set(-0.025, 0, 0.025, len); rb.addRoundRect(this.rect, 0.02, 0.02, Path.Direction.CW)
                        this.m.setRotate(6 + k * 10 + sway); this.m.postTranslate(0.07, ny + 0.08); rb.transform(this.m)
                        this.back.push(this.piece(rb, w.color3))
                    }
                    const knot = this.path(); knot.addCircle(0.07, ny + 0.08, 0.032, Path.Direction.CW)
                    this.back.push(this.piece(knot, w.color3))
                    break
                }
                case Wear.LEHENGA: {
                    const waist = -g.h * 0.2
                    const sk = this.path()
                    sk.moveTo(-hw * 0.95, waist); sk.quadTo(0, waist + 0.03, hw * 0.95, waist)
                    sk.quadTo(hw * 1.2, waist * 0.4, hw * 1.28, 0.04); sk.quadTo(0, 0.08, -hw * 1.28, 0.04)
                    sk.quadTo(-hw * 1.2, waist * 0.4, -hw * 0.95, waist); sk.close()
                    this.back.push(this.piece(sk, w.color))
                    const hem = this.path()
                    hem.moveTo(-hw * 1.22, -0.01); hem.quadTo(0, 0.03, hw * 1.22, -0.01)
                    hem.lineTo(hw * 1.28, 0.04); hem.quadTo(0, 0.08, -hw * 1.28, 0.04); hem.close()
                    this.back.push(this.piece(hem, w.color3, false))
                    for (let k = -2; k <= 2; k++) this.back.push(this.piece(this.dot(k * hw * 0.38, waist * 0.45, 0.018), w.color3, false))
                    break
                }
                case Wear.AGBADA: {
                    // the wide robe falls from the shoulders past the hands
                    const r = this.path()
                    r.moveTo(-hw * 0.72, ny - 0.01); r.quadTo(0, ny + 0.04, hw * 0.72, ny - 0.01)
                    r.quadTo(hw * 1.32, ny + 0.02, hw * 1.42, -0.02); r.quadTo(0, 0.04, -hw * 1.42, -0.02)
                    r.quadTo(-hw * 1.32, ny + 0.02, -hw * 0.72, ny - 0.01); r.close()
                    this.back.push(this.piece(r, w.color))
                    // the embroidered chest panel
                    const pnl = this.path()
                    pnl.moveTo(-0.13, ny + 0.0); pnl.lineTo(0.13, ny + 0.0); pnl.lineTo(0.09, ny + 0.2); pnl.quadTo(0, ny + 0.26, -0.09, ny + 0.2); pnl.close()
                    this.back.push(this.piece(pnl, w.color2))
                    for (let k = 0; k < 3; k++) this.back.push(this.piece(this.diamond(0, ny + 0.05 + k * 0.055, 0.022), w.color3, false))
                    break
                }
                case Wear.KILT: {
                    const waist = -g.h * 0.17
                    const k = this.path()
                    k.moveTo(-hw * 0.98, waist); k.lineTo(hw * 0.98, waist); k.lineTo(hw * 1.06, -0.03); k.lineTo(-hw * 1.06, -0.03); k.close()
                    this.back.push(this.piece(k, w.color))
                    // tartan: a few crossing stripes
                    for (const x of [-0.26, -0.08, 0.1, 0.28]) {
                        const st = this.path(); this.rect.set(x - 0.018, waist + 0.005, x + 0.018, -0.035); st.addRect(this.rect, Path.Direction.CW)
                        this.back.push(this.piece(st, w.color2, false))
                    }
                    const hs = this.path(); this.rect.set(-hw * 1.0, (waist - 0.03) / 2 - 0.015, hw * 1.0, (waist - 0.03) / 2 + 0.015); hs.addRect(this.rect, Path.Direction.CW)
                    this.back.push(this.piece(hs, w.color2, false))
                    const th = this.path(); this.rect.set(-hw * 1.0, (waist - 0.03) / 2 - 0.004, hw * 1.0, (waist - 0.03) / 2 + 0.004); th.addRect(this.rect, Path.Direction.CW)
                    this.back.push(this.piece(th, w.color3, false))
                    // the sporran
                    const sp = this.path(); this.rect.set(-0.07, waist + 0.01, 0.07, waist + 0.12); sp.addRoundRect(this.rect, 0.04, 0.04, Path.Direction.CW)
                    this.back.push(this.piece(sp, 0xFF6B4A3A))
                    const flap = this.path(); this.rect.set(-0.07, waist + 0.01, 0.07, waist + 0.045); flap.addRoundRect(this.rect, 0.02, 0.02, Path.Direction.CW)
                    this.back.push(this.piece(flap, 0xFFE9E4DA))
                    break
                }
                case Wear.FIESTA: {
                    // three ruffled tiers, each a ribbon colour
                    const waist = -g.h * 0.2
                    const cols = [w.color, w.color2, w.color3]
                    for (let t = 2; t >= 0; t--) {
                        const y0 = waist + (0.04 - waist) * t / 3
                        const y1 = waist + (0.04 - waist) * (t + 1) / 3 + 0.01
                        const wd = hw * (1.0 + 0.12 * (t + 1))
                        const tier = this.path()
                        tier.moveTo(-wd + 0.05, y0); tier.lineTo(wd - 0.05, y0); tier.lineTo(wd, y1)
                        const n = 5
                        for (let i = 0; i < n; i++) {
                            const x0 = wd - i * 2 * wd / n
                            tier.quadTo(x0 - wd / n, y1 + 0.03, x0 - 2 * wd / n, y1)
                        }
                        tier.close()
                        this.back.push(this.piece(tier, cols[t]))
                    }
                    break
                }
                case Wear.MEDALS:
                    for (const side of [-1, 1]) {
                        const ep = this.path(); this.rect.set(-0.08, -0.028, 0.08, 0.028); ep.addRoundRect(this.rect, 0.025, 0.025, Path.Direction.CW)
                        this.m.setRotate(side * 22); this.m.postTranslate(side * hw * 0.78, -g.h * 0.4); ep.transform(this.m)
                        this.back.push(this.piece(ep, 0xFFFFC93C))
                    }
                    break
                default: break
            }
        }
    },

    diamond(cx, cy, d) {
        const p = this.path(); p.moveTo(cx, cy - d); p.lineTo(cx + d, cy); p.lineTo(cx, cy + d); p.lineTo(cx - d, cy); p.close(); return p
    },

    dot(cx, cy, r) { const it = this.path(); it.addCircle(cx, cy, r, Path.Direction.CW); return it },

    /**
     * A hood over the head and (with [shoulders]) down over them, open for the face, with a
     * woven border round the opening: the netela, or a space suit's hood.
     */
    buildHood(look, g, col, rimCol, rimCol2, into, shoulders) {
        const top = -g.h
        const hw = g.w / 2
        const eyeY = top + g.h * g.eyeY
        const ny = this.neckY(look, g)
        const fcy = eyeY + 0.03; const frx = hw * 0.8; const fry = 0.25
        const bottom = shoulders ? ny + 0.12 : ny + 0.02
        const shell = this.path()
        // Kotlin: opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, eyeY, bottom, tag = 300)
        this.cachedOp(this.opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, eyeY, bottom, 300), shell, (sh) => {
            this.opA.reset(); this.opB.reset()
            this.blob(this.opA, 0, 0.03, g.w * 1.1, g.h * 1.08, g.kTop, g.kBot, g.sideY)
            this.rect.set(-2, top - 2, 2, bottom); this.opB.addRect(this.rect, Path.Direction.CW)
            sh.op(this.opA, this.opB, Path.Op.INTERSECT)
            this.opB.reset(); this.rect.set(-frx, fcy - fry, frx, fcy + fry); this.opB.addOval(this.rect, Path.Direction.CW)
            sh.op(this.opB, Path.Op.DIFFERENCE)
        })
        into.push(this.piece(shell, col))
        for (const [k, rw] of [0.055, 0.02].entries()) {
            const rim = this.path()
            // Kotlin: opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, eyeY, bottom, rw, tag = 301)
            this.cachedOp(this.opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, eyeY, bottom, rw, 301), rim, (r) => {
                this.opA.reset(); this.opB.reset()
                this.rect.set(-frx - rw, fcy - fry - rw, frx + rw, fcy + fry + rw); this.opA.addOval(this.rect, Path.Direction.CW)
                this.rect.set(-frx, fcy - fry, frx, fcy + fry); this.opB.addOval(this.rect, Path.Direction.CW)
                r.op(this.opA, this.opB, Path.Op.DIFFERENCE)
                this.opB.reset(); this.rect.set(-2, top - 2, 2, bottom); this.opB.addRect(this.rect, Path.Direction.CW)
                r.op(this.opB, Path.Op.INTERSECT)
            })
            into.push(this.piece(rim, k === 0 ? rimCol : rimCol2, false))
        }
    },

    /** A shawl round the shoulders (shamma, gabi), dipping at the neck, maybe with a woven border. */
    buildDrape(look, g, col, borderCol, motif, thick, border) {
        const ny = this.neckY(look, g)
        const y0 = ny - 0.035; const y1 = ny + thick
        const shell = this.path()
        // Kotlin: opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, ny, thick, tag = 310)
        this.cachedOp(this.opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, ny, thick, 310), shell, (sh) => {
            this.opA.reset(); this.opB.reset()
            this.blob(this.opA, 0, 0.02, g.w * 1.1, g.h * 1.05, g.kTop, g.kBot, g.sideY)
            this.rect.set(-2, y0, 2, y1); this.opB.addRect(this.rect, Path.Direction.CW)
            sh.op(this.opA, this.opB, Path.Op.INTERSECT)
            // the neckline
            this.opB.reset(); this.rect.set(-0.15, y0 - 0.06, 0.15, ny + 0.06); this.opB.addOval(this.rect, Path.Direction.CW)
            sh.op(this.opB, Path.Op.DIFFERENCE)
        })
        this.back.push(this.piece(shell, col))
        if (border) {
            const band = this.path()
            // Kotlin: opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, ny, thick, tag = 311)
            this.cachedOp(this.opKey(g.w, g.h, g.kTop, g.kBot, g.sideY, ny, thick, 311), band, (b) => {
                this.opA.reset(); this.opB.reset()
                this.blob(this.opA, 0, 0.02, g.w * 1.1, g.h * 1.05, g.kTop, g.kBot, g.sideY)
                this.rect.set(-2, y1 - 0.05, 2, y1); this.opB.addRect(this.rect, Path.Direction.CW)
                b.op(this.opA, this.opB, Path.Op.INTERSECT)
            })
            this.back.push(this.piece(band, borderCol, false))
            const hw = g.w / 2
            for (let k = -3; k <= 3; k++) this.back.push(this.piece(this.diamond(k * hw * 0.28, y1 - 0.025, 0.016), motif, false))
        }
    },

    /** A little bow (two wings and a knot) added to [into]. */
    bow(cx, cy, s, col, into) {
        const l = this.path(); l.moveTo(cx, cy); l.lineTo(cx - s, cy - s * 0.6); l.lineTo(cx - s * 0.92, cy + s * 0.6); l.close()
        const r = this.path(); r.moveTo(cx, cy); r.lineTo(cx + s, cy - s * 0.6); r.lineTo(cx + s * 0.92, cy + s * 0.6); r.close()
        const k = this.path(); k.addCircle(cx, cy, s * 0.32, Path.Direction.CW)
        into.push(this.piece(l, col)); into.push(this.piece(r, col)); into.push(this.piece(k, Colors.darken(col, 0.15)))
    },

    /** Species details painted on the body (clipped to it): windshields, doors, sleeves, suits. */
    drawSpeciesDetails(c, look, g, ink, ow) {
        const top = -g.h
        const hw = g.w / 2
        const eyeY = top + g.h * g.eyeY
        switch (look.species) {
            case Species.CAR: {
                // windshield with a glint
                const ws = this.path()
                ws.moveTo(-0.3, -0.45); ws.lineTo(-0.23, -0.69); ws.quadTo(-0.22, -0.72, -0.18, -0.72)
                ws.lineTo(0.18, -0.72); ws.quadTo(0.22, -0.72, 0.23, -0.69); ws.lineTo(0.3, -0.45); ws.close()
                this.fill.color = 0xFFBFE6FF; c.drawPath(ws, this.fill)
                this.line.color = ink; this.line.strokeWidth = ow * 0.8; c.drawPath(ws, this.line)
                this.line.color = 0xCCFFFFFF; this.line.strokeWidth = 0.025
                c.drawLine(-0.16, -0.5, -0.08, -0.66, this.line)
                if (look.marking === Marking.BELLY) {
                    // racing stripes over the roof and down the front
                    this.fill.color = look.mark
                    this.rect.set(-0.1, -0.8, -0.04, 0); c.drawRect(this.rect, this.fill)
                    this.rect.set(0.04, -0.8, 0.1, 0); c.drawRect(this.rect, this.fill)
                    this.fill.color = 0xFFBFE6FF
                }
                if (look.marking === Marking.TABBY) {
                    // a checker band along the body
                    for (let i = -5; i <= 4; i++) {
                        this.fill.color = i % 2 === 0 ? 0xFF2B2235 : 0xFFFFFFFF
                        this.rect.set(i * 0.1, -0.5, i * 0.1 + 0.1, -0.45); c.drawRect(this.rect, this.fill)
                    }
                }
                // headlights (the eyes sit in them)
                for (const side of [-1, 1]) {
                    this.fill.color = 0xFFFFE9A8
                    c.drawCircle(side * g.eyeX, eyeY, 0.105, this.fill)
                    this.line.color = Colors.darken(look.body, 0.25); this.line.strokeWidth = 0.02
                    c.drawCircle(side * g.eyeX, eyeY, 0.105, this.line)
                }
                // chrome bumper and a plate
                this.fill.color = 0xFFD8DEE6
                this.rect.set(-0.52, -0.15, 0.52, -0.06); c.drawRoundRect(this.rect, 0.04, 0.04, this.fill)
                this.line.color = ink; this.line.strokeWidth = ow * 0.7; c.drawRoundRect(this.rect, 0.04, 0.04, this.line)
                this.fill.color = 0xFFFFFFFF
                this.rect.set(-0.08, -0.14, 0.08, -0.07); c.drawRoundRect(this.rect, 0.015, 0.015, this.fill)
                c.drawRoundRect(this.rect, 0.015, 0.015, this.line)
                break
            }
            case Species.HOUSE: {
                switch (look.marking) {
                    case Marking.TABBY: {
                        // log-cabin planks
                        this.line.color = Colors.darken(look.body, 0.18); this.line.strokeWidth = 0.018
                        let y = -0.08
                        while (y > -0.6) { c.drawLine(-0.4, y, 0.4, y, this.line); y -= 0.1 }
                        break
                    }
                    case Marking.BELLY: {
                        // a few bricks
                        this.fill.color = Colors.darken(look.body, 0.12)
                        for (const [x, y] of [[-0.3, -0.52], [0.22, -0.46], [-0.26, -0.12], [0.27, -0.18]]) {
                            this.rect.set(x - 0.06, y - 0.025, x + 0.06, y + 0.025); c.drawRoundRect(this.rect, 0.015, 0.015, this.fill)
                        }
                        break
                    }
                    default: break
                }
                // round attic window in the gable
                this.fill.color = 0xFFFFE9A8; c.drawCircle(0, -0.62, 0.06, this.fill)
                this.line.color = ink; this.line.strokeWidth = ow * 0.7; c.drawCircle(0, -0.62, 0.06, this.line)
                c.drawLine(0, -0.68, 0, -0.56, this.line); c.drawLine(-0.06, -0.62, 0.06, -0.62, this.line)
                // the door (not the mouth)
                this.fill.color = look.mark
                this.rect.set(-0.1, -0.24, 0.1, 0.02)
                c.drawRoundRect(this.rect, 0.1, 0.1, this.fill)
                this.rect.set(-0.1, -0.14, 0.1, 0.02); c.drawRect(this.rect, this.fill)
                this.line.color = ink; this.line.strokeWidth = ow * 0.8
                const d = this.path()
                d.moveTo(-0.1, 0.02); d.lineTo(-0.1, -0.14); d.quadTo(-0.1, -0.24, 0, -0.24)
                d.quadTo(0.1, -0.24, 0.1, -0.14); d.lineTo(0.1, 0.02)
                c.drawPath(d, this.line)
                this.fill.color = 0xFFFFC93C; c.drawCircle(0.055, -0.1, 0.018, this.fill)
                break
            }
            case Species.CUP: {
                if (look.marking === Marking.SPOTS) {
                    // tapioca pearls
                    this.fill.color = 0xFF4A2C2A
                    const px = [-0.24, -0.12, 0, 0.12, 0.24, -0.18, -0.06, 0.06, 0.18]
                    for (const [i, x] of px.entries()) c.drawCircle(x, i < 5 ? -0.06 : -0.15, 0.05, this.fill)
                }
                if (look.marking === Marking.TABBY) {
                    // fizz
                    this.fill.color = 0x99FFFFFF
                    for (const [x, y] of [[-0.2, -0.15], [0.18, -0.12], [0.05, -0.2], [-0.12, -0.66], [0.2, -0.7]]) c.drawCircle(x, y, 0.025, this.fill)
                }
                // the sleeve with the face on it
                // (Int comparison: `| 0` so a signed and an unsigned spelling of one colour compare equal)
                this.fill.color = (look.mark | 0) === (look.body | 0) ? 0xFFE9D3B0 : Colors.lighten(look.mark, 0.65)
                this.rect.set(-0.5, -0.6, 0.5, -0.25); c.drawRect(this.rect, this.fill)
                this.line.color = Colors.darken(this.fill.color, 0.2); this.line.strokeWidth = 0.018
                c.drawLine(-0.5, -0.6, 0.5, -0.6, this.line); c.drawLine(-0.5, -0.25, 0.5, -0.25, this.line)
                break
            }
            case Species.BLOCK: {
                // three-tone plastic: a lighter top face, a darker right side, one shiny highlight
                this.fill.color = Colors.lighten(look.body, 0.3)
                this.rect.set(-hw, top, hw, top + 0.1); c.drawRect(this.rect, this.fill)
                this.fill.color = Colors.darken(look.body, 0.14)
                this.rect.set(hw - 0.09, top + 0.1, hw, this.blockBottom); c.drawRect(this.rect, this.fill)
                this.fill.color = Colors.darken(look.body, 0.08)
                this.rect.set(-hw, this.blockBottom - 0.07, hw - 0.09, this.blockBottom); c.drawRect(this.rect, this.fill)
                this.fill.color = 0x99FFFFFF
                this.rect.set(-hw + 0.07, top + 0.15, -hw + 0.12, top + 0.36); c.drawRoundRect(this.rect, 0.025, 0.025, this.fill)
                c.drawCircle(-hw + 0.095, top + 0.41, 0.022, this.fill)
                // a stud-free top edge line, so it reads as a cube and not a box of tissues
                this.line.color = Colors.darken(look.body, 0.2); this.line.strokeWidth = 0.014
                c.drawLine(-hw, top + 0.1, hw, top + 0.1, this.line)
                break
            }
            case Species.PERSON: {
                // the outfit: a top in the accent colour with a soft neckline
                const suit = this.path()
                suit.moveTo(-1, -g.h * 0.32)
                suit.quadTo(0, -g.h * 0.16, 1, -g.h * 0.32)
                suit.lineTo(1, 0.3); suit.lineTo(-1, 0.3); suit.close()
                this.fill.color = look.accent; c.drawPath(suit, this.fill)
                this.line.color = Colors.darken(look.accent, 0.25); this.line.strokeWidth = 0.02
                const nl = this.path(); nl.moveTo(-1, -g.h * 0.32); nl.quadTo(0, -g.h * 0.16, 1, -g.h * 0.32)
                c.drawPath(nl, this.line)
                break
            }
            default: break
        }
        const unused = hw
        void unused
    },
}
