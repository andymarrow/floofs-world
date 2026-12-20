// The download page: a phone, a Mac, a Windows PC or a Linux PC (it opens on the one you're on), each button pointing
// at the newest app, the phone clips playing while you can see them, and Floofs about: on the four device cards,
// around the phone steps, and living in a little Mac, a little PC and a little Linux PC you can play with (see
// mac-scene.js, win-scene.js and linux-scene.js).
import { Act, Mode, calm, clamp, prefs, onPrefs, makePet, packById } from '../world/core.js'
import { Zone } from '../world/zone.js'
import { boot, footFloor, $, $$ } from './common.js'
import { shop } from './shop.js'
import { count } from './count.js'
import { macScene, macTiles, deviceCards } from './mac-scene.js'
import { winScene } from './win-scene.js'
import { linuxScene } from './linux-scene.js'

boot()
footFloor()
const MAC_PKG = /^https:\/\/github\.com\/andymarrow\/thematic\/releases\/download\/[\w.-]+\/Floofs\.pkg$/
const WIN_EXE = /^https:\/\/github\.com\/andymarrow\/thematic\/releases\/download\/[\w.-]+\/Floofs-Setup\.exe$/
const LX_FILE = { any: /\.AppImage$/, deb: /\.deb$/, rpm: /\.rpm$/, arch: /\.pkg\.tar\.zst$/ }
const lxOk = (url, kind) => /^https:\/\/github\.com\/andymarrow\/thematic\/releases\/download\/[\w.-]+\/[\w.-]+$/.test(url || '') && LX_FILE[kind].test(url)

// Linux: four files. One big button for the one most people want, and the others as small links under it.
// Ubuntu and Mint (and Debian, Pop!_OS, Zorin, elementary) take the .deb, Fedora and openSUSE the .rpm, Arch and
// Omarchy (and Manjaro, EndeavourOS, CachyOS) Arch's package, and any other Linux the AppImage. Only Firefox says which
// Linux it runs on, so the .deb leads unless it says Fedora or SUSE.
const LX = {
  deb: { big: 'Ubuntu and Mint', small: 'Ubuntu or Mint', who: 'Ubuntu, Linux Mint, Debian, Pop!_OS, Zorin and elementary' },
  rpm: { big: 'Fedora and openSUSE', small: 'Fedora or openSUSE', who: 'Fedora and openSUSE' },
  arch: { big: 'Arch and Omarchy', small: 'Arch or Omarchy', who: 'Arch, Omarchy, Manjaro, EndeavourOS and CachyOS' },
  any: { small: 'Any other Linux' },
}
const lxLead = /Fedora|SUSE|Red Hat/i.test(navigator.userAgent) ? 'rpm' : 'deb'
const lxLinks = [$('#get-linux'), $('#get-linux-b'), $('#get-linux-c'), $('#get-linux-d')]
const lxSize = {}
function lxShow() {
  const order = [lxLead, ...['deb', 'rpm', 'arch', 'any'].filter((k) => k !== lxLead)]
  const lead = LX[lxLead]
  lxLinks.forEach((a, i) => { a.dataset.file = order[i] })
  $('#get-linux-label').textContent = 'Download for ' + lead.big
  $('#get-linux-meta').textContent = (lxSize[lxLead] ? Math.round(lxSize[lxLead] / 1048576) + ' MB · ' : '') + lead.who
  for (let i = 1; i < lxLinks.length; i++) lxLinks[i].textContent = LX[order[i]].small
}
const lxHref = Object.fromEntries(lxLinks.map((a) => [a.dataset.file, a.href]))
function lxHrefs() { for (const a of lxLinks) a.href = lxHref[a.dataset.file] }
if (lxLead !== 'deb') { lxShow(); lxHrefs() }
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
  if (pc && WIN_EXE.test(pc.url || '')) {
    $('#get-win').href = pc.url
    if (pc.size) $('#get-win-meta').textContent = Math.round(pc.size / 1048576) + ' MB · Windows 10 and 11'
    if (/^[0-9a-f]{64}$/.test(pc.sha256 || '')) {
      $('#win-sha').textContent = pc.sha256
      $('#win-sha').hidden = $('#win-sha-row').hidden = false
    }
  }
  // "linux": { version, code, url (the AppImage), deb, rpm, arch }, and once they're out: size and sha256 for the
  // AppImage, deb_size, deb_sha256, rpm_size, rpm_sha256, arch_size and arch_sha256 for the others
  const lx = info.linux
  if (lx) {
    const files = {
      any: [lx.url, lx.size, lx.sha256], deb: [lx.deb, lx.deb_size, lx.deb_sha256], rpm: [lx.rpm, lx.rpm_size, lx.rpm_sha256],
      arch: [lx.arch, lx.arch_size, lx.arch_sha256],
    }
    for (const [k, [url, size, sha]] of Object.entries(files)) {
      if (!lxOk(url, k)) continue
      lxHref[k] = url
      if (size) lxSize[k] = size
      if (/^[0-9a-f]{64}$/.test(sha || '')) {
        $('#lx-sha-' + k).textContent = sha
        $('#lx-sha-' + k).hidden = $('#lx-sha-' + k + '-row').hidden = false
      }
    }
    lxShow(); lxHrefs()
  }
})
// the QR is for people on a computer; on a phone the button is right there
if (/Android/i.test(navigator.userAgent)) $('#get-qr').hidden = true

// ------------------------------------------------------------------ phone, Mac, Windows or Linux
const KINDS = ['phone', 'mac', 'windows', 'linux']
const tabs = { phone: $('#tab-phone'), mac: $('#tab-mac'), windows: $('#tab-win'), linux: $('#tab-linux') }
const panels = { phone: $('#for-phone'), mac: $('#for-mac'), windows: $('#for-windows'), linux: $('#for-linux') }
const cards = deviceCards()
let shown = null, mac = null, tiles = null, pc = null, lin = null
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
  if (which === 'linux' && !lin) lin = linuxScene()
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
// Linux, but not Android, and not an Android tablet asking for the computer version of the page
const onLinux = (navigator.userAgentData?.platform === 'Linux' || (/Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent))) && navigator.maxTouchPoints < 2
show(fromHash() || (onAMac ? 'mac' : onAPC ? 'windows' : onLinux ? 'linux' : 'phone'))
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
  count('get-phone')
  for (const p of zone.pets) if (p.mode === Mode.PERCH) p.setAct(Act.CELEBRATE, 2.6)
})
$('#get-mac').addEventListener('click', () => {
  count('get-mac')
  if (mac) mac.cheer()
})
$('#get-win').addEventListener('click', () => {
  count('get-win')
  if (pc) pc.cheer()
})
for (const a of lxLinks) a.addEventListener('click', () => {
  count('get-linux')
  if (lin) lin.cheer()
})
