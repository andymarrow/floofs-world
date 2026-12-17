// The PC on the download page: a flat Windows laptop with Floofs living on it, like they do on a real one. On a
// PC the bar is at the bottom, so they sit on it: one naps on the clock, one sits on the Wi-Fi or the battery, one
// keeps the Start button company, and the rest ride the windows or wander the taskbar. Now and then one moves
// somewhere else. Drag a window and whoever sits on it rides along; rub one slowly with the pointer and it falls in love.
import { Act, calm, clamp, onPrefs, makePet, pick, rand } from '../world/core.js'
import { Zone } from '../world/zone.js'
import { $ } from './common.js'
import { memberOf, rubs, move, settled, dragWindows } from './mac-scene.js'

export function winScene() {
  const scr = $('#wl-scr')
  if (!scr) return null
  const zone = new Zone(scr, { priority: 6, gazeReach: 900, floorInset: 0 })
  const task = $('.wl-task', scr)
  const L = {
    clock: zone.ledge($('#wl-clock'), { inset: 2 }),
    batt: zone.ledge($('.wl-batt', scr), { inset: 0 }),
    wifi: zone.ledge($('.wl-wifi', scr), { inset: 0 }),
    start: zone.ledge($('.wl-start b', scr), { inset: 0 }),
    task: zone.ledge(task, { inset: 10 }),
    notes: zone.ledge($('.wl-win--notes', scr), { inset: 10 }),
    photo: zone.ledge($('.wl-win--photo', scr), { inset: 10 }),
  }
  // `small`: the little icons by the clock take a smaller Floof
  const spots = [
    { ledge: L.clock, ux: 0.5, kind: 'sit', small: true },
    { ledge: L.wifi, ux: 0.5, kind: 'sit', small: true }, { ledge: L.batt, ux: 0.5, kind: 'sit', small: true },
    { ledge: L.start, ux: 0.5, kind: 'sit', small: true },
    { ledge: L.task, ux: 0.05, kind: 'sit' }, { ledge: L.task, ux: 0.2, kind: 'sit' }, { ledge: L.task, ux: 0.66, kind: 'sit' },
    { ledge: L.notes, ux: 0.16, kind: 'sit' }, { ledge: L.notes, ux: 0.5, kind: 'sit' }, { ledge: L.notes, ux: 0.86, kind: 'sit' },
    { ledge: L.photo, ux: 0.22, kind: 'sit' }, { ledge: L.photo, ux: 0.76, kind: 'sit' },
  ]
  const start = [0, 1, 3, 8, 11]
  let size = 40

  function squad() {
    for (const p of zone.pets.slice()) zone.remove(p)
    size = clamp(scr.clientWidth / 17, 24, 64)
    start.forEach((k, i) => {
      const spot = spots[k]
      const p = makePet(memberOf(i), i, spot.small ? size * 0.82 : size)
      zone.add(p, spot)
      p.facing = i % 2 ? -1 : 1
    })
    // the one on the clock is asleep
    zone.pets[0].setAct(Act.SLEEP, 14)
  }
  squad()
  onPrefs((k) => { if (k === 'pack') squad() })
  let lastW = scr.clientWidth
  new ResizeObserver(() => { const w = scr.clientWidth; if (Math.abs(w - lastW) > 40) { lastW = w; squad() } }).observe(scr)

  // a spot is free when nobody lives on it or right next to it (the icons by the clock are close together)
  const at = (s) => { const l = s.ledge; return { x: l.l + (l.r - l.l) * s.ux, y: l.top } }
  const free = (s, p) => zone.pets.every((q) => {
    if (q === p || !q.home) return true
    if (q.home === s) return false
    const a = at(s), b = at(q.home)
    return Math.abs(a.x - b.x) > size * 1.25 || Math.abs(a.y - b.y) > size
  })
  function roam() {
    const who = zone.pets.filter((p) => settled(p) && p.act === Act.IDLE)
    if (!who.length) return
    const p = pick(who)
    const to = spots.filter((s) => s.ledge !== p.home.ledge && free(s, p))
    if (to.length) move(zone, p, pick(to))
  }

  // drag a window by its bar: whoever sits on it rides along. The taskbar stays on top, and a window stays low
  // enough for whoever sits on it to be seen.
  dragWindows(scr, {
    win: '.wl-win', bar: '.wl-wbar', zMax: 4,
    minY: () => size * 0.9,
    maxY: (r, bar) => r.height - task.offsetHeight - bar.offsetHeight - 2,
  })

  rubs(zone)

  // the clock tells the real time, with the date under it
  const time = $('#wl-time'), date = $('#wl-date')
  const tell = () => {
    const d = new Date()
    time.textContent = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    date.textContent = d.toLocaleDateString('en-US')
  }
  tell(); setInterval(tell, 15000)

  let roamT = 3
  zone.tick = (dt) => {
    if (calm() || !zone.visible) return
    roamT -= dt
    if (roamT <= 0) { roamT = rand(4.5, 7.5); roam() }
    // whoever is on the clock dozes off
    for (const p of zone.pets) {
      if (p.home && p.home.ledge === L.clock && settled(p) && p.act === Act.IDLE && Math.random() < dt * 0.4) p.setAct(Act.SLEEP, rand(9, 15))
    }
  }

  return {
    zone,
    cheer() { for (const p of zone.pets) if (settled(p)) { p.kick(0.6); p.setAct(pick([Act.WAVE, Act.GIGGLE]), 1.4) } },
  }
}
