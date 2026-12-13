// Port of app/thematic/character/CharacterRenderer.kt, PART A: lines 1–799 (top of the class through buildArms).
// See tools/PORTING.md. Keep in sync line by line. The other parts are mixed into the same object, so every
// field and helper (also those from other parts) is reached through `this`.
import { Paint, Path, RectF, Rect, Matrix, Canvas, Bitmap, PorterDuff, clamp, ktInt } from './android.js'
import { Species, ArtStyle, Prop, Marking, Wear, Hat, Colors } from './look.js'
import { PropPainter } from './props.js'
import { Ears } from './breeds.js'
import { AnimalRenderer } from './animal-renderer.js'

/**
 * Draws chibi characters procedurally. Coordinates are in character units with the
 * origin at the bottom-centre (between the feet) and y pointing down, so the body
 * spans roughly y = -h..0. One unit is `size` pixels on screen.
 */

// private data class Geo(...)
export class Geo {
    constructor(w, h, kTop, kBot, sideY, eyeY, eyeX, eyeScale = 1) {
        this.w = w; this.h = h; this.kTop = kTop; this.kBot = kBot; this.sideY = sideY
        this.eyeY = eyeY; this.eyeX = eyeX; this.eyeScale = eyeScale
    }
}

/** A silhouette piece: fill colour + whether it gets the ink outline. */
export class Piece {
    constructor(path = null, color = 0, ink = true) {
        this.path = path; this.color = color; this.ink = ink
    }
}

// One pixel sheet per character. The screen draws a picture of a bitmap later than the code asks
// for it, so a single shared sheet (redrawn for each friend) showed the last friend four times.
export class PixSheet {
    constructor(bmp, canvas) {
        this.bmp = bmp; this.canvas = canvas
    }
}

// Class fields declared in lines 1–799, in declaration order.
export function fields(self) {
    // Chibi proportions: roughly as tall as wide (never a wide loaf), big low-set eyes,
    // the widest point low on the body so they sit heavy and cute.
    self.animal = (() => { const a = new AnimalRenderer(); a.hats = new AnimalRenderer.HatPainter((c, cx, top, w, rot) => self.animalHat(c, cx, top, w, rot)); return a })()
    self.hatLook = null
    self.hatPose = null
    self.hatTime = 0
    self.hatPixel = false

    self.fill = (() => { const p = new Paint(Paint.ANTI_ALIAS_FLAG); p.style = Paint.Style.FILL; return p })()
    self.line = (() => {
        const p = new Paint(Paint.ANTI_ALIAS_FLAG)
        p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; p.strokeJoin = Paint.Join.ROUND
        return p
    })()
    self.bmpPaint = (() => { const p = new Paint(); p.isFilterBitmap = false; return p })()
    self.m = new Matrix()
    self.rect = new RectF()

    // Path pool so we never allocate while animating.
    self.pool = []
    self.poolIdx = 0

    // Path.op (boolean shape maths) is the priciest thing in a frame and its inputs barely ever
    // change, so keep the results: hair caps, helmets and car bodies are built once per shape.
    self.opCache = new Map()

    self.back = []
    self.front = []
    self.piecePool = []
    self.pieceIdx = 0

    // IdentityHashMap<Pose, PixSheet>: keyed by the pose object itself
    self.pixSheets = new Map()
    self.pixSrc = new Rect()
    self.pixDst = new RectF()

    self.chubM = new Matrix()

    /** Clothes whose sleeves colour the arms of the little people. */
    self.SLEEVED = new Set([Wear.KIT, Wear.SUIT, Wear.MEDALS, Wear.KEMIS, Wear.YUKATA, Wear.HANBOK, Wear.AGBADA, Wear.LEHENGA, Wear.SWEATER])

    // smudge spots: x (fraction of width), y (fraction of height above the feet), radius
    self.smudges = [
        [-0.30, 0.20, 0.10], [0.27, 0.13, 0.08], [0.05, 0.06, 0.07],
        [-0.38, 0.44, 0.065], [0.37, 0.40, 0.06], [-0.10, 0.30, 0.05],
    ]

    self.tmp = new Array(2).fill(0)
    self.bodyIdx = 0
}

export const methods = {

    /** The wardrobe's hats, sized onto an animal's head (the hat art is drawn for the round chibi head). */
    animalHat(c, cx, top, width, rot) {
        const look = this.hatLook
        if (look == null) return
        const pose = this.hatPose
        if (pose == null) return
        const hat = pose.hat ?? look.hat
        if (hat === Hat.NONE) return
        if (hat === Hat.EARMUFFS && look.breed != null) { this.animalMuffs(c, look, cx, top, width, rot); return }
        const g = this.geo(Species.CAT)
        this.poolIdx = 0; this.pieceIdx = 0
        this.back.length = 0; this.front.length = 0
        c.save()
        c.translate(cx, top)
        c.rotate(rot)
        const k = width / (g.w * 0.8)
        c.scale(k, k)
        c.translate(0, g.h)
        this.buildHat(look, g, pose, this.hatTime)
        const style = look.style
        const ow = this.hatPixel ? 0.055 : style === ArtStyle.STICKER ? 0.03 : style === ArtStyle.LINE ? 0.024 : 0.02
        const ink = style === ArtStyle.LINE ? 0xFF5B4636 : look.outline
        const soft = style === ArtStyle.SOFT && !this.hatPixel
        if (style === ArtStyle.STICKER && !this.hatPixel) {
            this.line.strokeWidth = ow + 0.07
            this.fill.color = 0xFFFFFFFF; this.line.color = 0xFFFFFFFF
            for (const p of this.back) { c.drawPath(p.path, this.fill); c.drawPath(p.path, this.line) }
            for (const p of this.front) { c.drawPath(p.path, this.fill); c.drawPath(p.path, this.line) }
        }
        for (const list of [this.back, this.front]) for (const p of list) {
            this.fill.color = p.color
            c.drawPath(p.path, this.fill)
            if (p.ink) { this.line.color = soft ? this.tonal(p.color) : ink; this.line.strokeWidth = ow; c.drawPath(p.path, this.line) }
        }
        this.drawHatDetails(c, look, g, pose, ink, ow, true)
        c.restore()
    },

    /** Earmuffs on a real animal: over the base of standing ears, or over the floppy ones at the sides. */
    animalMuffs(c, look, cx, top, w, rot) {
        const ears = look.breed?.ears
        const hang = ears === Ears.DROP || ears === Ears.FLOP || ears === Ears.FLUFFY || ears === Ears.LOP || ears === Ears.FOLD
        const ex = hang ? w * 0.5 : w * 0.35
        const ey = hang ? w * 0.34 : w * 0.08
        const rad = w * 0.125
        const sticker = look.style === ArtStyle.STICKER && !this.hatPixel
        const ink = look.style === ArtStyle.LINE ? 0xFF5B4636 : look.outline
        const ow = w * (this.hatPixel ? 0.06 : 0.03)
        c.save()
        c.translate(cx, top)
        c.rotate(rot)
        const band = (() => { const p = new Path(); p.moveTo(-ex, ey); p.quadTo(0, -w * (hang ? 0.32 : 0.2), ex, ey); return p })()
        const oldCap = this.line.strokeCap
        this.line.strokeCap = Paint.Cap.ROUND
        if (sticker) {
            this.line.color = 0xFFFFFFFF; this.line.strokeWidth = w * 0.05 + w * 0.09
            c.drawPath(band, this.line)
            this.fill.color = 0xFFFFFFFF
            for (const s of [-1, 1]) c.drawCircle(s * ex, ey, rad + w * 0.05, this.fill)
        }
        this.line.color = Colors.darken(look.hatColor, 0.3); this.line.strokeWidth = w * 0.05
        c.drawPath(band, this.line)
        for (const s of [-1, 1]) {
            this.fill.color = look.hatColor; c.drawCircle(s * ex, ey, rad, this.fill)
            this.fill.color = Colors.mix(look.hatColor, 0xFFFFFFFF, 0.45); c.drawCircle(s * ex - rad * 0.28, ey - rad * 0.3, rad * 0.32, this.fill)
            if (look.style !== ArtStyle.SOFT || this.hatPixel) { this.line.color = ink; this.line.strokeWidth = ow; c.drawCircle(s * ex, ey, rad, this.line) }
        }
        this.line.strokeCap = oldCap
        c.restore()
    },

    geo(s) {
        switch (s) {
            case Species.CAT: return new Geo(0.90, 0.84, 0.64, 0.86, 0.44, 0.54, 0.175, 1.06)
            case Species.BUNNY: return new Geo(0.80, 0.88, 0.58, 0.84, 0.44, 0.56, 0.155, 1.06)
            case Species.BEAR: return new Geo(0.88, 0.86, 0.60, 0.84, 0.46, 0.54, 0.165, 1.06)
            case Species.FROG: return new Geo(0.94, 0.80, 0.62, 0.88, 0.42, 0.10, 0.23, 1.05)
            case Species.GHOST: return new Geo(0.80, 0.98, 0.58, 0.80, 0.50, 0.46, 0.15, 1.04)
            case Species.BLOB: return new Geo(0.90, 0.78, 0.60, 0.90, 0.38, 0.56, 0.165, 1.06)
            case Species.DINO: return new Geo(0.84, 0.92, 0.62, 0.84, 0.46, 0.50, 0.16, 1.04)
            case Species.PENGUIN: return new Geo(0.78, 0.98, 0.56, 0.80, 0.48, 0.44, 0.14, 1.04)
            case Species.FOX: return new Geo(0.88, 0.84, 0.64, 0.86, 0.44, 0.54, 0.17, 1.06)
            case Species.AXOLOTL: return new Geo(0.90, 0.80, 0.64, 0.88, 0.44, 0.52, 0.20, 1.04)
            case Species.CHICK: return new Geo(0.84, 0.86, 0.56, 0.84, 0.46, 0.50, 0.15, 1.04)
            // a tiny human: one round head-body, face low, hair on top
            case Species.PERSON: return new Geo(0.84, 0.92, 0.62, 0.86, 0.46, 0.55, 0.16, 1.04)
            // front-on bubble car: headlights for eyes, the bumper smiles
            case Species.CAR: return new Geo(1.0, 0.78, 0.6, 0.9, 0.4, 0.59, 0.24, 0.98)
            // a cottage: the face lives in the upper wall, under the roof
            case Species.HOUSE: return new Geo(0.8, 0.98, 0.6, 0.9, 0.4, 0.61, 0.15, 1.0)
            // a café cup: the face is on the sleeve
            case Species.CUP: return new Geo(0.8, 0.94, 0.6, 0.9, 0.4, 0.53, 0.14, 1.0)
            // a toy block: the cube is head and body, raised on short noodle legs
            case Species.BLOCK: return new Geo(0.86, 0.96, 0.6, 0.9, 0.4, 0.43, 0.17, 1.02)
            // real animals: only the overall size matters here (AnimalRenderer draws them)
            case Species.DOG: case Species.OTTER: return new Geo(0.8, 0.86, 0.6, 0.86, 0.44, 0.54, 0.17, 1.04)
            case Species.CAPYBARA: return new Geo(0.86, 0.8, 0.6, 0.86, 0.44, 0.54, 0.17, 1.04)
            case Species.RED_PANDA: return new Geo(0.8, 0.86, 0.6, 0.86, 0.44, 0.54, 0.17, 1.04)
            case Species.HAMSTER: return new Geo(0.76, 0.74, 0.6, 0.86, 0.44, 0.54, 0.17, 1.04)
        }
    },

    path() {
        if (this.poolIdx >= this.pool.length) this.pool.push(new Path())
        const it = this.pool[this.poolIdx++]
        it.reset()
        return it
    },

    // Kotlin: opKey(vararg f: Float, tag: Int): Long (a hash). Here an exact string key.
    // Call as this.opKey(f1, f2, …, tag) with the tag last (an array of floats or a { tag } object also works).
    opKey(...f) {
        return f.map((v) => (v !== null && typeof v === 'object' && !Array.isArray(v)) ? 'tag=' + v.tag : String(v)).join(',')
    },

    // Kotlin: private inline fun cachedOp(key, out, build: (Path) -> Unit)
    cachedOp(key, out, build) {
        const hit = this.opCache.get(key)
        if (hit != null) { out.set(hit); return }
        build(out)
        if (this.opCache.size > 96) this.opCache.clear()
        const copy = new Path(); copy.set(out) // Path(out)
        this.opCache.set(key, copy)
    },

    piece(p, color, ink = true) {
        if (this.pieceIdx >= this.piecePool.length) this.piecePool.push(new Piece())
        const it = this.piecePool[this.pieceIdx++]
        it.path = p; it.color = color; it.ink = ink
        return it
    },

    /** How far above the feet the paws reach when the arms point straight up. */
    hangReach(look, pose) {
        const g = this.geo(look.species)
        return g.h * 0.36 + 0.09 + Math.max(pose.armLenL, pose.armLenR)
    },

    /**
     * Hanging: the grip sits this far above the feet. Both paws hold the same bar a little above the
     * head, arms stretched long like a chibi doing a dead hang (body pear-shaped underneath).
     */
    hangLength(look) { return look.breed != null ? 1.06 : this.geo(look.species).h + 0.2 },

    /** Where the shoulders are (units above the feet), for reach checks. */
    shoulderHeight(look) { return look.breed != null ? 0.33 : this.geo(look.species).h * 0.36 },

    /**
     * Screen point -> the body's own unit coordinates (the exact inverse of the draw transform), so the
     * engine can pin a paw to a real place on screen (a bar, a wall, a camera ring) whatever the body does.
     */
    toLocal(pose, x, y, size, px, py, out) {
        const u = (px - x) / size
        const v = (py - y) / size + pose.lift + pose.pivotY
        const t = pose.tilt / 180 * Math.PI // Math.toRadians
        const c = Math.cos(t); const s = Math.sin(t)
        const ru = u * c + v * s
        const rv = -u * s + v * c - pose.pivotY
        const sq = clamp(pose.squash, -0.8, 0.8)
        const sx = 1 + sq * 0.3
        out[0] = ru / (sx * pose.facing)
        out[1] = rv * sx
    },

    bodyHeight(species) { return this.geo(species).h },
    bodyWidth(species) { return this.geo(species).w },

    draw(c, look, pose, x, y, size, time) {
        if (pose.alpha <= 0.01 || size < 2) return
        if (look.style === ArtStyle.PIXEL) this.drawPixel(c, look, pose, x, y, size, time)
        else this.drawVector(c, look, pose, x, y, size, time, false)
    },

    drawPixel(c, look, pose, x, y, size, time) {
        const ppu = 30 // pixels per unit at native resolution
        const wPx = ktInt(ppu * 2.2)
        const hPx = ktInt(ppu * 2.2)
        let sheet = this.pixSheets.get(pose)
        if (sheet == null || sheet.bmp.width !== wPx || sheet.bmp.height !== hPx) {
            if (this.pixSheets.size >= 24) this.pixSheets.clear()
            const nb = Bitmap.createBitmap(wPx, hPx, Bitmap.Config.ARGB_8888)
            sheet = new PixSheet(nb, new Canvas(nb))
            this.pixSheets.set(pose, sheet)
        }
        const b = sheet.bmp
        const pc = sheet.canvas
        pc.drawColor(0, PorterDuff.Mode.CLEAR)
        const ox = wPx / 2
        const oy = hPx * 0.78
        // snap the pose so it moves in whole pixels
        this.drawVector(pc, look, pose, ktInt(ox), ktInt(oy), ppu, time, true)
        const scale = size / ppu
        this.pixSrc.set(0, 0, wPx, hPx)
        const left = x - ox * scale
        const top = y - oy * scale
        this.pixDst.set(left, top, left + wPx * scale, top + hPx * scale)
        this.bmpPaint.alpha = ktInt(pose.alpha * 255)
        c.drawBitmap(b, this.pixSrc, this.pixDst, this.bmpPaint)
    },

    drawVector(c, look, pose, x, y, size, time, pixel) {
        const it = look.breed
        if (it != null) {
            this.hatLook = look; this.hatPose = pose; this.hatTime = time; this.hatPixel = pixel
            this.animal.draw(c, look, it, pose, x, y, size, time, pixel)
            this.hatLook = null; this.hatPose = null
            return
        }
        this.poolIdx = 0; this.pieceIdx = 0
        this.back.length = 0; this.front.length = 0
        const aa = !pixel
        this.fill.isAntiAlias = aa; this.line.isAntiAlias = aa
        const g = this.geo(look.species)
        this.blockBottom = pose.legsHidden ? -0.01 : -0.17
        const style = look.style
        const inked = true
        const soft = style === ArtStyle.SOFT && !pixel
        const ow = pixel ? 0.055
            : style === ArtStyle.STICKER ? 0.042
            : style === ArtStyle.LINE ? 0.026
            : 0.022
        const ink = style === ArtStyle.LINE ? 0xFF5B4636 : look.outline
        const bodyCol = look.body
        const hw = g.w / 2
        const top = -g.h

        const save = c.save()
        c.translate(x, y)
        c.scale(size, size)
        if (pose.shiver > 0) c.translate(Math.sin(time * 70) * 0.012 * pose.shiver, 0)
        c.translate(0, -pose.lift)
        c.rotate(pose.tilt, 0, -pose.pivotY)
        const sq = clamp(pose.squash, -0.8, 0.8)
        // volume-preserving squash & stretch (wider means shorter, never just fatter)
        const sx = 1 + sq * 0.3
        c.scale(sx * pose.facing, 1 / sx)
        const alphaLayer = pose.alpha < 0.99
        if (alphaLayer) c.saveLayerAlpha(-2, -2.5, 2, 1, ktInt(pose.alpha * 255))

        // ---------- build silhouette ----------
        this.buildTail(look, g, pose, time)
        this.buildEars(look, g, pose, time)
        this.buildBackWear(look, g, pose, time)
        const body = this.path()
        switch (look.species) {
            case Species.GHOST: this.ghostBody(body, g, time); break
            case Species.CAR: this.carBody(body); break
            case Species.HOUSE: this.houseBody(body); break
            case Species.CUP: this.cupBody(body); break
            case Species.BLOCK: this.blockBody(body, g); break
            default: this.blob(body, 0, 0, g.w, g.h, g.kTop, g.kBot, g.sideY)
        }
        if (pose.chub > 0.01) {
            // overfed: a rounder belly (the face stays the same size, which reads as chubby cheeks)
            this.chubM.setScale(1 + 0.24 * pose.chub, 1 - 0.04 * pose.chub, 0, 0)
            body.transform(this.chubM)
        }
        this.bodyIdx = this.back.length
        this.back.push(this.piece(body, bodyCol))
        this.buildFrontWear(look, g, pose, time)
        if (!pose.legsHidden) this.buildFeet(look, g, pose)
        this.buildArms(look, g, pose)
        this.buildHat(look, g, pose, time)

        // ---------- halo / shadow (sticker) ----------
        if (style === ArtStyle.STICKER && !pixel) {
            const border = 0.05
            this.line.strokeWidth = ow + border * 2
            c.save(); c.translate(0.025, 0.04)
            this.fill.color = 0x33000000; this.line.color = 0x33000000
            for (const p of this.back) { c.drawPath(p.path, this.fill); c.drawPath(p.path, this.line) }
            for (const p of this.front) { c.drawPath(p.path, this.fill); c.drawPath(p.path, this.line) }
            c.restore()
            this.fill.color = 0xFFFFFFFF; this.line.color = 0xFFFFFFFF
            for (const p of this.back) { c.drawPath(p.path, this.fill); c.drawPath(p.path, this.line) }
            for (const p of this.front) { c.drawPath(p.path, this.fill); c.drawPath(p.path, this.line) }
        } else if (style === ArtStyle.SOFT && !pixel) {
            // soft contact shadow under the body
            this.fill.color = 0x22000000
            this.rect.set(-hw * 0.8, -0.05, hw * 0.8, 0.05)
            if (!pose.legsHidden) c.drawOval(this.rect, this.fill)
        }

        // ---------- back pieces + body ----------
        for (let i = 0; i < this.back.length; i++) {
            const p = this.back[i]
            this.fill.color = p.color
            c.drawPath(p.path, this.fill)
            if (soft && p.path === body) this.softShade(c, body, g, bodyCol)
            if (inked && p.ink) { this.line.color = soft ? this.tonal(p.color) : ink; this.line.strokeWidth = ow; c.drawPath(p.path, this.line) }
            if (p.path === body) {
                this.drawMarkings(c, look, g, body, pose, ink, ow, inked)
                if (pose.dirt > 0.03) this.drawDirt(c, body, g, pose)
                if (look.wear.length > 0) this.drawSheet(c, look, g, time, ink, ow, inked)
                this.drawFace(c, look, g, pose, time, ink, ow, pixel)
            }
        }

        // ---------- prop (in front of body, behind paws) ----------
        if (pose.prop !== Prop.NONE) {
            const holdY = -g.h * 0.24
            const ps = pose.prop === Prop.SIGN ? (pixel ? 0.42 : 0.36)
                : pixel ? 0.34
                : 0.3
            PropPainter.draw(
                c, pose.prop, 0, holdY, ps, pose.propTint, pose.propIcon, pose.propText, time,
                pose.facing, /* ink = */ soft ? 0xFF5A4A66 : ink, /* ow = */ soft ? 0.022 : ow * 0.8, /* aa = */ aa,
                /* unitPx = */ size,
            )
        }

        for (const p of this.front) {
            this.fill.color = p.color
            c.drawPath(p.path, this.fill)
            if (inked && p.ink) { this.line.color = soft ? this.tonal(p.color) : ink; this.line.strokeWidth = ow; c.drawPath(p.path, this.line) }
        }
        this.drawHatDetails(c, look, g, pose, ink, ow, inked)
        this.drawWearDetails(c, look, g, pose, time, ink)

        if (pose.sweat > 0.05) this.drawSweat(c, g, pose, time, ink, ow, inked)
        if (pose.dirt > 0.6) this.drawStink(c, g, pose, time)

        if (alphaLayer) c.restore()
        c.restoreToCount(save)
    },

    /** Grubby: soft brown smudges on the body, more of them the dirtier they are. */
    drawDirt(c, body, g, pose) {
        const d = pose.dirt
        c.save()
        c.clipPath(body)
        const n = Math.min(ktInt(1 + d * 5.5), this.smudges.length)
        for (let i = 0; i < n; i++) {
            const s = this.smudges[i]
            const k = clamp((d * 6 - i) / 1.5, 0.35, 1)
            this.fill.color = Colors.alpha(0xFF7A5A40, (0.22 + 0.28 * d) * k)
            const r = s[2] * (0.8 + 0.5 * d)
            const cx = s[0] * g.w * (1 + 0.24 * pose.chub); const cy = -s[1] * g.h
            this.rect.set(cx - r * 1.35, cy - r, cx + r * 1.35, cy + r)
            c.drawOval(this.rect, this.fill)
            // a little speck beside it
            c.drawCircle(cx + r * 1.6, cy - r * 0.6, r * 0.28, this.fill)
        }
        c.restore()
    },

    /** Really grubby: wavy stink lines and a fly doing laps. */
    drawStink(c, g, pose, time) {
        const k = clamp((pose.dirt - 0.6) / 0.4, 0, 1)
        this.line.color = Colors.alpha(0xFF8FA36A, 0.85 * k)
        this.line.strokeWidth = 0.022
        this.line.strokeCap = Paint.Cap.ROUND
        for (let i = -1; i <= 1; i++) {
            const p = this.path()
            const x0 = i * g.w * 0.22
            const y0 = -g.h - 0.04 - ((time * 0.25 + i * 0.33) % 1) * 0.12
            p.moveTo(x0, y0)
            p.cubicTo(x0 + 0.05, y0 - 0.05, x0 - 0.05, y0 - 0.1, x0, y0 - 0.15)
            c.drawPath(p, this.line)
        }
        // the fly
        const a = time * 5
        const fx = Math.cos(a) * g.w * 0.55; const fy = -g.h * 0.85 + Math.sin(a * 1.7) * 0.08
        this.fill.color = Colors.alpha(0xFF2B2235, k)
        c.drawCircle(fx, fy, 0.022, this.fill)
        this.fill.color = Colors.alpha(0xFFFFFFFF, 0.7 * k)
        this.rect.set(fx - 0.03, fy - 0.04 + Math.sin(time * 60) * 0.006, fx, fy - 0.012); c.drawOval(this.rect, this.fill)
        this.rect.set(fx, fy - 0.04 - Math.sin(time * 60) * 0.006, fx + 0.03, fy - 0.012); c.drawOval(this.rect, this.fill)
    },

    // ======================================================================
    // Geometry
    // ======================================================================

    blob(p, cx, bottom, w, h, kTop, kBot, sideY) {
        const l = cx - w / 2
        const r = cx + w / 2
        const top = bottom - h
        const sy = bottom - h * sideY
        p.moveTo(cx, bottom)
        p.cubicTo(cx + (r - cx) * kBot, bottom, r, sy + (bottom - sy) * kBot, r, sy)
        p.cubicTo(r, sy + (top - sy) * kTop, cx + (r - cx) * kTop, top, cx, top)
        p.cubicTo(cx - (cx - l) * kTop, top, l, sy + (top - sy) * kTop, l, sy)
        p.cubicTo(l, sy + (bottom - sy) * kBot, cx - (cx - l) * kBot, bottom, cx, bottom)
        p.close()
    },

    ghostBody(p, g, time) {
        const hw = g.w / 2
        const top = -g.h
        const sy = -g.h * 0.5
        const k = g.kTop
        const wave = Math.sin(time * 4) * 0.025
        p.moveTo(hw, sy)
        p.cubicTo(hw, sy + (top - sy) * k, hw * k, top, 0, top)
        p.cubicTo(-hw * k, top, -hw, sy + (top - sy) * k, -hw, sy)
        p.lineTo(-hw - 0.02, -0.05)
        // scalloped hem
        const n = 4
        const seg = (g.w + 0.04) / n
        let sx = -hw - 0.02
        for (let i = 0; i < n; i++) {
            const dip = i % 2 === 0 ? 0.07 + wave : 0.07 - wave
            p.quadTo(sx + seg / 2, dip + 0.02, sx + seg, -0.04)
            sx += seg
        }
        p.lineTo(hw, sy)
        p.close()
    },

    buildTail(look, g, pose, time) {
        const sway = pose.tail
        const hw = g.w / 2
        switch (look.species) {
            case Species.CAT: {
                const src = this.path()
                src.moveTo(hw * 0.72, -0.1)
                src.cubicTo(hw + 0.16, -0.08, hw + 0.2 + sway * 0.05, -0.36, hw + 0.08 + sway * 0.12, -0.5 + Math.abs(sway) * 0.04)
                const dst = this.path()
                this.line.strokeWidth = 0.095
                this.line.getFillPath(src, dst)
                this.back.push(this.piece(dst, look.marking === Marking.TABBY ? look.body : look.body))
                break
            }
            case Species.FOX: {
                const t = this.path()
                this.rect.set(-0.13, -0.3, 0.13, 0.02)
                t.addOval(this.rect, Path.Direction.CW)
                this.m.setRotate(-38 + sway * 14, 0, 0)
                this.m.postTranslate(hw + 0.02, -0.12)
                t.transform(this.m)
                this.back.push(this.piece(t, look.body))
                const tip = this.path()
                this.rect.set(-0.08, -0.31, 0.08, -0.16)
                tip.addOval(this.rect, Path.Direction.CW)
                tip.transform(this.m)
                this.back.push(this.piece(tip, 0xFFFFFBF5))
                break
            }
            case Species.BUNNY: {
                const t = this.path(); t.addCircle(hw * 0.92, -0.14, 0.085, Path.Direction.CW)
                this.back.push(this.piece(t, Colors.lighten(look.body, 0.5)))
                break
            }
            case Species.BEAR: {
                const t = this.path(); t.addCircle(hw * 0.95, -0.16, 0.06, Path.Direction.CW)
                this.back.push(this.piece(t, look.body))
                break
            }
            case Species.DINO: {
                const t = this.path()
                t.moveTo(hw * 0.6, -0.04)
                t.quadTo(hw + 0.14, -0.02, hw + 0.23, -0.09 + sway * 0.05)
                t.quadTo(hw + 0.09, -0.22, hw * 0.55, -0.36)
                t.close()
                this.back.push(this.piece(t, look.body))
                break
            }
            case Species.AXOLOTL: {
                const t = this.path()
                this.rect.set(-0.15, -0.065, 0.15, 0.065)
                t.addOval(this.rect, Path.Direction.CW)
                this.m.setRotate(-24 + sway * 12, 0, 0)
                this.m.postTranslate(hw + 0.02, -0.15)
                t.transform(this.m)
                this.back.push(this.piece(t, look.accent))
                break
            }
            case Species.PENGUIN: {
                const t = this.path()
                t.moveTo(hw * 0.7, -0.1)
                t.lineTo(hw + 0.12, -0.05 + sway * 0.02)
                t.lineTo(hw * 0.8, -0.26)
                t.close()
                this.back.push(this.piece(t, look.body))
                break
            }
            default: break
        }
    },

    buildEars(look, g, pose, time) {
        const top = -g.h
        const hw = g.w / 2
        const droop = pose.earDroop
        const wig = pose.earWiggle
        switch (look.species) {
            case Species.CAT: case Species.FOX: {
                const tall = look.species === Species.FOX ? 0.27 : 0.19
                const spread = look.species === Species.FOX ? 0.05 : 0
                for (const side of [-1, 1]) {
                    const s = side
                    const outer = this.path()
                    const bo = s * (hw * 0.88 + spread)
                    const bi = s * hw * 0.2
                    const by = top + 0.14
                    const tx = s * (hw * 0.62 + spread * 0.6)
                    const ty = top - tall
                    this.earTri(outer, bo, by, tx, ty, bi, by, 0.05)
                    const inner = this.path()
                    this.earTri(inner, bo * 0.86 + bi * 0.14, by, tx * 0.95 + bi * 0.05, ty + 0.07, bi * 0.7 + bo * 0.3, by, 0.03)
                    const rot = s * (droop * 38 + wig * 9)
                    this.m.setRotate(rot, (bo + bi) / 2, by)
                    outer.transform(this.m); inner.transform(this.m)
                    const earCol = look.marking === Marking.PANDA ? look.mark : look.body
                    this.back.push(this.piece(outer, earCol))
                    this.back.push(this.piece(inner, look.accent, /* ink = */ false))
                }
                break
            }
            case Species.BUNNY: {
                for (const side of [-1, 1]) {
                    const s = side
                    const outer = this.path()
                    this.rect.set(-0.085, -0.5, 0.085, 0)
                    outer.addOval(this.rect, Path.Direction.CW)
                    const inner = this.path()
                    this.rect.set(-0.04, -0.42, 0.04, -0.08)
                    inner.addOval(this.rect, Path.Direction.CW)
                    const flop = droop * (side === 1 ? 95 : 70)
                    this.m.setRotate(s * (10 + flop + wig * 10), 0, 0)
                    this.m.postTranslate(s * hw * 0.38, top + 0.08)
                    outer.transform(this.m); inner.transform(this.m)
                    this.back.push(this.piece(outer, look.body))
                    this.back.push(this.piece(inner, look.accent, /* ink = */ false))
                }
                break
            }
            case Species.BEAR: {
                for (const side of [-1, 1]) {
                    const s = side
                    const cx = s * hw * 0.68
                    const cy = top + 0.08 - wig * 0.01
                    const o = this.path(); o.addCircle(cx, cy, 0.125, Path.Direction.CW)
                    const i = this.path(); i.addCircle(cx, cy + 0.01, 0.065, Path.Direction.CW)
                    const earCol = look.marking === Marking.PANDA ? look.mark : look.body
                    this.back.push(this.piece(o, earCol))
                    this.back.push(this.piece(i, look.marking === Marking.PANDA ? Colors.lighten(look.mark, 0.25) : look.accent, /* ink = */ false))
                }
                break
            }
            case Species.FROG: {
                for (const side of [-1, 1]) {
                    const s = side
                    const o = this.path(); o.addCircle(s * g.eyeX, top + 0.04, 0.17, Path.Direction.CW)
                    this.back.push(this.piece(o, look.body))
                }
                break
            }
            case Species.BLOB: {
                const t = this.path()
                t.moveTo(-0.1, top + 0.06)
                t.quadTo(-0.02, top - 0.08, 0.06 + Math.sin(time * 3) * 0.02, top - 0.14)
                t.quadTo(0.06, top - 0.02, 0.12, top + 0.06)
                t.close()
                this.back.push(this.piece(t, look.body))
                break
            }
            case Species.DINO: {
                const spikes = [-0.06, top - 0.0, 0, 0.14, top + 0.03, 22, 0.3, top + 0.12, 48]
                let i = 0
                while (i < spikes.length) {
                    const sx = spikes[i]; const sy = spikes[i + 1]; const a = spikes[i + 2]
                    const t = this.path()
                    t.moveTo(-0.07, 0.04); t.lineTo(0, -0.13); t.lineTo(0.07, 0.04); t.close()
                    this.m.setRotate(a); this.m.postTranslate(sx, sy)
                    t.transform(this.m)
                    this.back.push(this.piece(t, look.accent))
                    i += 3
                }
                break
            }
            case Species.AXOLOTL: {
                for (const side of [-1, 1]) {
                    const s = side
                    for (const [k, ang] of [-62, -92, -122].entries()) {
                        const fr = this.path()
                        this.rect.set(-0.04, -0.2, 0.04, 0)
                        fr.addRoundRect(this.rect, 0.04, 0.04, Path.Direction.CW)
                        const wob = Math.sin(time * 3 + k) * 4
                        this.m.setRotate(s * (ang + 90 + wob + wig * 6))
                        this.m.postTranslate(s * hw * 0.84, top + 0.2 + k * 0.07)
                        fr.transform(this.m)
                        this.back.push(this.piece(fr, look.accent))
                    }
                }
                break
            }
            default: break
        }
    },

    /** Rounded triangle used for cat/fox ears. */
    earTri(p, ax, ay, tx, ty, bx, by, r) {
        const d1x = tx - ax; const d1y = ty - ay
        const l1 = Math.sqrt(d1x * d1x + d1y * d1y)
        const d2x = tx - bx; const d2y = ty - by
        const l2 = Math.sqrt(d2x * d2x + d2y * d2y)
        p.moveTo(ax, ay)
        p.lineTo(tx - d1x / l1 * r * 2, ty - d1y / l1 * r * 2)
        p.quadTo(tx, ty, tx - d2x / l2 * r * 2, ty - d2y / l2 * r * 2)
        p.lineTo(bx, by)
        p.close()
    },

    buildFeet(look, g, pose) {
        if (look.species === Species.GHOST || look.species === Species.BLOB) return
        const hw = g.w / 2
        if (look.species === Species.CAR) { this.buildWheels(look, g, pose); return }
        const footCol = (look.species === Species.PENGUIN || look.species === Species.CHICK) ? 0xFFFFA94D
            : look.species === Species.PERSON ? Colors.darken(look.mark, 0.05)
            : (look.species === Species.HOUSE || look.species === Species.CUP) ? Colors.darken(look.body, 0.3)
            : (look.marking === Marking.PANDA || look.marking === Marking.SOCKS) ? look.mark
            : look.body
        for (const side of [-1, 1]) {
            const s = side
            const phase = side === -1 ? pose.walk : pose.walk + Math.PI
            const lift = pose.walkAmt * 0.07 * Math.max(0, Math.sin(phase))
            if (look.species === Species.BLOCK) {
                // noodle legs from under the cube down to the feet, tucked behind the body
                const fx = s * hw * 0.42 + pose.walkAmt * 0.03 * Math.cos(phase) + (pose.dangle > 0.01 ? pose.legSwing : 0)
                const leg = this.path()
                this.rect.set(fx - 0.045, this.blockBottom - 0.06, fx + 0.045, -0.02 - lift + 0.05 * pose.dangle)
                leg.addRoundRect(this.rect, 0.045, 0.045, Path.Direction.CW)
                this.back.splice(this.bodyIdx++, 0, this.piece(leg, Colors.darken(look.body, 0.18)))
            }
            const f = this.path()
            if (pose.dangle > 0.01) {
                // hanging loose: toes point down, feet drift a little behind the swing and kick softly
                const d = pose.dangle
                const fx = s * hw * (0.42 - 0.1 * d) + pose.legSwing * (1 + 0.3 * s) + pose.walkAmt * 0.025 * Math.cos(phase)
                const drop = 0.05 * d + pose.walkAmt * 0.04 * Math.sin(phase)
                this.rect.set(fx - 0.08, -0.06 + drop, fx + 0.08, 0.06 + drop)
            } else {
                const fx = s * hw * 0.42 + pose.walkAmt * 0.03 * Math.cos(phase)
                this.rect.set(fx - 0.09, -0.06 - lift, fx + 0.09, 0.04 - lift)
            }
            f.addOval(this.rect, Path.Direction.CW)
            this.front.push(this.piece(f, footCol))
        }
    },

    /** Cars roll on two chunky tyres instead of feet. */
    buildWheels(look, g, pose) {
        for (const side of [-1, 1]) {
            const s = side
            const drop = pose.dangle > 0.01 ? 0.04 * pose.dangle : 0
            const bob = pose.walkAmt * 0.012 * Math.sin(pose.walk * 2 + side)
            const t = this.path()
            this.rect.set(s * 0.34 - 0.1, -0.19 + drop + bob, s * 0.34 + 0.1, 0.0 + drop + bob)
            t.addRoundRect(this.rect, 0.07, 0.07, Path.Direction.CW)
            this.front.push(this.piece(t, 0xFF3B3340))
            const hub = this.path()
            this.rect.set(s * 0.34 - 0.045, -0.13 + drop + bob, s * 0.34 + 0.045, -0.06 + drop + bob)
            hub.addRoundRect(this.rect, 0.03, 0.03, Path.Direction.CW)
            this.front.push(this.piece(hub, 0xFFD8DEE6, /* ink = */ false))
        }
        const unused = [look, g] // eslint-disable-line no-unused-vars
    },

    shoulder(g, side, out) {
        out[0] = side * g.w / 2 * 0.8
        out[1] = -g.h * 0.36
    },

    buildArms(look, g, pose) {
        if (look.species === Species.BLOB) return
        const pawCol = (look.marking === Marking.PANDA || look.marking === Marking.SOCKS) ? look.mark
            : look.body
        const dressed = look.species === Species.PERSON || look.species === Species.BLOCK
        const armCol = !dressed ? look.body
            : look.wears(Wear.TANK) ? look.body
            : (look.wear.find((it) => this.SLEEVED.has(it.wear))?.color ?? (look.species === Species.PERSON ? look.accent : look.body))
        const gloves = look.worn(Wear.GLOVES)
        const r0 = (() => {
            switch (look.species) {
                case Species.CAR: case Species.HOUSE: case Species.CUP: return 0.05
                case Species.BEAR: return 0.068
                case Species.CHICK: case Species.PENGUIN: return 0.058
                case Species.GHOST: return 0.06
                default: return 0.062
            }
        })()
        for (const side of [-1, 1]) {
            const s = side
            const ang = side === -1 ? pose.armL : pose.armR
            const extra = side === -1 ? pose.armLenL : pose.armLenR
            const grip = side === -1 ? pose.gripL : pose.gripR
            this.shoulder(g, s, this.tmp)
            let px; let py
            if (grip) {
                // the paw is pinned to something on screen: a stretchy noodle arm reaches it
                px = side === -1 ? pose.gLX : pose.gRX
                py = side === -1 ? pose.gLY : pose.gRY
            } else {
                const len = 0.09 + extra
                const rad = ang / 180 * Math.PI // Math.toRadians
                px = this.tmp[0] + s * Math.sin(rad) * len
                py = this.tmp[1] + Math.cos(rad) * len
            }
            const dx = px - this.tmp[0]; const dy = py - this.tmp[1]
            const l = Math.sqrt(dx * dx + dy * dy)
            // reaching up past the head or across the body: the arm goes behind, the paw shows
            const behind = grip && side !== pose.gripFront && (py < -g.h * 0.62 || px * s < -0.05)
            const into = this.front
            if ((grip && l > 0.06) || (!grip && extra > 0.03)) {
                const arm = this.path()
                // a touch thinner when stretched long, so it reads as stretch, not a fat tube
                const aw = r0 * (l > 0.35 ? 0.68 : 0.78)
                this.rect.set(-aw, 0, aw, l)
                arm.addRoundRect(this.rect, aw, aw, Path.Direction.CW)
                const a = Math.atan2(-dx, dy) * 180 / Math.PI // Math.toDegrees
                this.m.setRotate(a); this.m.postTranslate(this.tmp[0], this.tmp[1])
                arm.transform(this.m)
                if (behind) this.back.splice(this.bodyIdx++, 0, this.piece(arm, armCol)); else into.push(this.piece(arm, armCol))
            }
            const paw = this.path()
            if (look.species === Species.PENGUIN) {
                this.rect.set(-0.05, -0.03, 0.05, 0.15)
                paw.addOval(this.rect, Path.Direction.CW)
                this.m.setRotate(-s * (ang * 0.8) - s * 8); this.m.postTranslate(px, py - 0.06)
                paw.transform(this.m)
            } else {
                paw.addCircle(px, py, r0, Path.Direction.CW)
            }
            if (gloves != null) { paw.reset(); paw.addCircle(px, py, r0 * 1.5, Path.Direction.CW) }
            const pc = this.piece(paw, gloves != null ? gloves.color
                : look.species === Species.PENGUIN ? look.body
                : pawCol)
            // a paw holding on above the head stays visible (it's in front of the ears, behind nothing)
            if (behind && py > -g.h * 0.9) this.back.splice(this.bodyIdx++, 0, pc); else into.push(pc)
        }
    },
}
