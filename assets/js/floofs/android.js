// A small look-alike of the android.graphics API, drawn with the browser's Canvas 2D.
// The Floofs drawing code is translated line by line from the app, so it calls Paint, Path, Canvas,
// Matrix, RectF… exactly as on Android; this file makes those calls mean the same thing here.
//
// Paths are kept as lists of straight lines and Bézier curves (circles, ovals and arcs become cubic
// curves, like four-quarter circles), so transforming them is exact. Path.op (union, intersection,
// difference) flattens the curves and uses polygon-clipping. Paint.getFillPath (the outline of a
// thick line) builds the outline polygon itself. PathMeasure follows Skia's SkContourMeasure (same
// chord subdivision and t interpolation), BitmapShader becomes a canvas pattern (PorterDuffColorFilter
// tints it), and clipOutPath clips to the canvas minus the path (even-odd).

import polygonClipping from '../../vendor/polygon-clipping.js'

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
export const ktInt = (x) => Math.trunc(x)

// ---------- colours ----------
const cssCache = new Map()
export function css(argb) {
  const c = argb >>> 0
  let s = cssCache.get(c)
  if (s === undefined) {
    const a = (c >>> 24) & 255, r = (c >>> 16) & 255, g = (c >>> 8) & 255, b = c & 255
    s = a === 255 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${+(a / 255).toFixed(4)})`
    if (cssCache.size > 4096) cssCache.clear()
    cssCache.set(c, s)
  }
  return s
}

// ---------- rects ----------
export class RectF {
  constructor(l = 0, t = 0, r = 0, b = 0) {
    if (typeof l === 'object' && l) { this.left = l.left; this.top = l.top; this.right = l.right; this.bottom = l.bottom }
    else { this.left = l; this.top = t; this.right = r; this.bottom = b }
  }
  set(l, t, r, b) {
    if (typeof l === 'object') { this.left = l.left; this.top = l.top; this.right = l.right; this.bottom = l.bottom }
    else { this.left = l; this.top = t; this.right = r; this.bottom = b }
    return this
  }
  width() { return this.right - this.left }
  height() { return this.bottom - this.top }
  centerX() { return (this.left + this.right) / 2 }
  centerY() { return (this.top + this.bottom) / 2 }
  offset(dx, dy) { this.left += dx; this.right += dx; this.top += dy; this.bottom += dy }
  offsetTo(x, y) { const w = this.width(), h = this.height(); this.left = x; this.top = y; this.right = x + w; this.bottom = y + h }
  inset(dx, dy) { this.left += dx; this.right -= dx; this.top += dy; this.bottom -= dy }
  contains(x, y) { return this.left < this.right && this.top < this.bottom && x >= this.left && x < this.right && y >= this.top && y < this.bottom }
  isEmpty() { return this.left >= this.right || this.top >= this.bottom }
  setEmpty() { this.left = this.top = this.right = this.bottom = 0 }
  union(l, t, r, b) {
    if (typeof l === 'object') { t = l.top; r = l.right; b = l.bottom; l = l.left }
    if (l >= r || t >= b) return
    if (this.left < this.right && this.top < this.bottom) {
      this.left = Math.min(this.left, l); this.top = Math.min(this.top, t); this.right = Math.max(this.right, r); this.bottom = Math.max(this.bottom, b)
    } else { this.left = l; this.top = t; this.right = r; this.bottom = b }
  }
}
export class Rect extends RectF {}

// ---------- matrix (affine: x' = a x + c y + e, y' = b x + d y + f) ----------
export class Matrix {
  constructor() { this.reset() }
  reset() { this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0; return this }
  set(m) { this.a = m.a; this.b = m.b; this.c = m.c; this.d = m.d; this.e = m.e; this.f = m.f; return this }
  _setTo(a, b, c, d, e, f) { this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f; return this }
  // this = m2 ∘ this  (apply this first, then m2): Android "post"
  _post(a, b, c, d, e, f) {
    const A = this
    return this._setTo(
      a * A.a + c * A.b, b * A.a + d * A.b,
      a * A.c + c * A.d, b * A.c + d * A.d,
      a * A.e + c * A.f + e, b * A.e + d * A.f + f,
    )
  }
  // this = this ∘ m2 (apply m2 first): Android "pre"
  _pre(a, b, c, d, e, f) {
    const A = this
    return this._setTo(
      A.a * a + A.c * b, A.b * a + A.d * b,
      A.a * c + A.c * d, A.b * c + A.d * d,
      A.a * e + A.c * f + A.e, A.b * e + A.d * f + A.f,
    )
  }
  static _rot(deg) { const r = deg * Math.PI / 180; return [Math.cos(r), Math.sin(r)] }
  setTranslate(dx, dy) { return this._setTo(1, 0, 0, 1, dx, dy) }
  setScale(sx, sy, px = 0, py = 0) { return this._setTo(sx, 0, 0, sy, px - sx * px, py - sy * py) }
  setRotate(deg, px = 0, py = 0) {
    const [co, si] = Matrix._rot(deg)
    return this._setTo(co, si, -si, co, px - co * px + si * py, py - si * px - co * py)
  }
  postTranslate(dx, dy) { return this._post(1, 0, 0, 1, dx, dy) }
  postScale(sx, sy, px = 0, py = 0) { return this._post(sx, 0, 0, sy, px - sx * px, py - sy * py) }
  postRotate(deg, px = 0, py = 0) { const [co, si] = Matrix._rot(deg); return this._post(co, si, -si, co, px - co * px + si * py, py - si * px - co * py) }
  preTranslate(dx, dy) { return this._pre(1, 0, 0, 1, dx, dy) }
  preScale(sx, sy, px = 0, py = 0) { return this._pre(sx, 0, 0, sy, px - sx * px, py - sy * py) }
  preRotate(deg, px = 0, py = 0) { const [co, si] = Matrix._rot(deg); return this._pre(co, si, -si, co, px - co * px + si * py, py - si * px - co * py) }
  postConcat(m) { return this._post(m.a, m.b, m.c, m.d, m.e, m.f) }
  preConcat(m) { return this._pre(m.a, m.b, m.c, m.d, m.e, m.f) }
  mapX(x, y) { return this.a * x + this.c * y + this.e }
  mapY(x, y) { return this.b * x + this.d * y + this.f }
  mapPoints(dst, src = dst) {
    for (let i = 0; i + 1 < src.length; i += 2) {
      const x = src[i], y = src[i + 1]
      dst[i] = this.a * x + this.c * y + this.e; dst[i + 1] = this.b * x + this.d * y + this.f
    }
  }
  invert(out) {
    const det = this.a * this.d - this.b * this.c
    if (!det) return false
    const a = this.d / det, b = -this.b / det, c = -this.c / det, d = this.a / det
    out._setTo(a, b, c, d, -(a * this.e + c * this.f), -(b * this.e + d * this.f))
    return true
  }
}

// ---------- paths ----------
const K = 0.5522847498307936 // cubic control distance for a quarter circle

export class Path {
  constructor(src) {
    this.cmds = [] // ['M',x,y] ['L',x,y] ['Q',x1,y1,x,y] ['C',x1,y1,x2,y2,x,y] ['Z']
    this.fillType = Path.FillType.WINDING
    this._p2d = null
    this._poly = null // exact multipolygon from a Path.op, reused by later ops
    this._lx = 0; this._ly = 0 // last point
    this._sx = 0; this._sy = 0 // start of the current contour
    this._open = false // a moveTo is in effect for the current contour
    if (src) this.set(src)
  }
  _dirty() { this._p2d = null; this._poly = null }
  _ensureStart() { if (!this._open) { this.cmds.push(['M', this._lx, this._ly]); this._sx = this._lx; this._sy = this._ly; this._open = true } }
  reset() { this.cmds = []; this._lx = this._ly = this._sx = this._sy = 0; this._open = false; this.fillType = Path.FillType.WINDING; this._dirty() }
  rewind() { this.reset() }
  isEmpty() { return this.cmds.length === 0 }
  set(src) {
    this.cmds = src.cmds.map((c) => c.slice())
    this.fillType = src.fillType
    this._lx = src._lx; this._ly = src._ly; this._sx = src._sx; this._sy = src._sy; this._open = src._open
    this._p2d = null
    this._poly = src._poly
  }
  setFillType(t) { this.fillType = t; this._p2d = null }
  moveTo(x, y) { this.cmds.push(['M', x, y]); this._lx = this._sx = x; this._ly = this._sy = y; this._open = true; this._dirty() }
  rMoveTo(dx, dy) { this.moveTo(this._lx + dx, this._ly + dy) }
  lineTo(x, y) { this._ensureStart(); this.cmds.push(['L', x, y]); this._lx = x; this._ly = y; this._dirty() }
  rLineTo(dx, dy) { this.lineTo(this._lx + dx, this._ly + dy) }
  quadTo(x1, y1, x, y) { this._ensureStart(); this.cmds.push(['Q', x1, y1, x, y]); this._lx = x; this._ly = y; this._dirty() }
  rQuadTo(dx1, dy1, dx, dy) { const x = this._lx, y = this._ly; this.quadTo(x + dx1, y + dy1, x + dx, y + dy) }
  cubicTo(x1, y1, x2, y2, x, y) { this._ensureStart(); this.cmds.push(['C', x1, y1, x2, y2, x, y]); this._lx = x; this._ly = y; this._dirty() }
  rCubicTo(a, b, c, d, e, f) { const x = this._lx, y = this._ly; this.cubicTo(x + a, y + b, x + c, y + d, x + e, y + f) }
  close() {
    if (this.cmds.length && this.cmds[this.cmds.length - 1][0] !== 'Z' && this._open) {
      this.cmds.push(['Z']); this._lx = this._sx; this._ly = this._sy; this._open = false; this._dirty()
    }
  }
  // elliptical arc of the oval, as cubic pieces; continues the contour (line from the last point unless `move`)
  _arc(l, t, r, b, startDeg, sweepDeg, move) {
    const cx = (l + r) / 2, cy = (t + b) / 2, rx = (r - l) / 2, ry = (b - t) / 2
    if (sweepDeg >= 360) sweepDeg = 360
    if (sweepDeg <= -360) sweepDeg = -360
    const a0 = startDeg * Math.PI / 180
    const sw = sweepDeg * Math.PI / 180
    const n = Math.max(1, Math.ceil(Math.abs(sw) / (Math.PI / 2) - 1e-9))
    const da = sw / n
    const x0 = cx + rx * Math.cos(a0), y0 = cy + ry * Math.sin(a0)
    if (move || !this._open) this.moveTo(x0, y0)
    else this.lineTo(x0, y0)
    const k = (4 / 3) * Math.tan(da / 4)
    let a = a0
    for (let i = 0; i < n; i++) {
      const c0 = Math.cos(a), s0 = Math.sin(a), c1 = Math.cos(a + da), s1 = Math.sin(a + da)
      this.cubicTo(
        cx + rx * (c0 - k * s0), cy + ry * (s0 + k * c0),
        cx + rx * (c1 + k * s1), cy + ry * (s1 - k * c1),
        cx + rx * c1, cy + ry * s1,
      )
      a += da
    }
  }
  arcTo(oval, startAngle, sweepAngle, forceMoveTo = false) {
    if (typeof oval === 'number') { // arcTo(l, t, r, b, start, sweep, force)
      const [l, t, r, b, s, w, f] = arguments
      return this._arc(l, t, r, b, s, w, !!f)
    }
    this._arc(oval.left, oval.top, oval.right, oval.bottom, startAngle, sweepAngle, forceMoveTo)
  }
  addArc(oval, startAngle, sweepAngle) {
    if (typeof oval === 'number') { const [l, t, r, b, s, w] = arguments; return this._arc(l, t, r, b, s, w, true) }
    this._arc(oval.left, oval.top, oval.right, oval.bottom, startAngle, sweepAngle, true)
  }
  // a closed oval contour: starts at the right-hand middle (like Skia's addOval start index 1 for ovals
  // and addCircle), clockwise unless Direction.CCW
  _oval(l, t, r, b, dir) {
    this._arc(l, t, r, b, 0, dir === Path.Direction.CCW ? -360 : 360, true)
    this.close()
  }
  addCircle(x, y, r, dir = Path.Direction.CW) { this._oval(x - r, y - r, x + r, y + r, dir) }
  addOval(l, t, r, b, dir) {
    if (typeof l === 'object') { dir = t; this._oval(l.left, l.top, l.right, l.bottom, dir) }
    else this._oval(l, t, r, b, dir)
  }
  addRect(l, t, r, b, dir) {
    if (typeof l === 'object') { dir = t; b = l.bottom; r = l.right; t = l.top; l = l.left }
    this.moveTo(l, t)
    if (dir === Path.Direction.CCW) { this.lineTo(l, b); this.lineTo(r, b); this.lineTo(r, t) }
    else { this.lineTo(r, t); this.lineTo(r, b); this.lineTo(l, b) }
    this.close()
  }
  addRoundRect(rect, rx, ry, dir) {
    let radii
    if (Array.isArray(rx) || (rx && rx.length === 8)) { radii = Array.from(rx); dir = ry }
    else radii = [rx, ry, rx, ry, rx, ry, rx, ry]
    const l = rect.left, t = rect.top, r = rect.right, b = rect.bottom
    const w = r - l, h = b - t
    // scale radii down if they don't fit (like Skia)
    let sc = 1
    const fit = (a, b2, len) => { if (a + b2 > len && a + b2 > 0) sc = Math.min(sc, len / (a + b2)) }
    fit(radii[0], radii[2], w); fit(radii[6], radii[4], w); fit(radii[1], radii[7], h); fit(radii[3], radii[5], h)
    const R = radii.map((v) => Math.max(0, v * sc))
    const [tlx, tly, trx, try_, brx, bry, blx, bly] = R
    const ccw = dir === Path.Direction.CCW
    const corner = (cx, cy, rxx, ryy, a0) => { if (rxx > 0 && ryy > 0) this._arc(cx - rxx, cy - ryy, cx + rxx, cy + ryy, a0, ccw ? -90 : 90, false) }
    if (!ccw) {
      this.moveTo(l + tlx, t)
      this.lineTo(r - trx, t); corner(r - trx, t + try_, trx, try_, -90)
      this.lineTo(r, b - bry); corner(r - brx, b - bry, brx, bry, 0)
      this.lineTo(l + blx, b); corner(l + blx, b - bly, blx, bly, 90)
      this.lineTo(l, t + tly); corner(l + tlx, t + tly, tlx, tly, 180)
    } else {
      this.moveTo(l + tlx, t)
      corner(l + tlx, t + tly, tlx, tly, 270); this.lineTo(l, b - bly)
      corner(l + blx, b - bly, blx, bly, 180); this.lineTo(r - brx, b)
      corner(r - brx, b - bry, brx, bry, 90); this.lineTo(r, t + try_)
      corner(r - trx, t + try_, trx, try_, 0); this.lineTo(l + tlx, t)
    }
    this.close()
  }
  addPath(src, a, b) {
    let m = null
    if (a instanceof Matrix) m = a
    else if (typeof a === 'number') m = new Matrix().setTranslate(a, b)
    for (const c of src.cmds) this.cmds.push(m ? mapCmd(c, m) : c.slice())
    this._lx = src._lx; this._ly = src._ly; this._sx = src._sx; this._sy = src._sy; this._open = src._open
    if (m) { const x = this._lx, y = this._ly; this._lx = m.mapX(x, y); this._ly = m.mapY(x, y); const sx = this._sx, sy = this._sy; this._sx = m.mapX(sx, sy); this._sy = m.mapY(sx, sy) }
    this._dirty()
  }
  offset(dx, dy, dst) {
    const m = new Matrix().setTranslate(dx, dy)
    this.transform(m, dst)
  }
  transform(m, dst) {
    const out = dst || this
    const cmds = this.cmds.map((c) => mapCmd(c, m))
    const poly = this._poly ? this._poly.map((pg) => pg.map((ring) => ring.map(([x, y]) => [m.mapX(x, y), m.mapY(x, y)]))) : null
    const lx = m.mapX(this._lx, this._ly), ly = m.mapY(this._lx, this._ly)
    const sx = m.mapX(this._sx, this._sy), sy = m.mapY(this._sx, this._sy)
    out.cmds = cmds; out.fillType = this.fillType; out._open = this._open
    out._lx = lx; out._ly = ly; out._sx = sx; out._sy = sy
    out._p2d = null
    out._poly = poly
  }
  computeBounds(rect) {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity
    for (const c of this.cmds) for (let i = 1; i + 1 < c.length; i += 2) { const x = c[i], y = c[i + 1]; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y }
    if (l === Infinity) rect.set(0, 0, 0, 0); else rect.set(l, t, r, b)
  }
  toPath2D() {
    if (this._p2d) return this._p2d
    const p = new Path2D()
    for (const c of this.cmds) {
      switch (c[0]) {
        case 'M': p.moveTo(c[1], c[2]); break
        case 'L': p.lineTo(c[1], c[2]); break
        case 'Q': p.quadraticCurveTo(c[1], c[2], c[3], c[4]); break
        case 'C': p.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); break
        case 'Z': p.closePath(); break
      }
    }
    this._p2d = p
    return p
  }
  // polylines of every contour: [{pts:[[x,y],...], closed}]
  flatten(steps = 14) {
    const out = []
    let cur = null, x = 0, y = 0
    for (const c of this.cmds) {
      switch (c[0]) {
        case 'M': cur = { pts: [[c[1], c[2]]], closed: false }; out.push(cur); x = c[1]; y = c[2]; break
        case 'L': cur.pts.push([c[1], c[2]]); x = c[1]; y = c[2]; break
        case 'Q': {
          for (let i = 1; i <= steps; i++) {
            const t = i / steps, u = 1 - t
            cur.pts.push([u * u * x + 2 * u * t * c[1] + t * t * c[3], u * u * y + 2 * u * t * c[2] + t * t * c[4]])
          }
          x = c[3]; y = c[4]; break
        }
        case 'C': {
          for (let i = 1; i <= steps; i++) {
            const t = i / steps, u = 1 - t
            cur.pts.push([
              u * u * u * x + 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t * c[5],
              u * u * u * y + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6],
            ])
          }
          x = c[5]; y = c[6]; break
        }
        case 'Z': if (cur) { cur.closed = true; x = cur.pts[0][0]; y = cur.pts[0][1] } break
      }
    }
    return out
  }
  // this path's filled area as a polygon-clipping MultiPolygon
  _region() {
    if (this._poly) return this._poly
    const polys = []
    for (const c of this.flatten()) {
      if (c.pts.length < 3) continue
      const ring = c.pts.slice()
      const f = ring[0], l = ring[ring.length - 1]
      if (f[0] !== l[0] || f[1] !== l[1]) ring.push([f[0], f[1]])
      polys.push([ring])
    }
    if (polys.length <= 1) return polys
    // the contours of one path filled together (non-zero): their union
    try { return polygonClipping.union(...polys) } catch (e) { return polys }
  }
  op(a, b, op) {
    let A, B
    if (op === undefined) { op = b; B = a; A = this } else { A = a; B = b }
    const ra = A._region(), rb = B._region()
    let res
    try {
      switch (op) {
        case Path.Op.UNION: res = polygonClipping.union(ra, rb); break
        case Path.Op.INTERSECT: res = polygonClipping.intersection(ra, rb); break
        case Path.Op.DIFFERENCE: res = polygonClipping.difference(ra, rb); break
        case Path.Op.REVERSE_DIFFERENCE: res = polygonClipping.difference(rb, ra); break
        case Path.Op.XOR: res = polygonClipping.xor(ra, rb); break
        default: res = ra
      }
    } catch (e) {
      res = op === Path.Op.UNION ? [...ra, ...rb] : ra
    }
    this.reset()
    for (const pg of res) for (const ring of pg) {
      for (let i = 0; i < ring.length - 1; i++) { if (i === 0) this.moveTo(ring[i][0], ring[i][1]); else this.lineTo(ring[i][0], ring[i][1]) }
      this.close()
    }
    this._poly = res
    this._p2d = null
    return true
  }
}
Path.Direction = Object.freeze({ CW: 'CW', CCW: 'CCW' })
Path.Op = Object.freeze({ DIFFERENCE: 'DIFFERENCE', INTERSECT: 'INTERSECT', UNION: 'UNION', XOR: 'XOR', REVERSE_DIFFERENCE: 'REVERSE_DIFFERENCE' })
Path.FillType = Object.freeze({ WINDING: 'nonzero', EVEN_ODD: 'evenodd', INVERSE_WINDING: 'nonzero', INVERSE_EVEN_ODD: 'evenodd' })

function mapCmd(c, m) {
  const o = [c[0]]
  for (let i = 1; i + 1 < c.length; i += 2) { const x = c[i], y = c[i + 1]; o.push(m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f) }
  return o
}

// ---------- path measure ----------
// Android's PathMeasure is Skia's SkContourMeasure (resScale 1): every curve is split in half until it is
// "flat enough" by a cheap test with a tolerance of 0.5 (in the path's own units), then each piece is
// measured by its chord. The length is the sum of the chords, and getPosTan interpolates the curve's t
// linearly between the piece ends by distance, then evaluates the real curve there. Reproduced exactly,
// because fur tufts are spaced by this length (small paths in unit space are one chord per curve).
const kMaxTValue = 0x3FFFFFFF
const CHEAP_DIST_LIMIT = 0.5
const SEG_LINE = 0, SEG_QUAD = 1, SEG_CUBIC = 3
function quadTooCurvy(p, tol) {
  const dx = p[2] / 2 - (p[0] + p[4]) / 4, dy = p[3] / 2 - (p[1] + p[5]) / 4
  return Math.max(Math.abs(dx), Math.abs(dy)) > tol
}
function cheapDistExceedsLimit(px, py, x, y, tol) { return Math.max(Math.abs(x - px), Math.abs(y - py)) > tol }
function cubicTooCurvy(p, tol) {
  return cheapDistExceedsLimit(p[2], p[3], p[0] + (p[6] - p[0]) / 3, p[1] + (p[7] - p[1]) / 3, tol) ||
    cheapDistExceedsLimit(p[4], p[5], p[0] + (p[6] - p[0]) * 2 / 3, p[1] + (p[7] - p[1]) * 2 / 3, tol)
}
const lerp = (a, b, t) => a + (b - a) * t
function chopQuadAtHalf(p) {
  const x01 = (p[0] + p[2]) / 2, y01 = (p[1] + p[3]) / 2, x12 = (p[2] + p[4]) / 2, y12 = (p[3] + p[5]) / 2
  const x = (x01 + x12) / 2, y = (y01 + y12) / 2
  return [[p[0], p[1], x01, y01, x, y], [x, y, x12, y12, p[4], p[5]]]
}
function chopCubicAtHalf(p) {
  const ab = [(p[0] + p[2]) / 2, (p[1] + p[3]) / 2], bc = [(p[2] + p[4]) / 2, (p[3] + p[5]) / 2], cd = [(p[4] + p[6]) / 2, (p[5] + p[7]) / 2]
  const abc = [(ab[0] + bc[0]) / 2, (ab[1] + bc[1]) / 2], bcd = [(bc[0] + cd[0]) / 2, (bc[1] + cd[1]) / 2]
  const m = [(abc[0] + bcd[0]) / 2, (abc[1] + bcd[1]) / 2]
  return [[p[0], p[1], ab[0], ab[1], abc[0], abc[1], m[0], m[1]], [m[0], m[1], bcd[0], bcd[1], cd[0], cd[1], p[6], p[7]]]
}

export class PathMeasure {
  constructor(path = null, forceClosed = false) {
    this._cmds = []; this._ci = 0; this._forceClosed = false
    this._segs = []; this._len = 0; this._closed = false
    if (path) this.setPath(path, forceClosed)
  }
  setPath(path, forceClosed) {
    this._cmds = path ? path.cmds.map((c) => c.slice()) : []
    this._ci = 0
    this._forceClosed = !!forceClosed
    this._next()
  }
  get length() { return this._len }
  getLength() { return this._len }
  isClosed() { return this._closed }
  nextContour() { return this._next() }
  // SkContourMeasureIter::next(): the next contour with a non-zero length
  _next() {
    this._segs = []; this._len = 0; this._closed = false
    while (this._ci < this._cmds.length) if (this._build()) return true
    this._segs = []; this._len = 0; this._closed = false
    return false
  }
  _build() {
    const cmds = this._cmds
    const segs = []
    let curve = -1 // index of the source curve (Skia's ptIndex): pieces of one curve interpolate t between them
    let distance = 0
    let haveSeenClose = this._forceClosed, haveSeenMoveTo = false
    let firstX = 0, firstY = 0, lastX = 0, lastY = 0 // first point, last point kept (fPts[0], fPts[ptIndex])
    let curX = 0, curY = 0 // the path's current point
    const tol = CHEAP_DIST_LIMIT
    const addLine = (x0, y0, x1, y1) => {
      const d = Math.hypot(x1 - x0, y1 - y0)
      const prev = distance
      distance += d
      if (distance > prev) segs.push({ d: distance, curve, type: SEG_LINE, t: kMaxTValue, pts: [x0, y0, x1, y1] })
      return distance > prev
    }
    const quadSegs = (p, mint, maxt, pts) => {
      if (((maxt - mint) >> 10) !== 0 && quadTooCurvy(p, tol)) {
        const [a, b] = chopQuadAtHalf(p)
        const halft = (mint + maxt) >> 1
        quadSegs(a, mint, halft, pts); quadSegs(b, halft, maxt, pts)
      } else {
        const d = Math.hypot(p[4] - p[0], p[5] - p[1])
        const prev = distance
        distance += d
        if (distance > prev) segs.push({ d: distance, curve, type: SEG_QUAD, t: maxt, pts })
      }
    }
    const cubicSegs = (p, mint, maxt, pts) => {
      if (((maxt - mint) >> 10) !== 0 && cubicTooCurvy(p, tol)) {
        const [a, b] = chopCubicAtHalf(p)
        const halft = (mint + maxt) >> 1
        cubicSegs(a, mint, halft, pts); cubicSegs(b, halft, maxt, pts)
      } else {
        const d = Math.hypot(p[6] - p[0], p[7] - p[1])
        const prev = distance
        distance += d
        if (distance > prev) segs.push({ d: distance, curve, type: SEG_CUBIC, t: maxt, pts })
      }
    }
    let i = this._ci
    for (; i < cmds.length; i++) {
      const c = cmds[i]
      if (haveSeenMoveTo && c[0] === 'M') break
      switch (c[0]) {
        case 'M':
          curve++; firstX = lastX = curX = c[1]; firstY = lastY = curY = c[2]; haveSeenMoveTo = true
          break
        case 'L': {
          curve++
          if (addLine(curX, curY, c[1], c[2])) { lastX = c[1]; lastY = c[2] }
          curX = c[1]; curY = c[2]
          break
        }
        case 'Q': {
          curve++
          const p = [curX, curY, c[1], c[2], c[3], c[4]]
          const prev = distance
          quadSegs(p, 0, kMaxTValue, p)
          if (distance > prev) { lastX = c[3]; lastY = c[4] }
          curX = c[3]; curY = c[4]
          break
        }
        case 'C': {
          curve++
          const p = [curX, curY, c[1], c[2], c[3], c[4], c[5], c[6]]
          const prev = distance
          cubicSegs(p, 0, kMaxTValue, p)
          if (distance > prev) { lastX = c[5]; lastY = c[6] }
          curX = c[5]; curY = c[6]
          break
        }
        case 'Z':
          haveSeenClose = true
          curX = firstX; curY = firstY
          break
      }
    }
    this._ci = i
    if (!isFinite(distance) || segs.length === 0) return false
    if (haveSeenClose) {
      curve++
      addLine(lastX, lastY, firstX, firstY)
    }
    this._segs = segs; this._len = distance; this._closed = haveSeenClose
    return true
  }
  getPosTan(distance, pos, tan) {
    if (Number.isNaN(distance) || !this._segs.length) return false
    const length = this._len
    if (distance < 0) distance = 0
    else if (distance > length) distance = length
    const segs = this._segs
    // SkTSearch: the first piece whose end distance is >= distance
    let lo = 0, hi = segs.length - 1
    while (lo < hi) { const mid = lo + ((hi - lo) >> 1); if (segs[mid].d < distance) lo = mid + 1; else hi = mid }
    if (segs[hi].d < distance) hi++
    const index = Math.min(hi, segs.length - 1)
    const seg = segs[index]
    let startT = 0, startD = 0
    if (index > 0) {
      startD = segs[index - 1].d
      if (segs[index - 1].curve === seg.curve) startT = segs[index - 1].t / kMaxTValue
    }
    const t = startT + (seg.t / kMaxTValue - startT) * (distance - startD) / (seg.d - startD)
    const p = seg.pts
    let x, y, tx, ty
    switch (seg.type) {
      case SEG_LINE:
        x = lerp(p[0], p[2], t); y = lerp(p[1], p[3], t); tx = p[2] - p[0]; ty = p[3] - p[1]
        break
      case SEG_QUAD: {
        const u = 1 - t
        x = u * u * p[0] + 2 * u * t * p[2] + t * t * p[4]
        y = u * u * p[1] + 2 * u * t * p[3] + t * t * p[5]
        if ((t === 0 && p[0] === p[2] && p[1] === p[3]) || (t === 1 && p[2] === p[4] && p[3] === p[5])) { tx = p[4] - p[0]; ty = p[5] - p[1] }
        else {
          const bx = p[2] - p[0], by = p[3] - p[1], ax = p[4] - p[2] - bx, ay = p[5] - p[3] - by
          tx = 2 * (ax * t + bx); ty = 2 * (ay * t + by)
        }
        break
      }
      default: { // cubic
        const u = 1 - t
        x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6]
        y = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7]
        if ((t === 0 && p[0] === p[2] && p[1] === p[3]) || (t === 1 && p[4] === p[6] && p[5] === p[7])) {
          if (t === 0) { tx = p[4] - p[0]; ty = p[5] - p[1] } else { tx = p[6] - p[2]; ty = p[7] - p[3] }
          if (!tx && !ty) { tx = p[6] - p[0]; ty = p[7] - p[1] }
        } else {
          // derivative / 3: (b - a) + 2 (a - 2b + c) t + (d - a + 3 (b - c)) t^2
          const ax = p[6] - p[0] + 3 * (p[2] - p[4]), ay = p[7] - p[1] + 3 * (p[3] - p[5])
          const bx = 2 * (p[4] - 2 * p[2] + p[0]), by = 2 * (p[5] - 2 * p[3] + p[1])
          const cx = p[2] - p[0], cy = p[3] - p[1]
          tx = (ax * t + bx) * t + cx; ty = (ay * t + by) * t + cy
        }
      }
    }
    if (pos) { pos[0] = x; pos[1] = y }
    if (tan) {
      const l = Math.hypot(tx, ty)
      if (l > 0 && isFinite(l)) { tan[0] = tx / l; tan[1] = ty / l } else { tan[0] = 0; tan[1] = 0 }
    }
    return true
  }
}

// ---------- text ----------
export class Typeface {
  constructor(family = 'Fredoka, "Nunito", system-ui, sans-serif', weight = 600, italic = false) { this.family = family; this.weight = weight; this.italic = italic }
  static create(base, style) {
    const fam = typeof base === 'string' ? base : (base ? base.family : Typeface.DEFAULT.family)
    const bold = style === Typeface.BOLD || style === Typeface.BOLD_ITALIC
    const it = style === Typeface.ITALIC || style === Typeface.BOLD_ITALIC
    return new Typeface(fam, bold ? 700 : (base && base.weight) || 500, it)
  }
}
Typeface.NORMAL = 0; Typeface.BOLD = 1; Typeface.ITALIC = 2; Typeface.BOLD_ITALIC = 3
Typeface.DEFAULT = new Typeface('Fredoka, "Nunito", system-ui, sans-serif', 500)
Typeface.DEFAULT_BOLD = new Typeface('Fredoka, "Nunito", system-ui, sans-serif', 700)
Typeface.SANS_SERIF = Typeface.DEFAULT
Typeface.MONOSPACE = new Typeface('ui-monospace, monospace', 500)

let measureCtx = null
function measurer() {
  if (!measureCtx) {
    const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(4, 4) : document.createElement('canvas')
    measureCtx = cv.getContext('2d')
  }
  return measureCtx
}

// ---------- paint ----------
export class Paint {
  constructor(flags = 0) {
    this.color = 0xFF000000
    this.style = Paint.Style.FILL
    this.strokeWidth = 0
    this.strokeCap = Paint.Cap.BUTT
    this.strokeJoin = Paint.Join.MITER
    this.strokeMiter = 4
    this.isAntiAlias = (flags & Paint.ANTI_ALIAS_FLAG) !== 0
    // Android always adds FILTER_BITMAP_FLAG to a new paint (HIDDEN_DEFAULT_PAINT_FLAGS)
    this.isFilterBitmap = true
    this.isDither = false
    this.textSize = 12
    this.typeface = null
    this.textAlign = Paint.Align.LEFT
    this.isFakeBoldText = false
    this.letterSpacing = 0
    this.xfermode = null
    this.shader = null       // a BitmapShader: fills with the tiled bitmap (paint alpha modulates it)
    this.colorFilter = null  // a PorterDuffColorFilter (on a layer paint: a ColorMatrixColorFilter)
    this.pathEffect = null   // a DashPathEffect
    if (flags instanceof Paint) this.set(flags)
  }
  set(p) {
    for (const k of ['color', 'style', 'strokeWidth', 'strokeCap', 'strokeJoin', 'strokeMiter', 'isAntiAlias', 'isFilterBitmap', 'textSize', 'typeface', 'textAlign', 'isFakeBoldText', 'letterSpacing', 'xfermode', 'shader', 'colorFilter', 'pathEffect']) this[k] = p[k]
  }
  setShader(sh) { this.shader = sh; return sh } getShader() { return this.shader }
  setColorFilter(f) { this.colorFilter = f; return f } getColorFilter() { return this.colorFilter }
  get alpha() { return (this.color >>> 24) & 255 }
  set alpha(a) { this.color = ((clamp(a | 0, 0, 255) << 24) | (this.color & 0xFFFFFF)) >>> 0 }
  setColor(c) { this.color = c } getColor() { return this.color }
  setAlpha(a) { this.alpha = a } getAlpha() { return this.alpha }
  setStyle(s) { this.style = s } setStrokeWidth(w) { this.strokeWidth = w }
  setAntiAlias(b) { this.isAntiAlias = b } setTextSize(s) { this.textSize = s }
  setTypeface(t) { this.typeface = t; return t } setTextAlign(a) { this.textAlign = a }
  setStrokeCap(c) { this.strokeCap = c } setStrokeJoin(j) { this.strokeJoin = j }
  font() {
    const tf = this.typeface || Typeface.DEFAULT
    const w = this.isFakeBoldText ? 800 : tf.weight
    return `${tf.italic ? 'italic ' : ''}${w} ${this.textSize}px ${tf.family}`
  }
  measureText(text, start, end) {
    const s = start !== undefined ? String(text).slice(start, end) : String(text)
    const ctx = measurer()
    ctx.font = this.font()
    return ctx.measureText(s).width
  }
  getTextBounds(text, start, end, rect) {
    const s = String(text).slice(start, end)
    const ctx = measurer(); ctx.font = this.font()
    const m = ctx.measureText(s)
    rect.set(-m.actualBoundingBoxLeft, -m.actualBoundingBoxAscent, m.actualBoundingBoxRight, m.actualBoundingBoxDescent)
  }
  getFontMetrics(fm) {
    const ctx = measurer(); ctx.font = this.font()
    const m = ctx.measureText('Hg')
    const o = fm || {}
    o.ascent = -(m.fontBoundingBoxAscent ?? this.textSize * 0.93); o.descent = m.fontBoundingBoxDescent ?? this.textSize * 0.24
    o.top = o.ascent * 1.05; o.bottom = o.descent * 1.05; o.leading = 0
    return o
  }
  // the outline of this paint's stroke along `src`, as a fillable path in `dst`
  getFillPath(src, dst) {
    const w = this.strokeWidth || 0
    dst.reset()
    if (this.style === Paint.Style.FILL || w <= 0) { dst.set(src); return true }
    const hw = w / 2
    const round = this.strokeCap === Paint.Cap.ROUND
    const square = this.strokeCap === Paint.Cap.SQUARE
    for (const c of src.flatten(16)) {
      const pts = dedupe(c.pts)
      if (pts.length < 2) {
        if (pts.length === 1 && (round || square)) {
          if (round) dst.addCircle(pts[0][0], pts[0][1], hw, Path.Direction.CW)
          else dst.addRect(pts[0][0] - hw, pts[0][1] - hw, pts[0][0] + hw, pts[0][1] + hw, Path.Direction.CW)
        }
        continue
      }
      if (c.closed) {
        const ring = pts.slice()
        if (ring.length > 2 && near(ring[0], ring[ring.length - 1])) ring.pop()
        const outer = offsetRing(ring, hw), inner = offsetRing(ring, -hw)
        addRing(dst, outer, false); addRing(dst, inner, true)
        continue
      }
      const left = [], right = []
      for (let i = 0; i < pts.length; i++) {
        const [nx, ny, k] = vertexNormal(pts, i, false)
        left.push([pts[i][0] + nx * hw * k, pts[i][1] + ny * hw * k])
        right.push([pts[i][0] - nx * hw * k, pts[i][1] - ny * hw * k])
      }
      const ring = [...left]
      const end = pts[pts.length - 1], endDir = dir(pts[pts.length - 2], end)
      ring.push(...cap(end, endDir, hw, round, square))
      for (let i = right.length - 1; i >= 0; i--) ring.push(right[i])
      const start = pts[0], startDir = dir(pts[1], start)
      ring.push(...cap(start, startDir, hw, round, square))
      addRing(dst, ring, false)
    }
    return true
  }
}
Paint.ANTI_ALIAS_FLAG = 1
Paint.FILTER_BITMAP_FLAG = 2
Paint.DITHER_FLAG = 4
Paint.Style = Object.freeze({ FILL: 'FILL', STROKE: 'STROKE', FILL_AND_STROKE: 'FILL_AND_STROKE' })
Paint.Cap = Object.freeze({ BUTT: 'butt', ROUND: 'round', SQUARE: 'square' })
Paint.Join = Object.freeze({ MITER: 'miter', ROUND: 'round', BEVEL: 'bevel' })
Paint.Align = Object.freeze({ LEFT: 'left', CENTER: 'center', RIGHT: 'right' })

function near(a, b) { return Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9 }
function dedupe(pts) { const o = []; for (const p of pts) if (!o.length || !near(o[o.length - 1], p)) o.push(p); return o }
function dir(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l] }
function vertexNormal(pts, i, closed) {
  const n = pts.length
  const prev = i > 0 ? pts[i - 1] : closed ? pts[n - 1] : null
  const next = i < n - 1 ? pts[i + 1] : closed ? pts[0] : null
  const p = pts[i]
  let d1 = prev ? dir(prev, p) : null, d2 = next ? dir(p, next) : null
  if (!d1) d1 = d2
  if (!d2) d2 = d1
  // left normal of each segment (y down): (-dy, dx)
  let nx = -(d1[1] + d2[1]), ny = d1[0] + d2[0]
  const l = Math.hypot(nx, ny)
  if (l < 1e-9) return [-d1[1], d1[0], 1]
  nx /= l; ny /= l
  // miter length, limited
  const cosHalf = nx * -d1[1] + ny * d1[0]
  const k = Math.min(1 / Math.max(cosHalf, 0.25), 4)
  return [nx, ny, k]
}
function offsetRing(ring, d) {
  const o = []
  for (let i = 0; i < ring.length; i++) { const [nx, ny, k] = vertexNormal(ring, i, true); o.push([ring[i][0] + nx * d * k, ring[i][1] + ny * d * k]) }
  return o
}
function cap(p, d, hw, round, square) {
  // from the left side (after moving along d) round to the right side
  const out = []
  const nx = -d[1], ny = d[0]
  if (round) {
    const a0 = Math.atan2(ny, nx)
    for (let i = 1; i < 10; i++) { const a = a0 - (Math.PI * i) / 10; out.push([p[0] + Math.cos(a) * hw, p[1] + Math.sin(a) * hw]) }
  } else if (square) {
    out.push([p[0] + nx * hw + d[0] * hw, p[1] + ny * hw + d[1] * hw], [p[0] - nx * hw + d[0] * hw, p[1] - ny * hw + d[1] * hw])
  }
  return out
}
function addRing(dst, ring, reverse) {
  const r = reverse ? ring.slice().reverse() : ring
  r.forEach((q, i) => (i === 0 ? dst.moveTo(q[0], q[1]) : dst.lineTo(q[0], q[1])))
  dst.close()
}

// ---------- bitmaps ----------
export class Bitmap {
  constructor(w, h) {
    this.width = w; this.height = h
    if (typeof OffscreenCanvas !== 'undefined') this.canvas = new OffscreenCanvas(w, h)
    else { this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h }
    this.crisp = false // drawn with anti-aliasing off: edges are hardened before it's shown
  }
  static createBitmap(w, h) { return new Bitmap(Math.max(1, w | 0), Math.max(1, h | 0)) }
  getWidth() { return this.width } getHeight() { return this.height }
  eraseColor(c) { const x = this.canvas.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.width, this.height); if (c >>> 24) { x.fillStyle = css(c); x.fillRect(0, 0, this.width, this.height) } x.restore() }
}
Bitmap.Config = Object.freeze({ ARGB_8888: 'ARGB_8888', ALPHA_8: 'ALPHA_8', RGB_565: 'RGB_565' })
// setPixels(pixels: ARGB ints, not premultiplied, offset, stride, x, y, width, height)
Bitmap.prototype.setPixels = function (pixels, offset, stride, x, y, width, height) {
  const ctx = this.canvas.getContext('2d')
  const img = ctx.createImageData(width, height)
  const d = img.data
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const c = pixels[offset + row * stride + col] >>> 0
      const j = (row * width + col) * 4
      d[j] = (c >>> 16) & 255; d[j + 1] = (c >>> 8) & 255; d[j + 2] = c & 255; d[j + 3] = (c >>> 24) & 255
    }
  }
  ctx.putImageData(img, x, y)
  this._version = (this._version || 0) + 1
}

export const PorterDuff = { Mode: Object.freeze({ CLEAR: 'CLEAR', SRC: 'SRC', SRC_OVER: 'SRC_OVER', DST_OUT: 'DST_OUT', SRC_IN: 'SRC_IN', SRC_ATOP: 'SRC_ATOP', MULTIPLY: 'MULTIPLY' }) }

// ---------- shaders & colour filters ----------
export class Shader {
  constructor() { this.localMatrix = null }
  setLocalMatrix(m) { this.localMatrix = m ? new Matrix().set(m) : null }
  getLocalMatrix(m) { if (this.localMatrix) { m.set(this.localMatrix); return true } m.reset(); return false }
}
// CLAMP has no Canvas 2D equivalent (it becomes no-repeat, i.e. DECAL); MIRROR tiles a mirrored 2x2 copy
Shader.TileMode = Object.freeze({ CLAMP: 'CLAMP', REPEAT: 'REPEAT', MIRROR: 'MIRROR', DECAL: 'DECAL' })
export class BitmapShader extends Shader {
  constructor(bitmap, tileX, tileY) { super(); this.bitmap = bitmap; this.tileX = tileX; this.tileY = tileY }
}
export class ColorFilter {}
// a 4x5 colour matrix on 0..255 unpremultiplied colours: R' = a*R + b*G + c*B + d*A + e (rows R, G, B, A)
export class ColorMatrix {
  constructor(m) { this.array = m ? Array.from(m instanceof ColorMatrix ? m.array : m) : [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0] }
  getArray() { return this.array }
}
export class ColorMatrixColorFilter extends ColorFilter {
  constructor(cm) { super(); this.matrix = cm instanceof ColorMatrix ? cm.array.slice() : Array.from(cm) }
}
// dashes along strokes: on/off lengths (local units) and how far into the pattern the line starts
export class DashPathEffect {
  constructor(intervals, phase) { this.intervals = Array.from(intervals); this.phase = phase }
}
// a layer's pixels through a colour matrix (only where the layer has ink, inside its device bounds)
function colorMatrixLayer(cv, m, box) {
  const x = cv.getContext('2d')
  const W = cv.width, H = cv.height
  const l = Math.max(0, Math.floor(box ? box[0] : 0)), t = Math.max(0, Math.floor(box ? box[1] : 0))
  const r = Math.min(W, Math.ceil(box ? box[2] : W)), b = Math.min(H, Math.ceil(box ? box[3] : H))
  if (r <= l || b <= t) return
  const img = x.getImageData(l, t, r - l, b - t), d = img.data
  for (let j = 0; j < d.length; j += 4) {
    const A = d[j + 3]
    if (A === 0) continue
    const R = d[j], G = d[j + 1], B = d[j + 2]
    d[j] = m[0] * R + m[1] * G + m[2] * B + m[3] * A + m[4]
    d[j + 1] = m[5] * R + m[6] * G + m[7] * B + m[8] * A + m[9]
    d[j + 2] = m[10] * R + m[11] * G + m[12] * B + m[13] * A + m[14]
    d[j + 3] = m[15] * R + m[16] * G + m[17] * B + m[18] * A + m[19]
  }
  x.putImageData(img, l, t)
}
export class PorterDuffColorFilter extends ColorFilter {
  constructor(color, mode) { super(); this.color = color; this.mode = mode }
}
function newCanvas(w, h) {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
}
// the bitmap as the shader samples it: tinted by the colour filter, mirrored for MIRROR tiling (cached on the bitmap)
function shaderImage(sh, filter) {
  const bmp = sh.bitmap
  const mx = sh.tileX === Shader.TileMode.MIRROR, my = sh.tileY === Shader.TileMode.MIRROR
  const key = `${bmp._version || 0}|${mx}|${my}|${filter ? filter.mode + ':' + (filter.color >>> 0) : ''}`
  const cache = bmp._shaderCache || (bmp._shaderCache = new Map())
  let img = cache.get(key)
  if (img) return img
  const w = bmp.width, h = bmp.height
  const cv = newCanvas(w * (mx ? 2 : 1), h * (my ? 2 : 1))
  const x = cv.getContext('2d')
  const src = bmp.canvas || bmp
  x.drawImage(src, 0, 0)
  if (mx) { x.save(); x.translate(2 * w, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); x.restore() }
  if (my) { x.save(); x.translate(0, 2 * h); x.scale(1, -1); x.drawImage(cv, 0, 0, cv.width, h, 0, 0, cv.width, h); x.restore() }
  if (filter instanceof PorterDuffColorFilter) {
    const op = { SRC_IN: 'source-in', SRC_ATOP: 'source-atop', MULTIPLY: 'multiply', SRC_OVER: 'source-over' }[filter.mode]
    if (op) {
      x.globalCompositeOperation = op; x.fillStyle = css(filter.color); x.fillRect(0, 0, cv.width, cv.height)
      if (op === 'multiply') { x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0) }
    }
  }
  if (cache.size > 96) cache.clear()
  img = { canvas: cv, pattern: null }
  cache.set(key, img)
  return img
}
// a paint colour after its colour filter (no shader)
function filtered(color, filter) {
  if (!(filter instanceof PorterDuffColorFilter)) return color
  const fa = (filter.color >>> 24) / 255, a = (color >>> 24) / 255
  switch (filter.mode) {
    case PorterDuff.Mode.SRC_IN: return ((Math.round(a * fa * 255) << 24) | (filter.color & 0xFFFFFF)) >>> 0
    case PorterDuff.Mode.SRC_ATOP: case PorterDuff.Mode.SRC: return ((Math.round(a * 255) << 24) | (filter.color & 0xFFFFFF)) >>> 0
    default: return color
  }
}

// harden semi-transparent edge pixels (anti-aliasing off), like Android's non-AA paths on a small bitmap
function harden(bmp) {
  const x = bmp.canvas.getContext('2d')
  const img = x.getImageData(0, 0, bmp.width, bmp.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]
    if (a === 0 || a === 255) continue
    if (a < 128) { d[i + 3] = 0 } else {
      const k = 255 / a
      d[i] = Math.min(255, d[i] * k); d[i + 1] = Math.min(255, d[i + 1] * k); d[i + 2] = Math.min(255, d[i + 2] * k); d[i + 3] = 255
    }
  }
  x.putImageData(img, 0, 0)
}

// ---------- crisp raster (anti-aliasing off) ----------
// Android draws non-anti-aliased shapes by pixel centres: a pixel is in when its centre is inside. Canvas2D
// always smooths, so on bitmaps we let Chrome rasterize the shape on a scratch canvas, keep the pixels
// whose centre is in the path or stroke (text and clips: at least half covered), and blend the paint
// colour into the bitmap ourselves (clips are masks too).
let scratch = null
let covBuf = new Uint8Array(0)
function scratchCtx(w, h) {
  if (!scratch || scratch.canvas.width < w || scratch.canvas.height < h) {
    const W = Math.max(w, scratch ? scratch.canvas.width : 0), H = Math.max(h, scratch ? scratch.canvas.height : 0)
    const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H })
    scratch = cv.getContext('2d', { willReadFrequently: true })
  }
  const x = scratch
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'
  x.clearRect(0, 0, w, h)
  return x
}

// ---------- canvas ----------
export class Canvas {
  constructor(target) {
    if (target instanceof Bitmap) { this.bitmap = target; this.ctx = target.canvas.getContext('2d', { willReadFrequently: true }) }
    else { this.bitmap = null; this.ctx = target }
    this.clip = null // crisp clip mask (bitmaps only)
    this.clips = []
    this.depth = 1
    this.layers = [] // {depth, ctx, canvas, alpha}
  }
  get width() { return this.ctx.canvas.width }
  get height() { return this.ctx.canvas.height }
  save() { this.ctx.save(); this.clips.push(this.clip); return this.depth++ }
  restore() {
    if (this.depth <= 1) return
    const top = this.layers[this.layers.length - 1]
    this.depth--
    this.ctx.restore()
    this.clip = this.clips.pop() ?? null
    if (top && top.depth === this.depth) {
      this.layers.pop()
      const into = top.prev
      if (top.filter instanceof ColorMatrixColorFilter) colorMatrixLayer(top.canvas, top.filter.matrix, top.box)
      into.save(); into.setTransform(1, 0, 0, 1, 0, 0); into.globalAlpha = top.alpha
      into.drawImage(top.canvas, 0, 0)
      into.restore()
      this.ctx = into
    }
  }
  restoreToCount(n) { while (this.depth > n) this.restore() }
  getSaveCount() { return this.depth }
  saveLayerAlpha(l, t, r, b, alpha) {
    if (typeof l === 'object' && l !== null) { alpha = t }
    const n = this.save()
    const w = this.ctx.canvas.width, h = this.ctx.canvas.height
    const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
    const lctx = cv.getContext('2d', this.bitmap ? { willReadFrequently: true } : undefined)
    lctx.setTransform(this.ctx.getTransform())
    this.layers.push({ depth: n, prev: this.ctx, canvas: cv, alpha: clamp(alpha, 0, 255) / 255 })
    this.ctx = lctx
    lctx.save() // balanced by the restore() that closes the layer
    return n
  }
  // saveLayer(l, t, r, b, paint) or saveLayer(rect, paint): the paint's alpha, and its colour matrix
  // (applied to the layer when it's put back), within the bounds
  saveLayer(l, t, r, b, paint) {
    if (typeof l === 'object' && l !== null) { paint = t; t = l.top; r = l.right; b = l.bottom; l = l.left }
    const m = this.ctx.getTransform()
    const n = this.saveLayerAlpha(l, t, r, b, paint ? paint.alpha : 255)
    const top = this.layers[this.layers.length - 1]
    if (paint && paint.colorFilter instanceof ColorMatrixColorFilter) {
      top.filter = paint.colorFilter
      if (l !== undefined && r > l && b > t) {
        const xs = [], ys = []
        for (const [px, py] of [[l, t], [r, t], [r, b], [l, b]]) { xs.push(m.a * px + m.c * py + m.e); ys.push(m.b * px + m.d * py + m.f) }
        top.box = [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1]
      }
    }
    return n
  }
  translate(dx, dy) { this.ctx.translate(dx, dy) }
  scale(sx, sy, px, py) {
    if (px !== undefined) { this.ctx.translate(px, py); this.ctx.scale(sx, sy === undefined ? sx : sy); this.ctx.translate(-px, -py) }
    else this.ctx.scale(sx, sy === undefined ? sx : sy)
  }
  rotate(deg, px, py) {
    const r = deg * Math.PI / 180
    if (px !== undefined) { this.ctx.translate(px, py); this.ctx.rotate(r); this.ctx.translate(-px, -py) }
    else this.ctx.rotate(r)
  }
  skew(sx, sy) { this.ctx.transform(1, sy, sx, 1, 0, 0) }
  concat(m) { this.ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f) }
  clipPath(p) {
    const p2 = p.toPath2D()
    this.ctx.clip(p2, p.fillType)
    if (this.bitmap) this._clipMask((x) => x.fill(p2, p.fillType))
  }
  clipRect(l, t, r, b) {
    if (typeof l === 'object') { t = l.top; r = l.right; b = l.bottom; l = l.left }
    const p2 = new Path2D(); p2.rect(l, t, r - l, b - t)
    this.ctx.clip(p2)
    if (this.bitmap) this._clipMask((x) => x.fill(p2))
  }
  // everything except the path: the canvas (in local coordinates) plus the path, filled even-odd.
  // Exact for paths without overlapping contours (like the result of Path.op).
  clipOutPath(p) {
    const outside = this._outside((q) => {
      for (const c of p.cmds) {
        switch (c[0]) {
          case 'M': q.moveTo(c[1], c[2]); break
          case 'L': q.lineTo(c[1], c[2]); break
          case 'Q': q.quadraticCurveTo(c[1], c[2], c[3], c[4]); break
          case 'C': q.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); break
          case 'Z': q.closePath(); break
        }
      }
    })
    if (!outside) return
    this.ctx.clip(outside, 'evenodd')
    if (this.bitmap) this._clipMask((x) => x.fill(outside, 'evenodd'))
  }
  clipOutRect(l, t, r, b) {
    if (typeof l === 'object') { t = l.top; r = l.right; b = l.bottom; l = l.left }
    const outside = this._outside((q) => q.rect(l, t, r - l, b - t))
    if (!outside) return
    this.ctx.clip(outside, 'evenodd')
    if (this.bitmap) this._clipMask((x) => x.fill(outside, 'evenodd'))
  }
  // a Path2D of the whole canvas (mapped into local coordinates), then whatever add() puts in
  _outside(add) {
    const m = this.ctx.getTransform()
    let inv
    try { inv = m.inverse() } catch (e) { return null }
    if (!isFinite(inv.a) || !isFinite(inv.d) || !isFinite(inv.e) || !isFinite(inv.f)) return null
    const W = this.ctx.canvas.width, H = this.ctx.canvas.height, g = 2
    const corners = [[-g, -g], [W + g, -g], [W + g, H + g], [-g, H + g]].map(([x, y]) => [inv.a * x + inv.c * y + inv.e, inv.b * x + inv.d * y + inv.f])
    const q = new Path2D()
    corners.forEach(([x, y], i) => (i === 0 ? q.moveTo(x, y) : q.lineTo(x, y)))
    q.closePath()
    add(q)
    return q
  }
  _crisp(paint) { return this.bitmap !== null && paint != null && paint.isAntiAlias === false }
  // fill or stroke with a BitmapShader: a canvas pattern in the paint's local space, the paint alpha on top
  _shaded(paint, draw) {
    const sh = paint.shader
    const ctx = this.ctx
    const img = shaderImage(sh, paint.colorFilter)
    const rep = (m) => m === Shader.TileMode.REPEAT || m === Shader.TileMode.MIRROR
    const rx = rep(sh.tileX), ry = rep(sh.tileY)
    const pat = ctx.createPattern(img.canvas, rx && ry ? 'repeat' : rx ? 'repeat-x' : ry ? 'repeat-y' : 'no-repeat')
    const lm = sh.localMatrix
    if (lm && pat.setTransform) pat.setTransform(new DOMMatrix([lm.a, lm.b, lm.c, lm.d, lm.e, lm.f]))
    ctx.save()
    ctx.globalAlpha *= paint.alpha / 255
    ctx.imageSmoothingEnabled = !!paint.isFilterBitmap
    if (paint.isFilterBitmap) ctx.imageSmoothingQuality = 'low' // bilinear, like Skia's kLinear sampling
    draw(ctx, pat)
    ctx.restore()
  }
  // the pixels Skia fills with anti-aliasing off: those whose centre is inside. Chrome rasterizes what
  // draw() paints on a scratch canvas with our transform; edge pixels ask hit(x, px, py) about their
  // centre (isPointInPath / isPointInStroke), or without hit() keep pixels at least half covered.
  _coverage(draw, out, hit) {
    const w = this.ctx.canvas.width, h = this.ctx.canvas.height
    const x = scratchCtx(w, h)
    x.setTransform(this.ctx.getTransform())
    x.fillStyle = '#000'; x.strokeStyle = '#000'
    draw(x)
    const d = x.getImageData(0, 0, w, h).data
    let m = out
    if (!m) { if (covBuf.length < w * h) covBuf = new Uint8Array(w * h); m = covBuf }
    if (!hit) { for (let i = 0, j = 3, n = w * h; i < n; i++, j += 4) m[i] = d[j] >= 128 ? 1 : 0; return m }
    for (let i = 0, j = 3, n = w * h; i < n; i++, j += 4) {
      const a = d[j]
      m[i] = a === 0 ? 0 : a === 255 ? 1 : hit(x, (i % w) + 0.5, ((i / w) | 0) + 0.5) ? 1 : 0
    }
    return m
  }
  _clipMask(draw) {
    const w = this.ctx.canvas.width, h = this.ctx.canvas.height
    const m = this._coverage(draw, new Uint8Array(w * h))
    if (this.clip) for (let i = 0; i < m.length; i++) m[i] &= this.clip[i]
    this.clip = m
  }
  _blend(mask, color) {
    const ctx = this.ctx, w = ctx.canvas.width, h = ctx.canvas.height
    const img = ctx.getImageData(0, 0, w, h), d = img.data
    const sa = (color >>> 24) / 255, sr = (color >>> 16) & 255, sg = (color >>> 8) & 255, sb = color & 255
    if (sa <= 0) return
    const clip = this.clip
    let hit = false
    for (let i = 0, j = 0, n = w * h; i < n; i++, j += 4) {
      if (!mask[i] || (clip !== null && !clip[i])) continue
      hit = true
      if (sa >= 1) { d[j] = sr; d[j + 1] = sg; d[j + 2] = sb; d[j + 3] = 255; continue }
      const da = d[j + 3] / 255, k = da * (1 - sa), oa = sa + k
      d[j] = (sr * sa + d[j] * k) / oa; d[j + 1] = (sg * sa + d[j + 1] * k) / oa; d[j + 2] = (sb * sa + d[j + 2] * k) / oa
      d[j + 3] = oa * 255
    }
    if (hit) ctx.putImageData(img, 0, 0)
  }
  _lineProps(x, paint) {
    x.lineWidth = paint.strokeWidth > 0 ? paint.strokeWidth : this._hairline()
    x.lineCap = paint.strokeCap
    x.lineJoin = paint.strokeJoin
    x.miterLimit = paint.strokeMiter
    const pe = paint.pathEffect
    if (pe instanceof DashPathEffect) { x.setLineDash(pe.intervals); x.lineDashOffset = pe.phase } else if (x.getLineDash().length) { x.setLineDash([]); x.lineDashOffset = 0 }
  }
  _paint(paint, path2d, fillRule) {
    const ctx = this.ctx
    const st = paint.style
    if (paint.shader instanceof BitmapShader) { // (anti-aliased even on a crisp bitmap)
      if (st === Paint.Style.FILL || st === Paint.Style.FILL_AND_STROKE) this._shaded(paint, (x, pat) => { x.fillStyle = pat; x.fill(path2d, fillRule || 'nonzero') })
      if (st === Paint.Style.STROKE || st === Paint.Style.FILL_AND_STROKE) this._shaded(paint, (x, pat) => { x.strokeStyle = pat; this._lineProps(x, paint); x.stroke(path2d) })
      return
    }
    if (paint.colorFilter) { const p2 = new Paint(paint); p2.colorFilter = null; p2.color = filtered(paint.color, paint.colorFilter); paint = p2 }
    const crisp = this._crisp(paint)
    if (st === Paint.Style.FILL || st === Paint.Style.FILL_AND_STROKE) {
      if (crisp) this._blend(this._coverage((x) => x.fill(path2d, fillRule || 'nonzero'), null, (x, px, py) => x.isPointInPath(path2d, px, py, fillRule || 'nonzero')), paint.color)
      else {
        ctx.fillStyle = css(paint.color)
        ctx.fill(path2d, fillRule || 'nonzero')
      }
    }
    if (st === Paint.Style.STROKE || st === Paint.Style.FILL_AND_STROKE) this._stroke(paint, path2d)
  }
  _stroke(paint, path2d) {
    if (this._crisp(paint)) { this._blend(this._coverage((x) => { this._lineProps(x, paint); x.stroke(path2d) }, null, (x, px, py) => x.isPointInStroke(path2d, px, py)), paint.color); return }
    const ctx = this.ctx
    ctx.strokeStyle = css(paint.color)
    this._lineProps(ctx, paint)
    ctx.stroke(path2d)
  }
  _hairline() { const m = this.ctx.getTransform(); const s = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; return 1 / s }
  drawPath(p, paint) { if (!p.cmds.length) return; this._paint(paint, p.toPath2D(), p.fillType) }
  drawCircle(cx, cy, r, paint) {
    if (r <= 0) return
    const p = new Path2D(); p.arc(cx, cy, r, 0, Math.PI * 2); this._paint(paint, p)
  }
  drawOval(l, t, r, b, paint) {
    if (typeof l === 'object') { paint = t; t = l.top; r = l.right; b = l.bottom; l = l.left }
    const rx = (r - l) / 2, ry = (b - t) / 2
    if (rx <= 0 || ry <= 0) return
    const p = new Path2D(); p.ellipse(l + rx, t + ry, rx, ry, 0, 0, Math.PI * 2); this._paint(paint, p)
  }
  drawRect(l, t, r, b, paint) {
    if (typeof l === 'object') { paint = t; t = l.top; r = l.right; b = l.bottom; l = l.left }
    const p = new Path2D(); p.rect(l, t, r - l, b - t); this._paint(paint, p)
  }
  drawRoundRect(l, t, r, b, rx, ry, paint) {
    if (typeof l === 'object') { paint = b; ry = r; rx = t; t = l.top; r = l.right; b = l.bottom; l = l.left }
    const path = new Path(); path.addRoundRect(new RectF(l, t, r, b), rx, ry, Path.Direction.CW)
    this._paint(paint, path.toPath2D())
  }
  drawLine(x0, y0, x1, y1, paint) {
    const p = new Path2D(); p.moveTo(x0, y0); p.lineTo(x1, y1)
    this._stroke(paint, p)
  }
  drawLines(pts, paint) { for (let i = 0; i + 3 < pts.length; i += 4) this.drawLine(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], paint) }
  drawPoint(x, y, paint) {
    const w = paint.strokeWidth || 1; const p = new Path2D()
    if (paint.strokeCap === Paint.Cap.ROUND) p.arc(x, y, w / 2, 0, Math.PI * 2); else p.rect(x - w / 2, y - w / 2, w, w)
    if (this._crisp(paint)) this._blend(this._coverage((x) => x.fill(p)), paint.color)
    else { this.ctx.fillStyle = css(paint.color); this.ctx.fill(p) }
  }
  drawArc(l, t, r, b, start, sweep, useCenter, paint) {
    if (typeof l === 'object') { paint = start; useCenter = b; sweep = r; start = t; t = l.top; r = l.right; b = l.bottom; l = l.left }
    const path = new Path()
    if (useCenter) { path.moveTo((l + r) / 2, (t + b) / 2); path._arc(l, t, r, b, start, sweep, false); path.close() }
    else { path._arc(l, t, r, b, start, sweep, true); if (paint.style !== Paint.Style.STROKE) path.close() }
    this._paint(paint, path.toPath2D())
  }
  drawText(text, x, y, paint) {
    const ctx = this.ctx
    const s = String(text)
    ctx.font = paint.font()
    ctx.textAlign = paint.textAlign
    ctx.textBaseline = 'alphabetic'
    if (this._crisp(paint)) {
      const setup = (q) => { q.font = ctx.font; q.textAlign = ctx.textAlign; q.textBaseline = 'alphabetic' }
      if (paint.style !== Paint.Style.STROKE) this._blend(this._coverage((q) => { setup(q); q.fillText(s, x, y) }), paint.color)
      if (paint.style !== Paint.Style.FILL) this._blend(this._coverage((q) => { setup(q); q.setLineDash([]); q.lineWidth = paint.strokeWidth || 1; q.lineJoin = paint.strokeJoin; q.strokeText(s, x, y) }), paint.color)
      return
    }
    if (paint.style !== Paint.Style.STROKE) { ctx.fillStyle = css(paint.color); ctx.fillText(s, x, y) }
    if (paint.style !== Paint.Style.FILL) {
      ctx.strokeStyle = css(paint.color); ctx.lineWidth = paint.strokeWidth || 1; ctx.lineJoin = paint.strokeJoin; ctx.setLineDash([]); ctx.strokeText(s, x, y)
    }
  }
  drawBitmap(bmp, a, b, paint) {
    if (!bmp) return
    const ctx = this.ctx
    if (bmp.crisp) { harden(bmp); bmp.crisp = false }
    const img = bmp.canvas || bmp
    ctx.save()
    if (paint) {
      ctx.globalAlpha *= paint.alpha / 255
      ctx.imageSmoothingEnabled = !!paint.isFilterBitmap
      if (paint.isFilterBitmap) ctx.imageSmoothingQuality = 'high'
    }
    if (typeof a === 'number') ctx.drawImage(img, a, b)
    else {
      const src = a, dst = b
      if (src) ctx.drawImage(img, src.left, src.top, src.right - src.left, src.bottom - src.top, dst.left, dst.top, dst.right - dst.left, dst.bottom - dst.top)
      else ctx.drawImage(img, dst.left, dst.top, dst.right - dst.left, dst.bottom - dst.top)
    }
    ctx.restore()
  }
  drawColor(color, mode) {
    const ctx = this.ctx
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0)
    if (mode === PorterDuff.Mode.CLEAR || (mode === undefined && (color >>> 24) === 0 && false)) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    else { if (mode === PorterDuff.Mode.SRC) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.fillStyle = css(color); ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height) }
    ctx.restore()
  }
}
