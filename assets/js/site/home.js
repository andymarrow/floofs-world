// The landing page: every scene is a little playground for the Floofs.
import {
  Canvas, Mode, Perch, Act, Prop, Hat, Eyes, Mouth, Packs, Colors, clamp, clock, calm, pointer, prefs, setPref, onPrefs, onFrame,
  makeEngine, makePet, packById, hex, rand, pick, drawProp, fitCanvas, bodyH, halfW, Fx,
} from '../world/core.js'
import { Zone } from '../world/zone.js'
import { $, $$, boot, portrait, toast, navZone, setLook, scrollSwing } from './common.js'

boot()
const small = () => innerWidth < 720
const fontPx = (el) => parseFloat(getComputedStyle(el).fontSize)
const later = (ms, fn) => setTimeout(fn, ms)

// ---- standing on letters, not on text boxes: where the top of the glyph under a Floof's feet is
const mctx = document.createElement('canvas').getContext('2d')
function textOf(el) { let t = ''; for (const n of el.childNodes) if (n.nodeType === 3) t += n.textContent; return t.trim() }
function baselineOf(el) {
  let mk = el.querySelector(':scope > .bl')
  if (!mk) { mk = document.createElement('span'); mk.className = 'bl'; mk.setAttribute('aria-hidden', 'true'); mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;overflow:hidden'; el.append(mk) }
  return mk.getBoundingClientRect().top - el.getBoundingClientRect().top
}
function fontOf(el) {
  const cs = getComputedStyle(el)
  mctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  try { mctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing } catch {}
  return cs
}
/** y of the top of the letter at fraction `ux` across the word, from the top of the element's box */
function glyphTop(el, ux) {
  const cs = fontOf(el)
  let t = textOf(el); if (cs.textTransform === 'uppercase') t = t.toUpperCase()
  const W = mctx.measureText(t).width
  let acc = 0, ch = t[0] || 'x'
  for (const c of t) { const w = mctx.measureText(c).width; if (acc + w >= ux * W) { ch = c; break } acc += w }
  if (ch === '.' || ch === ' ') ch = 'o'
  return baselineOf(el) - mctx.measureText(ch).actualBoundingBoxAscent
}
/** a ledge whose surface is the letters' x-height (for things falling onto words) */
function letterLedge(L) {
  const cs = fontOf(L.el)
  const t = cs.textTransform === 'uppercase' ? 'X' : 'x'
  L.topInset = baselineOf(L.el) - mctx.measureText(t).actualBoundingBoxAscent
}
/** a home standing on the actual letter under the feet */
function onLetters(home) { home.dy = glyphTop(home.ledge.el, home.ux) - home.ledge.topInset; return home }

// ======================================================================== hero: they stand on the words
const hero = $('#top')
const heroZone = new Zone(hero, { inset: [90, 0, 0, 0], priority: 6 })
const words = $$('.hero-title .word').map((el) => heroZone.ledge(el, { dip: true, inset: 4, topInset: 0 }))
const cta = heroZone.ledge($('#cta-main'), { inset: 10 })
heroZone.ledge($('.hero .lede'), { inset: 0 })
heroZone.ledge($('.hero-cta .btn--ghost'), { inset: 10 })
for (const s of $$('.sticker')) heroZone.ledge(s, { inset: 6 })
heroZone.onFling = () => hideHint()

function fixWords() {
  for (const L of words) letterLedge(L)
  for (const p of heroZone.pets) if (p.home && words.includes(p.home.ledge)) onLetters(p.home)
}

function heroSquad(drop) {
  for (const p of heroZone.pets.slice()) heroZone.remove(p)
  fixWords()
  const pack = packById(prefs.pack)
  const fs = fontPx($('.hero-title'))
  const size = clamp(fs * 0.5, 44, 92)
  const spots = [
    { ledge: words[0], ux: 0.58, kind: 'sit' },
    { ledge: words[1], ux: 0.74, kind: 'sit' },
    { ledge: words[4], ux: 0.42, kind: 'sit' },
    { ledge: cta, ux: 0.84, kind: 'sit', dy: 2 },
  ]
  pack.members.forEach((m, i) => {
    const p = makePet(m, i, i === 3 ? size * 0.72 : size)
    if (words.includes(spots[i].ledge)) onLetters(spots[i])
    heroZone.add(p, spots[i])
    p.facing = i % 2 ? -1 : 1
    if (drop && !calm()) {
      p.mode = Mode.HIDDEN
      later(500 + i * 260, () => {
        const a = heroZone.anchor(p)
        if (!a) return heroZone.snapHome(p)
        p.mode = Mode.FALL; p.atHome = false
        p.x = a.x; p.y = -60; p.vx = 0; p.vy = 200; p.ang = rand(-0.6, 0.6); p.angV = rand(-4, 4); p.bounces = 0; p.fallFrom = 400
      })
    }
  })
}
const hint = $('#hint')
let hintDone = sessionStorage.getItem('floofs.hint') === '1', hintAt = 0
function placeHint() {
  // under the Floof on "phone.", arrow pointing up at it
  const p = heroZone.pets[2]
  if (!p || hintDone || !p.atHome || p.mode !== Mode.PERCH) return
  const r = hero.getBoundingClientRect(), c = heroZone.cv.getBoundingClientRect()
  const line = $('.hero-title .line:last-child').getBoundingClientRect()
  const x = p.x + c.left - r.left
  hint.style.left = clamp(x + p.size * 0.15, 8, r.width - 190) + 'px'
  hint.style.top = (line.bottom - r.top + 6) + 'px'
  hint.classList.add('show')
}
function hideHint() { if (hintDone) return; hintDone = true; sessionStorage.setItem('floofs.hint', '1'); hint.classList.add('gone') }
addEventListener('pointerdown', () => { if (heroZone.pets.some((p) => p.mode === Mode.DRAG)) hideHint() })
onFrame(() => {
  if (heroZone.pets.some((p) => p.mode === Mode.DRAG)) hideHint()
  if (!hintDone && hintAt && performance.now() > hintAt) placeHint()
})

const start = () => {
  heroSquad(true)
  hintAt = performance.now() + (calm() ? 600 : 2800)
}
if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(start); else start()
function refit() { fixWords(); for (const p of heroZone.pets) if (p.atHome) heroZone.snapHome(p); if (hint.classList.contains('show')) placeHint() }
addEventListener('resize', refit)
onPrefs((k) => {
  if (k === 'pack') heroSquad(true)
  if (k === 'look') { requestAnimationFrame(refit); document.fonts && document.fonts.ready.then(() => requestAnimationFrame(() => { refit(); storyFit(); priceFit() })) }
})

// pointer parallax for the scenery
const depthEls = $$('.hero [data-depth]')
let px = 0, py = 0
onFrame(() => {
  if (calm()) return
  const r = hero.getBoundingClientRect()
  if (r.bottom < 0) return
  const tx = pointer.seen ? (pointer.x / innerWidth - 0.5) : 0, ty = pointer.seen ? (pointer.y / innerHeight - 0.5) : 0
  px += (tx - px) * 0.06; py += (ty - py) * 0.06
  const sc = -r.top
  for (const el of depthEls) {
    const d = +el.dataset.depth
    el.style.transform = `translate3d(${(-px * 26 * d).toFixed(1)}px, ${(-py * 20 * d + sc * 0.08 * d).toFixed(1)}px, 0)`
  }
})
for (const s of $$('.sticker')) s.addEventListener('click', (e) => {
  s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop')
  const r = heroZone.cv.getBoundingClientRect()
  heroZone.fx.burst('heart', e.clientX - r.left, e.clientY - r.top, 6, { speed: 220, s: 9, life: 1, color: ['#F2467D', '#FFD24D', '#7ED3A8', '#8EC5FF'] })
})

// ======================================================================== the squads parade
{
  const track = $('#parade')
  const make = () => Packs.all.map((pk) => {
    const it = document.createElement('div'); it.className = 'parade-item'
    const cv = document.createElement('canvas')
    it.append(cv, document.createTextNode(pk.name))
    const sep = document.createElement('i'); sep.className = 'sep'; it.append(sep)
    track.append(it)
    portrait(cv, pk.members[0], { w: 64, h: 64, zoom: 0.78, foot: 1.0, eyes: Eyes.HAPPY, mouth: Mouth.CAT })
  })
  make(); make()
}

// ======================================================================== story: a phone that notices things
const story = $('#story'), screen = $('#screen'), phone = $('#phone')
const storyEngine = makeEngine({ battery: 9 })
const storyZone = new Zone(screen, { engine: storyEngine, priority: 7, gazeReach: 600, shadowK: 0.6 })
const SL = {
  batt: storyZone.ledge($('.s-batt', screen), { inset: 0, solid: false }),
  big: storyZone.ledge($('.s-big', screen), { inset: 6 }),
  dock: storyZone.ledge($('.s-dock', screen), { inset: 10 }),
}
const apps = $$('.s-grid .s-app', screen).map((el) => storyZone.ledge(el, { inset: 2 }))
SL.app = apps[1]
const pct = $('.s-pct', screen), sbatt = $('.s-batt', screen), notif = $('.s-notif', screen), cable = $('.cable', phone)
function storyBattery(lvl, charging) {
  storyEngine.battery = Math.round(lvl); storyEngine.charging = charging
  sbatt.style.setProperty('--lvl', clamp(lvl, 5, 100) + '%')
  pct.textContent = Math.round(lvl) + '%'
  sbatt.classList.toggle('low', lvl <= 20 && !charging)
  sbatt.classList.toggle('charging', charging)
}
function storySquad() {
  for (const p of storyZone.pets.slice()) storyZone.remove(p)
  const pack = packById(prefs.pack)
  const ms = pack.members.slice()
  const take = (spot) => { const i = ms.findIndex((m) => m.spot.name === spot); return i >= 0 ? ms.splice(i, 1)[0] : ms.shift() }
  const s = screen.clientWidth * 0.14
  letterLedge(SL.big)
  const A = makePet(take('BATTERY'), 0, s * 0.9); A.gripHalf = 0.15
  storyZone.add(A, { ledge: SL.batt, ux: 0.5, kind: 'hang' })
  const B = makePet(take('CLOCK'), 1, s); storyZone.add(B, onLetters({ ledge: SL.big, ux: 0.8, kind: 'nap' }))
  const C = makePet(take('NOTIFICATIONS'), 2, s * 0.92); storyZone.add(C, { ledge: SL.app, ux: 0.5, kind: 'sit' })
  const D = makePet(ms.shift() || pack.members[3], 3, s); storyZone.add(D, { ledge: SL.dock, ux: 0.2, kind: 'sit' })
  storyZone.cast = { A, B, C, D }
  beat(curBeat < 0 ? 0 : curBeat, true)
}
let curBeat = -1, beatId = 0, battTween = null
const day = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
function phoneClock() {
  const now = new Date()
  const t = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).formatToParts(now).filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim()
  $('.s-time', screen).textContent = t; $('.s-day', screen).textContent = day.format(now)
  const big = $('.s-big', screen)
  if (textOf(big) !== t) { for (const n of [...big.childNodes]) if (n.nodeType === 3) n.remove(); big.prepend(document.createTextNode(t)); if (typeof storyFit === 'function' && storyZone) storyFit() }
}
phoneClock(); setInterval(phoneClock, 15000)

function beat(n, force) {
  if (n === curBeat && !force) return
  curBeat = n
  const id = ++beatId
  const ok = () => id === beatId
  $$('.beat', story).forEach((b, i) => { b.classList.toggle('on', i === n); b.classList.toggle('past', i < n) })
  $$('.story-dots i').forEach((d, i) => d.classList.toggle('on', i === n))
  screen.classList.toggle('lowbatt', n === 0)
  screen.classList.toggle('party', n === 1)
  screen.classList.toggle('night', n === 4)
  notif.classList.remove('on')
  cable.classList.toggle('in', n === 1)
  storyEngine.night = n === 4
  cancelAnimationFrame(battTween)
  const cast = storyZone.cast
  if (!cast) return
  const all = [cast.A, cast.B, cast.C, cast.D]
  for (const p of all) { if (n !== 3 && (!p.atHome || p.mode !== Mode.PERCH)) storyZone.snapHome(p); p.setAct(Act.IDLE, 0); p.vis = 1 }
  switch (n) {
    case 0:
      storyBattery(9, false)
      cast.A.setAct(Act.EXHAUSTED, 0); cast.B.setAct(Act.TIRED, 0); cast.C.setAct(Act.TIRED, 0); cast.D.setAct(Act.SAD, 0)
      break
    case 1: {
      storyBattery(9, true)
      for (const p of all) p.setAct(Act.CHARGE, 0)
      const t0 = performance.now()
      const run = () => {
        if (!ok()) return
        const u = clamp((performance.now() - t0 - 500) / 2200, 0, 1)
        storyBattery(9 + 91 * (1 - Math.pow(1 - u, 2)), true)
        if (u < 1) battTween = requestAnimationFrame(run)
        else { for (const p of all) { p.setAct(Act.CELEBRATE, 2.2); p.then = (q) => q.setAct(Act.DANCE, 0) } }
      }
      battTween = requestAnimationFrame(run)
      break
    }
    case 2:
      storyBattery(100, false)
      later(350, () => {
        if (!ok()) return
        notif.classList.add('on')
        cast.C.setAct(Act.DELIVER, 0, Prop.LETTER)
        cast.A.setAct(Act.SURPRISED, 0.8); cast.A.then = (q) => q.setAct(Act.WAVE, 0)
        cast.B.setAct(Act.SURPRISED, 0.9); cast.B.then = (q) => q.setAct(Act.LOVE, 0)
        cast.D.setAct(Act.ALERT, 1); cast.D.then = (q) => q.setAct(Act.GIGGLE, 0)
      })
      break
    case 3:
      storyBattery(96, false)
      if (calm()) { for (const p of all) p.setAct(Act.DIZZY, 0); break }
      phone.classList.remove('shake'); void phone.offsetWidth; phone.classList.add('shake')
      later(260, () => {
        if (!ok()) return
        all.forEach((p, i) => {
          if (p.mode !== Mode.PERCH) return
          storyZone.fling(p, rand(-1, 1) * 420 + (i - 1.5) * 120, rand(-700, -300))
          p.atHome = false
        })
      })
      break
    case 4:
      storyBattery(92, false)
      for (const p of all) p.setAct(Act.SLEEP, 0)
      break
  }
}
function storyFit() { letterLedge(SL.big); const B = storyZone.cast && storyZone.cast.B; if (B) { onLetters(B.home); if (B.atHome) storyZone.snapHome(B) } }
storySquad()
onPrefs((k) => { if (k === 'pack') storySquad() })
addEventListener('resize', storyFit)
onFrame(() => {
  const r = story.getBoundingClientRect()
  if (r.bottom < -100 || r.top > innerHeight + 100) return
  const u = clamp(-r.top / (r.height - innerHeight), 0, 0.9999)
  beat(Math.floor(u * 5))
  if (!calm() && !phone.classList.contains('shake')) phone.style.transform = `rotate(${((u - 0.5) * 5).toFixed(2)}deg)`
})
phone.addEventListener('animationend', () => phone.classList.remove('shake'))
// the beat a falling Floof ends on: back home after the tumble (the zone does the walking/floating)

// ======================================================================== squads: pick one
const stageEl = $('#stage')
const stageZone = new Zone(stageEl, { priority: 4, gazeReach: 900 })
const shelfL = stageZone.ledge($('#shelf'), { inset: 40 })
const names = $('#names'), bio = $('#bio'), mine = $('#mine')
let cur = Math.max(0, Packs.all.findIndex((p) => p.id === prefs.pack))
const chips = Packs.all.map((pk, i) => {
  const b = document.createElement('button')
  b.className = 'packchip'; b.style.setProperty('--c', hex(pk.color)); b.setAttribute('aria-label', pk.name); b.setAttribute('aria-pressed', 'false'); b.title = pk.name
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); b.append(cv)
  if (pk.isNew) { const d = document.createElement('i'); d.className = 'new'; b.append(d) }
  b.addEventListener('click', () => showPack(i, i > cur ? 1 : -1))
  $('#packbar').append(b)
  portrait(cv, pk.members[0], { w: 76, h: 76, zoom: 0.82, foot: 1.04, eyes: Eyes.HAPPY, mouth: Mouth.CAT })
  return b
})
const PERS = {
  PLAYFUL: [Act.GIGGLE, Act.DANCE], SLEEPY: [Act.YAWN, Act.SLEEP], CURIOUS: [Act.THINK, Act.SURPRISED], ENERGETIC: [Act.CELEBRATE, Act.WORKOUT],
  SWEET: [Act.LOVE, Act.WAVE], SHY: [Act.PEEK, Act.GIGGLE], GRUMPY: [Act.SULK, Act.SULK],
}
let bioT = 0
function showBio(p) {
  const m = p.member
  bio.innerHTML = ''
  const b = document.createElement('b'); b.textContent = m.name
  bio.append(b, document.createTextNode(m.bio))
  const a = stageZone.anchor(p) || p
  bio.style.left = clamp(a.x, 140, stageEl.clientWidth - 140) + 'px'
  bio.style.top = (a.y - bodyH(p) - p.size * 0.45 - 12) + 'px'
  bio.style.translate = '-50% -100%'
  bio.classList.add('on')
  clearTimeout(bioT); bioT = setTimeout(() => bio.classList.remove('on'), 4200)
}
stageZone.onPoke = (p) => {
  showBio(p)
  const acts = PERS[p.member.personality.name] || [Act.GIGGLE]
  const a = pick(acts)
  p.setAct(a, a === Act.SLEEP ? 2.4 : 1.6)
  if (a === Act.LOVE) stageZone.fx.burst('heart', p.headX(), p.headY(), 5, { speed: 140, s: p.size * 0.1, life: 1.1, color: ['#F2467D', '#FF8FB1'] })
  return false
}
function showPack(i, dir = 1) {
  cur = (i + Packs.all.length) % Packs.all.length
  const pack = Packs.all[cur]
  stageEl.style.setProperty('--c', hex(pack.color))
  const lum = Colors.luminance(pack.color)
  stageEl.style.setProperty('--ink-c', lum > 0.5 ? '#2B2235' : '#FFFFFF')
  $('#stage-name').textContent = pack.name
  if (pack.isNew) { const t = document.createElement('span'); t.className = 'newtag'; t.textContent = 'NEW'; $('#stage-name').append(t) }
  $('#stage-tag').textContent = pack.tagline
  chips.forEach((c, k) => c.setAttribute('aria-pressed', k === cur ? 'true' : 'false'))
  const bar = $('#packbar'), chip = chips[cur]
  bar.scrollTo({ left: chip.offsetLeft - bar.clientWidth / 2 + chip.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' })
  mine.setAttribute('aria-pressed', pack.id === prefs.pack ? 'true' : 'false')
  $('.lbl', mine).textContent = pack.id === prefs.pack ? 'They’re yours' : 'Make them mine'
  bio.classList.remove('on')
  // the old squad hops off, the new one drops in
  for (const p of stageZone.pets.slice()) {
    if (calm()) { stageZone.remove(p); continue }
    p.leaving = true; p.noTouch = true
    stageZone.fling(p, dir * -rand(500, 900), rand(-700, -450))
  }
  stageZone.measure()
  const w = stageEl.clientWidth
  const size = clamp(w / 7.2, 62, 132)
  names.innerHTML = ''
  pack.members.forEach((m, j) => {
    const p = makePet(m, j, size)
    p.facing = j < 2 ? 1 : -1
    stageZone.add(p, { ledge: shelfL, ux: (j + 0.5) / 4, kind: 'sit' })
    const nb = document.createElement('button'); nb.className = 'name'; nb.textContent = m.name
    nb.addEventListener('click', () => { stageZone.poke(p) })
    names.append(nb)
    if (!calm()) {
      p.mode = Mode.HIDDEN
      later(180 + j * 110, () => {
        const a = stageZone.anchor(p); if (!a) return stageZone.snapHome(p)
        p.mode = Mode.FALL; p.atHome = false; p.x = a.x; p.y = -80 - j * 30; p.vx = 0; p.vy = 0; p.ang = 0; p.angV = rand(-2, 2); p.bounces = 0; p.fallFrom = 0
      })
    }
  })
  placeNames()
}
function placeNames() {
  const bs = $$('.name', names)
  stageZone.measure()
  bs.forEach((b, j) => {
    const x = shelfL.l + (shelfL.r - shelfL.l) * (j + 0.5) / 4
    b.style.position = 'absolute'; b.style.left = x + 'px'; b.style.translate = '-50% 0'
  })
}
stageZone.onLand = (p) => { if (!p.leaving) p.restT = 0.5 }
addEventListener('resize', placeNames)
$('#prev').addEventListener('click', () => showPack(cur - 1, -1))
$('#next').addEventListener('click', () => showPack(cur + 1, 1))
stageEl.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') showPack(cur + 1, 1); if (e.key === 'ArrowLeft') showPack(cur - 1, -1) })
mine.addEventListener('click', () => {
  const pack = Packs.all[cur]
  if (pack.id === prefs.pack) return
  setPref('pack', pack.id)
  mine.setAttribute('aria-pressed', 'true'); $('.lbl', mine).textContent = 'They’re yours'
  for (const p of stageZone.pets) { p.setAct(Act.CELEBRATE, 1.6); p.kick(0.6) }
  stageZone.fx.burst('confetti', stageEl.clientWidth / 2, stageEl.clientHeight * 0.4, 40, { speed: 520, g: 900, s: 10, life: 1.6, color: ['#FFD24D', '#F2467D', '#7ED3A8', '#8EC5FF', '#FFFFFF'] })
  toast(`${pack.members[0].name} & friends moved in. Look up!`, pack.members[0])
})
// swipe between squads (not when grabbing a Floof)
{
  let sx = null, sy = 0
  stageEl.addEventListener('pointerdown', (e) => { if (!document.documentElement.classList.contains('grabbing')) { sx = e.clientX; sy = e.clientY } })
  stageEl.addEventListener('pointerup', (e) => {
    if (sx == null) return
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5 && !document.documentElement.classList.contains('grabbing')) showPack(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1)
  })
}
showPack(cur)

// ======================================================================== care: snack, bath, play
const careEl = $('#care-stage')
const careZone = new Zone(careEl, { priority: 4, gazeReach: 900 })
const floorL = careZone.ledge($('.floor', careEl), { inset: 0 })
let pal = null
const meters = { full: $('#m-full'), clean: $('#m-clean'), joy: $('#m-joy') }
function careSquad() {
  if (pal) careZone.remove(pal)
  const pack = packById(prefs.pack)
  pal = makePet(pack.members[0], 0, clamp(careEl.clientWidth * 0.2, 90, 150))
  careZone.add(pal, { ledge: floorL, ux: 0.5, kind: 'sit' })
  pal.dirt = 0.6; pal.hunger = 30; pal.joy = 45; pal.chub = 0
  pal.setAct(Act.HUNGRY, 0)
  showMeters()
}
function showMeters() {
  meters.full.style.setProperty('--v', clamp(pal.hunger, 4, 100) + '%')
  meters.clean.style.setProperty('--v', clamp((1 - pal.dirt) * 100, 4, 100) + '%')
  meters.joy.style.setProperty('--v', clamp(pal.joy, 4, 100) + '%')
}
careSquad()
onPrefs((k) => { if (k === 'pack') careSquad() })

// tool icons, drawn with the app's own props
const soapDraw = (ctx, w, h) => {
  ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.2)
  ctx.fillStyle = '#FF9EC7'; ctx.strokeStyle = '#2B2235'; ctx.lineWidth = w * 0.045
  const rw = w * 0.62, rh = h * 0.4
  ctx.beginPath(); ctx.roundRect(-rw / 2, -rh / 2, rw, rh, rh * 0.42); ctx.fill(); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.roundRect(-rw / 2 + w * 0.06, -rh / 2 + h * 0.05, rw * 0.5, rh * 0.22, 6); ctx.fill()
  for (const [x, y, r] of [[-0.22, -0.3, 0.09], [0.05, -0.36, 0.06], [0.2, -0.28, 0.1]]) { ctx.fillStyle = 'rgba(190,225,255,.9)'; ctx.strokeStyle = 'rgba(80,120,200,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x * w, y * h, r * w, 0, 7); ctx.fill(); ctx.stroke() }
  ctx.restore()
}
function icon(cv, kind, w = 76) {
  fitCanvas(cv, w, w, 2)
  const ctx = cv.getContext('2d'), d = cv._dpr
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, w)
  if (kind === 'bath') return soapDraw(ctx, w, w)
  drawProp(new Canvas(ctx), kind === 'snack' ? Prop.COOKIE : Prop.BALL, w / 2, w / 2, w * 0.95)
}
for (const t of $$('.tool')) icon($('canvas', t), t.dataset.tool, small() ? 60 : 76)

let token = null
function makeToken(kind, x, y) {
  const cv = document.createElement('canvas'); cv.className = 'token'; cv.setAttribute('aria-hidden', 'true')
  document.body.append(cv); icon(cv, kind, 76)
  cv.style.left = x + 'px'; cv.style.top = y + 'px'
  return cv
}
function overPal(x, y) {
  const r = careZone.cv.getBoundingClientRect()
  const lx = x - r.left, ly = y - r.top
  return Math.abs(lx - pal.x) < halfW(pal) * 1.4 && ly > pal.y - bodyH(pal) - pal.size * 0.4 && ly < pal.y + 20
}
function palClient() { const r = careZone.cv.getBoundingClientRect(); return { x: r.left + pal.x, y: r.top + pal.y - bodyH(pal) * 0.55 } }

function feed() {
  if (pal.mode !== Mode.PERCH) return
  pal.hunger = clamp(pal.hunger + 28, 0, 130)
  pal.joy = clamp(pal.joy + 8, 0, 100)
  if (pal.hunger > 100) { pal.chub = clamp(pal.chub + 0.25, 0, 1); pal.setAct(Act.STUFFED, 2.2); toast(`${pal.member.name} is stuffed. Maybe a game?`, pal.member) }
  else { pal.setAct(Act.EAT, 1.6); pal.then = (q) => q.setAct(q.hunger < 30 ? Act.HUNGRY : Act.IDLE, 0) }
  pal.kick(0.5)
  showMeters()
}
let scrubbing = 0
function scrub(dt, x, y) {
  if (pal.mode !== Mode.PERCH) return
  if (pal.act !== Act.BATH) pal.setAct(Act.BATH, 0.6); else pal.actDur = pal.actT + 0.6
  pal.dirt = clamp(pal.dirt - dt * 0.35, 0, 1)
  scrubbing += dt
  const r = careZone.cv.getBoundingClientRect()
  if (Math.random() < dt * 30) careZone.fx.spawn('bubble', x - r.left + rand(-14, 14), y - r.top + rand(-14, 14), { vy: -60, vx: rand(-30, 30), life: 1.2, s: rand(5, 11) })
  if (pal.dirt <= 0.001 && !pal.sparkled) {
    pal.sparkled = true; pal.joy = clamp(pal.joy + 15, 0, 100)
    careZone.fx.burst('spark', pal.x, pal.y - bodyH(pal) * 0.6, 10, { speed: 160, s: 10, life: 0.9, color: '#FFD24D' })
    pal.then = (q) => q.setAct(Act.CELEBRATE, 1.2)
  }
  showMeters()
}
// the ball
const ball = { on: false, x: 0, y: 0, vx: 0, vy: 0, r: 22, rest: 0, life: 0, spin: 0 }
function throwBall(x, y, vx, vy) {
  Object.assign(ball, { on: true, x, y, vx, vy, rest: 0, life: 0 })
  ball.r = pal.size * 0.17
}
careZone.over = (ctx) => {
  if (!ball.on) return
  ctx.save(); ctx.translate(ball.x, ball.y); ctx.rotate(ball.spin)
  drawProp(careZone.c, Prop.BALL, 0, 0, ball.r * 2.2)
  ctx.restore()
}
careZone.tick = (dt) => {
  if (!pal) return
  if (pal.chub > 0 && pal.mode === Mode.WALK) pal.chub = Math.max(0, pal.chub - dt * 0.02)
  if (!ball.on) return
  pal.restT = 1
  ball.life += dt
  const floor = floorL.top - ball.r * 0.9
  ball.vy += 1900 * dt; ball.vx *= 1 - 0.4 * dt
  ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.spin += ball.vx * dt / ball.r
  if (ball.y > floor) { ball.y = floor; if (Math.abs(ball.vy) > 120) ball.vy = -ball.vy * 0.62; else { ball.vy = 0; ball.vx *= 1 - 3 * dt } }
  if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx) * 0.7 }
  if (ball.x > careZone.w - ball.r) { ball.x = careZone.w - ball.r; ball.vx = -Math.abs(ball.vx) * 0.7 }
  const still = Math.abs(ball.vx) < 15 && ball.vy === 0
  ball.rest = still ? ball.rest + dt : 0
  // chase it, kick it
  const reach = halfW(pal) + ball.r
  const dx = ball.x - pal.x
  if (pal.mode === Mode.PERCH || pal.mode === Mode.WALK) {
    if (Math.abs(dx) < reach * 1.05 && ball.y > floor - pal.size * 0.5) {
      if (pal.act !== Act.KICK) {
        pal.mode = Mode.PERCH; pal.facing = dx > 0 ? 1 : -1
        pal.setAct(Act.KICK, 0.45)
        ball.vx = pal.facing * rand(420, 700); ball.vy = -rand(520, 900)
        pal.joy = clamp(pal.joy + 7, 0, 100); pal.hunger = clamp(pal.hunger - 3, 0, 130); pal.chub = Math.max(0, pal.chub - 0.06)
        careZone.fx.burst('star', ball.x, ball.y, 4, { speed: 180, s: 7, life: 0.6, color: '#FFD24D' })
        showMeters()
      }
    } else if (pal.act !== Act.KICK && (pal.mode === Mode.PERCH || Math.abs(pal.walkTo - (ball.x - Math.sign(dx) * reach * 0.8)) > 30)) {
      pal.atHome = false; pal.on = floorL
      careZone.walk(pal, clamp(ball.x - Math.sign(dx) * reach * 0.8, floorL.l + 30, floorL.r - 30), () => {})
    }
  }
  if (ball.rest > 2.2 || ball.life > 14) {
    ball.on = false
    careZone.fx.spawn('ring', ball.x, ball.y, { s: ball.r * 2, life: 0.5, color: '#FFD24D' })
    careZone.walk(pal, careZone.anchor(pal).x, () => careZone.arrive(pal))
    if (pal.joy > 80) pal.setAct(Act.CELEBRATE, 1.2)
  }
}

// tools: drag them over, or just press
for (const t of $$('.tool')) {
  const kind = t.dataset.tool
  let drag = null
  t.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return
    drag = { sx: e.clientX, sy: e.clientY, moved: false, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0 }
    t.setPointerCapture(e.pointerId)
  })
  t.addEventListener('pointermove', (e) => {
    if (!drag) return
    const now = performance.now(), dt = Math.max(1, now - drag.lt) / 1000
    drag.vx += ((e.clientX - drag.lx) / dt - drag.vx) * 0.4; drag.vy += ((e.clientY - drag.ly) / dt - drag.vy) * 0.4
    drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) { drag.moved = true; token = makeToken(kind, e.clientX, e.clientY) }
    if (!token) return
    token.style.left = e.clientX + 'px'; token.style.top = e.clientY + 'px'
    if (kind === 'bath' && overPal(e.clientX, e.clientY)) scrub(dt, e.clientX, e.clientY)
    if (kind === 'snack') { const near = overPal(e.clientX, e.clientY); if (near && pal.act !== Act.SURPRISED && pal.act !== Act.EAT) { pal.setAct(Act.SURPRISED, 0.6) } }
  })
  const end = (e) => {
    if (!drag) return
    const d = drag; drag = null
    if (!d.moved) return
    const tk = token; token = null
    if (kind === 'snack' && overPal(e.clientX, e.clientY)) { tk.remove(); feed(); return }
    if (kind === 'play') {
      const r = careZone.cv.getBoundingClientRect()
      if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) { tk.remove(); throwBall(e.clientX - r.left, e.clientY - r.top, clamp(d.vx, -1400, 1400), clamp(d.vy, -1400, 900)); return }
    }
    tk.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.4 }], { duration: 260, easing: 'ease-in' }).onfinish = () => tk.remove()
  }
  t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end)
  // a press (mouse, finger or keyboard) does it for you
  t.addEventListener('click', (e) => {
    if (e.detail > 0 && t._moved) return
    const b = t.getBoundingClientRect()
    const from = { x: b.left + 50, y: b.top + b.height / 2 }
    const to = palClient()
    if (kind === 'play') { const r = careZone.cv.getBoundingClientRect(); throwBall(careZone.w - 30, careZone.h * 0.35, -rand(380, 560), -rand(200, 420)); return }
    const tk = makeToken(kind, from.x, from.y)
    if (calm()) { tk.remove(); kind === 'snack' ? feed() : scrub(3, to.x, to.y); return }
    const anim = tk.animate([
      { left: from.x + 'px', top: from.y + 'px' },
      { left: (from.x + to.x) / 2 + 'px', top: Math.min(from.y, to.y) - 120 + 'px', offset: 0.5 },
      { left: to.x + 'px', top: to.y + 'px' },
    ], { duration: 650, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' })
    anim.onfinish = () => {
      if (kind === 'snack') { tk.remove(); feed(); return }
      // scrub circles for a moment
      const t0 = performance.now()
      const run = () => {
        const u = (performance.now() - t0) / 1600
        const p = palClient()
        const x = p.x + Math.cos(u * 18) * pal.size * 0.3, y = p.y + Math.sin(u * 18) * pal.size * 0.18
        tk.style.left = x + 'px'; tk.style.top = y + 'px'
        scrub(1 / 60 * 1.6, x, y)
        if (u < 1) requestAnimationFrame(run); else tk.animate([{ opacity: 1 }, { opacity: 0, scale: 0.3 }], { duration: 250 }).onfinish = () => tk.remove()
      }
      tk.getAnimations().forEach((a) => a.cancel())
      run()
    }
  })
}

// ======================================================================== together: a little town
const town = $('#town'), track = $('#town-track')
const townZone = new Zone(track, { priority: 3, gazeReach: 700, inset: [60, 0, 0, 0] })
const ground = townZone.ledge($('.town-ground', track), { inset: 0 })
const scenery = [
  ['tree', 120], ['sign', 380, 'Park'], ['tree', 980], ['sign', 1160, 'Café'], ['tree', 1600], ['sign', 1760, 'Court'], ['tree', 2280],
]
for (const [k, x, txt] of scenery) {
  const el = document.createElement('div')
  el.className = k === 'tree' ? 'tree' : 'town-sign'
  el.style.left = x + 'px'
  if (txt) el.innerHTML = `<span>${txt}</span><i></i>`
  track.append(el)
}
const townBall = { x: 0, y: 0, a: null, b: null, t: 0, dir: 1 }
const mates = []
function townFolk() {
  for (const p of townZone.pets.slice()) townZone.remove(p)
  mates.length = 0
  const W = track.clientWidth
  const size = clamp(innerWidth / 13, 58, 92)
  const M = (pack, i) => packById(pack).members[i]
  const put = (member, x, facing, act, o = {}) => {
    const p = makePet(member, mates.length, size * (o.k || 1))
    townZone.add(p, { ledge: ground, ux: x / W, kind: 'sit' })
    p.facing = facing; p.townAct = act; p.townProp = o.prop || Prop.NONE
    if (act) p.setAct(act, 0, p.townProp)
    if (o.lean) { p.meet = {}; p.meetLean = o.lean }
    mates.push(p)
    return p
  }
  // football in the park
  const k1 = put(M('kickabout', 0), 250, 1, null), k2 = put(M('kickabout', 1), 560, -1, null)
  Object.assign(townBall, { a: k1, b: k2, t: 0, dir: 1 })
  // coffee at the café
  put(M('habesha', 0), 1060, 1, Act.POUR, { prop: Prop.COFFEE })
  put(M('habesha', 3), 1220, -1, Act.SIP, { prop: Prop.COFFEE })
  // a hug
  put(M('bears', 0), 760, 1, Act.HUG, { lean: 9 })
  put(M('bears', 2), 838, -1, Act.HUG, { lean: -9 })
  // dancing by the pond
  put(M('pond', 0), 1420, 1, Act.DANCE)
  put(M('pond', 1), 1520, -1, Act.DANCE)
  // high fives at the court
  const h1 = put(M('hoops', 0), 1900, 1, null), h2 = put(M('hoops', 1), 2010, -1, null)
  h1.five = h2
  // a chat between cups, a reader under a tree
  put(M('cafe', 0), 2180, 1, Act.CHAT)
  put(M('cafe', 3), 2280, -1, Act.CHAT)
  put(M(prefs.pack, 1), 2420, -1, Act.READ, { prop: Prop.BOOK })
}
townFolk()
onPrefs((k) => { if (k === 'pack') townFolk() })
townZone.over = (ctx) => {
  const { a, b } = townBall
  if (!a || !b || !a.atHome || !b.atHome) return
  ctx.save(); ctx.translate(townBall.x, townBall.y); ctx.rotate(townBall.t * 9 * townBall.dir)
  drawProp(townZone.c, Prop.BALL, 0, 0, a.size * 0.36)
  ctx.restore()
}
let fiveT = 0
townZone.tick = (dt) => {
  const { a, b } = townBall
  if (a && b && a.atHome && b.atHome) {
    townBall.t += dt / 1.05
    if (townBall.t >= 1) {
      townBall.t = 0; townBall.dir *= -1
      const kicker = townBall.dir > 0 ? a : b
      kicker.setAct(Act.KICK, 0.45)
    }
    const from = townBall.dir > 0 ? a : b, to = townBall.dir > 0 ? b : a
    const u = townBall.t
    const fx = from.x + from.facing * from.size * 0.42, tx = to.x + to.facing * to.size * 0.42
    townBall.x = fx + (tx - fx) * u
    townBall.y = ground.top - a.size * 0.18 - Math.sin(u * Math.PI) * a.size * 1.2
    if (u > 0.82 && to.act !== Act.KICK && to.act !== Act.ALERT) to.setAct(Act.ALERT, 0.3)
  }
  fiveT += dt
  for (const p of mates) {
    if (p.five && p.atHome && p.five.atHome && fiveT > 2.6) {
      fiveT = 0
      for (const q of [p, p.five]) { q.setAct(Act.HIGHFIVE, 0.9); q.kick(0.4) }
      townZone.fx.burst('star', (p.x + p.five.x) / 2, p.y - bodyH(p) - p.size * 0.35, 7, { speed: 200, s: 9, life: 0.7, color: ['#FFD24D', '#FF9F43'] })
    }
    // back to what they were doing after a tumble
    if (p.atHome && p.mode === Mode.PERCH && p.townAct && p.act === Act.IDLE) p.setAct(p.townAct, 0, p.townProp)
  }
}
onFrame(() => {
  const r = town.getBoundingClientRect()
  if (r.bottom < -200 || r.top > innerHeight + 200) return
  const u = clamp(1 - (r.top + r.height) / (innerHeight + r.height), 0, 1)
  const span = track.clientWidth - innerWidth
  track.style.transform = `translate3d(${(-span * u).toFixed(1)}px,0,0)`
})

// ======================================================================== make it yours
const dressEl = $('#dress')
const dressZone = new Zone(dressEl, { priority: 4, gazeReach: 900, floorInset: 36 })
let model = null
function dressModel() {
  if (model) dressZone.remove(model)
  const pack = packById(prefs.pack)
  model = makePet(pack.members[0], 0, clamp(dressEl.clientWidth * 0.26, 90, 140))
  dressZone.add(model, { ledge: null, ux: 0.5, kind: 'sit', dy: -36 })
  model.tryHat = curHat
  hatChips()
}
const HATS = [
  [Hat.NONE, 0], [Hat.CROWN, 0xFFFFC93C], [Hat.PARTY, 0xFFF2467D], [Hat.BEANIE, 0xFF5B8DEF], [Hat.FLOWER_CROWN, 0xFFFF8FB1],
  [Hat.HEADPHONES, 0xFF2B2235], [Hat.CHEF, 0xFFFFFFFF], [Hat.SANTA, 0xFFE63946], [Hat.WITCH, 0xFF6B4FA0], [Hat.BOW, 0xFFF2467D],
  [Hat.CAP, 0xFF2BA3A3], [Hat.SPACE, 0xFFF2F4F8], [Hat.HARDHAT, 0xFFFFD23F], [Hat.TIARA, 0xFFB9A4FF],
]
let curHat = null
function hatChips() {
  const box = $('#hats'); box.innerHTML = ''
  for (const [h, col] of HATS) {
    const b = document.createElement('button'); b.className = 'hat'
    b.setAttribute('aria-label', h === Hat.NONE ? 'No hat' : h.name.toLowerCase().replace('_', ' '))
    b.setAttribute('aria-pressed', curHat === h ? 'true' : 'false')
    const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); b.append(cv); box.append(b)
    portrait(cv, model.member, { w: 66, h: 66, zoom: 0.62, foot: 1.12, hat: h, hatColor: col, eyes: Eyes.HAPPY, mouth: Mouth.CAT })
    b.addEventListener('click', () => {
      curHat = h; model.tryHat = h; model.tryHatColor = col
      $$('.hat', box).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'))
      if (model.mode === Mode.PERCH && !calm()) dressZone.jump(model, dressZone.anchor(model), { h: model.size * 0.9, dur: 0.5, then: () => { dressZone.arrive(model); model.setAct(Act.POSE, 1.4) } })
      dressZone.fx.burst('spark', model.x, model.y - bodyH(model) - model.size * 0.2, 9, { speed: 170, s: 9, life: 0.8, color: ['#FFD24D', '#F2467D', '#8EC5FF'] })
    })
  }
}
dressModel()
onPrefs((k) => { if (k === 'pack') dressModel() })
// styles + looks reflect what's chosen
function syncChoices() {
  $$('.styles button').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.style || null) === (prefs.style || null) ? 'true' : 'false'))
  $$('.look').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lookTo === (document.documentElement.dataset.look || 'sweet') ? 'true' : 'false'))
}
for (const b of $$('.styles button')) b.addEventListener('click', () => {
  setPref('style', b.dataset.style || null); syncChoices()
  for (const z of [heroZone, storyZone, stageZone, careZone, townZone, dressZone, priceZone, floorZone, navZone]) if (z) for (const p of z.pets) { p.kick(0.6); z.fx.burst('spark', p.headX(), p.headY(), 3, { speed: 90, s: 7, life: 0.5, color: '#FFD24D' }) }
})
onPrefs((k) => { if (k === 'look' || k === 'style') syncChoices() })
syncChoices()

// ======================================================================== the price, with a Floof hanging off the $
const band = $('#priceband')
const priceZone = new Zone(band, { priority: 3, gazeReach: 900 })
const dollar = priceZone.ledge($('#dollar'), { inset: 0, solid: false })
const cents = priceZone.ledge($('.bigprice .cents'), { inset: 6 })
function priceFit() {
  const d = $('#dollar'), fs = fontPx(d)
  dollar.bottomInset = d.getBoundingClientRect().height - (baselineOf(d) + fs * 0.08)
  letterLedge(cents)
  for (const p of priceZone.pets) { if (p.home && p.home.ledge === cents) onLetters(p.home); if (p.atHome) priceZone.snapHome(p) }
}
addEventListener('resize', () => priceFit())
function priceFolk() {
  for (const p of priceZone.pets.slice()) priceZone.remove(p)
  const fs = fontPx($('.bigprice'))
  priceFit()
  const pack = packById(prefs.pack)
  const s = clamp(fs * 0.3, 44, 88)
  const a = makePet(pack.members[1], 1, s); a.gripHalf = 0.15
  priceZone.add(a, { ledge: dollar, ux: 0.5, kind: 'hang' })
  const b = makePet(pack.members[2], 2, s * 0.9)
  priceZone.add(b, onLetters({ ledge: cents, ux: 0.62, kind: 'sit' }))
  b.setAct(Act.SIGN, 0, Prop.COIN)
}
priceFolk()
onPrefs((k) => { if (k === 'pack') priceFolk() })

// ======================================================================== the floor: everybody hangs out down here
const floorEl = $('#floor')
const floorZone = new Zone(floorEl, { priority: 2, gazeReach: 800, inset: [0, 0, 0, 0] })
function floorFolk() {
  for (const p of floorZone.pets.slice()) floorZone.remove(p)
  const pack = packById(prefs.pack)
  const s = clamp(innerWidth / 16, 52, 86)
  const n = small() ? 3 : 4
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

scrollSwing([heroZone, priceZone])

// handy when poking at the page from the console
window.floofs = { heroZone, storyZone, stageZone, careZone, townZone, dressZone, priceZone, floorZone }
