// The download page: the button always points at the newest app, the clips play while you can see them,
// and a few Floofs hang about on the page (grab one, fling it; press Download and they cheer).
import { Act, Mode, calm, clamp, prefs, onPrefs, makePet, packById } from '../world/core.js'
import { Zone } from '../world/zone.js'
import { boot, footFloor, $, $$ } from './common.js'
import { shop } from './shop.js'
import { count } from './count.js'

boot()
footFloor()
shop().then((info) => {
  if (!info || !info.apk || !/^download\/[\w.-]+\.apk$/.test(info.apk)) return
  $('#get').href = info.apk
  $('#get-v').textContent = info.version
  if (info.size) $('#get-meta').textContent = (info.size / 1048576).toFixed(1) + ' MB · Android 8 and newer'
  // the file's own fingerprint, and its VirusTotal report once it has been scanned there
  if (/^[0-9a-f]{64}$/.test(info.sha256 || '')) {
    $('#sha').textContent = info.sha256
    $('#sha').hidden = $('#sha-row').hidden = false
    if (info.virustotal) {
      $('#vt').href = 'https://www.virustotal.com/gui/file/' + info.sha256
      $('#vt-line').hidden = false
    }
  }
})
// the QR is for people on a computer; on a phone the button is right there
if (/Android/i.test(navigator.userAgent)) $('#get-qr').hidden = true

// ------------------------------------------------------------------ clips: play on screen, pause off it
const held = new WeakSet()   // clips someone paused by tapping stay paused until tapped again
const seen = new IntersectionObserver((es) => {
  for (const e of es) {
    const v = e.target
    if (e.isIntersecting && !calm() && !held.has(v)) v.play().catch(() => {})
    else v.pause()
  }
}, { threshold: 0.4 })
for (const v of $$('video.play')) {
  seen.observe(v)
  v.addEventListener('click', () => {
    if (v.paused) { held.delete(v); v.play().catch(() => {}) } else { held.add(v); v.pause() }
  })
}

// ------------------------------------------------------------------ Floofs on the page
const zone = new Zone($('#top'), { inset: [90, 0, 0, 0], priority: 6, gazeReach: 700 })
const btn = zone.ledge($('#get'), { inset: 12 })
const phone = zone.ledge($('.clip--hero .ph'), { inset: 22 })
const cards = $$('.shots .scr').map((el) => zone.ledge(el, { inset: 14 }))

function squad() {
  for (const p of zone.pets.slice()) zone.remove(p)
  const pack = packById(prefs.pack)
  const small = innerWidth < 720
  const s = clamp(innerWidth / 26, 38, 54)
  const spots = [
    { ledge: btn, ux: 0.82, kind: 'hang', size: s * 0.78 },
    { ledge: phone, ux: 0.3, kind: 'sit', size: s },
    { ledge: small ? cards[0] : cards[2], ux: 0.72, kind: 'sit', size: s * 0.9 },
  ]
  spots.forEach((spot, i) => {
    const m = pack.members[(i + 1) % pack.members.length]
    const p = makePet(m, i, spot.size)
    zone.add(p, spot)
    p.facing = i % 2 ? -1 : 1
  })
}
squad()
onPrefs((k) => { if (k === 'pack') squad() })

// now and then they yawn, wave or stretch; they cheer when someone downloads
zone.tick = (dt) => {
  if (calm()) return
  zone.pets.forEach((p, i) => {
    if (p.mode !== Mode.PERCH || !p.atHome || p.act !== Act.IDLE) { p.idleT = 0; return }
    p.idleT = (p.idleT || 0) + dt
    if (p.idleT < 7 + i * 2.5) return
    p.idleT = 0
    const r = Math.random()
    if (r < 0.35) p.setAct(Act.YAWN, 1.4)
    else if (r < 0.6) p.setAct(Act.WAVE, 1.6)
    else if (r < 0.8) p.setAct(Act.STRETCH, 1.6)
  })
}
$('#get').addEventListener('click', () => {
  count('get')
  for (const p of zone.pets) if (p.mode === Mode.PERCH) p.setAct(Act.CELEBRATE, 2.6)
})
