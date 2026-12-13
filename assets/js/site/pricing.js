// The pricing page: one price, guarded by the squad.
import {
  Mode, Act, Prop, Hat, Eyes, Mouth, Packs, clamp, calm, pointer, prefs, onPrefs, onFrame,
  makePet, packById, rand, pick, drawProp, fitCanvas, bodyH, Canvas,
} from '../world/core.js'
import { Zone } from '../world/zone.js'
import { $, $$, boot, portrait, toast, scrollSwing, footFloor } from './common.js'
import { fontPx, baselineOf, glyphTop, onLetters } from './letters.js'

boot()
const later = (ms, fn) => setTimeout(fn, ms)
const CONFETTI = ['#FFD24D', '#F2467D', '#7ED3A8', '#8EC5FF', '#B9A4FF']

// ======================================================================== the price, with Floofs all over it
const hero = $('#top')
const heroZone = new Zone(hero, { inset: [90, 0, 0, 0], priority: 6, gazeReach: 900 })
const dollar = heroZone.ledge($('#p-dollar'), { inset: 0, solid: false })
const four = heroZone.ledge($('#p-four'), { inset: 6, dip: true })
const cents = heroZone.ledge($('#p-cents'), { inset: 4, dip: true })
const billingL = heroZone.ledge($('#billing'), { inset: 18 })
heroZone.ledge($('.p-hero .sub'), { inset: 0 })

function priceFit() {
  const d = $('#p-dollar'), fs = fontPx(d)
  dollar.bottomInset = d.getBoundingClientRect().height - (baselineOf(d) + fs * 0.08)
  // digits are as tall as capitals: land on the real top of the 4 and the 9s
  four.topInset = glyphTop(four.el, 0.5)
  cents.topInset = glyphTop(cents.el, 0.5)
  for (const p of heroZone.pets) {
    if (p.home && (p.home.ledge === four || p.home.ledge === cents)) onLetters(p.home)
    if (p.atHome) heroZone.snapHome(p)
  }
}

let cast = null
function heroSquad(drop) {
  for (const p of heroZone.pets.slice()) heroZone.remove(p)
  priceFit()
  const pack = packById(prefs.pack)
  const fs = fontPx($('#price'))
  const s = clamp(fs * 0.24, 46, 96)
  const [m0, m1, m2, m3] = pack.members
  const A = makePet(m0, 0, s); A.gripHalf = 0.15
  heroZone.add(A, { ledge: dollar, ux: 0.5, kind: 'hang' })
  const B = makePet(m1, 1, s); heroZone.add(B, onLetters({ ledge: four, ux: 0.6, kind: 'sit' }))
  const C = makePet(m2, 2, s * 0.9); heroZone.add(C, onLetters({ ledge: cents, ux: 0.66, kind: 'sit' }))
  C.setAct(Act.SIGN, 0, Prop.COIN)
  const D = makePet(m3 || m0, 3, clamp(s * 0.62, 40, 62)); heroZone.add(D, { ledge: billingL, ux: 0.86, kind: 'sit' })
  D.facing = -1
  cast = { A, B, C, D }
  if (!drop || calm()) return
  ;[B, C, D].forEach((p, i) => {
    const act = p.act, prop = p.actProp
    p.mode = Mode.HIDDEN
    later(450 + i * 240, () => {
      const a = heroZone.anchor(p)
      if (!a) return heroZone.snapHome(p)
      p.mode = Mode.FALL; p.atHome = false; p.dropHome = true
      p.x = a.x; p.y = -60; p.vx = 0; p.vy = 240; p.ang = rand(-0.6, 0.6); p.angV = rand(-4, 4); p.bounces = 0
      if (act === Act.SIGN) p.then = (q) => q.setAct(Act.SIGN, 0, prop)
    })
  })
}
// whoever was holding the coin goes back to holding it after a tumble
heroZone.tick = () => {
  const C = cast && cast.C
  if (C && C.atHome && C.mode === Mode.PERCH && C.act === Act.IDLE && C.sinceTouch > 2) C.setAct(Act.SIGN, 0, Prop.COIN)
}

// ---- the billing switch: you can try. They won't let you.
const billing = $('#billing'), knob = $('.knob', billing), tip = $('#nope-tip')
const onceBtn = $('[data-plan="once"]', billing)
let picked = onceBtn
function knobTo(btn) {
  picked = btn
  knob.style.left = btn.offsetLeft + 'px'; knob.style.width = btn.offsetWidth + 'px'
  for (const b of $$('button', billing)) b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
}
const NOPES = ['Nope. Just once.', 'Still once.', 'Once. Promise.', 'They really mean it.', 'Okay, you’re funny.']
let tries = 0, tipT = 0
for (const b of $$('button', billing)) b.addEventListener('click', () => {
  const { A, B, C, D } = cast || {}
  if (b === onceBtn) {
    knobTo(onceBtn)
    if (D && D.atHome) { D.setAct(Act.CELEBRATE, 1.2); D.kick(0.5) }
    heroZone.fx.burst('heart', D ? D.x : 0, D ? D.y - bodyH(D) : 0, 5, { speed: 140, s: 12, life: 0.9 })
    return
  }
  knobTo(b)
  later(calm() ? 0 : 360, () => {
    knobTo(onceBtn)
    billing.classList.remove('wiggle'); void billing.offsetWidth; billing.classList.add('wiggle')
    tip.textContent = NOPES[Math.min(tries++, NOPES.length - 1)]
    tip.classList.add('on'); clearTimeout(tipT); tipT = later(1900, () => tip.classList.remove('on'))
    if (D && D.atHome) { D.setAct(Act.SWAT, 0.7); D.then = (q) => q.setAct(tries > 3 ? Act.GIGGLE : Act.SULK, 1.4) }
    if (B && B.atHome) B.setAct(Act.SURPRISED, 0.8)
    if (A && A.atHome && A.stance) A.swingV += 2.6
    if (C && C.atHome) C.kick(0.5)
  })
})
addEventListener('resize', () => { knobTo(picked); priceFit() })

// ---- the blobs drift with the pointer
const depthEls = $$('.p-hero [data-depth]')
let px = 0, py = 0
onFrame(() => {
  if (calm()) return
  const r = hero.getBoundingClientRect()
  if (r.bottom < 0) return
  const tx = pointer.seen ? (pointer.x / innerWidth - 0.5) : 0, ty = pointer.seen ? (pointer.y / innerHeight - 0.5) : 0
  px += (tx - px) * 0.06; py += (ty - py) * 0.06
  for (const el of depthEls) {
    const d = +el.dataset.depth
    el.style.transform = `translate3d(${(-px * 26 * d).toFixed(1)}px, ${(-py * 20 * d - r.top * 0.08 * d).toFixed(1)}px, 0)`
  }
})

// ======================================================================== the ticket
const ticketSec = $('#ticket')
const ticketZone = new Zone(ticketSec, { priority: 4, gazeReach: 800 })
const stubL = ticketZone.ledge($('#t-stub'), { inset: 18 })
const mainL = ticketZone.ledge($('.t-main'), { inset: 24 })
const buy = $('#buy')
$('#t-num').textContent = 'Nº ' + String(100000 + Math.floor(Math.random() * 900000))

function ticketList() {
  const list = $('#t-list'); list.innerHTML = ''
  const all = Packs.all
  const rows = [
    [all.length + ' squads', all[0].members[0], {}],
    ['Every hat and outfit', all[1 % all.length].members[0], { hat: Hat.CROWN, hatColor: 0xFFFFC93C }],
    ['All four looks', all[2 % all.length].members[1], {}],
    ['Snacks, baths and playtime', all[3 % all.length].members[0], { act: Act.EAT, prop: Prop.COOKIE }],
  ]
  for (const [text, member, o] of rows) {
    const li = document.createElement('li')
    const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true')
    li.append(cv, document.createTextNode(text)); list.append(li)
    portrait(cv, member, Object.assign({ w: 44, h: 44, zoom: 0.72, foot: 0.98, eyes: Eyes.HAPPY, mouth: Mouth.CAT }, o))
  }
}
ticketList()

function ticketFolk() {
  for (const p of ticketZone.pets.slice()) ticketZone.remove(p)
  // "admit everyone": two guests from other squads
  const all = Packs.all, i = Math.max(0, all.findIndex((p) => p.id === prefs.pack))
  const s = clamp(innerWidth / 18, 50, 76)
  const a = makePet(all[(i + 2) % all.length].members[0], 2, s)
  ticketZone.add(a, { ledge: stubL, ux: 0.3, kind: 'sit' })
  const b = makePet(all[(i + 3) % all.length].members[1], 3, s * 0.9)
  ticketZone.add(b, { ledge: mainL, ux: 0.86, kind: 'sit' }); b.facing = -1
}
ticketFolk()

let soon = false
buy.addEventListener('click', () => {
  const r = buy.getBoundingClientRect(), z = ticketZone.cv.getBoundingClientRect()
  const x = r.left + r.width / 2 - z.left, y = r.top - z.top
  if (!soon) {
    soon = true
    buy.classList.add('soon')
    buy.innerHTML = 'Coming soon <span class="arrow" aria-hidden="true">✓</span>'
    const pack = packById(prefs.pack)
    toast('Not on sale just yet. Very soon!', pack.members[0])
  } else {
    buy.classList.remove('wiggle'); void buy.offsetWidth; buy.classList.add('wiggle')
  }
  if (!calm()) ticketZone.fx.burst('confetti', x, y, 36, { speed: 560, g: 900, s: 10, life: 1.5, color: CONFETTI })
  for (const p of ticketZone.pets) if (p.atHome) { p.setAct(Act.CELEBRATE, 1.6); p.kick(0.6) }
})

// ======================================================================== no catch: what you don't get
const PERKS = [
  [Prop.COIN, 'Pay once', 'No monthly anything.'],
  [Prop.UMBRELLA, 'No ads', 'Nothing popping up.'],
  [Prop.LETTER, 'No account', 'No sign-up. No emails.'],
  [Prop.MAP, 'No internet needed', 'They live on your phone.'],
  [Prop.BATTERY, 'Easy on battery', 'They rest when the screen is off.'],
  [Prop.PAINT, 'Every look', 'Four looks, five drawing styles.'],
]
const grid = $('#perk-grid')
PERKS.forEach(([prop, title, line], i) => {
  const el = document.createElement('div'); el.className = 'perk'; el.dataset.reveal = ''; el.style.setProperty('--d', (i % 3) * 0.08 + 's')
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true')
  const b = document.createElement('b'); b.textContent = title
  const sp = document.createElement('span'); sp.textContent = line
  el.append(cv, b, sp); grid.append(el)
  const draw = () => {
    fitCanvas(cv, 72, 72, 2)
    const ctx = cv.getContext('2d'), d = cv._dpr
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(d, 0, 0, d, 0, 0)
    drawProp(new Canvas(ctx), prop, 36, 38, 54)
  }
  draw()
  el.addEventListener('pointerenter', () => { if (!calm()) { el.animate([{ rotate: '0deg' }, { rotate: '-4deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 450, easing: 'ease-out' }) } })
})
// reveal the freshly made tiles too
{
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }, { rootMargin: '0px 0px -8% 0px' })
  for (const el of $$('.perk')) io.observe(el)
}

// ======================================================================== the bench at the end
const benchEl = $('#bench')
const benchZone = new Zone(benchEl, { priority: 3, gazeReach: 800, inset: [140, 40, 0, 40] })
const seat = benchZone.ledge($('.bench-top', benchEl), { inset: 6 })
function benchFolk() {
  for (const p of benchZone.pets.slice()) benchZone.remove(p)
  const all = Packs.all
  const i = Math.max(0, all.findIndex((p) => p.id === prefs.pack))
  const pack = all[(i + 1) % all.length]
  const s = clamp(innerWidth / 15, 54, 84)
  const acts = [[Act.READ, Prop.BOOK], [Act.SIP, Prop.COFFEE], [Act.SLEEP, Prop.NONE]]
  pack.members.slice(0, 3).forEach((m, k) => {
    const p = makePet(m, k, s)
    benchZone.add(p, { ledge: seat, ux: 0.22 + k * 0.28, kind: 'sit' })
    p.facing = k === 2 ? -1 : 1
    p.benchAct = acts[k]
    p.setAct(acts[k][0], 0, acts[k][1])
  })
}
benchFolk()
benchZone.tick = () => {
  for (const p of benchZone.pets) if (p.atHome && p.mode === Mode.PERCH && p.act === Act.IDLE && p.sinceTouch > 3) p.setAct(p.benchAct[0], 0, p.benchAct[1])
}

footFloor()
scrollSwing([heroZone])

// ---- start once the fonts are in (the Floofs stand on real letters)
const start = () => { knobTo(onceBtn); heroSquad(true) }
if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(start); else start()
onPrefs((k) => {
  if (k === 'pack') { heroSquad(true); ticketFolk(); benchFolk() }
  if (k === 'look') document.fonts.ready.then(() => requestAnimationFrame(() => { knobTo(picked); priceFit() }))
})

window.floofs = { heroZone, ticketZone, benchZone }
