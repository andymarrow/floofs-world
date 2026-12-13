// The web side of the Floofs: one clock, one pointer, shared preferences, and the little bits of the app's
// engine every scene needs (springs, blinking, gaze, balloons, speech bubbles, sparkles).
// Characters themselves are drawn by the app's own renderer, ported line by line in ../floofs/.

import { CharacterRenderer } from '../floofs/renderer.js'
import { Canvas, Paint, Path, RectF, clamp } from '../floofs/android.js'
import { PoseBuilder } from '../floofs/pose-builder.js'
import { Pet, Mode, Perch, Act, Surf } from '../floofs/pet.js'
import { ArtStyle, Prop, Hat, Eyes, Mouth, Colors, Species } from '../floofs/look.js'
import { Packs } from '../floofs/packs.js'
import { Outfits } from '../floofs/outfits.js'
import { PropPainter } from '../floofs/props.js'

export { Canvas, Pet, Mode, Perch, Act, Surf, ArtStyle, Prop, Hat, Eyes, Mouth, Species, Packs, Outfits, clamp, Colors }

export const renderer = new CharacterRenderer()
PropPainter.typeface = null

// ------------------------------------------------------------------ motion preference
const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)')
export const calm = () => reducedMQ.matches

// ------------------------------------------------------------------ one clock, one frame loop
export const clock = { time: 0, raw: 0, dt: 0 }
const tickers = []
export function onFrame(fn, order = 0) {
  tickers.push({ fn, order }); tickers.sort((a, b) => a.order - b.order)
  start()
  return () => { const i = tickers.findIndex((t) => t.fn === fn); if (i >= 0) tickers.splice(i, 1) }
}
let last = 0, running = false
function start() { if (!running) { running = true; requestAnimationFrame(frame) } }
function frame(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
  last = now
  clock.dt = dt; clock.raw += dt; clock.time = clock.raw % 3600
  budget.start = performance.now()
  for (const t of tickers.slice()) t.fn(dt, now)
  requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange', () => { last = 0 })

// a soft per-frame budget so a page full of characters never janks: busy scenes skip a frame, never the page
export const budget = {
  start: 0, ms: 9,
  left() { return this.ms - (performance.now() - this.start) },
}

// ------------------------------------------------------------------ the pointer, wherever it is
export const pointer = { x: -1e5, y: -1e5, seen: false, touch: false, down: false }
addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = true; pointer.touch = e.pointerType === 'touch' }, { passive: true })
addEventListener('pointerdown', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = true; pointer.down = true; pointer.touch = e.pointerType === 'touch' }, { passive: true, capture: true })
addEventListener('pointerup', () => { pointer.down = false; if (pointer.touch) pointer.seen = false }, { passive: true })
document.documentElement.addEventListener('pointerleave', () => { pointer.seen = false })

// ------------------------------------------------------------------ preferences (shared by every scene)
const store = {
  get(k, d) { try { const v = localStorage.getItem('floofs.' + k); return v == null ? d : JSON.parse(v) } catch { return d } },
  set(k, v) { try { localStorage.setItem('floofs.' + k, JSON.stringify(v)) } catch {} },
}
export const prefs = {
  pack: store.get('pack', 'midnight'),
  style: store.get('style', null),      // ArtStyle name or null = each squad's own
  look: store.get('look', 'sweet'),
  flung: store.get('flung', 0),
}
const prefListeners = new Set()
export function onPrefs(fn) { prefListeners.add(fn); return () => prefListeners.delete(fn) }
export function setPref(k, v) {
  if (prefs[k] === v) return
  prefs[k] = v; store.set(k, v)
  for (const fn of prefListeners) fn(k, v)
}

// ------------------------------------------------------------------ looks: the app's wardrobe, seasons included
export const season = Outfits.seasonOn(new Date())
const noPicks = new Map()
export function dressed(member) { return Outfits.dress(member.look, Outfits.pick(member, noPicks, season)) }

/** The look a pet should be drawn with right now (its outfit, any hat it's trying on, the chosen art style). */
export function lookFor(p) {
  const style = p.styleLock ? null : prefs.style
  const key = (style || '') + '|' + (p.tryHat ? p.tryHat.name : '') + '|' + (p.outfit ? p.outfit.id : '') + '|' + p.member.id
  if (p._lk !== key) {
    let l = p.outfit ? Outfits.dress(p.member.look, p.outfit) : (p.plain ? p.member.look : dressed(p.member))
    if (p.tryHat) l = l.copy({ hat: p.tryHat, hatColor: p.tryHatColor ?? l.hatColor })
    if (style && l.style.name !== style) l = l.copy({ style: ArtStyle.valueOf(style) })
    p.look = l; p._lk = key
    p.flyCape = Outfits.hasCape(l)
  }
  return p.look
}

// ------------------------------------------------------------------ engine stand-in for the app's pose code
export function makeEngine(flags = {}) {
  const e = Object.assign({ headphones: false, night: false, airplane: false, charging: false, battery: 76, world: { dp: 2, cutout: null }, renderer }, flags)
  Object.defineProperty(e, 'time', { get: () => clock.time })
  e.poser = new PoseBuilder(e)
  return e
}

export function makePet(member, index, size = 90) {
  const p = new Pet(member, index)
  p.mode = Mode.PERCH; p.perch = Perch.SIT; p.stance = Perch.SIT
  p.vis = 1; p.appear = 1
  p.size = p.targetSize = p.homeSize = size
  p.homeSurf = Surf.FLOOR; p.homeValid = true
  p.blinkIn = 0.6 + Math.random() * 3
  p.look = lookFor(p)
  return p
}

export const bodyH = (p, s = p.size) => renderer.bodyHeight(p.look.species) * s
export const halfW = (p, s = p.size) => renderer.bodyWidth(p.look.species) * s * 0.5
export const hangLen = (p, s = p.size) => renderer.hangLength(p.look) * s

/**
 * The life layer (the app's `puppet()`): act timers, squash spring, blinking, eyes that wander or follow
 * the pointer, and the smoothed velocity capes trail against. `gaze` is a point in the pet's coordinates.
 */
export function life(p, dt, gaze) {
  p.modeT += dt; p.actT += dt
  if (p.actDur > 0 && p.actT >= p.actDur) {
    const then = p.then; p.then = null
    p.setAct(Act.IDLE, 0)
    if (then) then(p)
  }
  const k = 180, damp = 11
  p.squashV += (-k * p.squash - damp * p.squashV) * dt
  p.squash = clamp(p.squash + p.squashV * dt, -0.7, 0.7)
  p.squashV = clamp(p.squashV, -12, 12)
  p.blinkIn -= dt
  if (p.blinkIn <= 0) { p.blink = 1; p.blinkIn = 2 + Math.random() * 3.5 }
  p.blink = Math.max(0, p.blink - dt * 7)
  let followed = false
  if (gaze && p.act !== Act.SLEEP) {
    const hx = p.x, hy = p.y - bodyH(p) * 0.6
    const dx = gaze.x - hx, dy = gaze.y - hy
    const d = Math.hypot(dx, dy)
    if (d < (gaze.reach ?? 700)) {
      p.lookTX = clamp(dx / (p.size * 2.2), -1, 1)
      p.lookTY = clamp(dy / (p.size * 2.2), -0.8, 0.9)
      followed = true
      p.near = d < p.size * 1.4
    } else p.near = false
  }
  if (!followed && Math.random() < dt * 0.4) { p.lookTX = Math.random() * 2 - 1; p.lookTY = Math.random() * 1.4 - 0.7 }
  const lk = Math.min(1, dt * (followed ? 9 : 6))
  p.lookX += (p.lookTX - p.lookX) * lk
  p.lookY += (p.lookTY - p.lookY) * lk
  if (!Number.isNaN(p.lastX) && dt > 0) {
    const kv = Math.min(1, dt * 10)
    p.velX += ((p.x - p.lastX) / dt - p.velX) * kv
    p.velY += ((p.y - p.lastY) / dt - p.velY) * kv
  }
  p.lastX = p.x; p.lastY = p.y
}

export function pose(p, engine) {
  lookFor(p)
  engine.poser.buildPose(p)
  p.pose.dirt = p.dirt; p.pose.chub = p.chub
}

// ------------------------------------------------------------------ drawing (the app's drawPet, balloon and bubble)
const shadow = new Paint(Paint.ANTI_ALIAS_FLAG); shadow.color = 0xFF000000
const tmp = new RectF()
export function drawPet(c, p, engine, opt = {}) {
  if (p.vis <= 0.01 || p.mode === Mode.HIDDEN) return
  const s = engine.poser.drawSize(p)
  if (s < 1) return
  if (opt.shadow !== false && (p.mode === Mode.PERCH || p.mode === Mode.WALK) && p.stance === Perch.SIT && p.getUp <= 0) {
    const sw = halfW(p) * 0.8 * (0.9 + 0.1 * p.vis)
    tmp.set(p.x - sw, p.y - sw * 0.14, p.x + sw, p.y + sw * 0.14)
    shadow.alpha = ktAlpha(0x22 * p.vis * (opt.shadowK ?? 1))
    c.drawOval(tmp, shadow)
  }
  if (p.balloon > 0.02 && !p.flyCape) drawBalloon(c, p, engine)
  p.pose.alpha = p.vis
  renderer.draw(c, p.look, p.pose, p.x, engine.poser.drawY(p), s, clock.time)
}
const ktAlpha = (v) => Math.max(0, Math.min(255, v | 0))

const bFill = new Paint(Paint.ANTI_ALIAS_FLAG)
const bLine = new Paint(Paint.ANTI_ALIAS_FLAG); bLine.style = Paint.Style.STROKE; bLine.strokeCap = Paint.Cap.ROUND
const bPath = new Path()
export function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1, x = t - 1; return 1 + c3 * x * x * x + c1 * x * x }
export function balloonColor(p) { return [0xFFFF6B8B, 0xFF7FB2FF, 0xFFFFC93C, 0xFF7ED37F][p.index % 4] }
export function balloonAt(p, engine) {
  const s = engine.poser.drawSize(p)
  return [p.x + p.facing * 0.45 * s + Math.sin(clock.time * 1.7 + p.index) * 0.08 * s, p.y - (bodyH(p, s) / s + 0.95) * s]
}
function drawBalloon(c, p, engine) {
  const s = engine.poser.drawSize(p)
  const b = balloonAt(p, engine)
  const k = easeOutBack(clamp(p.balloon, 0, 1))
  const rx = 0.3 * s * k, ry = 0.36 * s * k
  const hx = p.x + p.facing * 0.42 * s
  const hy = p.y - (renderer.shoulderHeight(p.look) + 0.27) * s
  const bx = p.balloon < 1 ? hx + p.facing * 0.1 * s : b[0]
  const by = p.balloon < 1 ? hy - (0.15 * s + ry) : b[1]
  bLine.color = 0xFF6B5A7A; bLine.strokeWidth = Math.max(1, 0.025 * s)
  bPath.reset(); bPath.moveTo(hx, hy)
  bPath.quadTo((hx + bx) / 2 + Math.sin(clock.time * 3) * 0.06 * s, (hy + by + ry) / 2, bx, by + ry)
  c.drawPath(bPath, bLine)
  const col = balloonColor(p)
  bFill.color = col
  tmp.set(bx - rx, by - ry, bx + rx, by + ry)
  c.drawOval(tmp, bFill)
  bPath.reset()
  bPath.moveTo(bx, by + ry * 0.92); bPath.lineTo(bx - 0.05 * s * k, by + ry + 0.07 * s * k); bPath.lineTo(bx + 0.05 * s * k, by + ry + 0.07 * s * k); bPath.close()
  c.drawPath(bPath, bFill)
  bLine.color = Colors.darken(col, 0.35); bLine.strokeWidth = Math.max(1, 0.035 * s)
  c.drawOval(tmp, bLine)
  bFill.color = 0x88FFFFFF
  tmp.set(bx - rx * 0.55, by - ry * 0.7, bx - rx * 0.15, by - ry * 0.15)
  c.drawOval(tmp, bFill)
}

// a speech bubble holding a prop or a word (the app's Fx.drawBubble)
const qFill = new Paint(Paint.ANTI_ALIAS_FLAG)
const qStroke = new Paint(Paint.ANTI_ALIAS_FLAG); qStroke.style = Paint.Style.STROKE; qStroke.strokeJoin = Paint.Join.ROUND
const qText = new Paint(Paint.ANTI_ALIAS_FLAG); qText.textAlign = Paint.Align.CENTER
const qRect = new RectF(), qPath = new Path()
export function drawBubble(c, b, x, y, s) {
  const pop = Math.min(1, b.life / 0.22)
  const out = b.max - b.life < 0.25 ? Math.max(0, (b.max - b.life) / 0.25) : 1
  const k = easeOutBack(pop) * out
  if (k <= 0.01) return
  const w = (b.text != null && b.prop === Prop.NONE) ? s * (0.5 + 0.18 * b.text.length) : s * 1.1
  const h = s
  c.save()
  c.translate(x, y - h * 0.5 + Math.sin(clock.time * 3) * s * 0.03)
  c.scale(k, k, 0, h * 0.5)
  qRect.set(-w / 2, -h / 2, w / 2, h / 2)
  qPath.reset(); qPath.moveTo(-s * 0.12, h / 2 - 1); qPath.lineTo(0, h / 2 + s * 0.18); qPath.lineTo(s * 0.12, h / 2 - 1); qPath.close()
  qFill.color = 0x26000000
  c.save(); c.translate(s * 0.03, s * 0.05); c.drawRoundRect(qRect, h * 0.42, h * 0.42, qFill); c.restore()
  qFill.color = 0xFFFFFFFF
  c.drawRoundRect(qRect, h * 0.42, h * 0.42, qFill)
  c.drawPath(qPath, qFill)
  qStroke.color = 0xFF2B2235; qStroke.strokeWidth = s * 0.055
  c.drawRoundRect(qRect, h * 0.42, h * 0.42, qStroke)
  if (b.prop !== Prop.NONE) PropPainter.draw(c, b.prop, 0, 0, s * 0.7, b.tint || 0, null, b.text, clock.time, 1, 0xFF2B2235, s * 0.04, true, 1)
  else if (b.text != null) { qText.textSize = s * 0.42; qText.color = 0xFF2B2235; c.drawText(b.text, 0, s * 0.15, qText) }
  c.restore()
}

/** Draw one prop on its own (icons on buttons, the snack you drag). */
export function drawProp(c, prop, cx, cy, s, tint = 0, text = null) {
  PropPainter.draw(c, prop, cx, cy, s, tint, null, text, clock.time, 1, 0xFF2B2235, s * 0.06, true, 1)
}

// ------------------------------------------------------------------ little effects (hearts, z's, sparkles, dust)
const heart = new Path2D('M0 0.4C-0.7 -0.05 -0.3 -0.52 0 -0.18C0.3 -0.52 0.7 -0.05 0 0.4Z')
export class Fx {
  constructor() { this.list = [] }
  get busy() { return this.list.length > 0 }
  spawn(type, x, y, o = {}) {
    if (this.list.length > 160) this.list.shift()
    this.list.push(Object.assign({ type, x, y, vx: 0, vy: 0, t: 0, life: 1, s: 12, rot: 0, vr: 0, color: '#F2467D', g: 0 }, o))
  }
  burst(type, x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = (o.angle ?? -Math.PI / 2) + (Math.random() - 0.5) * (o.spread ?? Math.PI * 2)
      const sp = (o.speed ?? 160) * (0.5 + Math.random() * 0.7)
      this.spawn(type, x, y, Object.assign({}, o, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, s: (o.s ?? 10) * (0.7 + Math.random() * 0.6), life: (o.life ?? 0.9) * (0.8 + Math.random() * 0.4), color: Array.isArray(o.color) ? o.color[i % o.color.length] : (o.color ?? '#F2467D') }))
    }
  }
  step(dt) {
    for (const f of this.list) {
      f.t += dt; f.vy += f.g * dt
      f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt
      if (f.type === 'z' || f.type === 'note') { f.x += Math.sin(f.t * 3 + f.s) * 12 * dt }
      if (f.drag) { f.vx *= 1 - f.drag * dt; f.vy *= 1 - f.drag * dt }
    }
    this.list = this.list.filter((f) => f.t < f.life)
  }
  draw(ctx) {
    for (const f of this.list) {
      const u = f.t / f.life
      const a = u < 0.15 ? u / 0.15 : 1 - Math.max(0, (u - 0.6) / 0.4)
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.translate(f.x, f.y)
      switch (f.type) {
        case 'heart': ctx.rotate(Math.sin(f.t * 5) * 0.25); ctx.scale(f.s * 1.6, f.s * 1.6); ctx.fillStyle = f.color; ctx.fill(heart); break
        case 'z': ctx.rotate(-0.2); ctx.fillStyle = f.color; ctx.font = `600 ${f.s * (0.8 + u * 0.6)}px Fredoka, Nunito, sans-serif`; ctx.fillText('z', 0, 0); break
        case 'note': ctx.fillStyle = f.color; ctx.font = `700 ${f.s}px Nunito, sans-serif`; ctx.fillText('♪', 0, 0); break
        case 'star': {
          ctx.rotate(f.rot); ctx.fillStyle = f.color; ctx.beginPath()
          for (let i = 0; i < 10; i++) { const r = i % 2 ? f.s * 0.42 : f.s; const an = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r) }
          ctx.closePath(); ctx.fill(); break
        }
        case 'spark': {
          ctx.rotate(f.rot); ctx.fillStyle = f.color; const r = f.s * (1 - u * 0.5)
          ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.quadraticCurveTo(0, 0, 0, r); ctx.quadraticCurveTo(0, 0, -r, 0); ctx.quadraticCurveTo(0, 0, 0, -r); ctx.fill(); break
        }
        case 'dust': ctx.fillStyle = f.color; ctx.globalAlpha *= 0.55; ctx.beginPath(); ctx.arc(0, 0, f.s * (0.6 + u * 0.9), 0, Math.PI * 2); ctx.fill(); break
        case 'bubble': {
          const r = f.s * (0.7 + u * 0.5)
          ctx.strokeStyle = 'rgba(80,120,200,.55)'; ctx.lineWidth = Math.max(1, r * 0.12); ctx.fillStyle = 'rgba(190,225,255,.35)'
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
          ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.22, 0, Math.PI * 2); ctx.fill(); break
        }
        case 'crumb': ctx.rotate(f.rot); ctx.fillStyle = f.color; ctx.fillRect(-f.s / 2, -f.s / 2, f.s, f.s * 0.8); break
        case 'confetti': ctx.rotate(f.rot); ctx.scale(1, Math.cos(f.t * 9 + f.s)); ctx.fillStyle = f.color; ctx.fillRect(-f.s / 2, -f.s / 4, f.s, f.s / 2); break
        case 'ring': ctx.strokeStyle = f.color; ctx.lineWidth = 3 * (1 - u); ctx.beginPath(); ctx.arc(0, 0, f.s * (0.3 + u * 1.4), 0, Math.PI * 2); ctx.stroke(); break
        case 'sweat': ctx.fillStyle = '#7FC8FF'; ctx.beginPath(); ctx.moveTo(0, -f.s); ctx.quadraticCurveTo(f.s * 0.8, 0, 0, f.s * 0.6); ctx.quadraticCurveTo(-f.s * 0.8, 0, 0, -f.s); ctx.fill(); break
      }
      ctx.restore()
    }
  }
}

// ------------------------------------------------------------------ canvas helpers
/** Keep a canvas the size of its box at the screen's sharpness. Returns true when it changed. */
export function fitCanvas(cv, w, h, maxDpr = 2) {
  const dpr = Math.min(maxDpr, window.devicePixelRatio || 1)
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr))
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv._dpr = dpr; return true }
  cv._dpr = dpr
  return false
}

export function inView(el, cb, margin = '120px') {
  const io = new IntersectionObserver((es) => { for (const e of es) cb(e.isIntersecting) }, { rootMargin: margin })
  io.observe(el)
  return io
}

export const memberById = (id) => { for (const p of Packs.all) for (const m of p.members) if (m.id === id) return m; return null }
export const packById = (id) => Packs.byId(id) || Packs.all[0]
export const hex = (argb) => '#' + ((argb >>> 0) & 0xFFFFFF).toString(16).padStart(6, '0')
export const rand = (a, b) => a + Math.random() * (b - a)
export const pick = (arr) => arr[(Math.random() * arr.length) | 0]
