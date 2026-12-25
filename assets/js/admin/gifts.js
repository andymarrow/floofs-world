// The admin's Gifts: every pass bought for someone else (gifts_list, gifts_counts: gifts.sql in the app's repository).
// For each: who gave it, who it's for and their note, whether it's been opened and by whom, and its payment. A gift
// nobody has opened can have its link copied here, for a giver who lost it.
import { rpc } from '../site/account.js'
import { $, $$, esc, nf, toast, ago } from './kit.js'

const SHOW = [['all', 'All'], ['ready', 'Not opened yet'], ['opened', 'Opened'], ['refunded', 'Refunded'], ['unpaid', 'Never paid']]
const STATE = { ready: 'Not opened yet', opened: 'Opened', refunded: 'Refunded', unpaid: 'Never paid' }
const SITE = 'https://floofs-world.miheretab.space'
const PAGE = 50
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const when = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const pretty = (c) => String(c || '').replace(/(.{4})(?=.)/g, '$1-')
const linkOf = (c) => `${SITE}/gift?c=${pretty(c)}`

let show = 'all', q = ''
let list = [], more = false, open = null, typing = 0, asked = 0

const missing = (e) => !!e && (e.status === 404 || /gifts_list|gifts_counts|schema cache|PGRST202/.test(String(e.message || '')))

export async function giftsView(root) {
  root.innerHTML = `
<div class="ad-head">
  <div><h1 class="ad-title">Gifts</h1><p class="ad-muted" id="gf-count">&nbsp;</p></div>
</div>
<div class="ad-tiles gf-tiles" id="gf-tiles"></div>
<div class="ad-bar">
  <input class="ad-find" id="gf-q" type="search" placeholder="Find a person or a code" aria-label="Find a gift" value="${esc(q)}">
</div>
<div class="pp-show" role="radiogroup" aria-label="Show">${SHOW.map(([v, t]) => `<button type="button" role="radio" data-show="${v}" aria-checked="${v === show}">${t}</button>`).join('')}</div>
<div id="gf-list"><div class="ad-skel"></div></div>`
  $('#gf-q', root).addEventListener('input', (e) => {
    clearTimeout(typing)
    typing = setTimeout(() => { q = e.target.value.trim().slice(0, 80); load(root) }, 250)
  })
  for (const b of $$('[data-show]', root)) b.addEventListener('click', () => {
    show = b.dataset.show
    for (const x of $$('[data-show]', root)) x.setAttribute('aria-checked', String(x === b))
    load(root)
  })
  counts(root)
  load(root)
}

async function counts(root) {
  let c
  try { c = await rpc('gifts_counts') } catch { return }
  const box = $('#gf-tiles', root)
  if (!box) return
  $('#gf-count', root).textContent = c.given
    ? `${nf.format(c.given)} given by ${nf.format(c.givers)} ${c.givers === 1 ? 'person' : 'people'}`
    : 'No gifts yet'
  const tile = (label, n, sub = '') => `<div class="ad-tile"><div class="ad-tile-l">${label}</div><div class="ad-tile-n">${nf.format(n || 0)}</div>${sub ? `<div class="gf-tile-sub">${sub}</div>` : ''}</div>`
  box.innerHTML = tile('Given', c.given, `${nf.format(c.week || 0)} this week`) + tile('Opened', c.opened) +
    tile('Not opened yet', c.waiting) + tile('Refunded', c.refunded)
}

async function load(root, next = false) {
  const box = $('#gf-list', root)
  if (!box) return
  const mine = ++asked
  let page
  try {
    page = await rpc('gifts_list', { q: q || null, state: show, lim: PAGE, skip: next ? list.length : 0 })
  } catch (e) {
    if (mine !== asked) return
    box.innerHTML = missing(e)
      ? '<div class="ad-empty"><h2>One more step</h2><p class="ad-muted">Run <b>gifts.sql</b> in Supabase\'s SQL Editor again, then come back.</p></div>'
      : '<div class="ad-empty"><p>Couldn\'t load the gifts.</p><button class="btn btn--ghost" type="button">Try again</button></div>'
    const again = $('button', box)
    if (again) again.addEventListener('click', () => load(root))
    return
  }
  if (mine !== asked) return
  list = next ? list.concat(page) : page
  more = page.length >= PAGE
  draw(root)
}

function person(p, none = '') {
  if (!p) return none
  const sub = [p.email, p.handle ? '@' + p.handle : ''].filter(Boolean).map(esc).join(' · ')
  return `<span class="pp-name">${esc(p.name || p.email || 'Someone')}</span><span class="pp-sub">${sub}</span>`
}

function draw(root) {
  const box = $('#gf-list', root)
  if (!list.length) {
    box.innerHTML = `<div class="ad-empty"><p class="ad-muted">${q ? 'No gift like that.' : show === 'all' ? 'No gifts yet.' : 'None here.'}</p></div>`
    return
  }
  box.innerHTML = `<div class="ad-card ad-card--flush"><div class="ad-scroll"><table class="pp-table gf-table">
<thead><tr><th scope="col">From</th><th scope="col">For</th><th scope="col">Given</th><th scope="col">State</th><th scope="col">Opened by</th></tr></thead>
<tbody>${list.map((g, i) => row(g, i)).join('')}</tbody></table></div></div>
${more ? '<div class="ad-row pp-more"><button class="btn btn--ghost" type="button" id="gf-more">More</button></div>' : ''}`
  for (const tr of $$('tbody tr[data-i]', box)) tr.addEventListener('click', (e) => {
    if (e.target.closest('button')) return
    const g = list[+tr.dataset.i]
    open = open === g.id ? null : g.id
    draw(root)
  })
  for (const b of $$('[data-copy]', box)) b.addEventListener('click', () => copy(list[+b.dataset.copy], b))
  const m = $('#gf-more', box)
  if (m) m.addEventListener('click', () => { m.disabled = true; load(root, true) })
}

function row(g, i) {
  const at = g.paid || g.started
  const forWho = `<span class="pp-name">${g.for ? esc(g.for) : '<span class="ad-muted">Anyone</span>'}</span>` +
    (g.note ? `<span class="pp-sub gf-note-short">“${esc(g.note)}”</span>` : '')
  const opened = g.to
    ? person(g.to) + `<span class="pp-sub">${esc(ago(g.opened))}</span>`
    : '<span class="ad-muted">–</span>'
  const main = `<tr data-i="${i}" class="${open === g.id ? 'open' : ''}" aria-expanded="${open === g.id}">
<th scope="row">${person(g.from, '<span class="ad-muted">An account since deleted</span>')}</th>
<td>${forWho}</td>
<td>${esc(date.format(new Date(at)))}<span class="pp-sub">${esc(ago(at))}</span></td>
<td><span class="ad-pill gf-state gf-state--${esc(g.state)}">${STATE[g.state] || esc(g.state)}</span></td>
<td>${opened}</td></tr>`
  if (open !== g.id) return main
  const line = (k, v) => v ? `<div class="gf-line"><span class="ad-muted">${k}</span><span>${v}</span></div>` : ''
  const copyBtn = g.state === 'ready' ? `<button class="btn btn--ghost gf-copy" type="button" data-copy="${i}">Copy link</button>` : ''
  return main + `<tr class="pp-more-row"><td colspan="5"><div class="gf-more">
${g.note ? `<p class="gf-note">“${esc(g.note)}”</p>` : ''}
<div class="gf-lines">
${line('Link', `<span class="gf-code">${esc(linkOf(g.code))}</span>${copyBtn}`)}
${line('Started', esc(when.format(new Date(g.started))))}
${line('Paid', g.paid ? esc(when.format(new Date(g.paid))) : '')}
${line('Opened', g.opened ? esc(when.format(new Date(g.opened))) : '')}
${line('Refunded', g.refunded ? esc(when.format(new Date(g.refunded))) : '')}
${line('Payment', g.ref ? `<span class="gf-code">${esc(g.ref)}</span>` : '')}
</div></div></td></tr>`
}

async function copy(g, b) {
  try { await navigator.clipboard.writeText(linkOf(g.code)) } catch { toast('Couldn\'t copy it. Select the link instead.', { error: true }); return }
  b.textContent = 'Copied'
  setTimeout(() => { b.textContent = 'Copy link' }, 1600)
}
