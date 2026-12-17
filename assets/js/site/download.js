// The download page: a phone, a Mac or a PC (it opens on the one you're on), each button pointing at the newest app,
// the phone clips playing while you can see them, and Floofs about: on the three device cards, around the phone
// steps, and living in a little Mac and a little PC you can play with (see mac-scene.js and win-scene.js).
import { Act, Mode, calm, clamp, prefs, onPrefs, makePet, packById } from '../world/core.js'
import { Zone } from '../world/zone.js'
import { boot, footFloor, $, $$ } from './common.js'
import { shop } from './shop.js'
import { count } from './count.js'
import { macScene, macTiles, deviceCards } from './mac-scene.js'
import { winScene } from './win-scene.js'

boot()
footFloor()
const MAC_PKG = /^https:\/\/github\.com\/andymarrow\/thematic\/releases\/download\/[\w.-]+\/Floofs\.pkg$/
const WIN_EXE = /^https:\/\/github\.com\/andymarrow\/thematic\/releases\/download\/[\w.-]+\/Floofs-Setup\.exe$/
// Floofs for Windows isn't out yet: the PC tab says it's coming, its install steps stay hidden and PCs open on the
// phone. When it's out: set this to false, turn #get-win back into the download link and unhide .win-later.
const WIN_SOON = true
shop().then((info) => {
  if (!info) return
  if (info.apk && /^download\/[\w.-]+\.apk$/.test(info.apk)) {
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
  }
  const mac = info.mac
  if (mac && MAC_PKG.test(mac.url || '')) {
    $('#get-mac').href = mac.url
    if (mac.size) $('#get-mac-meta').textContent = Math.round(mac.size / 1048576) + ' MB · Any Mac with macOS 11 or newer, Apple chip or Intel'
    if (/^[0-9a-f]{64}$/.test(mac.sha256 || '')) {
      $('#mac-sha').textContent = mac.sha256
      $('#mac-sha').hidden = $('#mac-sha-row').hidden = false
    }
  }
  const pc = info.windows
  if (pc && !WIN_SOON && WIN_EXE.test(pc.url || '')) {
    $('#get-win').href = pc.url
    if (pc.size) $('#get-win-meta').textContent = Math.round(pc.size / 1048576) + ' MB · Windows 10 and 11'
    if (/^[0-9a-f]{64}$/.test(pc.sha256 || '')) {
      $('#win-sha').textContent = pc.sha256
      $('#win-sha').hidden = $('#win-sha-row').hidden = false
    }
  }
})
// the QR is for people on a computer; on a phone the button is right there
if (/Android/i.test(navigator.userAgent)) $('#get-qr').hidden = true

// ------------------------------------------------------------------ phone, Mac or PC
const KINDS = ['phone', 'mac', 'windows']
const tabs = { phone: $('#tab-phone'), mac: $('#tab-mac'), windows: $('#tab-win') }
const panels = { phone: $('#for-phone'), mac: $('#for-mac'), windows: $('#for-windows') }
const cards = deviceCards()
let shown = null, mac = null, tiles = null, pc = null
function show(which, byHand) {
  if (shown === which) return
  shown = which
  for (const k of KINDS) {
    const on = k === which
    tabs[k].setAttribute('aria-selected', String(on))
    tabs[k].tabIndex = on ? 0 : -1
    panels[k].hidden = !on
  }
  // the little Mac only wakes up once someone looks at it
  if (which === 'mac' && !mac) { mac = macScene(); tiles = macTiles() }
  if (which === 'windows' && !pc) pc = winScene()
  if (byHand) {
    history.replaceState(null, '', '#' + which)
    if (cards) cards.cheer(which)
  }
}
function fromHash() {
  const h = location.hash.slice(1)
  if (KINDS.includes(h)) return h
  const el = h && document.getElementById(h)
  return (el && KINDS.find((k) => panels[k].contains(el))) || null
}
const onAMac = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints < 2
const onAPC = /Windows/i.test(navigator.userAgentData?.platform || '') || /Windows/.test(navigator.userAgent)
show(fromHash() || (onAMac ? 'mac' : onAPC && !WIN_SOON ? 'windows' : 'phone'))
for (const k of KINDS) tabs[k].addEventListener('click', (e) => { e.preventDefault(); show(k, true) })
$('.devs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  const k = KINDS[(KINDS.indexOf(shown) + (e.key === 'ArrowRight' ? 1 : KINDS.length - 1)) % KINDS.length]
  show(k, true)
  tabs[k].focus()
})
addEventListener('hashchange', () => { const k = fromHash(); if (k) show(k) })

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
const zone = new Zone($('#for-phone'), { inset: [90, 0, 0, 0], priority: 6, gazeReach: 700 })
const btn = zone.ledge($('#get'), { inset: 12 })
const phone = zone.ledge($('.clip--hero .ph'), { inset: 22 })
const steps = $$('#for-phone .shots .scr').map((el) => zone.ledge(el, { inset: 14 }))

function squad() {
  for (const p of zone.pets.slice()) zone.remove(p)
  const pack = packById(prefs.pack)
  const small = innerWidth < 720
  const s = clamp(innerWidth / 26, 38, 54)
  const spots = [
    { ledge: btn, ux: 0.82, kind: 'hang', size: s * 0.78 },
    { ledge: phone, ux: 0.3, kind: 'sit', size: s },
    { ledge: small ? steps[0] : steps[2], ux: 0.72, kind: 'sit', size: s * 0.9 },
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
$('#get-mac').addEventListener('click', () => {
  count('get')
  if (mac) mac.cheer()
})
$('#get-win').addEventListener('click', () => {
  const b = $('#get-win')
  if (WIN_SOON) { b.classList.remove('wiggle'); void b.offsetWidth; b.classList.add('wiggle'); return }
  count('get')
  if (pc) pc.cheer()
})
