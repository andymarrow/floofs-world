// Port of app/thematic/character/PropPainter.kt (see tools/PORTING.md). Keep in sync line by line.
import { Paint, Path, RectF, Rect, Typeface, clamp } from './android.js'
import { Prop, Colors } from './look.js'

/** Little hand-held items, drawn in character units around (cx, cy). */
export const PropPainter = {
    fill: (() => { const p = new Paint(Paint.ANTI_ALIAS_FLAG); p.style = Paint.Style.FILL; return p })(),
    line: (() => {
        const p = new Paint(Paint.ANTI_ALIAS_FLAG)
        p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; p.strokeJoin = Paint.Join.ROUND
        return p
    })(),
    text: (() => {
        const p = new Paint(Paint.ANTI_ALIAS_FLAG)
        p.textAlign = Paint.Align.CENTER; p.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        return p
    })(),
    bmp: new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG),
    r: new RectF(),
    src: new Rect(),
    p: new Path(),

    typeface: null,

    draw(
        c, prop, cx, cy, s, tint, icon, label,
        time, facing, ink, ow, aa, unitPx,
    ) {
        this.fill.isAntiAlias = aa; this.line.isAntiAlias = aa
        const save = c.save()
        c.translate(cx, cy)
        if (facing < 0) c.scale(-1, 1)
        c.scale(s, s) // now 1 = prop size, centred on 0,0
        const w = ow / s
        this.line.strokeWidth = w
        this.line.color = ink
        switch (prop) {
            case Prop.NONE: break
            case Prop.CAMERA: this.camera(c, tint, icon, w); break
            case Prop.LETTER: this.letter(c, tint, icon, w); break
            case Prop.HEART: this.heart(c, 0, 0, 0.5, tint !== 0 ? tint : 0xFFFF4D6D, true); break
            case Prop.POPCORN: this.popcorn(c); break
            case Prop.PLUG: this.plug(c, time); break
            case Prop.BATTERY: this.battery(c, tint, time); break
            case Prop.BINOCULARS: this.binoculars(c); break
            case Prop.PHONE: this.phone(c, tint, icon); break
            case Prop.CONTROLLER: this.controller(c, tint); break
            case Prop.BAG: this.bag(c, tint); break
            case Prop.COFFEE: this.coffee(c, time); break
            case Prop.BOOK: this.book(c, tint); break
            case Prop.MAGNIFIER: this.magnifier(c); break
            case Prop.PENCIL: this.pencil(c); break
            case Prop.FISH: this.fish(c); break
            case Prop.CARROT: this.carrot(c); break
            case Prop.COOKIE: this.cookie(c); break
            case Prop.ONIGIRI: this.onigiri(c); break
            case Prop.STRAWBERRY: this.strawberry(c); break
            case Prop.ICECREAM: this.icecream(c); break
            case Prop.YARN: this.yarn(c, tint); break
            case Prop.SIGN: this.sign(c, label ?? "hi!", icon, unitPx * s); break
            case Prop.SPARKLE: this.sparkle(c, tint !== 0 ? tint : 0xFFFF9B54, time); break
            case Prop.MUSIC: this.note(c, tint); break
            case Prop.MAP: this.map(c); break
            case Prop.CALENDAR: this.calendar(c, tint); break
            case Prop.WRENCH: this.wrench(c); break
            case Prop.COIN: this.coin(c, time); break
            case Prop.PAINT: this.palette(c); break
            case Prop.ALARM: this.alarm(c, time); break
            case Prop.UMBRELLA: this.umbrella(c, tint); break
            case Prop.FLAG: this.flag(c, tint, time); break
            case Prop.BALL: this.football(c, time); break
            case Prop.HOOPBALL: this.hoopball(c, time); break
            case Prop.MIC: this.mic(c); break
            case Prop.BRIEFCASE: this.briefcase(c); break
        }
        if (prop !== Prop.NONE && prop !== Prop.SIGN && prop !== Prop.HEART && prop !== Prop.SPARKLE) {
            // outline the main silhouette for sticker / line styles
        }
        c.restoreToCount(save)
    },

    stroke(c, path) { return c.drawPath(path, this.line) },

    rr(c, l, t, rgt, b, rad, col, outline = true) {
        this.r.set(l, t, rgt, b)
        this.fill.color = col
        c.drawRoundRect(this.r, rad, rad, this.fill)
        if (outline) c.drawRoundRect(this.r, rad, rad, this.line)
    },

    circ(c, x, y, rad, col, outline = true) {
        this.fill.color = col
        c.drawCircle(x, y, rad, this.fill)
        if (outline) c.drawCircle(x, y, rad, this.line)
    },

    drawIcon(c, icon, l, t, rgt, b, round) {
        this.r.set(l, t, rgt, b)
        this.src.set(0, 0, icon.width, icon.height)
        const s = c.save()
        this.p.reset(); this.p.addRoundRect(this.r, round, round, Path.Direction.CW)
        c.clipPath(this.p)
        c.drawBitmap(icon, this.src, this.r, this.bmp)
        c.restoreToCount(s)
    },

    camera(c, tint, icon, w) {
        const body = tint !== 0 ? tint : 0xFF4A4060
        this.rr(c, -0.5, -0.32, 0.5, 0.36, 0.12, body)
        this.rr(c, -0.22, -0.44, 0.04, -0.3, 0.05, Colors.darken(body, 0.2))
        this.circ(c, 0, 0.03, 0.25, 0xFFFFFFFF)
        this.circ(c, 0, 0.03, 0.15, 0xFF2B2235, false)
        this.fill.color = 0xCCFFFFFF; c.drawCircle(0.05, -0.03, 0.05, this.fill)
        this.circ(c, 0.36, -0.2, 0.05, 0xFFFFE27A, false)
    },

    letter(c, tint, icon, w) {
        this.rr(c, -0.52, -0.34, 0.52, 0.34, 0.06, 0xFFFFFFFF)
        this.p.reset(); this.p.moveTo(-0.5, -0.3); this.p.lineTo(0, 0.06); this.p.lineTo(0.5, -0.3); this.stroke(c, this.p)
        if (icon != null) {
            this.circ(c, 0, 0.06, 0.2, 0xFFFFFFFF)
            this.drawIcon(c, icon, -0.16, -0.1, 0.16, 0.22, 0.08)
        } else {
            this.heart(c, 0, 0.08, 0.16, tint !== 0 ? tint : 0xFFFF4D6D, true)
        }
    },

    heart(c, x, y, s, col, outline) {
        this.p.reset()
        this.p.moveTo(x, y + s * 0.8)
        this.p.cubicTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.05, x, y - s * 0.35)
        this.p.cubicTo(x + s * 0.6, y - s * 1.05, x + s * 1.4, y - s * 0.1, x, y + s * 0.8)
        this.p.close()
        this.fill.color = col
        c.drawPath(this.p, this.fill)
        if (outline) c.drawPath(this.p, this.line)
        this.fill.color = 0xAAFFFFFF
        c.drawCircle(x - s * 0.38, y - s * 0.38, s * 0.14, this.fill)
    },

    popcorn(c) {
        for (const [i, x] of [-0.25, 0, 0.25, -0.12, 0.12].entries()) {
            this.circ(c, x, -0.3 - (i > 2 ? 0.14 : 0), 0.15, 0xFFFFF6D8)
        }
        this.p.reset(); this.p.moveTo(-0.4, -0.24); this.p.lineTo(0.4, -0.24); this.p.lineTo(0.3, 0.48); this.p.lineTo(-0.3, 0.48); this.p.close()
        this.fill.color = 0xFFFFFFFF; c.drawPath(this.p, this.fill)
        const s = c.save(); c.clipPath(this.p)
        this.fill.color = 0xFFFF5A6E
        for (const x of [-0.32, -0.04, 0.24]) { this.r.set(x, -0.3, x + 0.13, 0.6); c.drawRect(this.r, this.fill) }
        c.restoreToCount(s)
        this.stroke(c, this.p)
    },

    plug(c, time) {
        // cable goes up and out of frame towards the battery icon
        const cable = new Path()
        cable.moveTo(0, -0.2)
        cable.cubicTo(0.1, -0.8, -0.4, -1.2, 0.1 + Math.sin(time * 3) * 0.05, -2.4)
        const lw = this.line.strokeWidth
        this.line.strokeWidth = 0.14; this.line.color = 0xFF2B2235; c.drawPath(cable, this.line)
        this.line.strokeWidth = 0.08; this.line.color = 0xFFF5F5F5; c.drawPath(cable, this.line)
        this.line.strokeWidth = lw; this.line.color = 0xFF2B2235
        this.rr(c, -0.2, -0.2, 0.2, 0.25, 0.06, 0xFFF5F5F5)
        this.rr(c, -0.13, 0.25, -0.06, 0.42, 0.02, 0xFFFFC93C)
        this.rr(c, 0.06, 0.25, 0.13, 0.42, 0.02, 0xFFFFC93C)
        this.bolt(c, 0, 0.02, 0.12)
    },

    bolt(c, x, y, s) {
        this.p.reset()
        this.p.moveTo(x + s * 0.2, y - s); this.p.lineTo(x - s * 0.5, y + s * 0.1); this.p.lineTo(x, y + s * 0.1)
        this.p.lineTo(x - s * 0.2, y + s); this.p.lineTo(x + s * 0.5, y - s * 0.1); this.p.lineTo(x, y - s * 0.1); this.p.close()
        this.fill.color = 0xFFFFC93C; c.drawPath(this.p, this.fill)
    },

    battery(c, tint, time) {
        this.rr(c, -0.28, -0.4, 0.28, 0.45, 0.08, 0xFFFFFFFF)
        this.rr(c, -0.1, -0.5, 0.1, -0.4, 0.03, 0xFFFFFFFF)
        const lvl = tint !== 0 ? 0.3 : 0.8
        this.fill.color = tint !== 0 ? tint : 0xFF7ED37F
        this.r.set(-0.2, 0.37 - 0.7 * lvl, 0.2, 0.37); c.drawRoundRect(this.r, 0.04, 0.04, this.fill)
    },

    binoculars(c) {
        this.rr(c, -0.42, -0.3, -0.06, 0.3, 0.12, 0xFF4A4060)
        this.rr(c, 0.06, -0.3, 0.42, 0.3, 0.12, 0xFF4A4060)
        this.rr(c, -0.1, -0.15, 0.1, 0.05, 0.04, 0xFF4A4060)
        this.circ(c, -0.24, 0.26, 0.15, 0xFF8FD3FF)
        this.circ(c, 0.24, 0.26, 0.15, 0xFF8FD3FF)
    },

    phone(c, tint, icon) {
        this.rr(c, -0.3, -0.5, 0.3, 0.5, 0.1, 0xFF2B2235)
        this.rr(c, -0.24, -0.42, 0.24, 0.42, 0.06, tint !== 0 ? tint : 0xFF8FD3FF, false)
        if (icon != null) this.drawIcon(c, icon, -0.17, -0.17, 0.17, 0.17, 0.06)
    },

    controller(c, tint) {
        this.rr(c, -0.55, -0.25, 0.55, 0.28, 0.22, tint !== 0 ? tint : 0xFF9C7BF0)
        this.fill.color = 0xFF2B2235
        this.r.set(-0.38, -0.04, -0.18, 0.04); c.drawRect(this.r, this.fill)
        this.r.set(-0.32, -0.1, -0.24, 0.1); c.drawRect(this.r, this.fill)
        this.circ(c, 0.25, -0.06, 0.06, 0xFFFF5A6E, false)
        this.circ(c, 0.37, 0.06, 0.06, 0xFFFFC93C, false)
    },

    bag(c, tint) {
        this.p.reset(); this.p.moveTo(-0.18, -0.24); this.p.cubicTo(-0.18, -0.6, 0.18, -0.6, 0.18, -0.24); this.stroke(c, this.p)
        this.rr(c, -0.4, -0.26, 0.4, 0.48, 0.08, tint !== 0 ? tint : 0xFFFFA94D)
    },

    coffee(c, time) {
        this.p.reset(); this.p.addCircle(0.36, 0.05, 0.14, Path.Direction.CW); this.stroke(c, this.p)
        this.rr(c, -0.34, -0.24, 0.34, 0.44, 0.1, 0xFFFFFFFF)
        this.fill.color = 0xFFA9744F; this.r.set(-0.26, -0.18, 0.26, -0.06); c.drawRoundRect(this.r, 0.04, 0.04, this.fill)
        const lw = this.line.strokeWidth
        this.line.strokeWidth = 0.05; this.line.color = 0x88B0A0A0
        for (let i = 0; i <= 1; i++) {
            const x = -0.1 + i * 0.2
            this.p.reset(); this.p.moveTo(x, -0.3)
            this.p.quadTo(x + 0.08 * Math.sin(time * 4 + i), -0.42, x, -0.55)
            this.stroke(c, this.p)
        }
        this.line.strokeWidth = lw; this.line.color = 0xFF2B2235
    },

    book(c, tint) {
        const col = tint !== 0 ? tint : 0xFF7FB2FF
        this.p.reset(); this.p.moveTo(0, -0.25); this.p.lineTo(-0.5, -0.35); this.p.lineTo(-0.5, 0.3); this.p.lineTo(0, 0.4); this.p.close()
        this.fill.color = 0xFFFFFFFF; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.p.reset(); this.p.moveTo(0, -0.25); this.p.lineTo(0.5, -0.35); this.p.lineTo(0.5, 0.3); this.p.lineTo(0, 0.4); this.p.close()
        this.fill.color = 0xFFFFFFFF; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.fill.color = col
        this.r.set(-0.4, -0.15, -0.1, -0.1); c.drawRect(this.r, this.fill)
        this.r.set(0.1, -0.15, 0.4, -0.1); c.drawRect(this.r, this.fill)
    },

    magnifier(c) {
        const lw = this.line.strokeWidth
        this.line.strokeWidth = 0.14; c.drawLine(0.18, 0.18, 0.45, 0.45, this.line); this.line.strokeWidth = lw
        this.circ(c, -0.06, -0.06, 0.32, 0xCC8FD3FF)
        this.fill.color = 0xAAFFFFFF; c.drawCircle(-0.16, -0.16, 0.08, this.fill)
    },

    pencil(c) {
        c.save(); c.rotate(-40)
        this.rr(c, -0.1, -0.5, 0.1, 0.3, 0.03, 0xFFFFC93C)
        this.p.reset(); this.p.moveTo(-0.1, 0.3); this.p.lineTo(0.1, 0.3); this.p.lineTo(0, 0.52); this.p.close()
        this.fill.color = 0xFFF6D6B0; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.rr(c, -0.1, -0.58, 0.1, -0.48, 0.03, 0xFFFF8FA3)
        c.restore()
    },

    fish(c) {
        this.p.reset()
        this.p.moveTo(-0.45, 0)
        this.p.quadTo(-0.1, -0.36, 0.25, 0)
        this.p.quadTo(-0.1, 0.36, -0.45, 0)
        this.p.close()
        this.p.moveTo(0.2, 0); this.p.lineTo(0.48, -0.22); this.p.lineTo(0.48, 0.22); this.p.close()
        this.fill.color = 0xFF8FC9FF; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.circ(c, -0.26, -0.04, 0.04, 0xFF2B2235, false)
    },

    carrot(c) {
        c.save(); c.rotate(-30)
        this.p.reset(); this.p.moveTo(-0.16, -0.3); this.p.lineTo(0.16, -0.3); this.p.lineTo(0, 0.5); this.p.close()
        this.fill.color = 0xFFFF9A3C; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        for (const a of [-25, 0, 25]) {
            c.save(); c.rotate(a, 0, -0.3)
            this.rr(c, -0.04, -0.56, 0.04, -0.3, 0.04, 0xFF6CC86A)
            c.restore()
        }
        c.restore()
    },

    cookie(c) {
        this.circ(c, 0, 0, 0.4, 0xFFE0A86B)
        this.fill.color = 0xFF6B4A3A
        for (const [x, y] of [[-0.15, -0.12], [0.14, -0.05], [-0.02, 0.17], [0.18, 0.18], [-0.2, 0.12]]) c.drawCircle(x, y, 0.05, this.fill)
    },

    onigiri(c) {
        this.p.reset()
        this.p.moveTo(0, -0.45)
        this.p.cubicTo(0.18, -0.45, 0.5, 0.2, 0.42, 0.32)
        this.p.cubicTo(0.3, 0.45, -0.3, 0.45, -0.42, 0.32)
        this.p.cubicTo(-0.5, 0.2, -0.18, -0.45, 0, -0.45)
        this.p.close()
        this.fill.color = 0xFFFFFFFF; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.rr(c, -0.2, 0.08, 0.2, 0.4, 0.03, 0xFF2E4A3A, false)
    },

    strawberry(c) {
        this.p.reset(); this.p.moveTo(-0.36, -0.2); this.p.quadTo(0, -0.38, 0.36, -0.2); this.p.quadTo(0.3, 0.3, 0, 0.48); this.p.quadTo(-0.3, 0.3, -0.36, -0.2); this.p.close()
        this.fill.color = 0xFFFF5A6E; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.fill.color = 0xFFFFF1A8
        for (const [x, y] of [[-0.15, -0.05], [0.12, -0.08], [0, 0.12], [-0.12, 0.22], [0.13, 0.2]]) c.drawCircle(x, y, 0.03, this.fill)
        this.p.reset(); this.p.moveTo(-0.22, -0.24); this.p.lineTo(-0.08, -0.3); this.p.lineTo(0, -0.42); this.p.lineTo(0.08, -0.3); this.p.lineTo(0.22, -0.24); this.p.lineTo(0, -0.2); this.p.close()
        this.fill.color = 0xFF6CC86A; c.drawPath(this.p, this.fill)
    },

    icecream(c) {
        this.p.reset(); this.p.moveTo(-0.26, -0.02); this.p.lineTo(0.26, -0.02); this.p.lineTo(0, 0.52); this.p.close()
        this.fill.color = 0xFFE7B57A; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.circ(c, 0, -0.18, 0.27, 0xFFFFB5C8)
        this.circ(c, 0, -0.45, 0.07, 0xFFFF4D6D)
    },

    yarn(c, tint) {
        const col = tint !== 0 ? tint : 0xFFFF8FA3
        this.circ(c, 0, 0, 0.38, col)
        const lw = this.line.strokeWidth; this.line.strokeWidth = lw * 0.7
        this.line.color = Colors.darken(col, 0.25)
        for (let i = 0; i <= 2; i++) { this.r.set(-0.38 + i * 0.12, -0.38, 0.5, 0.38 + i * 0.05); c.drawArc(this.r, 110, 120, false, this.line) }
        this.line.strokeWidth = lw; this.line.color = 0xFF2B2235
        this.p.reset(); this.p.moveTo(0.3, 0.25); this.p.quadTo(0.6, 0.5, 0.75, 0.3); this.stroke(c, this.p)
    },

    sign(c, label, icon, pxPerUnit) {
        const lw = this.line.strokeWidth
        this.line.strokeWidth = 0.09; this.line.color = 0xFFA9744F; c.drawLine(0, 0.1, 0, 0.75, this.line)
        this.line.strokeWidth = lw; this.line.color = 0xFF2B2235
        const words = label.length
        const half = clamp(0.28 + words * 0.07, 0.5, 1.25)
        this.rr(c, -half, -0.62, half, 0.12, 0.12, 0xFFFFFBF2)
        if (icon != null) this.drawIcon(c, icon, -half + 0.1, -0.5, -half + 0.6, 0, 0.12)
        const tx = icon != null ? 0.25 : 0
        // draw text in pixel space so glyphs stay crisp
        const s = c.save()
        const k = Math.max(pxPerUnit, 1)
        c.scale(1 / k, 1 / k)
        this.text.color = 0xFF2B2235
        this.text.typeface = this.typeface ?? this.text.typeface
        this.text.textSize = 0.34 * k
        c.drawText(label, tx * k, -0.13 * k, this.text)
        c.restoreToCount(s)
    },

    sparkle(c, col, time) {
        const pulse = 1 + 0.12 * Math.sin(time * 6)
        this.p.reset()
        const n = 4
        for (let i = 0; i < n * 2; i++) {
            const rad = (i % 2 === 0 ? 0.5 : 0.14) * pulse
            const a = -Math.PI / 2 + i * Math.PI / n
            const x = Math.cos(a) * rad; const y = Math.sin(a) * rad
            if (i === 0) this.p.moveTo(x, y); else this.p.lineTo(x, y)
        }
        this.p.close()
        this.fill.color = col; c.drawPath(this.p, this.fill); c.drawPath(this.p, this.line)
    },

    note(c, tint) {
        const col = tint !== 0 ? tint : 0xFF9C7BF0
        this.circ(c, -0.18, 0.3, 0.16, col)
        const lw = this.line.strokeWidth
        this.line.strokeWidth = 0.08; this.line.color = col
        c.drawLine(-0.04, 0.28, -0.04, -0.42, this.line)
        this.p.reset(); this.p.moveTo(-0.04, -0.42); this.p.quadTo(0.3, -0.3, 0.32, -0.05); c.drawPath(this.p, this.line)
        this.line.strokeWidth = lw; this.line.color = 0xFF2B2235
    },

    map(c) {
        this.p.reset(); this.p.moveTo(-0.5, -0.3); this.p.lineTo(-0.17, -0.4); this.p.lineTo(0.17, -0.3); this.p.lineTo(0.5, -0.4)
        this.p.lineTo(0.5, 0.35); this.p.lineTo(0.17, 0.45); this.p.lineTo(-0.17, 0.35); this.p.lineTo(-0.5, 0.45); this.p.close()
        this.fill.color = 0xFFEAF6D8; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.p.reset(); this.p.moveTo(0.05, 0.1); this.p.cubicTo(-0.18, -0.15, -0.05, -0.32, 0.05, -0.32); this.p.cubicTo(0.15, -0.32, 0.28, -0.15, 0.05, 0.1); this.p.close()
        this.fill.color = 0xFFFF5A6E; c.drawPath(this.p, this.fill)
        this.circ(c, 0.05, -0.18, 0.05, 0xFFFFFFFF, false)
    },

    calendar(c, tint) {
        this.rr(c, -0.42, -0.36, 0.42, 0.42, 0.08, 0xFFFFFFFF)
        this.rr(c, -0.42, -0.36, 0.42, -0.12, 0.08, tint !== 0 ? tint : 0xFFFF5A6E)
        this.fill.color = 0xFF2B2235
        for (let i = 0; i <= 2; i++) for (let j = 0; j <= 1; j++) c.drawCircle(-0.22 + i * 0.22, 0.04 + j * 0.18, 0.04, this.fill)
    },

    wrench(c) {
        c.save(); c.rotate(45)
        this.rr(c, -0.07, -0.2, 0.07, 0.5, 0.06, 0xFFB8C2D6)
        this.circ(c, 0, -0.32, 0.18, 0xFFB8C2D6)
        this.fill.color = 0xFFFFFFFF; this.r.set(-0.06, -0.52, 0.06, -0.3); c.drawRect(this.r, this.fill)
        c.restore()
    },

    football(c, time) {
        c.save(); c.rotate(time * 40 % 360)
        this.circ(c, 0, 0, 0.42, 0xFFFFFFFF)
        // a pentagon in the middle and five patches peeking round the edge
        this.fill.color = 0xFF2B2235
        this.p.reset()
        for (let i = 0; i < 5; i++) {
            const a = (-Math.PI / 2 + i * 2 * Math.PI / 5)
            const x = Math.cos(a) * 0.15; const y = Math.sin(a) * 0.15
            if (i === 0) this.p.moveTo(x, y); else this.p.lineTo(x, y)
        }
        this.p.close(); c.drawPath(this.p, this.fill)
        for (let i = 0; i < 5; i++) {
            const a = (Math.PI / 2 + i * 2 * Math.PI / 5)
            c.drawCircle(Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0.085, this.fill)
        }
        c.restore()
    },

    hoopball(c, time) {
        c.save(); c.rotate(time * 60 % 360)
        this.circ(c, 0, 0, 0.42, 0xFFF08A2B)
        const old = this.line.strokeWidth
        this.line.strokeWidth = old * 0.7
        c.drawLine(-0.42, 0, 0.42, 0, this.line); c.drawLine(0, -0.42, 0, 0.42, this.line)
        this.r.set(-0.62, -0.36, -0.12, 0.36); c.drawArc(this.r, -60, 120, false, this.line)
        this.r.set(0.12, -0.36, 0.62, 0.36); c.drawArc(this.r, 120, 120, false, this.line)
        this.line.strokeWidth = old
        c.restore()
    },

    mic(c) {
        c.save(); c.rotate(-20)
        this.rr(c, -0.08, -0.05, 0.08, 0.5, 0.07, 0xFF2B2235)
        this.circ(c, 0, -0.2, 0.2, 0xFFC9CED8)
        this.line.strokeWidth *= 0.6
        c.drawLine(-0.13, -0.24, 0.13, -0.24, this.line); c.drawLine(-0.11, -0.14, 0.11, -0.14, this.line)
        this.line.strokeWidth /= 0.6
        c.restore()
    },

    briefcase(c) {
        this.fill.color = 0x00000000
        this.r.set(-0.14, -0.38, 0.14, -0.18); c.drawRoundRect(this.r, 0.06, 0.06, this.line)
        this.rr(c, -0.46, -0.24, 0.46, 0.3, 0.07, 0xFF7A4A2E)
        this.rr(c, -0.07, -0.06, 0.07, 0.06, 0.02, 0xFFFFC93C)
    },

    coin(c, time) {
        const sx = ((it) => { return Math.abs(it) < 0.15 ? 0.15 : Math.abs(it) })(Math.cos(time * 3))
        c.save(); c.scale(sx, 1)
        this.circ(c, 0, 0, 0.4, 0xFFFFC93C)
        this.circ(c, 0, 0, 0.27, 0xFFFFDD72, false)
        c.restore()
    },

    palette(c) {
        this.p.reset(); this.r.set(-0.5, -0.38, 0.5, 0.38); this.p.addOval(this.r, Path.Direction.CW)
        this.fill.color = 0xFFF6D6B0; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        for (const [i, col] of [0xFFFF5A6E, 0xFFFFC93C, 0xFF7ED37F, 0xFF7FB2FF].entries()) {
            this.circ(c, -0.28 + i * 0.17, -0.12 + (i % 2) * 0.12, 0.07, col, false)
        }
    },

    alarm(c, time) {
        const shake = Math.sin(time * 30) * 6
        c.save(); c.rotate(shake)
        this.circ(c, -0.26, -0.32, 0.12, 0xFFFF5A6E)
        this.circ(c, 0.26, -0.32, 0.12, 0xFFFF5A6E)
        this.circ(c, 0, 0.02, 0.38, 0xFFFFFFFF)
        c.drawLine(0, 0.02, 0, -0.18, this.line); c.drawLine(0, 0.02, 0.14, 0.08, this.line)
        c.restore()
    },

    umbrella(c, tint) {
        const lw = this.line.strokeWidth
        c.drawLine(0, -0.3, 0, 0.5, this.line)
        this.p.reset(); this.r.set(-0.6, -0.62, 0.6, 0.0); this.p.addArc(this.r, 180, 180); this.p.close()
        this.fill.color = tint !== 0 ? tint : 0xFF7FB2FF; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
        this.line.strokeWidth = lw
    },

    flag(c, tint, time) {
        c.drawLine(-0.3, -0.6, -0.3, 0.5, this.line)
        this.p.reset(); this.p.moveTo(-0.3, -0.6)
        this.p.quadTo(0, -0.7 + Math.sin(time * 5) * 0.06, 0.4, -0.55)
        this.p.lineTo(0.4, -0.15)
        this.p.quadTo(0, -0.25 + Math.sin(time * 5 + 1) * 0.06, -0.3, -0.2)
        this.p.close()
        this.fill.color = tint !== 0 ? tint : 0xFFFF5A6E; c.drawPath(this.p, this.fill); this.stroke(c, this.p)
    },
}
