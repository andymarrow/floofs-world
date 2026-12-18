// The admin's Blog section: every post, and the editor for one. Posts are saved with blog_save (blog.sql), pictures go
// to the public "blog" bucket, already shrunk. The preview is drawn by the same renderer as the live page.
import { rpc, bearer } from '../site/account.js'
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js'
import { postHTML, KINDS, slugify, SITE } from '../blog/render.js'
import { $, $$, esc, nf, toast, ago, words, wordsIn, checks, MUST } from './kit.js'
import { starter, KIND_HINTS, IDEAS } from './ideas.js'

// IndexNow tells Bing (which feeds ChatGPT search and Copilot) and others about a new post at once. The key is
// public by design: the site serves it at /<key>.txt.
export const INDEXNOW_KEY = '6f1b9c2e8d4a47f0b3e5c9a1d7f2e4b8'

// ------------------------------------------------------------------ posts from the server
let list = null
export async function loadPosts(force = false) {
  if (!list || force) list = await rpc('blog_admin_list')
  return list
}
export const notSetUp = (e) => !!e && (e.status === 404 || /blog_admin|blog_save|schema cache/.test(String(e.message || '')))
export const setupCard = () => `<div class="ad-empty"><h2>One more step</h2><p class="ad-muted">Run <b>blog.sql</b> in Supabase's SQL Editor, then come back.</p></div>`

const KIND_NAME = (k) => (KINDS[k] || KINDS.article).one
const STATUS = { draft: 'Draft', published: 'Published' }

// ------------------------------------------------------------------ the list
let filter = 'all', query = ''

export async function blogView(root) {
  root.innerHTML = `
<div class="ad-head">
  <div><h1 class="ad-title">Blog</h1><p class="ad-muted" id="bl-count">&nbsp;</p></div>
  <button class="btn btn--accent" type="button" id="bl-new">New post</button>
</div>
<div class="ad-bar">
  <div class="ad-seg" role="radiogroup" aria-label="Show">${['all', 'draft', 'published'].map((f) => `<button type="button" role="radio" data-f="${f}" aria-checked="${f === filter}">${{ all: 'All', draft: 'Drafts', published: 'Published' }[f]}</button>`).join('')}</div>
  <input class="ad-find" type="search" placeholder="Find a post" aria-label="Find a post" value="${esc(query)}">
</div>
<section class="ad-card ad-card--flush" id="bl-list"><div class="ad-skel"></div></section>`
  $('#bl-new', root).addEventListener('click', pickKind)
  for (const b of $$('.ad-seg button', root)) b.addEventListener('click', () => {
    filter = b.dataset.f
    for (const x of $$('.ad-seg button', root)) x.setAttribute('aria-checked', String(x === b))
    drawList(root)
  })
  $('.ad-find', root).addEventListener('input', (e) => { query = e.target.value; drawList(root) })
  try {
    await loadPosts(true)
  } catch (e) {
    $('#bl-list', root).innerHTML = notSetUp(e) ? setupCard() : `<div class="ad-empty"><p>Couldn't load the posts.</p><button class="btn btn--ghost" type="button">Try again</button></div>`
    const again = $('#bl-list button', root)
    if (again) again.addEventListener('click', () => blogView(root))
    return
  }
  drawList(root)
}

function drawList(root) {
  const box = $('#bl-list', root)
  if (!box || !list) return
  const pub = list.filter((p) => p.status === 'published').length
  $('#bl-count', root).textContent = list.length ? `${nf.format(pub)} published · ${nf.format(list.length - pub)} drafts` : ''
  const q = query.trim().toLowerCase()
  const rows = list.filter((p) => (filter === 'all' || p.status === filter) && (!q || `${p.title} ${p.slug}`.toLowerCase().includes(q)))
  if (!list.length) {
    box.innerHTML = `<div class="ad-empty"><h2>No posts yet</h2><p class="ad-muted">Start with one of the ideas in SEO, or a blank one.</p><div class="ad-row"><a class="btn btn--ghost" href="#seo">See ideas</a><button class="btn btn--accent" type="button" data-new>New post</button></div></div>`
    $('[data-new]', box).addEventListener('click', pickKind)
    return
  }
  if (!rows.length) { box.innerHTML = '<div class="ad-empty"><p class="ad-muted">Nothing matches.</p></div>'; return }
  box.innerHTML = `<div class="ad-scroll"><table class="ad-posts">
<thead><tr><th scope="col">Post</th><th scope="col">Kind</th><th scope="col">Status</th><th scope="col" title="In the last 30 days">Reads</th><th scope="col">Updated</th></tr></thead>
<tbody>${rows.map((p) => `<tr>
<th scope="row"><a class="ad-post-t" href="#blog/${esc(p.id)}">${esc(p.title || 'Untitled')}</a><span class="ad-post-s">/blog/${esc(p.slug)}</span></th>
<td>${esc(KIND_NAME(p.kind))}</td>
<td><span class="ad-pill ad-pill--${esc(p.status)}">${STATUS[p.status] || esc(p.status)}</span></td>
<td title="${nf.format(p.views)} ever">${nf.format(p.views_30)}</td>
<td>${esc(ago(p.updated_at))}</td></tr>`).join('')}</tbody></table></div>`
  // the whole row opens the post
  for (const tr of $$('tbody tr', box)) tr.addEventListener('click', (e) => { if (e.target.tagName !== 'A') $('a', tr).click() })
}

/** Which kind of post: a little dialog, then off to the editor. */
function pickKind() {
  let d = $('#kind-dlg')
  if (!d) {
    d = document.createElement('dialog')
    d.id = 'kind-dlg'
    d.className = 'ad-dlg'
    d.innerHTML = `<form method="dialog"><div class="ad-dlg-head"><h2>New post</h2><button class="ad-x" value="" aria-label="Close">×</button></div>
<div class="ad-pick">${Object.keys(KINDS).map((k) => `<button value="${k}"><b>${KINDS[k].one}</b><span>${esc(KIND_HINTS[k])}</span></button>`).join('')}</div></form>`
    d.addEventListener('close', () => { if (d.returnValue) location.hash = '#blog/new/' + d.returnValue })
    document.body.appendChild(d)
  }
  d.returnValue = ''
  d.showModal()
}

// ------------------------------------------------------------------ the editor
let doc = null          // the post being written
let base = ''           // the post as last saved, to know when there's something to save
let stash = ''          // where unsaved words wait on this device
let rename = null       // tells the admin the post's address changed (new → its id)
let slugByHand = false
let saving = false

const clean = (p) => ({
  id: p.id || null, slug: p.slug || '', kind: p.kind || 'article', title: p.title || '', summary: p.summary || '',
  description: p.description || '', cover: p.cover && p.cover.src ? p.cover : null, tags: p.tags || [], author: p.author || 'The Floofs team',
  status: p.status || 'draft', body: p.body || [], faq: p.faq || [],
})
const snapshot = (p) => JSON.stringify(clean(p))
export const dirty = () => !!doc && snapshot(doc) !== base
export function leaving() {
  if (!dirty() || confirm('Leave without saving your changes?')) { doc = null; return true }
  return false
}
addEventListener('beforeunload', (e) => { if (dirty()) { e.preventDefault(); e.returnValue = '' } })

export async function editView(root, rest, onRoute) {
  rename = onRoute
  root.innerHTML = '<div class="ad-skel ad-skel--tall"></div>'
  let p
  try {
    if (rest[0] === 'new') p = starter(KINDS[rest[1]] ? rest[1] : 'article')
    else if (rest[0] === 'idea') {
      const idea = IDEAS.find((i) => i.slug === rest[1])
      p = starter(idea ? idea.kind : 'article')
      if (idea) Object.assign(p, { title: idea.title, slug: idea.slug, tags: idea.words.split(',').map((w) => w.trim()) })
    } else p = await rpc('blog_admin_get', { id: rest[0] })
  } catch (e) {
    root.innerHTML = notSetUp(e) ? setupCard() : '<div class="ad-empty"><p>Couldn\'t open this post.</p><a class="btn btn--ghost" href="#blog">All posts</a></div>'
    return
  }
  doc = clean(p)
  doc.published_at = p.published_at || null
  doc.updated_at = p.updated_at || null
  base = p.id ? snapshot(doc) : snapshot(starter(doc.kind))
  slugByHand = !!p.id && !!p.slug && p.slug !== slugify(p.title)
  stash = 'floofs.adminDraft.' + (p.id || rest.join('-'))
  draw(root)
  offerStash(root)
}

function offerStash(root) {
  let kept = null
  try { kept = JSON.parse(localStorage.getItem(stash) || 'null') } catch { /* nothing kept */ }
  if (!kept || kept.json === snapshot(doc) || kept.json === base) return
  if (doc.updated_at && kept.at < Date.parse(doc.updated_at)) return
  const bar = document.createElement('div')
  bar.className = 'ed-stash'
  bar.innerHTML = `<span>Changes from ${esc(ago(new Date(kept.at).toISOString()))} weren't saved.</span><button type="button" class="btn btn--sm btn--accent" data-a="keep">Bring them back</button><button type="button" class="btn btn--sm btn--ghost" data-a="drop">Discard</button>`
  $('.ed-top', root).after(bar)
  bar.addEventListener('click', (e) => {
    const a = e.target.dataset && e.target.dataset.a
    if (!a) return
    if (a === 'keep') { const k = JSON.parse(kept.json); Object.assign(doc, k); draw(root) }
    else localStorage.removeItem(stash)
    bar.remove()
  })
}

let stashTimer = 0
function changed(root) {
  clearTimeout(stashTimer)
  stashTimer = setTimeout(() => {
    try { if (dirty()) localStorage.setItem(stash, JSON.stringify({ at: Date.now(), json: snapshot(doc) })) } catch { /* full */ }
  }, 500)
  side(root)
  state(root)
}

// -------------------------------------------------------------- drawing the editor
function draw(root) {
  root.innerHTML = `
<div class="ed-top">
  <a class="ed-back" href="#blog"><span aria-hidden="true">←</span> Posts</a>
  <span class="ad-pill" id="ed-status"></span>
  <span class="ed-saved" id="ed-saved" aria-live="polite"></span>
  <div class="ed-actions">
    <button class="btn btn--sm btn--ghost" type="button" id="ed-preview">Preview</button>
    <button class="btn btn--sm btn--ghost" type="button" id="ed-save">Save</button>
    <button class="btn btn--sm btn--accent" type="button" id="ed-pub">Publish</button>
    <div class="ed-more"><button class="ed-more-b" type="button" aria-label="More" aria-expanded="false">⋯</button>
      <div class="ed-menu" hidden>
        <a id="ed-view" href="#" target="_blank" rel="noopener">See it on the site</a>
        <button type="button" id="ed-unpub">Back to draft</button>
        <button type="button" id="ed-del" class="bad">Delete</button>
      </div>
    </div>
  </div>
</div>
<div class="ed-grid">
  <div class="ed-doc">
    <textarea class="ed-title" id="ed-title" rows="1" placeholder="Title" aria-label="Title">${esc(doc.title)}</textarea>
    <div class="ed-field">
      <label class="ed-l" for="ed-summary">In short <span class="ed-n" id="ed-sum-n"></span></label>
      <textarea class="ed-area ed-summary" id="ed-summary" rows="3" placeholder="The answer, in two or three sentences">${esc(doc.summary)}</textarea>
    </div>
    <div class="ed-blocks" id="ed-blocks"></div>
    <div class="ed-add" id="ed-add" role="group" aria-label="Add">
      ${ADDS.map(([t, name]) => `<button type="button" data-add="${t}">+ ${name}</button>`).join('')}
    </div>
    <p class="ed-hint">**bold** · *italic* · [words](https://…)</p>
    <div class="ed-field ed-faq-box">
      <h2 class="ed-h">Questions</h2>
      <div id="ed-faq"></div>
      <button type="button" class="ed-link" id="ed-faq-add">+ Question</button>
    </div>
  </div>
  <aside class="ed-side" id="ed-side">
    <section class="ed-card">
      <label class="ed-l" for="ed-slug">Address</label>
      <div class="ed-url"><span>/blog/</span><input id="ed-slug" value="${esc(doc.slug)}" spellcheck="false" autocomplete="off"></div>
    </section>
    <section class="ed-card">
      <label class="ed-l" for="ed-kind">Kind</label>
      <select id="ed-kind">${Object.keys(KINDS).map((k) => `<option value="${k}"${k === doc.kind ? ' selected' : ''}>${KINDS[k].one}</option>`).join('')}</select>
    </section>
    <section class="ed-card">
      <label class="ed-l" for="ed-desc">Description <span class="ed-n" id="ed-desc-n"></span></label>
      <textarea class="ed-area" id="ed-desc" rows="3" placeholder="What search results show under the title">${esc(doc.description)}</textarea>
    </section>
    <section class="ed-card">
      <p class="ed-l">Cover picture</p>
      <div id="ed-cover"></div>
    </section>
    <section class="ed-card">
      <label class="ed-l" for="ed-tags">Search words</label>
      <input id="ed-tags" value="${esc((doc.tags || []).join(', '))}" placeholder="desktop pet, cute desktop pets">
    </section>
    <section class="ed-card">
      <p class="ed-l">In search results</p>
      <div class="ed-serp" id="ed-serp"></div>
    </section>
    <section class="ed-card">
      <p class="ed-l">Checklist <span class="ed-n" id="ed-score"></span></p>
      <ul class="ed-checks" id="ed-checks"></ul>
    </section>
  </aside>
</div>`

  const title = $('#ed-title', root), summary = $('#ed-summary', root)
  grow(title); grow(summary)
  title.addEventListener('input', () => {
    doc.title = title.value.replace(/\n/g, ' ')
    if (!slugByHand && doc.status !== 'published') { doc.slug = slugify(doc.title); $('#ed-slug', root).value = doc.slug }
    grow(title); changed(root)
  })
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); summary.focus() } })
  summary.addEventListener('input', () => { doc.summary = summary.value; grow(summary); changed(root) })
  $('#ed-slug', root).addEventListener('input', (e) => { slugByHand = true; doc.slug = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-{2,}/g, '-'); changed(root) })
  $('#ed-slug', root).addEventListener('change', (e) => { doc.slug = slugify(doc.slug); e.target.value = doc.slug; changed(root) })
  $('#ed-kind', root).addEventListener('change', (e) => { doc.kind = e.target.value; changed(root) })
  $('#ed-desc', root).addEventListener('input', (e) => { doc.description = e.target.value.replace(/\n/g, ' '); changed(root) })
  $('#ed-tags', root).addEventListener('input', (e) => { doc.tags = e.target.value.split(',').map((t) => t.trim()).filter(Boolean); changed(root) })
  for (const b of $$('[data-add]', root)) b.addEventListener('click', () => {
    doc.body.push(blank(b.dataset.add))
    blocksDraw(root)
    changed(root)
    const last = $$('.ed-block', root).pop()
    if (last) { last.scrollIntoView({ block: 'center', behavior: 'smooth' }); const f = $('input, textarea', last); if (f) f.focus({ preventScroll: true }) }
  })
  $('#ed-faq-add', root).addEventListener('click', () => { doc.faq.push({ q: '', a: '' }); faqDraw(root); changed(root); $$('#ed-faq .ed-q input', root).pop()?.focus() })
  $('#ed-preview', root).addEventListener('click', () => preview())
  $('#ed-save', root).addEventListener('click', () => save(root))
  $('#ed-pub', root).addEventListener('click', () => publish(root))
  $('#ed-unpub', root).addEventListener('click', () => { closeMenu(root); save(root, 'draft') })
  $('#ed-del', root).addEventListener('click', () => { closeMenu(root); remove() })
  const more = $('.ed-more-b', root)
  more.addEventListener('click', () => { const m = $('.ed-menu', root); m.hidden = !m.hidden; more.setAttribute('aria-expanded', String(!m.hidden)) })
  root.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save(root) } })
  coverDraw(root)
  blocksDraw(root)
  faqDraw(root)
  side(root)
  state(root)
}
const closeMenu = (root) => { $('.ed-menu', root).hidden = true; $('.ed-more-b', root).setAttribute('aria-expanded', 'false') }

function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px' }

// the top bar: draft or published, saved or not, which buttons make sense
function state(root) {
  const pub = doc.status === 'published'
  const s = $('#ed-status', root)
  s.textContent = STATUS[doc.status]
  s.className = 'ad-pill ad-pill--' + doc.status
  const d = dirty()
  $('#ed-saved', root).textContent = saving ? 'Saving…' : d ? 'Not saved' : doc.id ? 'Saved' : ''
  $('#ed-save', root).disabled = saving || (!d && !!doc.id)
  $('#ed-pub', root).textContent = pub ? 'Update' : 'Publish'
  $('#ed-pub', root).disabled = saving || (pub && !d)
  $('#ed-unpub', root).hidden = !pub
  $('#ed-del', root).hidden = !doc.id
  const view = $('#ed-view', root)
  view.hidden = !pub
  view.href = `${SITE}/blog/${doc.slug}`
}

// the side: counters, search preview and the checklist
function side(root) {
  const sw = wordsIn(doc.summary)
  $('#ed-sum-n', root).textContent = sw ? `${sw} words` : ''
  const dl = doc.description.trim().length
  $('#ed-desc-n', root).textContent = `${dl}/160`
  $('#ed-desc-n', root).classList.toggle('bad', dl > 160)
  const title = doc.title.trim() || 'Untitled'
  const desc = doc.description.trim() || doc.summary.trim()
  $('#ed-serp', root).innerHTML = `<span class="ed-serp-u">floofs-world.miheretab.space › blog › ${esc(doc.slug || '…')}</span>
<span class="ed-serp-t">${esc(cut(title + ' | Floofs', 62))}</span>
<span class="ed-serp-d">${esc(cut(desc, 158)) || '<i>No description yet</i>'}</span>`
  const list = checks(doc)
  const ok = list.filter((c) => c.ok).length
  $('#ed-score', root).textContent = `${ok}/${list.length}`
  $('#ed-checks', root).innerHTML = list.map((c) => `<li class="${c.ok ? 'ok' : ''}"><span class="ed-tick" aria-hidden="true">${c.ok ? '✓' : ''}</span>${esc(c.label)}${c.now && !c.ok ? `<span class="ed-now">${esc(c.now)}</span>` : ''}<span class="sr">${c.ok ? ' (done)' : ' (to do)'}</span></li>`).join('')
}
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)

// -------------------------------------------------------------- blocks
const ADDS = [['h2', 'Heading'], ['p', 'Text'], ['img', 'Picture'], ['list', 'List'], ['item', 'Entry'], ['table', 'Table'], ['quote', 'Quote'], ['cta', 'Get Floofs']]
const NAMES = Object.fromEntries(ADDS)
function blank(t) {
  switch (t) {
    case 'list': return { t, items: [''], ordered: false }
    case 'item': return { t, name: '', best: '', text: '', link: '', facts: [{ k: 'Price', v: '' }, { k: 'Works on', v: '' }] }
    case 'table': return { t, caption: '', head: ['', '', ''], rows: [['', '', ''], ['', '', '']] }
    case 'img': return { t, src: '', alt: '', caption: '' }
    case 'quote': return { t, text: '', by: '' }
    default: return { t, text: '' }
  }
}

function blocksDraw(root) {
  const box = $('#ed-blocks', root)
  let n = 0
  box.innerHTML = doc.body.map((b, i) => {
    if (b.t === 'item') n++
    return `<div class="ed-block ed-block--${b.t}" data-i="${i}">
<div class="ed-block-bar"><span class="ed-block-t">${b.t === 'item' ? `Entry ${n}` : NAMES[b.t] || b.t}</span>
<span class="ed-block-tools"><button type="button" data-do="up" aria-label="Move up"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" data-do="down" aria-label="Move down"${i === doc.body.length - 1 ? ' disabled' : ''}>↓</button><button type="button" data-do="del" aria-label="Remove">×</button></span></div>
${blockForm(b, i)}</div>`
  }).join('')
  for (const t of $$('textarea', box)) grow(t)
  for (const el of $$('[data-k]', box)) el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => {
    const b = doc.body[+el.closest('.ed-block').dataset.i]
    const k = el.dataset.k
    if (el.type === 'checkbox') b[k] = el.checked
    else if (k === 'items') b.items = el.value.split('\n')
    else if (k === 'facts') b.facts = el.value.split('\n').map((l) => { const at = l.indexOf(':'); return at < 0 ? { k: l.trim(), v: '' } : { k: l.slice(0, at).trim(), v: l.slice(at + 1).trim() } }).filter((f) => f.k || f.v)
    else if (k.startsWith('cell:')) { const [, r, c] = k.split(':').map(Number); if (r < 0) b.head[c] = el.value; else b.rows[r][c] = el.value }
    else b[k] = el.value
    if (el.tagName === 'TEXTAREA') grow(el)
    if (k === 'name') { const t = $('.ed-block-t', el.closest('.ed-block')); if (t && !t.textContent.startsWith('Entry')) t.textContent = 'Entry' }
    changed(root)
  })
  for (const btn of $$('[data-do]', box)) btn.addEventListener('click', () => {
    const i = +btn.closest('.ed-block').dataset.i
    const b = doc.body[i]
    const act = btn.dataset.do
    if (act === 'up' && i > 0) [doc.body[i - 1], doc.body[i]] = [doc.body[i], doc.body[i - 1]]
    else if (act === 'down' && i < doc.body.length - 1) [doc.body[i + 1], doc.body[i]] = [doc.body[i], doc.body[i + 1]]
    else if (act === 'del') {
      const empty = !JSON.stringify(b).replace(/"(t|ordered|facts|k|v|head|rows|items)"|Price|Works on|true|false|[\s"[\]{}:,]/g, '')
      if (!empty && !confirm(`Remove this ${(NAMES[b.t] || 'part').toLowerCase()}?`)) return
      doc.body.splice(i, 1)
    } else if (act === 'row') b.rows.push(b.head.map(() => ''))
    else if (act === 'col') { b.head.push(''); for (const r of b.rows) r.push('') }
    else if (act === 'unrow' && b.rows.length > 1) b.rows.pop()
    else if (act === 'uncol' && b.head.length > 2) { b.head.pop(); for (const r of b.rows) r.pop() }
    else if (act === 'unpic') { b.src = ''; b.w = undefined; b.h = undefined }
    blocksDraw(root)
    changed(root)
  })
  for (const drop of $$('.ed-drop', box)) picker(drop, async (pic) => {
    const b = doc.body[+drop.closest('.ed-block').dataset.i]
    Object.assign(b, pic)
    blocksDraw(root)
    changed(root)
  })
}

function blockForm(b, i) {
  const f = (k, ph, v = b[k]) => `<input data-k="${k}" value="${esc(v || '')}" placeholder="${ph}" aria-label="${ph}">`
  const a = (k, ph, v = b[k], rows = 3) => `<textarea class="ed-area" data-k="${k}" rows="${rows}" placeholder="${ph}" aria-label="${ph}">${esc(v || '')}</textarea>`
  switch (b.t) {
    case 'h2': return `<input class="ed-h2" data-k="text" value="${esc(b.text || '')}" placeholder="Heading" aria-label="Heading">`
    case 'p': return a('text', 'Write…', b.text, 4)
    case 'img': return `${pic(b)}${f('alt', 'What the picture shows')}${f('caption', 'Caption (optional)')}`
    case 'list': return `${a('items', 'One per line', (b.items || []).join('\n'))}<label class="ed-check"><input type="checkbox" data-k="ordered"${b.ordered ? ' checked' : ''}> Numbered</label>`
    case 'item': return `<input class="ed-h2" data-k="name" value="${esc(b.name || '')}" placeholder="Name" aria-label="Name">
${f('best', 'Best for… (optional)')}
${a('text', 'What it is, and what it\'s like', b.text, 4)}
${a('facts', 'Price: Free\nWorks on: Windows, Mac', (b.facts || []).map((x) => `${x.k}: ${x.v}`).join('\n'), 2)}
${f('link', 'Link (https://…)')}
${b.src ? pic(b) : `<details class="ed-opt"><summary>Picture</summary>${pic(b)}</details>`}
${b.src ? f('alt', 'What the picture shows') : ''}`
    case 'table': return `${f('caption', 'Caption (optional)')}<div class="ed-table" style="--cols:${b.head.length}">
${b.head.map((h, c) => `<input class="ed-th" data-k="cell:-1:${c}" value="${esc(h)}" placeholder="${c === 0 ? '' : 'Column'}" aria-label="Column ${c + 1} title">`).join('')}
${b.rows.map((r, ri) => r.map((v, c) => `<input data-k="cell:${ri}:${c}" value="${esc(v)}" aria-label="Row ${ri + 1}, column ${c + 1}"${c === 0 ? ' class="ed-rh"' : ''}>`).join('')).join('')}
</div><div class="ed-table-tools"><button type="button" data-do="row">+ Row</button><button type="button" data-do="col">+ Column</button><button type="button" data-do="unrow">− Row</button><button type="button" data-do="uncol">− Column</button></div>`
    case 'quote': return `${a('text', 'Quote', b.text, 2)}${f('by', 'Who said it')}`
    case 'cta': return `${f('text', 'Tiny friends for your phone, Mac and PC')}<p class="ed-hint">A box with the Get Floofs button.</p>`
    default: return ''
  }
}

function pic(b) {
  if (b.src) return `<div class="ed-pic"><img src="${esc(b.src)}" alt=""><button type="button" data-do="unpic" class="ed-link">Change picture</button></div>`
  return `<label class="ed-drop"><input type="file" accept="image/*" hidden><span>Drop a picture, or <u>choose one</u></span></label>`
}

// the cover lives on the side
function coverDraw(root) {
  const box = $('#ed-cover', root)
  const c = doc.cover
  box.innerHTML = c && c.src
    ? `<div class="ed-pic"><img src="${esc(c.src)}" alt=""><button type="button" class="ed-link" id="ed-cover-x">Change</button></div>
<input id="ed-cover-alt" value="${esc(c.alt || '')}" placeholder="What the picture shows" aria-label="What the cover picture shows">`
    : `<label class="ed-drop"><input type="file" accept="image/*" hidden><span>Drop a picture, or <u>choose one</u></span></label><p class="ed-hint">Wide is best: 1200 × 630.</p>`
  const x = $('#ed-cover-x', box)
  if (x) x.addEventListener('click', () => { doc.cover = null; coverDraw(root); changed(root) })
  const alt = $('#ed-cover-alt', box)
  if (alt) alt.addEventListener('input', () => { doc.cover.alt = alt.value; changed(root) })
  const drop = $('.ed-drop', box)
  if (drop) picker(drop, (p) => { doc.cover = { ...p, alt: '' }; coverDraw(root); changed(root); $('#ed-cover-alt', root)?.focus() })
}

function faqDraw(root) {
  const box = $('#ed-faq', root)
  box.innerHTML = doc.faq.map((f, i) => `<div class="ed-q" data-i="${i}">
<input data-k="q" value="${esc(f.q)}" placeholder="A question people ask" aria-label="Question ${i + 1}">
<textarea class="ed-area" data-k="a" rows="2" placeholder="The answer" aria-label="Answer ${i + 1}">${esc(f.a)}</textarea>
<button type="button" class="ad-x ed-x" aria-label="Remove question ${i + 1}">×</button></div>`).join('')
  for (const t of $$('textarea', box)) grow(t)
  for (const el of $$('[data-k]', box)) el.addEventListener('input', () => {
    doc.faq[+el.closest('.ed-q').dataset.i][el.dataset.k] = el.value
    if (el.tagName === 'TEXTAREA') grow(el)
    changed(root)
  })
  for (const x of $$('.ed-x', box)) x.addEventListener('click', () => { doc.faq.splice(+x.closest('.ed-q').dataset.i, 1); faqDraw(root); changed(root) })
}

// -------------------------------------------------------------- pictures
/** A drop zone: dropped or chosen pictures are shrunk, uploaded, and handed to `done` as {src, w, h}. */
function picker(zone, done) {
  const input = $('input[type=file]', zone)
  const take = async (file) => {
    if (!file || !/^image\//.test(file.type)) return toast('That isn\'t a picture', { error: true })
    zone.classList.add('busy')
    $('span', zone).textContent = 'Uploading…'
    try { done(await upload(file)) } catch (e) {
      toast(String(e.message || e).includes('exceeded') ? 'That picture is too big' : 'Couldn\'t upload the picture', { error: true })
      $('span', zone).innerHTML = 'Drop a picture, or <u>choose one</u>'
    } finally { zone.classList.remove('busy') }
  }
  input.addEventListener('change', () => take(input.files[0]))
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('over') })
  zone.addEventListener('dragleave', () => zone.classList.remove('over'))
  zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('over'); take(e.dataTransfer.files[0]) })
}

const MAX_W = 1600
async function upload(file) {
  let blob = file, w = 0, h = 0
  const bmp = await createImageBitmap(file)
  w = bmp.width; h = bmp.height
  // moving pictures stay as they are; the rest are shrunk to at most 1600 wide, as WebP (or JPEG where it can't)
  if (file.type !== 'image/gif') {
    const k = Math.min(1, MAX_W / w)
    w = Math.round(w * k); h = Math.round(h * k)
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    c.getContext('2d').drawImage(bmp, 0, 0, w, h)
    blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86))
    if (!blob || blob.type !== 'image/webp') blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88))
  }
  bmp.close && bmp.close()
  if (blob.size > 5 * 1024 * 1024) throw new Error('exceeded')
  const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/png': 'png' }[blob.type] || 'img'
  const name = (slugify(file.name.replace(/\.[^.]+$/, '')) || 'picture').slice(0, 40)
  const path = `posts/${new Date().toISOString().slice(0, 7)}/${name}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/blog/${path}`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + await bearer(), apikey: SUPABASE_KEY, 'Content-Type': blob.type, 'cache-control': 'max-age=31536000', 'x-upsert': 'false' },
    body: blob,
  })
  if (!res.ok) throw new Error((await res.text().catch(() => '')) || 'upload ' + res.status)
  return { src: `${SUPABASE_URL}/storage/v1/object/public/blog/${path}`, w, h }
}

// -------------------------------------------------------------- saving
const SAY = {
  slug_taken: 'Another post has that address', bad_slug: 'The address can use only small letters, numbers and dashes',
  needs_title: 'Give it a title first', not_allowed: 'This account can\'t write posts',
}
async function save(root, status = doc.status) {
  if (saving) return false
  if (!doc.slug) doc.slug = slugify(doc.title) || 'post-' + Date.now().toString(36)
  saving = true
  state(root)
  try {
    const out = await rpc('blog_save', { post: { ...clean(doc), status } })
    const wasNew = !doc.id
    doc = Object.assign(clean(out), { published_at: out.published_at, updated_at: out.updated_at })
    base = snapshot(doc)
    localStorage.removeItem(stash)
    stash = 'floofs.adminDraft.' + doc.id
    list = null
    if (wasNew && rename) rename(doc.id)
    saving = false
    state(root)
    return true
  } catch (e) {
    saving = false
    state(root)
    const m = String(e.message || '')
    toast(Object.entries(SAY).find(([k]) => m.includes(k))?.[1] || (notSetUp(e) ? 'Run blog.sql in Supabase first' : 'Couldn\'t save. Try again.'), { error: true })
    return false
  }
}

async function publish(root) {
  const missing = checks(doc).filter((c) => MUST.includes(c.id) && !c.ok)
  if (missing.length && !confirm(`Still to do:\n• ${missing.map((c) => c.label).join('\n• ')}\n\nPublish anyway?`)) return
  const first = doc.status !== 'published'
  if (!(await save(root, 'published'))) return
  const url = `${SITE}/blog/${doc.slug}`
  // tell search engines right away; nothing comes back from this one (no-cors), and nothing needs to
  fetch(`https://api.indexnow.org/indexnow?url=${encodeURIComponent(url)}&key=${INDEXNOW_KEY}`, { mode: 'no-cors' }).catch(() => {})
  toast(first ? 'Published. It\'s on the site within a minute.' : 'Updated. The site shows it within a minute.')
}

async function remove() {
  if (!doc.id || !confirm(`Delete "${doc.title || 'Untitled'}"? This can't be undone.`)) return
  try {
    await rpc('blog_delete', { id: doc.id })
    localStorage.removeItem(stash)
    doc = null
    list = null
    toast('Deleted')
    location.hash = '#blog'
  } catch {
    toast('Couldn\'t delete. Try again.', { error: true })
  }
}

// -------------------------------------------------------------- preview: the real page, drawn here
function preview() {
  let d = $('#preview-dlg')
  if (!d) {
    d = document.createElement('dialog')
    d.id = 'preview-dlg'
    d.className = 'ad-dlg ad-dlg--full'
    d.innerHTML = `<div class="ad-dlg-head"><div class="ad-seg" role="radiogroup" aria-label="Size"><button type="button" role="radio" aria-checked="true" data-w="">Computer</button><button type="button" role="radio" aria-checked="false" data-w="390">Phone</button></div><button class="ad-x" type="button" aria-label="Close">×</button></div><div class="ad-frame"><iframe title="Preview"></iframe></div>`
    $('.ad-x', d).addEventListener('click', () => d.close())
    for (const b of $$('[data-w]', d)) b.addEventListener('click', () => {
      for (const x of $$('[data-w]', d)) x.setAttribute('aria-checked', String(x === b))
      $('iframe', d).style.width = b.dataset.w ? b.dataset.w + 'px' : '100%'
    })
    document.body.appendChild(d)
  }
  const now = new Date().toISOString()
  const look = document.documentElement.dataset.look || 'sweet'
  $('iframe', d).srcdoc = postHTML({ ...clean(doc), slug: doc.slug || 'preview', words: words(doc), published_at: doc.published_at || now, updated_at: now, related: [] }, { preview: true })
    .replace('data-look="sweet"', `data-look="${esc(look)}"`)
  d.showModal()
}
