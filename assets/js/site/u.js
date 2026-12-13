// u.html?h=<name>: one player's shared collection, grouped by tier, rarest first.
// Asks the collection_of function (supabase/collect.sql in the app repo) with the public key only:
// no Authorization header, no cookies.
import { boot, footFloor } from './common.js'
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js'
import { Gift } from '../floofs/breeds.js'
import { Wilds, TIERS, tierHex, stillWild } from './creatures.js'

boot()
footFloor()

const $ = (s) => document.querySelector(s)
const SAYS = new Map([
  ['not_found', 'Nobody by that name.'],
  ['private', 'They keep their collection to themselves.'],
])
const CANT = "Can't show this right now."

const handle = (new URLSearchParams(location.search).get('h') || '').trim().replace(/^@/, '').toLowerCase()
const valid = /^[a-z0-9_]{3,20}$/.test(handle)

const who = $('#who'), msg = $('#msg'), count = $('#count'), haul = $('#haul')
$('#of').textContent = Wilds.all.length

function say(text) { msg.textContent = text; msg.hidden = false }

if (!valid) say(SAYS.get('not_found'))
else {
  who.textContent = '@' + handle
  document.title = '@' + handle + ' · Floofs'
  load()
}

async function load() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return say(CANT)
  let res, body = null
  try {
    res = await fetch(SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/rpc/collection_of', {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle }),
      credentials: 'omit',
    })
  } catch { return say(CANT) }
  try { body = await res.json() } catch { body = null }
  if (!res.ok) {
    const word = res.status === 400 && body && typeof body.message === 'string' ? body.message : ''
    return say(SAYS.get(word) || CANT)
  }
  if (!body || !Array.isArray(body.creatures)) return say(CANT)
  show(body.creatures)
}

/** One tile a kind: the grandest copy (most grown, then gold) and how many there are. */
function show(list) {
  const kinds = new Map()
  for (const c of list) {
    const wild = c && typeof c.kind === 'string' ? Wilds.wild(c.kind) : null
    if (!wild) continue
    const form = Math.max(0, Math.min(Wilds.forms(wild.tier) - 1, Number.isInteger(c.form) ? c.form : 0))
    const gold = c.gold === true
    const k = kinds.get(wild.id)
    if (!k) { kinds.set(wild.id, { wild, form, gold, n: 1 }); continue }
    k.n++
    if (form > k.form || (form === k.form && gold && !k.gold)) { k.form = form; k.gold = gold }
  }
  $('#n').textContent = kinds.size
  count.hidden = false

  const order = new Map(Wilds.all.map((w, i) => [w.id, i]))
  const todo = []
  for (const t of TIERS.slice().reverse()) {
    const mine = [...kinds.values()].filter((k) => k.wild.tier === t).sort((a, b) => order.get(a.wild.id) - order.get(b.wild.id))
    if (!mine.length) continue
    const h = document.createElement('h2')
    h.className = 'haul-tier'; h.style.setProperty('--tier', tierHex(t))
    h.append(document.createElement('i'), `${t.label} · ${mine.length} of ${Wilds.count(t)}`)
    const grid = document.createElement('div'); grid.className = 'haul'
    for (const k of mine) {
      const el = document.createElement('div')
      el.className = 'tile'; el.style.setProperty('--tier', tierHex(t))
      const power = k.wild.gift === Gift.NONE ? k.wild.breed.name : k.wild.gift.word
      el.title = power
      el.setAttribute('role', 'img')
      el.setAttribute('aria-label', [k.wild.name, t.label, Wilds.formName(k.form), k.gold ? 'gold' : '', k.n > 1 ? `${k.n} of them` : ''].filter(Boolean).join(', '))
      const cv = document.createElement('canvas')
      const nm = document.createElement('span'); nm.textContent = k.wild.name
      el.append(cv, nm)
      if (k.gold) { const g = document.createElement('i'); g.className = 'g'; el.append(g) }
      if (k.n > 1) { const x = document.createElement('b'); x.className = 'x'; x.textContent = '×' + k.n; el.append(x) }
      grid.append(el)
      todo.push(() => stillWild(cv, Wilds.preview(k.wild.id, k.form, k.gold).look, { zoom: 0.7, foot: 0.96 }))
    }
    haul.append(h, grid)
  }
  // draw a few at a time so a big collection never holds the page up
  const step = () => {
    const t0 = performance.now()
    while (todo.length && performance.now() - t0 < 10) todo.shift()()
    if (todo.length) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
