// The Mac on the download page: a flat MacBook with Floofs living on it, like they do on a real one. They hang off
// the menu-bar clock, sit on the Dock and ride the windows; now and then one moves somewhere else. Drag a window and
// whoever sits on it rides along. Rub one slowly with the pointer and it falls in love; type and someone hops onto
// the notes to help (what you type shows up in them). Plus three small scenes for the things only a Mac gets.
import { Act, Mode, Perch, calm, clamp, prefs, onPrefs, makePet, packById, pick, rand } from '../world/core.js'
import { Zone, anyZoneBusy } from '../world/zone.js'
import { $, $$ } from './common.js'

export const memberOf = (i) => { const pack = packById(prefs.pack); return pack.members[i % pack.members.length] }

/** Rubbing with the pointer: enough slow strokes over one Floof and it's in love. */
export function rubs(zone, onLove) {
  let lx = 0, ly = 0, seen = false, cool = 0
  const rub = new Map()
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || anyZoneBusy() || !zone.visible) { seen = false; return }
    const x = e.clientX - zone.ox, y = e.clientY - zone.oy
    const d = seen ? Math.hypot(x - lx, y - ly) : 0
    lx = x; ly = y; seen = true
    const p = zone.hit(x, y)
    if (!p || p.mode !== Mode.PERCH || d > 120) return
    const r = (rub.get(p) || 0) + d
    rub.set(p, r)
    if (r < 150 || performance.now() < cool) return
    rub.set(p, 0)
    cool = performance.now() + 2200
    love(zone, p)
    if (onLove) onLove(p)
  }, { passive: true })
}
export function love(zone, p) {
  p.kick(0.5)
  p.setAct(Act.LOVE, 1.8)
  if (!calm()) zone.fx.burst('heart', p.headX(), p.headY(), 4, { speed: 110, s: p.size * 0.1, life: 1.1, color: ['#F2467D', '#FF8FB1'] })
}

/** Sends `p` to a new spot: it walks, hops or floats there. */
export function move(zone, p, spot) {
  p.home = spot
  p.atHome = false
  if (p.act !== Act.IDLE) p.setAct(Act.IDLE, 0)
  zone.goHome(p)
}
export const settled = (p) => p.mode === Mode.PERCH && p.atHome && !p.puppet

/** Windows you can drag by their bar; whoever sits on one rides along. `minY`/`maxY` keep them on the screen. */
export function dragWindows(scr, { win: winSel, bar: barSel, zMax, minY, maxY }) {
  let top = 3
  for (const win of $$(winSel, scr)) {
    const bar = $(barSel, win)
    bar.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || anyZoneBusy()) return
      e.preventDefault()
      win.style.zIndex = String(top = Math.min(top + 1, zMax))
      const r = scr.getBoundingClientRect(), w = win.getBoundingClientRect()
      const dx = e.clientX - w.left, dy = e.clientY - w.top
      bar.setPointerCapture(e.pointerId)
      const go = (ev) => {
        const x = clamp(ev.clientX - r.left - dx, -w.width * 0.5, r.width - w.width * 0.5)
        const y = clamp(ev.clientY - r.top - dy, minY(), maxY(r, bar))
        win.style.left = (x / r.width * 100).toFixed(2) + '%'
        win.style.top = (y / r.height * 100).toFixed(2) + '%'
      }
      const stop = () => { bar.removeEventListener('pointermove', go); bar.removeEventListener('pointerup', stop); bar.removeEventListener('pointercancel', stop) }
      bar.addEventListener('pointermove', go)
      bar.addEventListener('pointerup', stop)
      bar.addEventListener('pointercancel', stop)
    })
  }
}

// ------------------------------------------------------------------ the MacBook
export function macScene() {
  const scr = $('#mb-scr')
  if (!scr) return null
  const zone = new Zone(scr, { priority: 6, gazeReach: 900, floorInset: 0 })
  const L = {
    clock: zone.ledge($('#mb-clock'), { inset: 2 }),
    batt: zone.ledge($('.mb-batt'), { inset: 0 }),
    notes: zone.ledge($('.mb-win--notes'), { inset: 10 }),
    photo: zone.ledge($('.mb-win--photo'), { inset: 10 }),
    dock: zone.ledge($('.mb-dock'), { inset: 8 }),
  }
  const spots = [
    { ledge: L.clock, ux: 0.5, kind: 'hang' }, { ledge: L.batt, ux: 0.5, kind: 'hang' },
    { ledge: L.notes, ux: 0.16, kind: 'sit' }, { ledge: L.notes, ux: 0.5, kind: 'sit' }, { ledge: L.notes, ux: 0.86, kind: 'sit' },
    { ledge: L.photo, ux: 0.22, kind: 'sit' }, { ledge: L.photo, ux: 0.76, kind: 'sit' },
    { ledge: L.dock, ux: 0.1, kind: 'sit' }, { ledge: L.dock, ux: 0.36, kind: 'sit' }, { ledge: L.dock, ux: 0.64, kind: 'sit' }, { ledge: L.dock, ux: 0.92, kind: 'sit' },
  ]
  const start = [0, 3, 6, 7, 9]
  let buddy = null, napper = null

  function squad() {
    for (const p of zone.pets.slice()) zone.remove(p)
    buddy = null
    const s = clamp(scr.clientWidth / 17, 24, 64)
    start.forEach((k, i) => {
      const spot = spots[k]
      const p = makePet(memberOf(i), i, spot.kind === 'hang' ? s * 0.8 : s)
      zone.add(p, spot)
      p.facing = i % 2 ? -1 : 1
    })
    // someone always naps
    napper = zone.pets[4] || null
    if (napper) napper.setAct(Act.SLEEP, 14)
  }
  squad()
  onPrefs((k) => { if (k === 'pack') squad() })
  let lastW = scr.clientWidth
  new ResizeObserver(() => { const w = scr.clientWidth; if (Math.abs(w - lastW) > 40) { lastW = w; squad() } }).observe(scr)

  const taken = (spot) => zone.pets.some((p) => p.home === spot)
  function roam() {
    const who = zone.pets.filter((p) => settled(p) && p.act === Act.IDLE && p !== buddy)
    if (!who.length) return
    const p = pick(who)
    const free = spots.filter((s) => !taken(s) && s.ledge !== p.home.ledge)
    if (free.length) move(zone, p, pick(free))
  }

  // typing: a buddy hops onto the notes and types along; what you type shows up in the notes
  const typed = $('#mb-typed')
  let text = '', auto = 0, autoAt = 0, typingT = 0, sinceKey = 99, demo = false, line = '', pos = 0
  const DEMO = ['feed the floofs', 'nap at 3', 'buy more snacks', 'pet everyone']
  function key(ch) {
    if (ch === '\b') text = text.slice(0, -1)
    else text = (text + ch).slice(-26)
    typed.textContent = text
    typingT = 0
    if (!buddy || buddy.home.ledge !== L.notes) {
      const on = zone.pets.find((p) => p.home && p.home.ledge === L.notes && p.home.kind === 'sit')
      if (on) buddy = on
      else {
        const who = zone.pets.filter(settled).sort((a, b) => Math.abs(a.x - L.notes.l) - Math.abs(b.x - L.notes.l))[0]
        const spot = spots.find((s) => s.ledge === L.notes && !taken(s))
        if (who && spot) { buddy = who; move(zone, who, spot) }
      }
    }
    if (buddy && settled(buddy) && buddy.act !== Act.TYPE) buddy.setAct(Act.TYPE, 1.3)
    else if (buddy && buddy.act === Act.TYPE) buddy.actT = Math.min(buddy.actT, 0.2)
  }
  addEventListener('keydown', (e) => {
    if (!zone.visible || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return
    const ch = e.key === 'Backspace' ? '\b' : e.key.length === 1 ? e.key : ''
    if (!ch) return
    if (demo) { text = ''; demo = false }
    sinceKey = 0
    key(ch)
  })

  // drag a window by its bar: whoever sits on it rides along
  dragWindows(scr, {
    win: '.mb-win', bar: '.mb-wbar', zMax: 5,
    minY: () => $('.mb-bar', scr).offsetHeight,
    maxY: (r, bar) => r.height - bar.offsetHeight - 6,
  })

  rubs(zone)

  // the clock tells the real time
  const clockEl = $('#mb-clock')
  const tell = () => {
    const d = new Date()
    clockEl.textContent = d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '')
  }
  tell(); setInterval(tell, 15000)

  let roamT = 3
  zone.tick = (dt) => {
    if (calm() || !zone.visible) return
    sinceKey += dt; typingT += dt
    roamT -= dt
    if (roamT <= 0) { roamT = rand(4.5, 7.5); roam() }
    // nobody typing for a while: the notes type themselves now and then
    if (sinceKey > 6) {
      autoAt -= dt
      if (autoAt <= 0) {
        if (!demo) { text = ''; demo = true; line = DEMO[auto++ % DEMO.length]; pos = 0 }
        if (pos < line.length) { key(line[pos++]); autoAt = rand(0.09, 0.24) }
        else if (pos === line.length) { pos++; autoAt = 2.6 }
        else { text = ''; typed.textContent = ''; demo = false; autoAt = 1.4 }
      }
    }
    // the buddy goes back to its business after a while without typing
    if (buddy && typingT > 9 && settled(buddy)) buddy = null
    // the napper keeps napping, wherever it ends up
    if (napper && napper !== buddy && settled(napper) && napper.act === Act.IDLE && Math.random() < dt * 0.05) napper.setAct(Act.SLEEP, rand(9, 15))
  }

  return {
    zone,
    cheer() { for (const p of zone.pets) if (settled(p)) { p.kick(0.6); p.setAct(pick([Act.WAVE, Act.GIGGLE]), 1.4) } },
  }
}

// ------------------------------------------------------------------ only on a Mac: rub, type, nap
export function macTiles() {
  const host = $('#tiles')
  if (!host) return null
  const zone = new Zone(host, { inset: [70, 0, 0, 0], priority: 5, gazeReach: 500, floor: false })
  const rubShelf = zone.ledge($('#tile-rub .tm-shelf'), { inset: 18 })
  const typeWin = zone.ledge($('#tile-type .tm-win'), { inset: 16 })
  const napShelf = zone.ledge($('#tile-nap .tm-shelf'), { inset: 18 })
  const stages = $$('.tm-stage', host)
  const hovered = (i) => stages[i].matches(':hover')
  let rubP, typeP, napP

  function squad() {
    for (const p of zone.pets.slice()) zone.remove(p)
    const s = clamp(stages[0].clientWidth / 4.4, 40, 76)
    rubP = zone.add(makePet(memberOf(1), 0, s), { ledge: rubShelf, ux: 0.5, kind: 'sit' })
    typeP = zone.add(makePet(memberOf(2), 1, s * 0.92), { ledge: typeWin, ux: 0.68, kind: 'sit' })
    napP = zone.add(makePet(memberOf(3), 2, s), { ledge: napShelf, ux: 0.42, kind: 'sit' })
    typeP.facing = -1
    nap(napP)
  }
  function nap(p) {
    p.setAct(Act.SLEEP, rand(6, 8))
    p.then = (q) => wake(q)
  }
  function wake(p) {
    p.kick(0.6)
    p.setAct(Act.SURPRISED, 0.5)
    p.then = (q) => { q.setAct(Act.STRETCH, 1.4); q.then = (r) => { r.setAct(Act.WAVE, 1.5); r.then = (s) => nap(s) } }
  }
  squad()
  onPrefs((k) => { if (k === 'pack') squad() })

  rubs(zone)
  // coming back to the sleepy one wakes it
  stages[2].addEventListener('pointerenter', () => { if (napP && napP.act === Act.SLEEP) wake(napP) })

  let rubT = 1.6, typeT = 0
  zone.tick = (dt) => {
    if (calm() || !zone.visible) return
    // the drawn pointer strokes the first one, unless you're doing it yourself
    rubT -= dt
    if (rubT <= 0) { rubT = 2.6; if (!hovered(0) && settled(rubP) && rubP.act === Act.IDLE) love(zone, rubP) }
    typeT -= dt
    if (typeT <= 0) { typeT = 1.2; if (settled(typeP) && (typeP.act === Act.IDLE || typeP.act === Act.TYPE)) typeP.setAct(Act.TYPE, 1.25) }
  }
  return { zone }
}

// ------------------------------------------------------------------ the four device cards
export function deviceCards() {
  const host = $('.devs')
  if (!host) return null
  const zone = new Zone(host, { inset: [80, 0, 0, 0], priority: 5, gazeReach: 600, floor: false })
  const batt = zone.ledge($('.dp-batt'), { inset: 0 })
  const dock = zone.ledge($('.dm-dock'), { inset: 6 })
  const win = zone.ledge($('.dm-win'), { inset: 8 })
  const pcWin = $('.dw-win') && zone.ledge($('.dw-win'), { inset: 8 })
  const task = $('.dw-task') && zone.ledge($('.dw-task'), { inset: 6 })
  const lxWin = $('.dl-win') && zone.ledge($('.dl-win'), { inset: 8 })
  const lxPanel = $('.dl-panel') && zone.ledge($('.dl-panel'), { inset: 4 })
  const pets = {}
  function squad() {
    for (const p of zone.pets.slice()) zone.remove(p)
    const s = clamp(host.clientWidth / 26, 26, 40)
    pets.phone = zone.add(makePet(memberOf(0), 0, s * 0.85), { ledge: batt, ux: 0.5, kind: 'hang' })
    pets.mac = zone.add(makePet(memberOf(2), 1, s), { ledge: win, ux: 0.7, kind: 'sit' })
    pets.mac2 = zone.add(makePet(memberOf(3), 2, s * 0.9), { ledge: dock, ux: 0.25, kind: 'sit' })
    pets.mac2.facing = -1
    if (pcWin) pets.pc = zone.add(makePet(memberOf(1), 3, s * 0.9), { ledge: pcWin, ux: 0.3, kind: 'sit' })
    if (task) { pets.pc2 = zone.add(makePet(memberOf(4), 4, s * 0.85), { ledge: task, ux: 0.84, kind: 'sit' }); pets.pc2.facing = -1 }
    if (lxWin) pets.lx = zone.add(makePet(memberOf(5), 5, s * 0.9), { ledge: lxWin, ux: 0.62, kind: 'sit' })
    if (lxPanel) pets.lx2 = zone.add(makePet(memberOf(6), 6, s * 0.8), { ledge: lxPanel, ux: 0.12, kind: 'sit' })
  }
  squad()
  onPrefs((k) => { if (k === 'pack') squad() })
  let lastW = host.clientWidth
  new ResizeObserver(() => { const w = host.clientWidth; if (Math.abs(w - lastW) > 40) { lastW = w; squad() } }).observe(host)
  return {
    zone,
    cheer(which) {
      const who = { phone: [pets.phone], mac: [pets.mac, pets.mac2], windows: [pets.pc, pets.pc2], linux: [pets.lx, pets.lx2] }[which] || []
      for (const p of who) {
        if (!p || p.mode !== Mode.PERCH) continue
        p.kick(0.7)
        if (p.stance === Perch.HANG) p.swingV += 2.4
        p.setAct(pick([Act.WAVE, Act.GIGGLE]), 1.3)
      }
    },
  }
}
