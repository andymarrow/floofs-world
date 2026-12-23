// The admin's People: everyone who uses Floofs (people_list, people_counts: people.sql). An account is one person
// however many phones and computers it signed in on; a phone or computer nobody signed in on is someone too (most
// people never sign in). For each: what they use Floofs on, on how many days, when first and last seen, and a
// switch that lets them talk with their floofs (the experiment in the Talking section).
import { rpc } from '../site/account.js'
import { $, $$, esc, nf, toast, ago } from './kit.js'

const KINDS = { phone: 'Phone', mac: 'Mac', windows: 'Windows', linux: 'Linux' }
const SHOW = [['all', 'Everyone'], ['account', 'Accounts'], ['device', 'No account'], ['phone', 'Phone'], ['mac', 'Mac'], ['windows', 'Windows'], ['linux', 'Linux'], ['voice', 'Talking']]
const SORTS = [['seen', 'Last seen'], ['active', 'Most active'], ['days', 'Most days'], ['new', 'Newest']]
const PAGE = 50
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

let show = 'all', sort = 'seen', q = ''
let list = [], more = false, open = null, typing = 0, asked = 0

const missing = (e) => !!e && (e.status === 404 || /people_list|people_counts|schema cache|PGRST202/.test(String(e.message || '')))
const recent = (iso) => iso && Date.now() - new Date(iso).getTime() < 15 * 60 * 1000

export async function peopleView(root) {
  root.innerHTML = `
<div class="ad-head">
  <div><h1 class="ad-title">People</h1><p class="ad-muted" id="pp-count">&nbsp;</p></div>
</div>
<div class="ad-tiles pp-tiles" id="pp-tiles"></div>
<div class="ad-bar">
  <input class="ad-find" id="pp-q" type="search" placeholder="Name, email or device" aria-label="Find someone" value="${esc(q)}">
  <label class="pp-sort"><span class="ad-muted">Sort</span>
    <select id="pp-sort">${SORTS.map(([v, t]) => `<option value="${v}"${v === sort ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
</div>
<div class="pp-show" role="radiogroup" aria-label="Show">${SHOW.map(([v, t]) => `<button type="button" role="radio" data-show="${v}" aria-checked="${v === show}">${t}</button>`).join('')}</div>
<div id="pp-list"><div class="ad-skel"></div></div>`
  $('#pp-q', root).addEventListener('input', (e) => {
    clearTimeout(typing)
    typing = setTimeout(() => { q = e.target.value.trim().slice(0, 60); load(root) }, 250)
  })
  $('#pp-sort', root).addEventListener('change', (e) => { sort = e.target.value; load(root) })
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
  try { c = await rpc('people_counts') } catch { return }
  const box = $('#pp-tiles', root)
  if (!box) return
  $('#pp-count', root).textContent = `${nf.format(c.everyone)} people · ${nf.format(c.accounts)} with an account`
  const tile = (label, n, sub = '') => `<div class="ad-tile"><div class="ad-tile-l">${label}</div><div class="ad-tile-n">${nf.format(n || 0)}</div>${sub}</div>`
  const on = Object.entries(KINDS).map(([k, t]) => `<span class="pp-kind" style="--k: var(--v-${k})">${t} <b>${nf.format(c.kinds?.[k] || 0)}</b></span>`).join('')
  box.innerHTML = tile('Today', c.today) + tile('This week', c.week) + tile('Last 30 days', c.month) +
    `<div class="ad-tile pp-on"><div class="ad-tile-l">On</div><div class="pp-kinds">${on}</div></div>`
}

async function load(root, next = false) {
  const box = $('#pp-list', root)
  if (!box) return
  const mine = ++asked
  let page
  try {
    page = await rpc('people_list', { q, sort, kind: show, lim: PAGE, skip: next ? list.length : 0 })
  } catch (e) {
    if (mine !== asked) return
    box.innerHTML = missing(e)
      ? '<div class="ad-empty"><h2>One more step</h2><p class="ad-muted">Run <b>people.sql</b> in Supabase\'s SQL Editor, then come back.</p></div>'
      : '<div class="ad-empty"><p>Couldn\'t load everyone.</p><button class="btn btn--ghost" type="button">Try again</button></div>'
    const again = $('button', box)
    if (again) again.addEventListener('click', () => load(root))
    return
  }
  if (mine !== asked) return
  list = next ? list.concat(page) : page
  more = page.length >= PAGE
  draw(root)
}

function who(p) {
  if (p.type === 'device') {
    const d = p.devices[0] || {}
    return `<span class="pp-name">${esc(model(d))}</span><span class="pp-sub">No account</span>`
  }
  const tags = (p.admin ? '<span class="ad-pill">Admin</span>' : '') + (p.pass ? '<span class="ad-pill pp-pass">Pass</span>' : '')
  const sub = [p.email, p.handle ? '@' + p.handle : ''].filter(Boolean).map(esc).join(' · ')
  return `<span class="pp-name">${esc(p.name || p.email || 'Someone')}${tags}</span><span class="pp-sub">${sub}</span>`
}

function model(d) {
  if (d.kind === 'phone') return [d.maker, d.model].filter(Boolean).join(' ') || 'A phone'
  return KINDS[d.kind] ? (d.kind === 'mac' ? 'Mac' : d.kind === 'windows' ? 'Windows PC' : 'Linux PC') : 'A computer'
}

function kinds(p) {
  if (!p.devices.length) return '<span class="ad-muted">Website only</span>'
  const n = {}
  for (const d of p.devices) n[d.kind] = (n[d.kind] || 0) + 1
  return Object.keys(KINDS).filter((k) => n[k]).map((k) =>
    `<span class="pp-kind" style="--k: var(--v-${k})">${KINDS[k]}${n[k] > 1 ? ' ×' + n[k] : ''}</span>`).join('')
}

function draw(root) {
  const box = $('#pp-list', root)
  if (!list.length) {
    box.innerHTML = `<div class="ad-empty"><p class="ad-muted">${q ? 'Nobody by that name.' : 'Nobody here yet.'}</p></div>`
    return
  }
  box.innerHTML = `<div class="ad-card ad-card--flush"><div class="ad-scroll"><table class="pp-table">
<thead><tr><th scope="col">Person</th><th scope="col">On</th><th scope="col" class="pp-n">Days</th><th scope="col">First seen</th><th scope="col">Last seen</th><th scope="col" class="pp-c">Talking</th></tr></thead>
<tbody>${list.map((p, i) => row(p, i)).join('')}</tbody></table></div></div>
${more ? '<div class="ad-row pp-more"><button class="btn btn--ghost" type="button" id="pp-more">More</button></div>' : ''}`
  for (const tr of $$('tbody tr[data-i]', box)) tr.addEventListener('click', (e) => {
    if (e.target.closest('[role="switch"]')) return
    const p = list[+tr.dataset.i]
    open = open === p.id ? null : p.id
    draw(root)
  })
  for (const s of $$('[role="switch"]', box)) s.addEventListener('click', () => talk(root, list[+s.dataset.i], s))
  const m = $('#pp-more', box)
  if (m) m.addEventListener('click', () => { m.disabled = true; load(root, true) })
}

function row(p, i) {
  const seen = recent(p.seen) ? '<span class="pp-now">Now</span>' : esc(ago(p.seen))
  const sw = p.type === 'account'
    ? `<button type="button" role="switch" class="pp-sw" data-i="${i}" aria-checked="${!!p.voice}" aria-label="Let ${esc(p.name || p.email || 'them')} talk with their floofs"><span></span></button>`
    : '<span class="ad-muted">–</span>'
  const main = `<tr data-i="${i}" class="${open === p.id ? 'open' : ''}" aria-expanded="${open === p.id}">
<th scope="row">${who(p)}</th><td>${kinds(p)}</td>
<td class="pp-n"><b>${nf.format(p.days)}</b><span class="pp-sub">${nf.format(p.days30)} lately</span></td>
<td>${p.first ? esc(date.format(new Date(p.first))) : ''}</td><td>${seen}</td><td class="pp-c">${sw}</td></tr>`
  if (open !== p.id) return main
  const devs = p.devices.map((d) => `<li><span class="pp-kind" style="--k: var(--v-${d.kind})">${KINDS[d.kind] || d.kind}</span>
<b>${esc(model(d))}</b><span class="ad-muted">${d.ver ? 'Floofs ' + esc(d.ver) + ' · ' : ''}since ${esc(date.format(new Date(d.first)))} · ${recent(d.last) ? 'now' : esc(ago(d.last))}</span></li>`).join('')
  return main + `<tr class="pp-more-row"><td colspan="6">${devs ? `<ul class="pp-devs">${devs}</ul>` : '<p class="ad-muted">Signed in on the website only.</p>'}</td></tr>`
}

async function talk(root, p, s) {
  const on = s.getAttribute('aria-checked') !== 'true'
  s.setAttribute('aria-checked', String(on))
  s.disabled = true
  try {
    await rpc('voice_allow', { person: p.id, allow: on })
    p.voice = on
    toast(on ? `${p.name || 'They'} can talk with their floofs` : `${p.name || 'They'} can't talk with their floofs now`)
  } catch {
    s.setAttribute('aria-checked', String(!on))
    toast('Couldn\'t change that. Try again.', { error: true })
  }
  s.disabled = false
  counts(root)
}

