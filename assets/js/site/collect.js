// Collect: a box opens, a creature hops out and shows its power. All 48 alongside, a few awake at a time.
import { Canvas, calm, onFrame, inView, budget, renderer, clamp } from '../world/core.js'
import { GiftShow } from '../floofs/gift-show.js'
import { Gift } from '../floofs/breeds.js'
import { Odds } from '../floofs/wilds.js'
import { Wilds, Tier, TIERS, tierHex, stillWild } from './creatures.js'

const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const later = (ms, fn) => setTimeout(fn, ms)
const rnd = Math.random
const RIBBON = '#F4EFE6'

const sec = $('#collect')
if (sec) collect()

function collect() {
  const spot = $('#spot'), cv = $('#spot-cv'), head = $('.spot-head', spot)
  const nameEl = $('#spot-name'), tierEl = $('#spot-tier'), powEl = $('#spot-power')
  const bigBox = $('#big-box'), minis = $$('.mini-box', spot), nextEl = $('#next-box'), nextIn = $('#next-in')
  const formBtns = $$('#forms button'), goldBtn = $('#gold'), foot = $('.spot-foot', spot)
  const finds = $('#finds'), legend = $('#tiers')

  const show = new GiftShow(renderer)
  let cur = null // { wild, form, gold }
  let W = 0, H = 0
  let visible = false, opening = false, dirty = true
  let left = minis.length, opened = 0
  let nextPlay = 0, nudgeIn = 2.5
  const met = new Set()

  // ------------------------------------------------------------------ the stage
  function layout() {
    const r = spot.getBoundingClientRect()
    W = r.width; H = r.height
    const d = Math.min(2, devicePixelRatio || 1)
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv._dpr = d
    const floorH = Math.round(clamp(H * 0.16, 76, 92))
    spot.style.setProperty('--floor', floorH + 'px')
    const size = clamp(Math.min(W * 0.27, H * 0.25), 64, 140)
    show.x = W / 2; show.y = H - floorH; show.size = size; show.room = W / 2 - size * 0.55
    spot.style.setProperty('--box', Math.round(size * 1.9) + 'px')
    dirty = true
  }

  function lookOf(c) { return Wilds.preview(c.wild.id, c.form, c.gold).look }

  function setCreature(c) {
    cur = c
    show.setLook(lookOf(c))
    show.hidden = false
    nameEl.textContent = c.wild.name
    tierEl.textContent = c.wild.tier.label
    tierEl.style.setProperty('--tier', tierHex(c.wild.tier))
    powEl.textContent = c.wild.gift === Gift.NONE ? c.wild.breed.name : c.wild.gift.word
    head.classList.add('on')
    const forms = Wilds.forms(c.wild.tier)
    for (const b of formBtns) {
      const f = +b.dataset.form
      b.disabled = f >= forms
      b.setAttribute('aria-pressed', String(f === c.form))
    }
    goldBtn.setAttribute('aria-pressed', String(c.gold))
    foot.classList.remove('off')
    for (const t of tiles) t.el.setAttribute('aria-pressed', String(t.wild === c.wild))
    dirty = true
  }

  /** Its power, or a hop for the ones without one. */
  function act() {
    if (!cur || opening || calm()) return
    if (cur.wild.gift === Gift.NONE) show.hop(); else show.play()
    nextPlay = 6.5
  }

  // ------------------------------------------------------------------ boxes
  function roll() {
    const first = opened === 0
    const r = rnd() * 100
    let t
    if (first) t = r < 70 ? Tier.RARE : r < 95 ? Tier.EPIC : Tier.SECRET // the first one is always something special
    else t = r < Odds.COMMON ? Tier.COMMON : r < Odds.COMMON + Odds.RARE ? Tier.RARE : r < 100 - Odds.SECRET ? Tier.EPIC : Tier.SECRET
    const all = Wilds.all.filter((w) => w.tier === t)
    const fresh = all.filter((w) => !met.has(w.id))
    const pool = fresh.length ? fresh : all
    const wild = pool[(rnd() * pool.length) | 0]
    met.add(wild.id)
    return { wild, form: 0, gold: !first && rnd() * Odds.GOLD_ONE_IN < 1 }
  }

  function useBox(mini) {
    if (opening || left <= 0) return
    const m = mini && !mini.classList.contains('used') ? mini : minis.filter((b) => !b.classList.contains('used')).pop()
    m.classList.add('used'); m.disabled = true
    left--
    const got = roll()
    opened++
    opening = true
    if (left === 0) later(700, startClock)

    if (calm()) {
      bigBox.hidden = true
      opening = false
      setCreature(got)
      return
    }
    const boxWasAway = bigBox.hidden
    if (cur) { show.poof(show.x, show.y - show.bodyH() * 0.5, show.size * 0.8); show.hidden = true }
    head.classList.remove('on'); foot.classList.add('off')
    spot.style.setProperty('--rib', RIBBON)
    bigBox.className = 'big-box'; bigBox.hidden = false
    void bigBox.offsetWidth
    if (boxWasAway) bigBox.classList.add('in')
    later(boxWasAway ? 420 : 0, () => {
      bigBox.classList.remove('in'); bigBox.classList.add('shake')
      later(330, () => spot.style.setProperty('--rib', tierHex(got.wild.tier)))
      later(640, () => {
        bigBox.classList.add('open')
        setCreature(got)
        const y = show.y - show.size * 0.5
        show.poof(show.x, y, show.size * 1.1)
        const c = got.wild.tier.color
        show.burst('STAR', show.x, y, show.size * 0.16, got.wild.tier === Tier.COMMON ? 6 : 12, 260 * show.dp, [c, 0xFFFFFFFF, c])
        if (got.gold) show.burst('SPARK', show.x, y, show.size * 0.12, 10, 200 * show.dp, [0xFFFFE7A0, 0xFFE7B84C])
        show.hop()
        nextPlay = 0.35
        later(460, () => { bigBox.hidden = true; bigBox.className = 'big-box'; opening = false })
      })
    })
  }

  // after the last box: when the next free one comes
  function startClock() {
    const until = Date.now() + 12 * 3600 * 1000
    nextEl.hidden = false
    const tick = () => {
      const s = Math.max(0, Math.round((until - Date.now()) / 1000))
      const p = (n) => String(n).padStart(2, '0')
      nextIn.textContent = `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`
    }
    tick(); setInterval(tick, 1000)
  }

  bigBox.addEventListener('click', () => useBox(null))
  for (const m of minis) m.addEventListener('click', () => useBox(m))
  cv.addEventListener('click', () => { if (cur && !show.busy && !show.hidden) act() })

  for (const b of formBtns) b.addEventListener('click', () => {
    if (!cur || opening || b.disabled) return
    cur = { ...cur, form: +b.dataset.form }
    setCreature(cur)
    if (!calm()) { show.poof(show.x, show.y - show.bodyH() * 0.5, show.size * 0.9); show.hop(); nextPlay = 4 }
  })
  goldBtn.addEventListener('click', () => {
    if (!cur || opening) return
    cur = { ...cur, gold: !cur.gold }
    setCreature(cur)
    if (!calm()) {
      if (cur.gold) show.burst('SPARK', show.x, show.y - show.bodyH() * 0.6, show.size * 0.12, 12, 200 * show.dp, [0xFFFFE7A0, 0xFFE7B84C, 0xFFFFFFFF])
      show.hop(); nextPlay = 4
    }
  })

  // ------------------------------------------------------------------ all 48
  for (const t of TIERS) {
    const s = document.createElement('span')
    s.style.setProperty('--tier', tierHex(t))
    s.append(document.createElement('i'), t.label + ' ', Object.assign(document.createElement('b'), { textContent: Wilds.count(t) }))
    legend.append(s)
  }
  const tiles = Wilds.all.map((wild) => {
    const el = document.createElement('button')
    el.type = 'button'; el.className = 'tile'
    el.style.setProperty('--tier', tierHex(wild.tier))
    const word = wild.gift === Gift.NONE ? wild.breed.name : wild.gift.word
    el.title = word
    el.setAttribute('aria-label', `${wild.name}, ${wild.tier.label}, ${word}`)
    el.setAttribute('aria-pressed', 'false')
    const tc = document.createElement('canvas'); tc.setAttribute('aria-hidden', 'true')
    const nm = document.createElement('span'); nm.textContent = wild.name
    el.append(tc, nm); finds.append(el)
    const tile = { el, cv: tc, wild, look: Wilds.preview(wild.id, 1, false).look, show: null, drawn: false }
    el.addEventListener('click', () => pickTile(tile))
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') wake(tile) })
    return tile
  })

  function pickTile(t) {
    if (opening) return
    const was = cur
    bigBox.hidden = true
    if (was && !calm()) show.poof(show.x, show.y - show.bodyH() * 0.5, show.size * 0.8)
    const form = Math.min(was ? was.form : 1, Wilds.forms(t.wild.tier) - 1)
    setCreature({ wild: t.wild, form: was ? form : 1, gold: false })
    nextPlay = 0.25
    const r = spot.getBoundingClientRect()
    if (r.bottom < 140 || r.top > innerHeight - 140) spot.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' })
  }

  const TILE = { zoom: 0.7, foot: 0.96 }
  function still(t) { stillWild(t.cv, t.look, { zoom: TILE.zoom, foot: TILE.foot, facing: 1 }); t.drawn = true }

  const awake = new Set()
  function wake(t) {
    if (calm() || awake.has(t) || !t.drawn) return
    const w = t.cv.clientWidth, h = t.cv.clientHeight
    if (!w || !h) return
    const s = new GiftShow(renderer)
    s.setLook(t.look)
    s.x = w / 2; s.y = h * TILE.foot; s.size = h * TILE.zoom; s.room = w / 2 - s.size * 0.3
    s.facing = 1
    if (t.wild.gift === Gift.NONE) s.hop(); else s.play()
    t.show = s
    awake.add(t)
  }
  function drawTile(t) {
    const c = t.cv, d = c._dpr || 1
    const ctx = c.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.setTransform(d, 0, 0, d, 0, 0)
    t.show.draw(new Canvas(ctx), t.show.time + 0.6)
  }

  // ------------------------------------------------------------------ the frame
  let stillAt = 0, wakeIn = 1.2, seen = false
  layout()
  inView(sec, (v) => { visible = v; if (v) seen = true })
  addEventListener('resize', () => { layout(); for (const t of tiles) t.drawn = false; stillAt = 0 })

  onFrame((dt) => {
    if (!visible) return
    const quiet = calm()

    // the 48: still pictures first (a few a frame), then a couple awake at a time
    if (seen && stillAt < tiles.length) {
      let n = 0
      while (stillAt < tiles.length && (budget.left() > 3 || n < 2)) {
        n++
        const t = tiles[stillAt++]
        if (!t.drawn && !awake.has(t)) still(t)
      }
    }
    if (!quiet) {
      wakeIn -= dt
      if (wakeIn <= 0 && stillAt >= tiles.length) {
        wakeIn = 1.6 + rnd() * 1.6
        if (awake.size < 3) {
          const r = finds.getBoundingClientRect()
          const sleepy = tiles.filter((t) => {
            if (awake.has(t) || !t.drawn) return false
            const b = t.el.getBoundingClientRect()
            return b.right > r.left && b.left < r.right && b.bottom > 0 && b.top < innerHeight
          })
          if (sleepy.length) wake(sleepy[(rnd() * sleepy.length) | 0])
        }
      }
      for (const t of awake) {
        if (budget.left() < 1.5) break
        t.show.step(dt)
        drawTile(t)
        if (!t.show.busy && t.show.fx.length === 0) { awake.delete(t); t.show = null; still(t) }
      }
    }

    // the spotlight
    if (!quiet) {
      show.step(dt)
      if (cur && !opening && !show.busy) {
        nextPlay -= dt
        if (nextPlay <= 0) act()
      }
      if (!cur && !opening && left > 0) {
        nudgeIn -= dt
        if (nudgeIn <= 0) {
          nudgeIn = 3.4
          bigBox.classList.remove('nudge'); void bigBox.offsetWidth; bigBox.classList.add('nudge')
        }
      }
    }
    if (quiet && !dirty) return
    dirty = false
    const ctx = cv.getContext('2d'), d = cv._dpr || 1
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(d, 0, 0, d, 0, 0)
    show.draw(new Canvas(ctx), quiet ? 0.6 : show.time + 0.6)
  }, 5)
}
