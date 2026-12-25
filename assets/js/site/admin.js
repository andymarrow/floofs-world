// The admin page, for whoever runs Floofs. Overview: how many people visit, press download for the phone, the
// Mac, Windows or Linux, open Floofs for the first time and keep using it (site_report, insights.sql). People:
// everyone who uses Floofs, accounts or not (assets/js/admin/people.js). Talking: the voice experiment, its key and
// who may (assets/js/admin/talk.js). Gifts: every pass bought for someone else (assets/js/admin/gifts.js). Inbox: what
// people send from the app, with their pictures (assets/js/admin/inbox.js). Blog: write and publish posts (blog.sql;
// assets/js/admin/blog.js). SEO: is the site easy to find (assets/js/admin/seo.js).
// The server only answers an admin account; this page signs in, asks and draws. It doesn't count itself as a visit.
import { ready, arrive, signIn, signOut, rpc } from './account.js'
import { blogView, editView, leaving } from '../admin/blog.js'
import { seoView } from '../admin/seo.js'
import { inboxView } from '../admin/inbox.js'
import { peopleView } from '../admin/people.js'
import { talkView } from '../admin/talk.js'
import { giftsView } from '../admin/gifts.js'

const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const nf = new Intl.NumberFormat()
const num = (n) => nf.format(n || 0)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const SVG = 'http://www.w3.org/2000/svg'

const KINDS = [
  { id: 'phone', name: 'Phone' },
  { id: 'mac', name: 'Mac' },
  { id: 'windows', name: 'Windows' },
  { id: 'linux', name: 'Linux' },
]
const EARLIER = { id: 'any', name: 'Earlier' }   // presses from before the buttons were told apart
const PAGES = {
  index: 'Home', download: 'Download', pricing: 'Pricing', pay: 'Unlock', thanks: 'Thank you', u: 'Shared collections',
  privacy: 'Privacy', terms: 'Terms', delete: 'Delete account',
}
const SPANS = [7, 30, 90, 365]
const GATES = ['wait', 'gate', 'nope', 'update', 'oops']

let span = SPANS.includes(+localStorage.getItem('floofs.adminSpan')) ? +localStorage.getItem('floofs.adminSpan') : 30
const cache = {}
let report = null, files = null

// a gate (signing in, or why not) or the admin itself
function show(id) {
  const app = id === 'board'
  $('#gates').hidden = app
  $('#app').hidden = !app
  for (const s of GATES) $('#' + s).hidden = s !== id
  for (const b of $$('[data-out]')) b.hidden = id === 'gate' || id === 'wait'
}

// ------------------------------------------------------------------ dates
const day = (iso) => new Date(iso + 'T00:00:00Z')
const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
const fmtY = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const when = (b) => b.from === b.to ? fmt.format(day(b.from)) : fmt.format(day(b.from)) + ' – ' + fmt.format(day(b.to))

// ------------------------------------------------------------------ loading
async function files_() {
  // how many times the Mac, Windows and Linux downloads were taken from GitHub, ever
  const key = 'floofs.adminFiles'
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (c && Date.now() - c.at < 10 * 60 * 1000) return c.n
    const res = await fetch('https://api.github.com/repos/andymarrow/thematic/releases?per_page=100', { headers: { Accept: 'application/vnd.github+json' } })
    if (!res.ok) return null
    const n = { mac: 0, windows: 0, linux: 0 }
    for (const r of await res.json()) for (const a of r.assets || []) {
      if (/\.(pkg|dmg)$/i.test(a.name)) n.mac += a.download_count || 0
      else if (/\.exe$/i.test(a.name)) n.windows += a.download_count || 0
      else if (/\.(AppImage|deb|rpm|zst)$/i.test(a.name)) n.linux += a.download_count || 0
    }
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), n }))
    return n
  } catch { return null }
}

async function load() {
  for (const b of $$('.ad-span button')) b.setAttribute('aria-checked', String(+b.dataset.span === span))
  const board = $('#board')
  board.classList.add('loading')
  try {
    report = cache[span] || (cache[span] = await rpc('site_report', { span }))
  } catch (e) {
    cache[span] = undefined
    board.classList.remove('loading')
    const m = String(e && e.message || '')
    if (e && (e.status === 401 || m === 'signed_out')) return show('gate')
    if (/not_allowed/.test(m)) return show('nope')
    if ((e && e.status === 404) || /site_report|schema cache/.test(m)) return show('update')
    return show('oops')
  }
  board.classList.remove('loading')
  show('board')
  if (!shown) route()
  else if (!$('#v-overview').hidden) draw()
}

// ------------------------------------------------------------------ drawing
function change(now, before, what) {
  if (!before) return ''
  const p = Math.round(((now - before) / before) * 100)
  const vs = `the ${span === 365 ? 'year' : span + ' days'} before`
  if (p === 0) return `<span class="ad-chg" title="Same as ${vs}">Same</span>`
  return `<span class="ad-chg" title="${esc(what)}: ${num(before)} in ${vs}">${p > 0 ? '↑' : '↓'} ${num(Math.abs(p))}%</span>`
}

function draw() {
  const r = report
  $('#range').textContent = fmt.format(day(r.from)) + ' – ' + fmtY.format(day(r.to))

  const tiles = [
    ['visits', 'Visits'], ['visitors', 'New visitors'], ['downloads', 'Downloads'], ['installs', 'New installs'], ['sold', 'Passes sold'],
  ]
  $('#tiles').innerHTML = tiles.map(([k, label]) => `
    <div class="ad-tile"><div class="ad-tile-l">${label}</div><div class="ad-tile-n">${num(r.now[k])}</div>${change(r.now[k], r.before[k], label)}</div>`).join('')

  const rows = KINDS.map((k) => {
    const x = r.kinds.find((y) => y.id === k.id) || {}
    const gh = files && files[k.id] != null ? files[k.id] : null
    const ever = gh != null ? gh : x.ever_downloads
    const evTitle = gh != null ? 'Downloaded from GitHub, ever' : 'Download presses, ever'
    return `<tr>
      <th scope="row"><span class="ad-dot" style="background:var(--v-${k.id})"></span>${k.name}</th>
      <td>${num(x.downloads)} ${change(x.downloads, x.downloads_before, k.name + ' downloads')}</td>
      <td>${num(x.installs)} ${change(x.installs, x.installs_before, k.name + ' new installs')}</td>
      <td>${num(x.active)}</td>
      <td title="${evTitle}">${num(ever)}</td></tr>`
  })
  if (r.unsplit && (r.unsplit.now || r.unsplit.ever)) rows.push(`<tr class="ad-earlier">
      <th scope="row"><span class="ad-dot" style="background:var(--v-any)"></span>Earlier, not split</th>
      <td>${num(r.unsplit.now)}</td><td></td><td></td><td title="Download presses, ever">${num(r.unsplit.ever)}</td></tr>`)
  $('#kinds').innerHTML = rows.join('')

  chart($('#visits'), r.days, [{ id: 'visits', name: 'Visits' }], [{ id: 'visitors', name: 'New visitors' }])
  const anyEarlier = r.days.some((d) => d.any)
  chart($('#dls'), r.days, anyEarlier ? [...KINDS, EARLIER] : KINDS, [])

  const pageName = (id) => PAGES[id] || (id === 'blog' ? 'Blog' : id.startsWith('blog-') ? 'Blog: ' + id.slice(5).replace(/-/g, ' ') : id.charAt(0).toUpperCase() + id.slice(1))
  rank($('#pages'), r.pages.map((p) => [pageName(p.id), p.views]))
  rank($('#sources'), r.sources.map((s) => [s.id === 'other' ? 'Other sites' : s.id, s.views]))
}

function rank(ol, items) {
  if (!items.length) { ol.innerHTML = '<li class="ad-none">Nothing yet</li>'; return }
  const max = Math.max(...items.map((x) => x[1]))
  ol.innerHTML = items.map(([name, v]) =>
    `<li style="--w:${((v / max) * 100).toFixed(1)}%"><span>${esc(name)}</span><b>${num(v)}</b></li>`).join('')
}

// ------------------------------------------------------------------ bar charts
// One bar a day (a week when the days get too thin), stacked when there's more than one kind. Exact numbers on
// hover, with the arrow keys, or as a table.
function bins(days, width) {
  if (days.length <= 92 && width / days.length >= 7) return days.map((d) => ({ ...d, from: d.d, to: d.d }))
  // whole weeks only, ending today: a few days left over at the start would look like a quiet week
  const out = []
  for (let end = days.length; end >= 7; end -= 7) {
    const chunk = days.slice(end - 7, end)
    const b = { from: chunk[0].d, to: chunk[chunk.length - 1].d }
    for (const k of Object.keys(chunk[0])) if (k !== 'd') b[k] = chunk.reduce((s, x) => s + (x[k] || 0), 0)
    out.unshift(b)
  }
  return out
}

function ticks(max) {
  const raw = Math.max(1, max) / 3
  const mag = 10 ** Math.floor(Math.log10(raw))
  const f = raw / mag
  const step = Math.max(1, Math.round((f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag))
  const out = [0]
  while (out[out.length - 1] < max) out.push(out[out.length - 1] + step)
  if (out.length < 2) out.push(step)
  return out
}

function el(name, attrs = {}, parent) {
  const e = document.createElementNS(SVG, name)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
  if (parent) parent.appendChild(e)
  return e
}

// a bar's path: square at the bottom, 4px rounded at the top when it ends the stack
function barPath(x, y, w, h, round) {
  const r = round ? Math.min(4, w / 2, h) : 0
  return `M${x},${y + h}V${y + r}` + (r ? `Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}` : `H${x + w}`) + `V${y + h}Z`
}

function chart(box, days, series, extra) {
  box._args = [days, series, extra]
  const table = box.dataset.table === '1'
  box.innerHTML = ''
  if (series.length > 1) {
    const lg = document.createElement('div')
    lg.className = 'ad-legend'
    lg.innerHTML = series.map((s) => `<span><i class="ad-dot" style="background:var(--v-${s.id})"></i>${s.name}</span>`).join('')
    box.appendChild(lg)
  }
  if (table) return box.appendChild(tableOf(days, series, extra))

  const W = Math.max(280, box.clientWidth), H = W < 560 ? 190 : 230
  const L = 40, B = 26, T = 8
  const iw = W - L, ih = H - B - T
  const data = bins(days, iw)
  const totals = data.map((d) => series.reduce((s, x) => s + (d[x.id] || 0), 0))
  const max = Math.max(0, ...totals)
  const tk = ticks(max), top = tk[tk.length - 1]
  const n = data.length, slot = iw / n, gap = 2, bw = Math.max(1, slot - gap)
  const y = (v) => T + ih - (v / top) * ih

  const wrap = document.createElement('div')
  wrap.className = 'ad-plot'
  wrap.tabIndex = 0
  wrap.setAttribute('role', 'img')
  const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` })
  wrap.appendChild(svg)
  // grid and the count axis: quiet
  for (const v of tk) {
    el('line', { x1: L, x2: W, y1: y(v) + 0.5, y2: y(v) + 0.5, class: v === 0 ? 'ad-base' : 'ad-grid' }, svg)
    el('text', { x: L - 8, y: y(v) + 4, class: 'ad-ax', 'text-anchor': 'end' }, svg).textContent = num(v)
  }
  // dates: first, middle, last
  const marks = n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : [...Array(n).keys()]
  for (const i of marks) {
    const t = el('text', { x: L + slot * i + slot / 2, y: H - 6, class: 'ad-ax', 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, svg)
    if (i === 0) t.setAttribute('x', L + slot * i + gap / 2)
    if (i === n - 1) t.setAttribute('x', L + slot * i + slot - gap / 2)
    t.textContent = fmt.format(day(data[i].from))
  }
  const cols = []
  data.forEach((d, i) => {
    const g = el('g', { class: 'ad-col' }, svg)
    const x = L + slot * i + gap / 2
    let acc = 0
    const last = series.map((s) => d[s.id] || 0).reduce((li, v, j) => (v > 0 ? j : li), -1)
    series.forEach((s, j) => {
      const v = d[s.id] || 0
      if (!v) return
      const y0 = y(acc + v), y1 = y(acc)
      acc += v
      let h = y1 - y0
      // a 2px gap of card between stacked pieces
      const cut = j !== last && h > 3 ? gap : 0
      el('path', { d: barPath(x, y0 + cut, bw, h - cut, j === last), fill: `var(--v-${s.id})` }, g)
    })
    cols.push(g)
  })
  if (!max) {
    const t = el('text', { x: L + iw / 2, y: T + ih / 2, class: 'ad-empty', 'text-anchor': 'middle' }, svg)
    t.textContent = 'Nothing yet'
  }
  const sum = series.map((s) => `${s.name} ${num(days.reduce((a, d) => a + (d[s.id] || 0), 0))}`).join(', ')
  wrap.setAttribute('aria-label', `${sum}. Arrow keys for each day.`)

  // hover, touch and arrow keys: the column lights up and its numbers show
  const tip = document.createElement('div')
  tip.className = 'ad-tip'
  tip.hidden = true
  wrap.appendChild(tip)
  let at = -1
  const pick = (i) => {
    if (i === at) return
    at = i
    cols.forEach((c, j) => c.classList.toggle('dim', i >= 0 && j !== i))
    if (i < 0) { tip.hidden = true; return }
    const d = data[i]
    tip.innerHTML = `<div class="ad-tip-d">${when(d)}</div>` +
      [...series, ...extra].map((s) => `<div class="ad-tip-r">${series.includes(s) && series.length > 1 ? `<i class="ad-dot" style="background:var(--v-${s.id})"></i>` : ''}<span>${s.name}</span><b>${num(d[s.id])}</b></div>`).join('') +
      (series.length > 1 ? `<div class="ad-tip-r ad-tip-all"><span>All</span><b>${num(totals[i])}</b></div>` : '')
    tip.hidden = false
    const cx = L + slot * i + slot / 2
    const tw = tip.offsetWidth
    tip.style.left = Math.min(Math.max(0, cx - tw / 2), W - tw) + 'px'
    tip.style.top = Math.max(0, y(totals[i]) - tip.offsetHeight - 10) + 'px'
  }
  const index = (e) => {
    const r = svg.getBoundingClientRect()
    const i = Math.floor((e.clientX - r.left - L) / slot)
    return i >= 0 && i < n ? i : -1
  }
  wrap.addEventListener('pointermove', (e) => pick(index(e)))
  wrap.addEventListener('pointerdown', (e) => pick(index(e)))
  wrap.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') pick(-1) })
  wrap.addEventListener('blur', () => pick(-1))
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      pick(at < 0 ? n - 1 : Math.min(n - 1, Math.max(0, at + (e.key === 'ArrowRight' ? 1 : -1))))
    } else if (e.key === 'Escape') pick(-1)
  })
  box.appendChild(wrap)
}

function tableOf(days, series, extra) {
  const wrap = document.createElement('div')
  wrap.className = 'ad-scroll ad-daytable'
  const cols = [...series, ...extra]
  wrap.innerHTML = `<table><thead><tr><th scope="col">Day</th>${cols.map((s) => `<th scope="col">${s.name}</th>`).join('')}</tr></thead><tbody>` +
    days.slice().reverse().map((d) => `<tr><th scope="row">${fmt.format(day(d.d))}</th>${cols.map((s) => `<td>${num(d[s.id])}</td>`).join('')}</tr>`).join('') +
    '</tbody></table>'
  return wrap
}

// ------------------------------------------------------------------ start
for (const b of $$('.ad-span button')) b.addEventListener('click', () => {
  span = +b.dataset.span
  try { localStorage.setItem('floofs.adminSpan', String(span)) } catch { /* private mode */ }
  load()
})
$('.ad-span').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  const i = SPANS.indexOf(span) + (e.key === 'ArrowRight' ? 1 : -1)
  const b = $$('.ad-span button')[Math.min(SPANS.length - 1, Math.max(0, i))]
  b.click(); b.focus()
})
for (const b of $$('.ad-tbl')) b.addEventListener('click', () => {
  const box = $('#' + b.dataset.for)
  const on = box.dataset.table !== '1'
  box.dataset.table = on ? '1' : ''
  b.setAttribute('aria-pressed', String(on))
  if (box._args) chart(box, ...box._args)
})
let resizing = 0
new ResizeObserver(() => {
  cancelAnimationFrame(resizing)
  resizing = requestAnimationFrame(() => { for (const box of $$('.ad-chart')) if (box._args && !$('#v-overview').hidden) chart(box, ...box._args) })
}).observe($('.ad-main'))
$('#in').addEventListener('click', () => signIn())
for (const b of $$('[data-out]')) b.addEventListener('click', () => {
  if (!leaving()) return
  signOut()
  for (const k of Object.keys(cache)) cache[k] = undefined
  show('gate')
})
$('#again').addEventListener('click', () => { show('wait'); load() })

// ------------------------------------------------------------------ sections: #overview, #people, #inbox, #blog, #blog/<post>, #gifts, #talking, #seo
const VIEWS = ['overview', 'people', 'inbox', 'blog', 'edit', 'gifts', 'talking', 'seo']
let shown = ''
function route() {
  const [first, ...rest] = location.hash.replace(/^#/, '').split('/')
  const view = first === 'blog' && rest.length ? 'edit' : VIEWS.includes(first) ? first : 'overview'
  const key = view + '/' + rest.join('/')
  if (key === shown) return
  shown = key
  for (const v of VIEWS) $('#v-' + v).hidden = v !== view
  for (const a of $$('.ad-nav a')) a.toggleAttribute('aria-current', a.dataset.view === (view === 'edit' ? 'blog' : view))
  document.title = { overview: 'Overview', people: 'People', inbox: 'Inbox', blog: 'Blog', edit: 'Writing', gifts: 'Gifts', talking: 'Talking', seo: 'SEO' }[view] + ' — Floofs admin'
  scrollTo(0, 0)
  if (view === 'overview' && report) draw()
  if (view === 'people') peopleView($('#v-people'))
  if (view === 'talking') talkView($('#v-talking'))
  if (view === 'gifts') giftsView($('#v-gifts'))
  if (view === 'inbox') inboxView($('#v-inbox'))
  if (view === 'blog') blogView($('#v-blog'))
  // a new post gets its own address once saved, without opening it again
  if (view === 'edit') editView($('#v-edit'), rest, (id) => { shown = 'edit/' + id; history.replaceState(null, '', '#blog/' + id) })
  if (view === 'seo') seoView($('#v-seo'))
}
addEventListener('hashchange', () => {
  // words not saved yet: ask before leaving them
  const editing = shown.startsWith('edit/') ? shown.slice(5) : null
  if (editing === null || location.hash === '#blog/' + editing || leaving()) return route()
  history.replaceState(null, '', '#blog/' + editing)
})

;(async () => {
  if (!ready) return show('oops')
  const s = await arrive()
  if (!s) return show('gate')
  files_().then((n) => { files = n; if (report && !$('#v-overview').hidden) draw() })
  load()
})()
