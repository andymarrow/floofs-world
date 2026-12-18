// Small things the admin's Blog and SEO sections share: finding elements, a toast, words and the post checklist.
import { slugify } from '../blog/render.js'

export const $ = (s, el = document) => el.querySelector(s)
export const $$ = (s, el = document) => [...el.querySelectorAll(s)]
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export const nf = new Intl.NumberFormat()

let toastTimer = 0
/** A short message at the bottom of the screen. */
export function toast(text, { error = false } = {}) {
  const t = $('#toast')
  t.textContent = text
  t.classList.toggle('bad', error)
  t.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { t.hidden = true }, error ? 6000 : 3500)
}

const rel = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
/** "3 hours ago", "yesterday", or a date. */
export function ago(iso) {
  if (!iso) return ''
  const s = (new Date(iso).getTime() - Date.now()) / 1000
  const a = Math.abs(s)
  if (a < 60) return rel.format(Math.round(s), 'second')
  if (a < 3600) return rel.format(Math.round(s / 60), 'minute')
  if (a < 86400) return rel.format(Math.round(s / 3600), 'hour')
  if (a < 86400 * 7) return rel.format(Math.round(s / 86400), 'day')
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

// ------------------------------------------------------------------ words
const count = (t) => (String(t ?? '').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length
/** Every word a reader sees in a post. */
export function words(p) {
  let n = count(p.summary)
  for (const b of p.body || []) {
    n += count(b.text) + count(b.name) + count(b.caption) + count(b.best) + count(b.by)
    for (const i of b.items || []) n += count(i)
    for (const f of b.facts || []) n += count(f.k) + count(f.v)
    for (const h of b.head || []) n += count(h)
    for (const r of b.rows || []) for (const c of r) n += count(c)
  }
  for (const f of p.faq || []) n += count(f.q) + count(f.a)
  return n
}
export const wordsIn = count

// ------------------------------------------------------------------ the checklist
const SITE_LINK = /\]\((\/(?!\/)|https:\/\/floofs-world\.miheretab\.space)/
/** What helps a post get found and quoted, each with whether this post has it. */
export function checks(p) {
  const body = p.body || []
  const tl = (p.title || '').trim().length
  const dl = (p.description || '').trim().length
  const sum = count(p.summary)
  const n = words(p)
  // enough to answer properly; a guide can be short, a list can't
  const long = { list: 800, alternatives: 800, article: 600, compare: 500, guide: 400 }[p.kind] || 600
  const heads = body.filter((b) => (b.t === 'h2' && String(b.text || '').trim()) || (b.t === 'item' && String(b.name || '').trim())).length
  const pics = body.filter((b) => (b.t === 'img' || b.t === 'item') && b.src)
  const text = [p.summary, ...body.map((b) => [b.text, b.caption, ...(b.items || [])].join(' '))].join(' ')
  const linksHome = SITE_LINK.test(text) || body.some((b) => b.t === 'cta' || (b.t === 'item' && /^(\/(?!\/)|https:\/\/floofs-world\.miheretab\.space)/.test(b.link || '')))
  const faq = (p.faq || []).filter((f) => String(f.q || '').trim() && String(f.a || '').trim()).length
  const slug = p.slug || slugify(p.title)
  return [
    { id: 'title', ok: tl >= 20 && tl <= 65, label: 'Title of 20–65 letters', now: tl ? `${tl}` : '' },
    { id: 'description', ok: dl >= 70 && dl <= 160, label: 'Description of 70–160 letters', now: dl ? `${dl}` : '' },
    { id: 'summary', ok: sum >= 25 && sum <= 80, label: 'In short: 25–80 words', now: sum ? `${sum}` : '' },
    { id: 'cover', ok: !!(p.cover && p.cover.src && String(p.cover.alt || '').trim()), label: 'Cover picture, described' },
    { id: 'words', ok: n >= long, label: `At least ${long} words`, now: `${n}` },
    { id: 'heads', ok: heads >= 3, label: 'Three or more headings', now: `${heads}` },
    { id: 'alts', ok: pics.every((b) => String(b.alt || '').trim()), label: 'Every picture described' },
    { id: 'links', ok: linksHome, label: 'A link to Floofs' },
    { id: 'faq', ok: faq >= 2, label: 'Two or more questions', now: `${faq}` },
    { id: 'slug', ok: !!slug && slug.length <= 60 && slug.split('-').length <= 8, label: 'A short address' },
  ]
}
/** The ones a post must have before it goes out. */
export const MUST = ['title', 'description', 'summary']
