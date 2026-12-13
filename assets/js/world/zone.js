// A zone is a playground on the page: one canvas laid over a part of the page, the page's own elements as
// ledges to stand on and bars to hang from, and Floofs living there. Grab one, fling it: it tumbles,
// bounces off the words, lands dizzy, then walks, hops or floats home on a balloon, like on the phone.

import {
  Canvas, Mode, Perch, Act, Prop, clamp, clock, calm, pointer, budget, prefs, setPref,
  life, pose, drawPet, drawBubble, balloonAt, balloonColor, hex, Fx, fitCanvas, inView, onFrame,
  makeEngine, bodyH, halfW, hangLen, rand, pick,
} from './core.js'

const G = 2600          // gravity, px/s²
const zones = []
let grab = null         // { zone, pet, id, sx, sy, t, moved, vx, vy, lx, ly, lt }

export class Zone {
  constructor(host, opts = {}) {
    this.host = host
    this.o = Object.assign({ fixed: false, inset: [0, 0, 0, 0], floor: true, floorInset: 0, walls: true, interactive: true, gaze: true, priority: 0, maxDpr: 2 }, opts)
    this.engine = this.o.engine || makeEngine()
    const cv = this.cv = document.createElement('canvas')
    cv.className = 'zone-cv' + (this.o.fixed ? ' is-fixed' : '')
    cv.setAttribute('aria-hidden', 'true')
    const [t, r, b, l] = this.o.inset
    if (this.o.fixed) document.body.appendChild(cv)
    else { Object.assign(cv.style, { top: -t + 'px', left: -l + 'px', width: `calc(100% + ${l + r}px)`, height: `calc(100% + ${t + b}px)` }); host.appendChild(cv) }
    this.ctx = cv.getContext('2d')
    this.c = new Canvas(this.ctx)
    this.pets = []
    this.fx = new Fx()
    this.ledges = []
    this.floorL = { el: null, l: 0, r: 0, top: 0, bottom: 0, floor: true, y: 0, v: 0, solid: true }
    this.visible = !!this.o.fixed
    this.ox = 0; this.oy = 0; this.w = 0; this.h = 0
    this.hover = null
    this.onPoke = null; this.onLand = null; this.onFling = null
    if (!this.o.fixed) inView(cv, (v) => { this.visible = v }, '240px')
    if (this.o.interactive) zones.push(this)
    this.stop = onFrame((dt) => this.frame(dt), this.o.priority)
  }

  // ------------------------------------------------------------ ledges: page elements Floofs can use
  ledge(el, o = {}) {
    const L = Object.assign({ el, inset: 4, dip: false, solid: true, y: 0, v: 0, l: 0, r: 0, top: 0, bottom: 0, dy: 0, hidden: false }, o)
    this.ledges.push(L)
    return L
  }
  measure() {
    const r = this.cv.getBoundingClientRect()
    this.ox = r.left; this.oy = r.top; this.w = r.width; this.h = r.height
    for (const L of this.ledges) {
      const q = L.el.getBoundingClientRect()
      L.hidden = q.width === 0 && q.height === 0
      L.l = q.left - this.ox + L.inset; L.r = q.right - this.ox - L.inset
      L.top = q.top - this.oy + (L.topInset || 0); L.bottom = q.bottom - this.oy - (L.bottomInset || 0)
    }
    const F = this.floorL
    F.l = 0; F.r = this.w; F.top = this.h - this.o.floorInset; F.bottom = this.h
  }
  /** Springy words: a ledge that dips when someone lands on it. */
  stepLedges(dt) {
    for (const L of this.ledges) {
      if (!L.dip) continue
      let load = 0
      for (const p of this.pets) if ((p.mode === Mode.PERCH || p.mode === Mode.WALK) && p.stance === Perch.SIT && (p.on === L || (p.atHome && p.home && p.home.ledge === L))) load += 2.5
      const k = 260, c = 14
      L.v += ((load - L.y) * k - c * L.v) * dt
      L.y += L.v * dt
      const y = Math.abs(L.y) < 0.05 && Math.abs(L.v) < 0.05 ? 0 : L.y
      if (L._shown !== y) { L._shown = y; L.el.style.translate = y ? `0 ${y.toFixed(2)}px` : '' }
    }
  }

  // ------------------------------------------------------------ pets
  add(p, home) {
    p.zone = this
    p.home = home || null
    p.atHome = !!home
    p.on = home ? home.ledge : null
    p.pokes = []; p.sinceTouch = 0
    p.lastX = NaN
    this.pets.push(p)
    if (home) { this.measure(); this.snapHome(p) }
    return p
  }
  remove(p) { const i = this.pets.indexOf(p); if (i >= 0) this.pets.splice(i, 1); if (grab && grab.pet === p) grab = null }

  anchor(p) {
    const h = p.home
    if (!h) return null
    const L = h.ledge
    if (L && L.hidden) return null
    if (h.kind === 'point') return { x: h.x, y: h.y }
    const l = L ? L.l : 0, r = L ? L.r : this.w
    const x = l + (r - l) * h.ux + (h.dx || 0)
    if (h.kind === 'hang') { const gy = (L ? L.bottom : 0) + (h.dy || 0); return { x, y: gy + hangLen(p), gy } }
    if (h.kind === 'cling') return { x: h.side > 0 ? this.w : 0, y: (L ? L.top : 0) + (h.dy || 0) }
    return { x, y: (L ? L.top : this.h) + (h.dy || 0) }
  }
  snapHome(p) {
    const a = this.anchor(p)
    if (!a) return
    p.x = a.x; p.y = a.y; p.mode = Mode.PERCH; p.atHome = true; p.on = p.home.ledge
    p.stance = p.perch = kindPerch(p.home.kind)
    if (p.home.kind === 'cling') p.clingSide = p.home.side
    if (p.home.kind === 'hang') this.holdBar(p, a.x, a.gy); else freePaws(p)
    p.lastX = NaN
  }
  holdBar(p, cx, gy) {
    const gh = p.gripHalf * p.size
    placePaw(p, p.pawL, cx - gh, gy); placePaw(p, p.pawR, cx + gh, gy)
  }

  // ------------------------------------------------------------ frame
  frame(dt) {
    const busy = this.fx.busy || (grab && grab.zone === this) || this.pets.some((p) => p.mode !== Mode.PERCH || p.balloon > 0)
    if (!this.visible && !busy) return
    this.measure()
    const g = this.o.gaze && pointer.seen ? { x: pointer.x - this.ox, y: pointer.y - this.oy, reach: this.o.gazeReach ?? 900 } : null
    for (const p of this.pets.slice()) {
      if (!p.puppet) this.sim(p, dt)
      if (p.fadeIn && p.vis < 1) { p.vis = Math.min(1, p.vis + dt * 2.5); if (p.vis >= 1) p.fadeIn = false }
      if (p.mode !== Mode.HIDDEN) { life(p, dt, p.noGaze ? null : g); this.actFx(p, dt) }
      if (p.bubble) { p.bubble.life += dt; if (p.bubble.life >= p.bubble.max) p.bubble = null }
    }
    this.stepLedges(dt)
    this.fx.step(dt)
    if (this.tick) this.tick(dt)
    // hover cursor
    if (this.o.interactive && pointer.seen && !pointer.touch && !grab) {
      const hp = this.hit(pointer.x - this.ox, pointer.y - this.oy)
      if (hp !== this.hover) { this.hover = hp; setHoverCursor(this, !!hp) }
    }
    if (!this.visible) return
    if (this.o.priority < 5 && budget.left() < 0 && this.skipped < 2) { this.skipped = (this.skipped || 0) + 1; return }
    this.skipped = 0
    this.draw()
  }

  draw() {
    const cv = this.cv
    fitCanvas(cv, this.w, this.h, this.o.maxDpr)
    const ctx = this.ctx, d = cv._dpr
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, cv.width, cv.height)
    ctx.setTransform(d, 0, 0, d, 0, 0)
    if (this.under) this.under(ctx)
    const list = this.pets.slice().sort((a, b) => (a.z || 0) - (b.z || 0) || (a.mode === Mode.DRAG) - (b.mode === Mode.DRAG))
    for (const p of list) {
      if (p.mode === Mode.HIDDEN || p.vis <= 0.01) continue
      if (p.x < -300 || p.x > this.w + 300 || p.y < -400 || p.y > this.h + 400) continue
      pose(p, this.engine)
      drawPet(this.c, p, this.engine, { shadowK: this.o.shadowK })
    }
    for (const p of list) if (p.bubble) this.drawBubbleOf(p)
    this.fx.draw(ctx)
    if (this.over) this.over(ctx)
  }

  drawBubbleOf(p) {
    const s = Math.max(30, p.size * 0.62)
    const side = p.x > this.w * 0.7 ? -1 : 1
    const bx = clamp(p.headX() + p.size * 0.55 * side, s, this.w - s)
    let by = p.headY() - s * 0.35
    if (p.stance === Perch.HANG && p.mode === Mode.PERCH) by = p.y + s * 1.2
    drawBubble(this.c, p.bubble, bx, by, s)
  }

  /** Little effects that go with what they're doing. */
  actFx(p, dt) {
    if (calm()) return
    p.fxTimer -= dt
    if (p.fxTimer > 0) return
    const hx = p.headX(), hy = p.headY()
    switch (p.act) {
      case Act.SLEEP: p.fxTimer = 1.1; this.fx.spawn('z', hx + p.size * 0.3, hy, { vy: -26, vx: 8, life: 2.2, s: p.size * 0.26, color: '#6B5A9E' }); break
      case Act.LOVE: p.fxTimer = 0.35; this.fx.spawn('heart', hx + rand(-0.4, 0.4) * p.size, hy, { vy: -70, life: 1.3, s: p.size * 0.12, color: pick(['#F2467D', '#FF8FB1', '#FF5C8A']) }); break
      case Act.CELEBRATE: p.fxTimer = 0.25; this.fx.burst('confetti', hx, hy - p.size * 0.2, 3, { speed: 240, g: 700, s: p.size * 0.08, life: 1.2, color: ['#FFD24D', '#F2467D', '#7ED3A8', '#8EC5FF', '#B9A4FF'] }); break
      case Act.DANCE: p.fxTimer = 0.5; this.fx.spawn('note', hx + rand(-0.5, 0.5) * p.size, hy, { vy: -50, life: 1.4, s: p.size * 0.28, color: pick(['#F2467D', '#6B5A9E', '#2BA3A3']) }); break
      case Act.CHARGE: p.fxTimer = 0.18; this.fx.spawn('spark', hx + rand(-0.6, 0.6) * p.size, hy + rand(0, 0.6) * p.size, { vy: -30, life: 0.7, s: p.size * 0.1, color: '#FFD24D' }); break
      case Act.EAT: p.fxTimer = 0.22; this.fx.burst('crumb', hx, p.y - bodyH(p) * 0.45, 2, { speed: 120, g: 900, s: p.size * 0.04, life: 0.8, color: ['#C68A4E', '#E9B872'] }); break
      case Act.BATH: p.fxTimer = 0.12; this.fx.spawn('bubble', hx + rand(-0.6, 0.6) * p.size, p.y - rand(0.1, 0.9) * bodyH(p), { vy: -40, vx: rand(-20, 20), life: 1.4, s: p.size * rand(0.05, 0.11) }); break
      case Act.TIRED: case Act.EXHAUSTED: p.fxTimer = 1.4; this.fx.spawn('sweat', hx + p.size * 0.35, hy + p.size * 0.15, { vy: 40, g: 200, life: 0.9, s: p.size * 0.06 }); break
      case Act.GIGGLE: p.fxTimer = 0.5; this.fx.spawn('spark', hx + rand(-0.5, 0.5) * p.size, hy, { vy: -40, life: 0.6, s: p.size * 0.08, color: '#FFD24D' }); break
      default: p.fxTimer = 0.4
    }
  }

  // ------------------------------------------------------------ behaviour
  sim(p, dt) {
    switch (p.mode) {
      case Mode.PERCH: return this.stepPerch(p, dt)
      case Mode.DRAG: return this.stepDrag(p, dt)
      case Mode.FALL: return this.stepFall(p, dt)
      case Mode.WALK: return this.stepWalk(p, dt)
      case Mode.JUMP: return this.stepJump(p, dt)
      case Mode.FLOAT: return this.stepFloat(p, dt)
    }
  }

  stepPerch(p, dt) {
    if (p.getUp > 0) p.getUp = Math.max(0, p.getUp - dt / 0.8)
    if (p.atHome) {
      const a = this.anchor(p)
      if (!a) return
      p.x = a.x; p.y = a.y
      if (p.home.kind === 'hang') {
        p.stance = Perch.HANG
        const L = Math.max(hangLen(p), 8)
        const k = 22 * Math.sqrt(56 / L)
        const drive = calm() ? 0 : 0.35 * Math.sin(clock.time * 1.3 + p.index)
        p.swingV += (-k * Math.sin(p.swing) - 1.3 * p.swingV + drive) * dt
        p.swing += p.swingV * dt
        this.holdBar(p, a.x, a.gy)
        stepPaws(p, dt)
      } else {
        p.stance = kindPerch(p.home.kind)
        p.swing += -p.swing * Math.min(1, dt * 6)
      }
      if (p.near && p.act === Act.IDLE && !p.waved && !pointer.down && p.sinceTouch > 1.5) { p.waved = true; p.setAct(Act.WAVE, 1.3) }
      if (!p.near) p.waved = false
      p.sinceTouch += dt
      return
    }
    // resting where a fall left it, then heading home
    const L = p.on || this.floorL
    p.y = L.top; p.x = clamp(p.x, L.l, L.r)
    p.stance = Perch.SIT
    p.restT -= dt
    if (p.restT <= 0 && p.getUp <= 0 && p.act !== Act.WAVE) this.goHome(p)
  }

  grabStart(p, lx, ly) {
    p.grabDX = p.x - lx; p.grabOff = p.y - ly
    p.mode = Mode.DRAG; p.modeT = 0; p.atHome = false; p.on = null; p.dropHome = false
    p.balloon = 0; p.getUp = 0; p.spin = 0
    freePaws(p)
    p.swing = 0; p.swingV = 0
    p.setAct(Act.IDLE, 0); p.joy = clamp(p.joy + 8, 0, 100)
    p.kick(-0.5)
    p.sinceTouch = 0
  }
  stepDrag(p, dt) {
    if (!grab || grab.pet !== p) return
    const lx = pointer.x - this.ox, ly = pointer.y - this.oy
    const nx = lx + p.grabDX, ny = ly + p.grabOff
    const vx = (nx - p.x) / Math.max(dt, 1e-3)
    const ax = clamp((vx - (p.dragVx || 0)) / Math.max(dt, 1e-3), -40000, 40000)
    p.dragVx = vx
    p.x = nx; p.y = ny
    // dangling from the finger: a pendulum whose pivot is being pushed around
    const L = Math.max(bodyH(p), 20)
    p.swingV += (-(G / L) * Math.sin(p.swing) - (ax / L) * Math.cos(p.swing) * 0.35 - 4 * p.swingV) * dt
    p.swingV = clamp(p.swingV, -30, 30)
    p.swing = clamp(p.swing + p.swingV * dt, -1.3, 1.3)
    if (Math.abs(vx) > 40) p.facing = vx > 0 ? 1 : -1
  }
  fling(p, vx, vy) {
    p.mode = Mode.FALL; p.modeT = 0
    p.stance = Perch.SIT; p.atHome = false; p.on = null; p.balloon = 0
    freePaws(p)
    p.vx = clamp(vx, -3200, 3200); p.vy = clamp(vy, -3200, 2400)
    p.ang = -p.swing; p.angV = clamp(p.vx * 0.008, -14, 14) + rand(-2, 2)
    p.bounces = 0; p.fallFrom = p.y
    p.swing = 0; p.swingV = 0
    const sp = Math.hypot(vx, vy)
    if (sp > 700) { setPref('flung', prefs.flung + 1); if (this.onFling) this.onFling(p, sp) }
  }
  stepFall(p, dt) {
    const hw = halfW(p) * 0.9
    const py = p.y
    p.vy += G * dt
    p.vx *= 1 - 0.25 * dt
    p.x += p.vx * dt; p.y += p.vy * dt
    p.ang += p.angV * dt
    if (this.o.walls) {
      if (p.x < hw) { p.x = hw; p.vx = Math.abs(p.vx) * 0.55; p.angV = -p.angV * 0.6; this.thud(p, 0) }
      if (p.x > this.w - hw) { p.x = this.w - hw; p.vx = -Math.abs(p.vx) * 0.55; p.angV = -p.angV * 0.6; this.thud(p, 0) }
      if (this.o.fixed && p.y - bodyH(p) < 0 && p.vy < 0) { p.vy = Math.abs(p.vy) * 0.35 }
    }
    if (p.leaving) { if (p.y > this.h + 400 || p.x < -400 || p.x > this.w + 400) this.remove(p); return }
    if (p.vy <= 0) return
    let hit = null
    for (const L of this.ledges) {
      if (!L.solid || L.hidden) continue
      if (p.dropHome && L !== p.home.ledge) continue
      if (p.x < L.l - hw * 0.2 || p.x > L.r + hw * 0.2) continue
      if (py <= L.top + 1 && p.y >= L.top) { if (!hit || L.top < hit.top) hit = L }
    }
    if (!hit && this.o.floor && p.y >= this.floorL.top && !(p.dropHome && p.home.ledge)) hit = this.floorL
    if (!hit) {
      if (p.y > this.h + 600) { p.y = this.h + 600; this.goHome(p, true) }
      return
    }
    const impact = p.vy
    p.y = hit.top
    if (hit.dip) hit.v += Math.min(impact * 0.22, 320)
    if (impact > 520 && p.bounces < 4) {
      p.vy = -impact * 0.42; p.vx *= 0.72
      p.angV = p.vx * 0.012 + rand(-3, 3)
      p.bounces++
      p.kick(Math.min(1.8, impact * 0.003))
      this.thud(p, impact)
    } else {
      this.land(p, hit, impact)
    }
  }
  thud(p, impact) {
    if (calm()) return
    const n = impact > 900 ? 6 : 3
    this.fx.burst('dust', p.x, p.y, n, { angle: -Math.PI / 2, spread: Math.PI * 0.9, speed: 90, s: p.size * 0.09, life: 0.5, color: 'rgba(120,100,140,.35)', drag: 3 })
  }
  land(p, L, impact) {
    if (p.dropHome) { p.dropHome = false; p.mode = Mode.PERCH; p.vx = p.vy = p.angV = 0; p.ang = 0; this.thud(p, impact); return this.arrive(p) }
    p.mode = Mode.PERCH; p.modeT = 0; p.stance = Perch.SIT
    p.on = L; p.atHome = false
    p.x = clamp(p.x, L.l, L.r)
    p.vx = 0; p.vy = 0
    let a = p.ang % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2
    p.getUpFrom = a; p.ang = 0; p.angV = 0
    p.getUp = Math.abs(a) > 0.35 ? 1 : 0
    p.kick(Math.min(1.6, impact * 0.003 + 0.3))
    this.thud(p, impact)
    const far = p.y - (p.fallFrom ?? p.y) > 260 || p.bounces >= 2
    if (far) p.setAct(Act.DIZZY, 1.6); else p.setAct(Act.SURPRISED, 0.7)
    p.restT = far ? 1.9 : 1.0
    if (this.onLand) this.onLand(p, L, impact)
  }

  goHome(p, lost = false) {
    p.getUp = 0
    const a = this.anchor(p)
    if (!a) { p.mode = Mode.PERCH; p.restT = 2; return }
    if (calm() || lost) return this.blink(p)
    const L = p.on
    const h = p.home
    if (h.kind !== 'hang' && h.kind !== 'cling' && L && L === h.ledge) return this.walk(p, a.x, () => this.arrive(p))
    const dx = a.x - p.x, dy = a.y - p.y
    if (L && h.kind !== 'cling' && Math.abs(dy) < 300 && Math.abs(dx) < 700 && !p.flyCape) {
      // walk to the edge of where we are if home is past it, then hop
      const edge = clamp(a.x - Math.sign(dx) * Math.min(Math.abs(dx), 160), L.l, L.r)
      const go = () => this.jump(p, a, { grab: h.kind === 'hang' })
      if (Math.abs(edge - p.x) > 24) return this.walk(p, edge, go)
      return go()
    }
    this.float(p)
  }
  /** No motion: fade out here, fade in at home. */
  blink(p) {
    p.mode = Mode.PERCH
    const a = this.anchor(p)
    p.vis = 0
    this.snapHome(p)
    p.fadeIn = true
    if (a) p.setAct(Act.WAVE, 1.2)
  }
  arrive(p) {
    this.snapHome(p)
    p.kick(0.4)
    p.setAct(pick([Act.WAVE, Act.GIGGLE, Act.IDLE]), 1.1)
  }

  walk(p, toX, then) {
    p.mode = Mode.WALK; p.modeT = 0; p.walkTo = toX; p.after = then; p.stance = Perch.SIT
    p.facing = toX >= p.x ? 1 : -1
  }
  stepWalk(p, dt) {
    const L = p.on || this.floorL
    const sp = p.size * 1.25
    const d = p.walkTo - p.x
    p.facing = d >= 0 ? 1 : -1
    const step = Math.min(Math.abs(d), sp * dt)
    p.x += Math.sign(d) * step
    p.walkPhase = (p.walkPhase + dt * 11) % (Math.PI * 2 * 64)
    p.y = L.top
    if (Math.abs(p.walkTo - p.x) < 0.5) { p.mode = Mode.PERCH; const t = p.after; p.after = null; if (t) t() }
  }

  jump(p, a, o = {}) {
    p.mode = Mode.JUMP; p.modeT = 0
    p.jPre = o.pre ?? 0.17
    p.jx0 = p.x; p.jy0 = p.y; p.jx1 = a.x; p.jy1 = a.y
    const d = Math.hypot(a.x - p.x, a.y - p.y)
    p.jDur = o.dur ?? clamp(0.36 + d / 1500, 0.38, 0.8)
    p.jH = o.h ?? (70 + Math.max(0, p.jy0 - p.jy1) * 0.35 + d * 0.08)
    p.leapGrab = !!o.grab
    p.spinTo = o.spin || 0
    p.spin = 0
    if (Math.abs(a.x - p.x) > 4) p.facing = a.x > p.x ? 1 : -1
    p.after = o.then || (() => this.arrive(p))
  }
  stepJump(p, dt) {
    if (p.modeT < p.jPre) return
    const u = clamp((p.modeT - p.jPre) / p.jDur, 0, 1)
    p.x = p.jx0 + (p.jx1 - p.jx0) * u
    p.y = p.jy0 + (p.jy1 - p.jy0) * u - p.jH * 4 * u * (1 - u)
    p.spin = p.spinTo * u
    if (u >= 1) {
      p.spin = 0; p.mode = Mode.PERCH
      p.kick(0.55)
      if (p.leapGrab) p.swingV = (p.jx1 - p.jx0) * 0.004
      this.thud(p, 300)
      const t = p.after; p.after = null; if (t) t()
    }
  }

  float(p) {
    p.mode = Mode.FLOAT; p.modeT = 0
    p.balloon = p.flyCape ? 0 : 0.001
    p.vx = 0; p.vy = 0; p.stance = Perch.SIT
    p.setAct(Act.IDLE, 0)
  }
  stepFloat(p, dt) {
    if (!p.flyCape && p.balloon < 1) { p.balloon = Math.min(1, p.balloon + dt * 1.6); return }
    const a = this.anchor(p)
    if (!a) return
    const dx = a.x - p.x, dy = a.y - p.y
    const k = 3.4, c = 3.4
    p.vx += (dx * k - c * p.vx) * dt
    p.vy += (dy * k - c * p.vy) * dt - (p.modeT < 1.2 ? 90 * dt : 0)
    const sp = Math.hypot(p.vx, p.vy), max = p.flyCape ? 900 : 560
    if (sp > max) { p.vx *= max / sp; p.vy *= max / sp }
    p.x += p.vx * dt; p.y += p.vy * dt
    if (Math.abs(p.vx) > 25) p.facing = p.vx > 0 ? 1 : -1
    p.swing += (clamp(-p.vx * 0.0012, -0.35, 0.35) - p.swing) * Math.min(1, dt * 4)
    if (Math.hypot(dx, dy) < 5 && sp < 70) {
      if (!p.flyCape) {
        const b = balloonAt(p, this.engine)
        this.fx.spawn('ring', b[0], b[1], { s: p.size * 0.5, life: 0.5, color: hex(balloonColor(p)) })
        this.fx.burst('confetti', b[0], b[1], 8, { speed: 200, g: 500, s: p.size * 0.07, life: 0.9, color: [hex(balloonColor(p)), '#FFFFFF', '#FFD24D'] })
      }
      p.balloon = 0; p.swing = 0
      this.arrive(p)
    }
  }

  // ------------------------------------------------------------ touching them
  hit(lx, ly) {
    for (let i = this.pets.length - 1; i >= 0; i--) {
      const p = this.pets[i]
      if (p.mode === Mode.HIDDEN || p.vis < 0.5 || p.noTouch) continue
      const hw = Math.max(halfW(p) * 1.15, 18)
      let top = p.y - bodyH(p) - p.size * 0.28, bottom = p.y + p.size * 0.06
      if (p.stance === Perch.HANG && p.mode === Mode.PERCH) top = p.y - hangLen(p) - 6
      if (p.stance === Perch.CLING) { if (Math.abs(lx - p.x) < bodyH(p) * 1.1 && Math.abs(ly - (p.y - halfW(p))) < halfW(p) * 1.3) return p; continue }
      if (p.mode === Mode.FALL || p.mode === Mode.FLOAT) { top -= p.size * 0.2; bottom += p.size * 0.3 }
      if (lx >= p.x - hw && lx <= p.x + hw && ly >= top && ly <= bottom) return p
    }
    return null
  }
  poke(p) {
    p.sinceTouch = 0
    const now = clock.raw
    p.pokes = p.pokes.filter((t) => now - t < 1.2); p.pokes.push(now)
    p.kick(0.7)
    if (this.onPoke && this.onPoke(p) === false) return
    if (p.act === Act.SLEEP) {
      p.setAct(Act.SURPRISED, 0.5); p.then = (q) => { q.setAct(Act.STRETCH, 1.6); q.then = (r) => { r.setAct(Act.YAWN, 0.8); r.then = (s) => s.setAct(Act.WAVE, 1.3) } }
      return
    }
    if (p.stance === Perch.HANG && p.mode === Mode.PERCH) {
      p.swingV += (Math.random() < 0.5 ? -1 : 1) * 3.2
      p.setAct(pick([Act.GIGGLE, Act.SURPRISED, Act.WAVE]), 1.1)
      return
    }
    if (p.pokes.length >= 4) { p.setAct(Act.SULK, 2.2); p.pokes = []; return }
    if (p.pokes.length === 2 && p.mode === Mode.PERCH && !calm()) {
      const a = p.atHome ? this.anchor(p) : { x: p.x, y: p.y }
      if (a) { this.jump(p, a, { h: p.size * 1.4, dur: 0.62, spin: 360 * (p.facing || 1), then: () => { p.mode = Mode.PERCH; p.setAct(Act.CELEBRATE, 1) } }); return }
    }
    const r = pick([Act.GIGGLE, Act.LOVE, Act.SURPRISED, Act.WAVE, Act.GIGGLE])
    p.setAct(r, r === Act.LOVE ? 1.8 : 1.2)
    if (r === Act.LOVE && !calm()) this.fx.burst('heart', p.headX(), p.headY(), 4, { speed: 120, s: p.size * 0.1, life: 1.1, color: ['#F2467D', '#FF8FB1'] })
  }

  /** Something shook the page (fast scrolling): hanging Floofs swing. */
  nudge(v) { for (const p of this.pets) if (p.stance === Perch.HANG && p.mode === Mode.PERCH) p.swingV += v }
}

function kindPerch(kind) {
  switch (kind) { case 'hang': return Perch.HANG; case 'nap': return Perch.NAP; case 'cling': return Perch.CLING; default: return Perch.SIT }
}
function placePaw(p, paw, x, y) {
  if (!paw.on) { paw.hold(x, y); return }
  if (paw.reaching) { paw.tx = x; paw.ty = y; return }
  if (Math.hypot(paw.x - x, paw.y - y) > 0.3 * p.size) paw.reach(x, y); else paw.hold(x, y)
}
function freePaws(p) { p.pawL.on = false; p.pawR.on = false }
function stepPaws(p, dt) { stepPaw(p, p.pawL, dt); stepPaw(p, p.pawR, dt) }
function stepPaw(p, paw, dt) {
  if (!paw.on || !paw.reaching) return
  paw.t = Math.min(1, paw.t + dt / Math.max(0.04, paw.dur))
  const e = paw.t * paw.t * (3 - 2 * paw.t)
  paw.x = paw.fx + (paw.tx - paw.fx) * e
  paw.y = paw.fy + (paw.ty - paw.fy) * e + Math.sin(paw.t * Math.PI) * 0.12 * p.size
}

// ------------------------------------------------------------ one pointer handler for every zone
let hoverZones = new Set()
function setHoverCursor(z, on) {
  if (on) hoverZones.add(z); else hoverZones.delete(z)
  document.documentElement.classList.toggle('on-floof', hoverZones.size > 0)
}
function findPet(cx, cy) {
  const order = zones.slice().sort((a, b) => b.o.priority - a.o.priority)
  for (const z of order) {
    if (!z.visible) continue
    const r = z.cv.getBoundingClientRect()
    const p = z.hit(cx - r.left, cy - r.top)
    if (p) return { z, p, r }
  }
  return null
}
addEventListener('pointerdown', (e) => {
  if (e.button > 0 || grab) return
  const f = findPet(e.clientX, e.clientY)
  if (!f) return
  e.preventDefault()
  grab = { zone: f.z, pet: f.p, id: e.pointerId, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, vx: 0, vy: 0, lx: e.clientX, ly: e.clientY, lt: performance.now() }
  try { document.documentElement.setPointerCapture(e.pointerId) } catch {}
  document.documentElement.classList.add('grabbing')
}, { capture: true })
addEventListener('touchstart', (e) => { if (grab) e.preventDefault() }, { passive: false, capture: true })
addEventListener('touchmove', (e) => { if (grab) e.preventDefault() }, { passive: false, capture: true })
addEventListener('pointermove', (e) => {
  if (!grab || e.pointerId !== grab.id) return
  const now = performance.now()
  const dt = Math.max(1, now - grab.lt) / 1000
  const ivx = (e.clientX - grab.lx) / dt, ivy = (e.clientY - grab.ly) / dt
  const k = Math.min(1, dt * 18)
  grab.vx += (ivx - grab.vx) * k; grab.vy += (ivy - grab.vy) * k
  grab.lx = e.clientX; grab.ly = e.clientY; grab.lt = now
  if (!grab.moved && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 7) {
    grab.moved = true
    const z = grab.zone, r = z.cv.getBoundingClientRect()
    if (calm()) return
    z.grabStart(grab.pet, grab.sx - r.left, grab.sy - r.top)
  }
}, { capture: true })
function release(e) {
  if (!grab || (e && e.pointerId !== grab.id)) return
  const g = grab; grab = null
  document.documentElement.classList.remove('grabbing')
  try { document.documentElement.releasePointerCapture(g.id) } catch {}
  const idle = performance.now() - g.lt > 90
  if (g.moved && g.pet.mode === Mode.DRAG) g.zone.fling(g.pet, idle ? 0 : g.vx, idle ? 0 : g.vy)
  else if (!g.moved) g.zone.poke(g.pet)
}
addEventListener('pointerup', release, { capture: true })
addEventListener('pointercancel', release, { capture: true })
// keep keyboard and screen readers unaffected: the characters are decoration; every action has a real control

export function anyZoneBusy() { return !!grab }
