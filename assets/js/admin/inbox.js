// The admin's Inbox: what people send from the app's "Tell us" (a character they wish for, or anything else), newest
// first, with the pictures they added (notes_list, note_pic: extras.sql and notes_pics.sql). Mark read, or delete.
import { rpc } from '../site/account.js'
import { $, $$, esc, nf, toast, ago } from './kit.js'

let openOnly = true
let notes = []
let more = false
const pics = new Map()   // picture id -> a promise of its address (a blob: URL)

const missing = (e) => !!e && (e.status === 404 || /notes_list|schema cache|PGRST202/.test(String(e.message || '')))

export async function inboxView(root) {
  root.innerHTML = `
<div class="ad-head">
  <div><h1 class="ad-title">Inbox</h1><p class="ad-muted" id="ib-count">&nbsp;</p></div>
  <div class="ad-seg" role="radiogroup" aria-label="Show">${[true, false].map((o) => `<button type="button" role="radio" data-open="${o}" aria-checked="${o === openOnly}">${o ? 'To read' : 'Everything'}</button>`).join('')}</div>
</div>
<div id="ib-list"><div class="ad-skel"></div></div>
<dialog class="ad-dlg ib-big" id="ib-big"><form method="dialog"><button class="ad-x" aria-label="Close">×</button></form><img alt=""></dialog>`
  for (const b of $$('[data-open]', root)) b.addEventListener('click', () => {
    openOnly = b.dataset.open === 'true'
    for (const x of $$('[data-open]', root)) x.setAttribute('aria-checked', String(x === b))
    load(root)
  })
  const big = $('#ib-big', root)
  // a click on the dark around the picture closes it too
  big.addEventListener('click', (e) => { if (e.target === big) big.close() })
  load(root)
  counts(root)
}

async function counts(root) {
  try {
    const c = await rpc('inbox_counts')
    const n = (k, one, many) => `${nf.format(k)} ${k === 1 ? one : many}`
    $('#ib-count', root).textContent = `${nf.format(c.open)} to read · ${n(c.wishes, 'wish', 'wishes')}`
  } catch { /* the numbers are a nicety */ }
}

async function load(root, older = false) {
  const box = $('#ib-list', root)
  if (!box) return
  try {
    const page = await rpc('notes_list', { open_only: openOnly, before: older && notes.length ? notes[notes.length - 1].id : null })
    notes = older ? notes.concat(page) : page
    more = page.length >= 60
  } catch (e) {
    box.innerHTML = missing(e)
      ? '<div class="ad-empty"><h2>One more step</h2><p class="ad-muted">Run <b>extras.sql</b> in Supabase\'s SQL Editor, then come back.</p></div>'
      : '<div class="ad-empty"><p>Couldn\'t load the inbox.</p><button class="btn btn--ghost" type="button">Try again</button></div>'
    const again = $('button', box)
    if (again) again.addEventListener('click', () => load(root))
    return
  }
  draw(root)
}

function draw(root) {
  const box = $('#ib-list', root)
  if (!notes.length) { box.innerHTML = '<section class="ad-card"><div class="ad-empty"><p class="ad-muted">Nothing new.</p></div></section>'; return }
  // notes_pics.sql not run yet: the notes come without their pictures
  const old = notes.some((n) => !Array.isArray(n.pics))
  box.innerHTML = (old ? '<p class="ad-muted ib-hint">Run <b>notes_pics.sql</b> in Supabase\'s SQL Editor to see the pictures people send.</p>' : '') +
    notes.map((n) => `
<article class="ad-card ib-note${n.done ? ' done' : ''}" data-id="${esc(n.id)}">
  <div class="ib-meta">
    <span class="ad-pill ib-${n.kind === 'wish' ? 'wish' : 'said'}">${n.kind === 'wish' ? 'Wish' : 'Feedback'}</span>
    <span>${[n.from ? '@' + n.from : '', n.pass ? 'has the pass' : '', n.app || '', ago(n.at)].filter(Boolean).map(esc).join(' · ')}</span>
  </div>
  <p class="ib-body">${esc(n.body)}</p>
  ${(n.pics || []).length ? `<div class="ib-pics">${n.pics.map((p, i) => `<button type="button" class="ib-pic" data-pic="${esc(p)}" aria-label="Picture ${i + 1}"><img alt="" hidden></button>`).join('')}</div>` : ''}
  <div class="ib-acts">
    <button type="button" class="ad-tbl" data-done aria-pressed="${!!n.done}">${n.done ? 'Read ✓' : 'Mark read'}</button>
    <button type="button" class="ad-tbl ib-del" data-del>Delete</button>
  </div>
</article>`).join('') +
    (more ? '<div class="ad-row"><button class="btn btn--ghost" type="button" id="ib-older">Older</button></div>' : '')

  for (const el of $$('.ib-note', box)) {
    const id = +el.dataset.id
    $('[data-done]', el).addEventListener('click', () => done(root, id))
    $('[data-del]', el).addEventListener('click', () => del(root, id))
  }
  for (const b of $$('[data-pic]', box)) {
    const img = $('img', b)
    picture(+b.dataset.pic).then((src) => { img.src = src; img.hidden = false }, () => { b.classList.add('gone'); b.disabled = true })
    b.addEventListener('click', async () => {
      const big = $('#ib-big', root)
      try { $('img', big).src = await picture(+b.dataset.pic) } catch { return }
      big.showModal()
    })
  }
  const older = $('#ib-older', box)
  if (older) older.addEventListener('click', () => load(root, true))
}

/** One picture's address, asked for once and kept while the page is open. */
function picture(id) {
  if (!pics.has(id)) {
    const p = rpc('note_pic', { id }).then((r) => {
      const bytes = Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0))
      return URL.createObjectURL(new Blob([bytes], { type: r.mime }))
    })
    p.catch(() => pics.delete(id))
    pics.set(id, p)
  }
  return pics.get(id)
}

async function done(root, id) {
  const n = notes.find((x) => x.id === id)
  if (!n) return
  try {
    await rpc('note_done', { id, done: !n.done })
  } catch { return toast('Couldn\'t save that', { error: true }) }
  n.done = !n.done
  if (openOnly && n.done) notes = notes.filter((x) => x.id !== id)
  draw(root)
  counts(root)
}

async function del(root, id) {
  const n = notes.find((x) => x.id === id)
  if (!n || !confirm((n.pics || []).length ? 'Delete this note and its pictures?' : 'Delete this note?')) return
  try {
    await rpc('note_delete', { id })
  } catch { return toast('Couldn\'t delete that', { error: true }) }
  for (const p of n.pics || []) if (pics.has(p)) { pics.get(p).then((u) => URL.revokeObjectURL(u), () => {}); pics.delete(p) }
  notes = notes.filter((x) => x.id !== id)
  draw(root)
  counts(root)
}
