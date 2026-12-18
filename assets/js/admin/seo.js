// The admin's SEO section: is the site easy to find. How to get listed, a live check of what search engines and AI
// assistants read, each post's checklist, and posts worth writing next.
import { SITE } from '../blog/render.js'
import { $, $$, esc, nf, toast, checks } from './kit.js'
import { loadPosts, notSetUp, setupCard, INDEXNOW_KEY } from './blog.js'
import { IDEAS } from './ideas.js'

const SITEMAP = SITE + '/sitemap.xml'

export async function seoView(root) {
  root.innerHTML = `
<div class="ad-head"><div><h1 class="ad-title">SEO</h1><p class="ad-muted">Getting found on Google, Bing and AI assistants.</p></div></div>

<section class="ad-card">
  <div class="ad-card-head"><h2>Get listed</h2></div>
  <ol class="seo-steps">
    <li><b>Google.</b> In <a href="https://search.google.com/search-console" target="_blank" rel="noopener">Search Console</a>, add <b>${esc(SITE)}</b>, then under Sitemaps add <span class="seo-copy"><code>${esc(SITEMAP)}</code><button type="button" data-copy="${esc(SITEMAP)}">Copy</button></span></li>
    <li><b>Bing</b>, which ChatGPT search and Copilot read from. In <a href="https://www.bing.com/webmasters" target="_blank" rel="noopener">Webmaster Tools</a>, choose <i>Import from Google</i>, or add the site and the same sitemap.</li>
    <li>New posts are sent to Bing and others the moment you publish them.</li>
  </ol>
</section>

<section class="ad-card">
  <div class="ad-card-head"><h2>Site check</h2><button class="ad-tbl" type="button" id="seo-run">Check again</button></div>
  <ul class="seo-health" id="seo-health"><li class="ad-muted">Checking…</li></ul>
</section>

<section class="ad-card">
  <div class="ad-card-head"><h2>Posts</h2></div>
  <div id="seo-posts"><div class="ad-skel"></div></div>
</section>

<section class="ad-card">
  <div class="ad-card-head"><h2>Ideas</h2></div>
  <ul class="seo-ideas" id="seo-ideas"></ul>
</section>`
  for (const b of $$('[data-copy]', root)) b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast('Copied') } catch { toast('Couldn\'t copy', { error: true }) }
  })
  $('#seo-run', root).addEventListener('click', () => health(root))
  health(root)
  let posts = []
  try { posts = await loadPosts(true) } catch (e) {
    $('#seo-posts', root).innerHTML = notSetUp(e) ? setupCard() : '<p class="ad-muted">Couldn\'t load the posts.</p>'
  }
  if (posts.length) postsDraw(root, posts)
  else if (!$('#seo-posts .ad-empty', root)) $('#seo-posts', root).innerHTML = '<p class="ad-muted">No posts yet.</p>'
  ideasDraw(root, posts)
}

// -------------------------------------------------------------- what machines read, live
async function get(path) {
  try {
    const r = await fetch(path, { cache: 'no-store' })
    return { ok: r.ok, status: r.status, text: r.ok ? await r.text() : '', type: r.headers.get('content-type') || '' }
  } catch { return { ok: false, status: 0, text: '', type: '' } }
}

async function health(root) {
  const box = $('#seo-health', root)
  box.innerHTML = '<li class="ad-muted">Checking…</li>'
  const [robots, sitemap, llms, feed, blog, key, home] = await Promise.all(
    ['/robots.txt', '/sitemap.xml', '/llms.txt', '/blog/feed.xml', '/blog', `/${INDEXNOW_KEY}.txt`, '/'].map(get))
  const urls = (sitemap.text.match(/<loc>/g) || []).length
  const blocked = /^\s*Disallow:\s*\/\s*$/mi.test(robots.text.split(/User-agent:\s*\*/i)[1]?.split(/User-agent:/i)[0] || '')
  const ld = (home.text.match(/application\/ld\+json/g) || []).length
  const rows = [
    [robots.ok && !blocked && /Sitemap:/i.test(robots.text), 'Search engines and AI assistants may read the site', robots.ok ? (blocked ? 'robots.txt blocks everything' : '') : 'robots.txt is missing'],
    [sitemap.ok && urls > 0, 'Sitemap', sitemap.ok ? `${nf.format(urls)} pages listed` : 'sitemap.xml is missing'],
    [blog.ok, 'Blog', blog.ok ? '' : '/blog is missing'],
    [feed.ok, 'Feed for readers', feed.ok ? '' : '/blog/feed.xml is missing'],
    [llms.ok, 'Summary for AI assistants', llms.ok ? '' : '/llms.txt is missing'],
    [key.ok && key.text.trim() === INDEXNOW_KEY, 'Instant listing on Bing', key.ok ? '' : 'the key file is missing'],
    [ld > 0, 'Home page described for search engines', ld ? '' : 'no structured data on the home page'],
  ]
  box.innerHTML = rows.map(([ok, what, why]) => `<li class="${ok ? 'ok' : 'no'}"><span class="ed-tick" aria-hidden="true">${ok ? '✓' : '!'}</span><span>${esc(what)}</span>${why ? `<span class="ad-muted">${esc(why)}</span>` : ''}</li>`).join('')
}

// -------------------------------------------------------------- each post's checklist
function postsDraw(root, posts) {
  const rows = posts.map((p) => {
    // the list has no words; count what's known and say so
    const c = checks({ ...p, body: [], faq: Array.from({ length: p.faq || 0 }, () => ({ q: 'q', a: 'a' })) })
      .filter((x) => !['words', 'heads', 'alts', 'links'].includes(x.id))
    const todo = c.filter((x) => !x.ok)
    return `<tr><th scope="row"><a class="ad-post-t" href="#blog/${esc(p.id)}">${esc(p.title || 'Untitled')}</a><span class="ad-post-s">${p.status === 'published' ? 'Published' : 'Draft'} · ${nf.format(p.words)} words</span></th>
<td>${todo.length ? todo.map((x) => `<span class="seo-chip">${esc(x.label)}</span>`).join('') : '<span class="seo-chip ok">Looks good</span>'}</td></tr>`
  })
  $('#seo-posts', root).innerHTML = `<div class="ad-scroll"><table class="ad-posts seo-posts"><thead><tr><th scope="col">Post</th><th scope="col">Still to do</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<p class="ad-muted seo-more">Open a post for its whole checklist.</p>`
}

// -------------------------------------------------------------- what to write next
function ideasDraw(root, posts) {
  const have = new Set(posts.map((p) => p.slug))
  $('#seo-ideas', root).innerHTML = IDEAS.map((i) => {
    const mine = posts.find((p) => p.slug === i.slug)
    return `<li><div><b>${esc(i.title)}</b><span class="ad-muted">${esc(i.words)}</span></div>${have.has(i.slug)
      ? `<a class="btn btn--sm btn--ghost" href="#blog/${esc(mine.id)}">${mine.status === 'published' ? 'Published' : 'Draft'}</a>`
      : `<a class="btn btn--sm btn--accent" href="#blog/idea/${esc(i.slug)}">Write it</a>`}</li>`
  }).join('')
}
