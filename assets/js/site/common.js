// Shared by every page: the status bar (with the Floofs that live on it), looks, reveals, toasts, portraits.
import {
  Canvas, Pet, Mode, Perch, Act, Prop, Eyes, Mouth, Packs, clamp, clock, calm, prefs, setPref, onPrefs, onFrame,
  makeEngine, makePet, life, pose, drawPet, fitCanvas, packById, renderer, lookFor, pick, rand,
} from '../world/core.js'
import { Zone } from '../world/zone.js'
import { visit } from './count.js'

export const $ = (s, el = document) => el.querySelector(s)
export const $$ = (s, el = document) => [...el.querySelectorAll(s)]

// ------------------------------------------------------------------ looks
const THEME = { sweet: '#F6F3EE', paper: '#EEEAE1', arcade: '#090D16', street: '#0B0B0B' }
export function setLook(name, x, y) {
  const apply = () => {
    document.documentElement.dataset.look = name
    const m = $('meta[name="theme-color"]'); if (m) m.content = THEME[name] || THEME.sweet
    setPref('look', name)
  }
  if (document.startViewTransition && !calm() && x != null) {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const s = document.documentElement.style
    s.setProperty('--vx', x + 'px'); s.setProperty('--vy', y + 'px'); s.setProperty('--vr', r + 'px')
    document.startViewTransition(apply)
  } else apply()
}

// ------------------------------------------------------------------ reveal on scroll
export function reveals() {
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }, { rootMargin: '0px 0px -8% 0px' })
  for (const el of $$('[data-reveal]')) io.observe(el)
}

// ------------------------------------------------------------------ portraits (a character drawn once, still)
const portraits = []
const still = makeEngine()
export function portrait(cv, member, o = {}) {
  const entry = { cv, member, o }
  portraits.push(entry)
  drawPortrait(entry)
  return entry
}
function drawPortrait({ cv, member, o }) {
  const w = o.w || cv.clientWidth || 64, h = o.h || cv.clientHeight || 64
  fitCanvas(cv, w, h, 2)
  const ctx = cv.getContext('2d'), d = cv._dpr
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(d, 0, 0, d, 0, 0)
  const p = makePet(member, o.index || 0, h * (o.zoom || 0.62))
  if (o.hat !== undefined) { p.tryHat = o.hat; p.tryHatColor = o.hatColor }
  p.x = w / 2; p.y = h * (o.foot || 0.9)
  p.facing = o.facing || 1
  if (o.act) p.setAct(o.act, 0)
  if (o.prop) { p.setAct(o.act || Act.SIGN, 0, o.prop) }
  lookFor(p)
  still.poser.buildPose(p)
  p.pose.blink = 0
  if (o.eyes) p.pose.eyes = o.eyes
  if (o.mouth) p.pose.mouth = o.mouth
  p.pose.alpha = 1
  renderer.draw(new Canvas(ctx), p.look, p.pose, p.x, p.y, p.size, 0.6)
}
export function redrawPortraits() { for (const e of portraits) if (e.cv.isConnected) drawPortrait(e) }
onPrefs((k) => { if (k === 'style') redrawPortraits() })
if (document.fonts) document.fonts.ready.then(redrawPortraits)

// ------------------------------------------------------------------ toast
let toastT = 0
export function toast(text, member) {
  let el = $('.toast')
  if (!el) {
    el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status')
    el.innerHTML = '<canvas aria-hidden="true"></canvas><span></span>'
    document.body.appendChild(el)
  }
  $('span', el).textContent = text
  const cv = $('canvas', el)
  cv.style.display = member ? '' : 'none'
  if (member) requestAnimationFrame(() => drawPortrait({ cv, member, o: { w: 44, h: 44, zoom: 0.78, foot: 1.02, eyes: Eyes.HAPPY, mouth: Mouth.BIG } }))
  requestAnimationFrame(() => el.classList.add('on'))
  clearTimeout(toastT)
  toastT = setTimeout(() => el.classList.remove('on'), 3200)
}

// ------------------------------------------------------------------ the status bar
export const navEngine = makeEngine({ battery: 76 })
export let navZone = null
export const battery = { level: 76, charging: false, real: false }
const batteryListeners = new Set()
export function onBattery(fn) { batteryListeners.add(fn); fn(battery) }

export function statusBar() {
  const bar = $('.bar')
  if (!bar) return
  // clock: the visitor's own time, like a phone
  const clockEl = $('.clock', bar)
  const fmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
  const tick = () => {
    const now = new Date()
    clockEl.textContent = fmt.formatToParts(now).filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim()
    const h = now.getHours()
    navEngine.night = h >= 22 || h < 6
  }
  tick(); setInterval(tick, 10000)
  // battery: theirs, when the browser shares it
  const batt = $('.batt', bar)
  const showBatt = () => {
    const lvl = Math.round(battery.level)
    batt.style.setProperty('--lvl', clamp(lvl, 4, 100) + '%')
    $('.batt-pct', batt).textContent = lvl + '%'
    batt.classList.toggle('low', lvl <= 20 && !battery.charging)
    batt.classList.toggle('charging', battery.charging)
    navEngine.battery = lvl; navEngine.charging = battery.charging
    for (const fn of batteryListeners) fn(battery)
  }
  showBatt()
  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      const upd = () => { battery.level = b.level * 100; battery.charging = b.charging; battery.real = true; showBatt() }
      upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd)
    }).catch(() => {})
  }
  // island menu
  const island = $('.island', bar)
  const tog = $('.island-toggle', bar)
  if (tog) {
    tog.addEventListener('click', (e) => { e.preventDefault(); island.classList.toggle('open'); tog.setAttribute('aria-expanded', island.classList.contains('open')) })
    document.addEventListener('click', (e) => { if (!island.contains(e.target)) { island.classList.remove('open'); tog.setAttribute('aria-expanded', 'false') } })
  }
  // shadow once the page moves
  const onScroll = () => bar.classList.toggle('scrolled', scrollY > 8)
  addEventListener('scroll', onScroll, { passive: true }); onScroll()

  // the Floofs that live up here
  navZone = new Zone(document.body, { fixed: true, engine: navEngine, priority: 10, gazeReach: 520 })
  const L = {
    batt: navZone.ledge($('.batt-body', bar), { inset: 0 }),
    nap: navZone.ledge($('.nap-spot', bar), { inset: 0, solid: false }),
  }
  navZone.ledges.forEach((l) => { l.solid = false })
  moveIn(navZone, L)
  onPrefs((k) => { if (k === 'pack') moveIn(navZone, L, true) })
  // naps again after a while
  navZone.tick = (dt) => {
    for (const p of navZone.pets) {
      if (p.home && p.home.kind === 'nap' && p.atHome && p.mode === Mode.PERCH && p.act === Act.IDLE) {
        p.idleT = (p.idleT || 0) + dt
        if (p.idleT > 9) { p.idleT = 0; p.setAct(Act.YAWN, 1); p.then = (q) => q.setAct(Act.SLEEP, 0) }
      } else p.idleT = 0
      if (p.home && p.home.kind === 'hang' && p.atHome && p.mode === Mode.PERCH && (p.act === Act.IDLE || p.act === Act.TIRED || p.act === Act.CHARGE)) {
        const want = battery.charging ? (battery.level >= 100 ? Act.IDLE : Act.CHARGE) : battery.level <= 20 ? Act.TIRED : Act.IDLE
        if (p.act !== want) p.setAct(want, 0)
      }
    }
  }
  scrollSwing([navZone])
}

/** Put the chosen squad on the status bar: one hangs off the battery, one naps next to the clock. */
function moveIn(z, L, celebrate = false) {
  for (const p of z.pets.slice()) z.remove(p)
  const pack = packById(prefs.pack)
  const ms = pack.members.slice()
  const take = (spot) => { const i = ms.findIndex((m) => m.spot.name === spot); return i >= 0 ? ms.splice(i, 1)[0] : ms.shift() }
  const small = innerWidth < 720
  const hanger = makePet(take('BATTERY'), 0, small ? 40 : 46)
  hanger.gripHalf = 0.17
  z.add(hanger, { ledge: L.batt, ux: 0.5, kind: 'hang' })
  const napper = makePet(take('CLOCK'), 1, small ? 32 : 36)
  z.add(napper, { ledge: L.nap, ux: 0.45, kind: 'nap', dy: L.nap.el.offsetHeight - 2 })
  napper.setAct(Act.SLEEP, 0)
  if (celebrate && !calm()) {
    for (const p of z.pets) { p.vis = 0; p.mode = Mode.PERCH }
    let k = 0
    for (const p of z.pets) {
      const q = p
      setTimeout(() => { q.vis = 1; z.float(q); q.y = innerHeight + 80; q.x = innerWidth * (0.3 + 0.4 * Math.random()) }, 200 + 260 * k++)
    }
  }
}

/** Scrolling is a little shake: anything hanging swings. */
export function scrollSwing(zs) {
  let last = scrollY, lastT = performance.now(), v = 0
  onFrame(() => {
    const now = performance.now(), dt = Math.max(1, now - lastT) / 1000
    const dy = scrollY - last; last = scrollY; lastT = now
    v += (dy / dt - v) * 0.3
    if (Math.abs(v) > 60 && !calm()) for (const z of zs) z && z.nudge(clamp(v * 0.00006, -0.25, 0.25))
  })
}

/** The footer floor: the squad hangs out down here, strolls, naps, and counts how often they've been flung. */
export function footFloor() {
  const floorEl = $('#floor')
  if (!floorEl) return null
  const floorZone = new Zone(floorEl, { priority: 2, gazeReach: 800, inset: [0, 0, 0, 0] })
  function floorFolk() {
    for (const p of floorZone.pets.slice()) floorZone.remove(p)
    const pack = packById(prefs.pack)
    const s = clamp(innerWidth / 16, 52, 86)
    const n = innerWidth < 720 ? 3 : 4
    pack.members.slice(0, n).forEach((m, i) => {
      const p = makePet(m, i, s)
      floorZone.add(p, { ledge: null, ux: (i + 0.6) / (n + 0.4), kind: 'sit' })
      p.stroll = rand(2, 6)
    })
  }
  floorFolk()
  onPrefs((k) => { if (k === 'pack') floorFolk() })
  floorZone.tick = (dt) => {
    for (const p of floorZone.pets) {
      if (p.mode !== Mode.PERCH || !p.atHome || calm()) continue
      p.stroll -= dt
      if (p.stroll > 0) continue
      p.stroll = rand(4, 9)
      const r = Math.random()
      if (r < 0.45) {
        const to = clamp(p.x + rand(-1, 1) * 260, 60, floorZone.w - 60)
        p.atHome = false; p.on = null
        floorZone.walk(p, to, () => { p.home.ux = to / floorZone.w; floorZone.arrive(p) })
      } else if (r < 0.65) p.setAct(Act.SLEEP, rand(4, 7))
      else if (r < 0.8) p.setAct(pick([Act.DANCE, Act.STRETCH, Act.YAWN, Act.READ]), rand(2, 4), Prop.NONE)
    }
  }
  const flungEl = $('#flung')
  const showFlung = () => { flungEl.textContent = prefs.flung }
  showFlung(); onPrefs((k) => { if (k === 'flung') showFlung() })
  return floorZone
}

export function boot() {
  document.documentElement.classList.add('js')
  visit()
  statusBar()
  reveals()
  // look links anywhere (data-look-to)
  for (const b of $$('[data-look-to]')) b.addEventListener('click', (e) => setLook(b.dataset.lookTo, e.clientX, e.clientY))
}
