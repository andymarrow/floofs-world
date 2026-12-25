// The blog's pages, as finished HTML. One module for both places a post is drawn: the live host builds every
// /blog page with it on the server (so search engines and AI assistants read the whole post without running
// anything), and the admin page uses it for the preview, so what the editor shows is what goes out.
// No DOM here: plain strings in, plain strings out. Every word from a post is escaped.

export const SITE = 'https://floofs-world.miheretab.space'
export const KINDS = {
  list: { one: 'List', many: 'Lists' },
  compare: { one: 'Comparison', many: 'Comparisons' },
  alternatives: { one: 'Alternatives', many: 'Alternatives' },
  guide: { one: 'Guide', many: 'Guides' },
  article: { one: 'Article', many: 'Articles' },
}
const DEFAULT_IMAGE = { src: SITE + '/assets/img/og.png', w: 1200, h: 630, alt: 'Floofs' }

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const okUrl = (u) => /^(https?:\/\/|\/(?!\/)|#)/i.test(u || '')
const okImg = (u) => /^(https:\/\/|\/assets\/)/i.test(u || '')
const abs = (u) => (u && u.startsWith('/') ? SITE + u : u)

/** **bold**, *italic*, [words](link) and line breaks; everything else is plain text. */
export function inline(text) {
  let s = esc(text)
  s = s.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, words, url) => {
    const u = url.replace(/&amp;/g, '&')
    if (!okUrl(u)) return words
    const outside = /^https?:\/\//i.test(u) && !u.startsWith(SITE)
    return `<a href="${esc(u)}"${outside ? ' rel="noopener"' : ''}>${words}</a>`
  })
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1<em>$2</em>')
  return s.replace(/\n/g, '<br>')
}
/** The words alone, without the marks: for descriptions and structured data. */
export const plain = (text) => String(text ?? '').replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '$1').replace(/\*\*([^*\n]+)\*\*/g, '$1')
  .replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1$2').replace(/\s+/g, ' ').trim()
const paras = (text) => String(text ?? '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).map((t) => `<p>${inline(t)}</p>`).join('')

export function slugify(s) {
  return String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64).replace(/-+$/, '')
}
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '')
export const minutes = (words) => Math.max(1, Math.round((words || 0) / 220))
const kindName = (k) => (KINDS[k] || KINDS.article).one

function picture(p, { cls = '', lazy = true, sizes = '' } = {}) {
  if (!p || !okImg(p.src)) return ''
  const wh = p.w && p.h ? ` width="${+p.w}" height="${+p.h}"` : ''
  return `<img${cls ? ` class="${cls}"` : ''} src="${esc(p.src)}" alt="${esc(p.alt || '')}"${wh}${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async"${sizes ? ` sizes="${sizes}"` : ''}>`
}

// ------------------------------------------------------------------ the body
/** The post's blocks as HTML, and its sections (for the contents list and the structured data). */
export function blocks(body) {
  const out = [], toc = [], items = []
  const ids = new Set()
  const idFor = (text) => {
    let base = slugify(text) || 'section', id = base, n = 2
    while (ids.has(id)) id = `${base}-${n++}`
    ids.add(id)
    return id
  }
  let n = 0
  for (const b of Array.isArray(body) ? body : []) {
    if (!b || typeof b !== 'object') continue
    switch (b.t) {
      case 'h2': {
        if (!String(b.text || '').trim()) break
        const id = idFor(b.text)
        toc.push({ id, text: b.text })
        out.push(`<h2 id="${id}">${inline(b.text)}</h2>`)
        break
      }
      case 'p':
        out.push(paras(b.text))
        break
      case 'img':
        if (okImg(b.src)) out.push(`<figure class="bl-fig">${picture(b)}${b.caption ? `<figcaption>${inline(b.caption)}</figcaption>` : ''}</figure>`)
        break
      case 'list': {
        const li = (b.items || []).filter((x) => String(x || '').trim()).map((x) => `<li>${inline(x)}</li>`).join('')
        if (li) out.push(b.ordered ? `<ol>${li}</ol>` : `<ul>${li}</ul>`)
        break
      }
      case 'item': {
        if (!String(b.name || '').trim()) break
        n++
        const id = idFor(b.name)
        toc.push({ id, text: `${n}. ${b.name}` })
        items.push({ name: b.name, url: okUrl(b.link) ? abs(b.link) : null, id })
        const link = okUrl(b.link) ? `<p class="bl-item-go"><a href="${esc(b.link)}"${/^https?:\/\//i.test(b.link) && !b.link.startsWith(SITE) ? ' rel="noopener"' : ''}>${esc(b.cta || 'Visit ' + b.name)} <span aria-hidden="true">→</span></a></p>` : ''
        const facts = Array.isArray(b.facts) ? b.facts.filter((f) => f && String(f.k || '').trim() && String(f.v || '').trim()) : []
        out.push(`<section class="bl-item" aria-labelledby="${id}">
<div class="bl-item-head"><span class="bl-num">${n}</span><h2 id="${id}">${inline(b.name)}</h2></div>
${b.best ? `<p class="bl-best">Best for ${inline(b.best)}</p>` : ''}
${okImg(b.src) ? `<figure class="bl-fig">${picture(b)}</figure>` : ''}
${paras(b.text)}
${facts.length ? `<dl class="bl-facts">${facts.map((f) => `<div><dt>${esc(f.k)}</dt><dd>${inline(f.v)}</dd></div>`).join('')}</dl>` : ''}
${link}
</section>`)
        break
      }
      case 'table': {
        const head = (b.head || []).map((h) => String(h ?? ''))
        const rows = (b.rows || []).filter((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim()))
        if (!rows.length) break
        out.push(`<div class="bl-table" role="region" aria-label="${esc(b.caption || 'Comparison')}" tabindex="0"><table>${b.caption ? `<caption>${inline(b.caption)}</caption>` : ''}
${head.some((h) => h.trim()) ? `<thead><tr>${head.map((h) => `<th scope="col">${inline(h)}</th>`).join('')}</tr></thead>` : ''}
<tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`)
        break
      }
      case 'quote':
        if (String(b.text || '').trim()) out.push(`<blockquote class="bl-quote">${paras(b.text)}${b.by ? `<cite>${inline(b.by)}</cite>` : ''}</blockquote>`)
        break
      case 'cta':
        out.push(cta(b.text))
        break
    }
  }
  return { html: out.join('\n'), toc, items }
}

function cta(text) {
  return `<aside class="bl-cta"><div><p class="bl-cta-t">${inline(text || 'Tiny friends for your phone, Mac and PC')}</p><p class="bl-cta-s">Free on Android, Mac, Windows and Linux.</p></div><a class="btn btn--accent" href="/download">Get Floofs</a></aside>`
}

// ------------------------------------------------------------------ the page around it
const LOOK = `<script>try{var l=JSON.parse(localStorage.getItem('floofs.look'));if(l)document.documentElement.dataset.look=l}catch(e){}document.documentElement.classList.add('js');(function(){var d=new Date(),m=d.getMonth(),q=/[?&]season=([a-z]+)/.exec(location.search);if(q?q[1]==='christmas':m===11||(m===0&&d.getDate()<=6))document.documentElement.dataset.season='christmas'})()</script>`
const HEADER = `<a class="skip" href="#main">Skip to content</a>
<header class="bar">
  <div class="bar-left"><span class="clock" aria-hidden="true">9:41</span><span class="nap-spot" aria-hidden="true"></span></div>
  <nav class="island" aria-label="Main">
    <span class="cam" aria-hidden="true"></span>
    <a class="logo" href="/" aria-label="Floofs home">floofs</a>
    <div class="island-links"><div><a href="/#squads">Squads</a><a href="/#care">Care</a><a href="/#collect">Collect</a><a href="/blog">Blog</a><a href="/pricing">Pricing</a></div></div>
    <button class="island-toggle" aria-label="Menu" aria-expanded="false"></button>
  </nav>
  <div class="bar-right">
    <span class="sig" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    <svg class="wifi" viewBox="0 0 24 18" aria-hidden="true"><path fill="currentColor" d="M12 17.5 15.6 13a5.6 5.6 0 0 0-7.2 0L12 17.5Zm-5.3-6.6a8.4 8.4 0 0 1 10.6 0l2.3-2.8a12 12 0 0 0-15.2 0l2.3 2.8ZM2.2 5.4a15.6 15.6 0 0 1 19.6 0L24 2.7A19.2 19.2 0 0 0 0 2.7l2.2 2.7Z"/></svg>
    <span class="batt" aria-hidden="true"><span class="batt-body"><span class="batt-fill"></span><span class="batt-bolt"><svg viewBox="0 0 10 14" width="9" height="12"><path fill="#2B2235" d="M6 0 0 8h4l-1 6 7-9H6l1-5Z"/></svg></span></span><span class="batt-pct">76%</span></span>
    <a class="btn btn--accent" href="/download">Get Floofs</a>
  </div>
</header>`
const FOOTER = `<footer class="foot" id="foot">
  <div class="foot-floor" id="floor" aria-hidden="true"></div>
  <div class="wrap">
    <div class="foot-row"><p class="foot-logo">floofs</p><nav class="foot-links" aria-label="Footer"><a href="/#squads">Squads</a><a href="/#care">Care</a><a href="/#collect">Collect</a><a href="/blog">Blog</a><a href="/pricing">Pricing</a><a href="/gift">Gift</a><a href="/download">Download</a></nav></div>
    <div class="foot-small"><span class="xmas-only xmas-greet">Merry Christmas from all the floofs</span><span>For Android phones, Macs, Windows and Linux PCs. Made with a lot of love.</span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/delete">Delete account</a><span class="flung">Floofs flung: <b id="flung">0</b></span><span>© 2026 Floofs</span></div>
  </div>
</footer>`

const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`
const ORG = { '@type': 'Organization', '@id': SITE + '/#org', name: 'Floofs', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/assets/img/icon-180.png', width: 180, height: 180 } }

function doc({ title, description, url, image, type = 'website', extraHead = '', body, jsonld, preview, scripts = true }) {
  const img = image && okImg(image.src) ? { ...image, src: abs(image.src) } : DEFAULT_IMAGE
  return `<!doctype html>
<html lang="en" data-look="sweet">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${preview ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#F6F3EE">
<meta property="og:site_name" content="Floofs">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img.src)}">
${img.w ? `<meta property="og:image:width" content="${+img.w}"><meta property="og:image:height" content="${+img.h}">` : ''}
${img.alt ? `<meta property="og:image:alt" content="${esc(img.alt)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
${extraHead}
<link rel="alternate" type="application/rss+xml" title="The Floofs blog" href="${SITE}/blog/feed.xml">
<link rel="icon" type="image/svg+xml" href="/assets/img/icon.svg">
<link rel="icon" type="image/png" href="/assets/img/icon.png">
<link rel="apple-touch-icon" href="/assets/img/icon-180.png">
${LOOK}
<link rel="preload" href="/assets/fonts/fredoka_semibold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/nunito_extrabold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/blog.css">
${scripts && !preview ? '<script type="module" src="/assets/js/site/blog.js"></script>' : ''}
${jsonld ? ld(jsonld) : ''}
</head>
<body>
${HEADER}
${body}
${FOOTER}
</body>
</html>
`
}

function card(p, { big = false } = {}) {
  const href = `/blog/${esc(p.slug)}`
  return `<article class="bl-card${big ? ' bl-card--big' : ''}" data-kind="${esc(p.kind)}">
<a class="bl-card-img" href="${href}" tabindex="-1" aria-hidden="true">${p.cover && okImg(p.cover.src) ? picture(p.cover) : '<span class="bl-card-blank"></span>'}</a>
<div class="bl-card-txt">
<p class="bl-meta"><span class="bl-kind">${esc(kindName(p.kind))}</span><span>${fmtDate(p.published_at)}</span></p>
<h${big ? 2 : 3} class="bl-card-t"><a href="${href}">${esc(p.title)}</a></h${big ? 2 : 3}>
${p.description || p.summary ? `<p class="bl-card-d">${esc(plain(p.description || p.summary))}</p>` : ''}
</div>
</article>`
}

// ------------------------------------------------------------------ pages
/** One post. preview: drawn in the admin page, kept out of search engines. */
export function postHTML(p, { preview = false } = {}) {
  const url = `${SITE}/blog/${p.slug}`
  const { html, toc, items } = blocks(p.body)
  const date = p.published_at || p.updated_at || new Date().toISOString()
  const faq = (Array.isArray(p.faq) ? p.faq : []).filter((f) => f && String(f.q || '').trim() && String(f.a || '').trim())
  const showToc = toc.length >= 3
  const body = `<main id="main" class="bl">
<article class="bl-post">
<nav class="bl-crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/blog">Blog</a><span aria-hidden="true">/</span><span>${esc(kindName(p.kind))}</span></nav>
<p class="bl-meta"><span class="bl-kind">${esc(kindName(p.kind))}</span><time datetime="${esc(date)}">${fmtDate(date)}</time><span>${minutes(p.words)} min read</span></p>
<h1 class="bl-title">${esc(p.title || 'Untitled')}</h1>
${p.summary ? `<div class="bl-summary"><p class="bl-summary-l">In short</p>${paras(p.summary)}</div>` : ''}
${p.cover && okImg(p.cover.src) ? `<figure class="bl-cover">${picture(p.cover, { lazy: false })}</figure>` : ''}
${showToc ? `<nav class="bl-toc" aria-label="In this post"><p class="bl-toc-t">In this post</p><ul>${toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}${faq.length ? '<li><a href="#questions">Questions</a></li>' : ''}</ul></nav>` : ''}
<div class="bl-body">
${html}
</div>
${faq.length ? `<section class="bl-faq" aria-labelledby="questions"><h2 id="questions">Questions</h2>${faq.map((f) => `<div class="bl-q"><h3>${inline(f.q)}</h3>${paras(f.a)}</div>`).join('')}</section>` : ''}
<p class="bl-by">By ${esc(p.author || 'The Floofs team')}${p.updated_at && p.published_at && p.updated_at.slice(0, 10) !== p.published_at.slice(0, 10) ? ` · Updated <time datetime="${esc(p.updated_at)}">${fmtDate(p.updated_at)}</time>` : ''}</p>
</article>
${cta()}
${Array.isArray(p.related) && p.related.length ? `<section class="bl-more" aria-labelledby="more"><h2 id="more">Read next</h2><div class="bl-grid">${p.related.map((r) => card(r)).join('')}</div></section>` : ''}
</main>`

  const image = p.cover && okImg(p.cover.src) ? { ...p.cover, src: abs(p.cover.src) } : DEFAULT_IMAGE
  const graph = [
    {
      '@type': 'BlogPosting', '@id': url + '#post', headline: p.title, description: plain(p.description || p.summary) || undefined,
      image: [image.src], datePublished: p.published_at || undefined, dateModified: p.updated_at || p.published_at || undefined,
      author: { '@type': 'Organization', name: p.author || 'The Floofs team', url: SITE + '/' }, publisher: { '@id': SITE + '/#org' },
      mainEntityOfPage: url, articleSection: kindName(p.kind), wordCount: p.words || undefined, inLanguage: 'en',
      keywords: Array.isArray(p.tags) && p.tags.length ? p.tags.join(', ') : undefined,
    },
    ORG,
    {
      '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog' },
        { '@type': 'ListItem', position: 3, name: p.title, item: url },
      ],
    },
  ]
  if (items.length) graph.push({
    '@type': 'ItemList', name: p.title, numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: it.url || `${url}#${it.id}` })),
  })
  if (faq.length) graph.push({
    '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } })),
  })
  const extraHead = `<meta property="article:published_time" content="${esc(p.published_at || '')}">
<meta property="article:modified_time" content="${esc(p.updated_at || p.published_at || '')}">
<meta property="article:section" content="${esc(kindName(p.kind))}">`
  return doc({
    title: `${p.title || 'Untitled'} | Floofs`, description: plain(p.description || p.summary), url, image, type: 'article',
    extraHead, body, preview, jsonld: { '@context': 'https://schema.org', '@graph': graph },
  })
}

/** Every published post, newest first, with tabs for each kind that has any. */
export function indexHTML(posts) {
  const list = Array.isArray(posts) ? posts : []
  const kinds = Object.keys(KINDS).filter((k) => list.some((p) => p.kind === k))
  const [first, ...rest] = list
  const body = `<main id="main" class="bl bl-index">
<header class="bl-head">
<h1 class="bl-title">The Floofs blog</h1>
<p class="bl-lede">Desktop pets, phone pets and the little things that make a screen feel like home.</p>
</header>
${kinds.length > 1 ? `<nav class="bl-tabs" aria-label="Kinds of post"><button type="button" aria-pressed="true" data-kind="">All</button>${kinds.map((k) => `<button type="button" aria-pressed="false" data-kind="${k}">${KINDS[k].many}</button>`).join('')}</nav>` : ''}
${first ? `<div class="bl-feature">${card(first, { big: true })}</div>` : '<p class="bl-none">The first posts are on their way.</p>'}
${rest.length ? `<div class="bl-grid">${rest.map((p) => card(p)).join('')}</div>` : ''}
${cta('Tiny friends for your phone, Mac and PC')}
</main>`
  const jsonld = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'Blog', '@id': SITE + '/blog#blog', name: 'The Floofs blog', url: SITE + '/blog', publisher: { '@id': SITE + '/#org' }, inLanguage: 'en',
        blogPost: list.slice(0, 50).map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE}/blog/${p.slug}`, datePublished: p.published_at, dateModified: p.updated_at })) },
      ORG,
    ],
  }
  return doc({
    title: 'The Floofs blog: desktop pets, phone pets and more', url: SITE + '/blog',
    description: 'Guides, lists and honest comparisons of desktop pets and virtual pet apps for Android, Mac, Windows and Linux, from the people who make Floofs.',
    body, jsonld,
  })
}

/** A page that isn't there. */
export function missingHTML() {
  return doc({
    title: 'Not here | Floofs', description: 'This post moved or never was.', url: SITE + '/blog', preview: true,
    body: `<main id="main" class="bl"><div class="bl-post bl-gone"><h1 class="bl-title">This post isn't here</h1><p class="bl-lede">It may have moved. The rest of the blog is one click away.</p><p><a class="btn btn--accent" href="/blog">All posts</a></p></div></main>`,
  })
}

// ------------------------------------------------------------------ for machines
const xmlEsc = (s) => String(s ?? '').replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c])
export const PAGES = ['/', '/download', '/pricing', '/gift', '/blog', '/privacy', '/terms']

/** sitemap.xml: the site's pages and every published post. */
export function sitemapXML(posts) {
  const newest = (posts || []).reduce((m, p) => (p.updated_at > m ? p.updated_at : m), '')
  const urls = [
    ...PAGES.map((path) => ({ loc: SITE + (path === '/' ? '/' : path), lastmod: path === '/blog' && newest ? newest : '' })),
    ...(posts || []).map((p) => ({ loc: `${SITE}/blog/${p.slug}`, lastmod: p.updated_at || p.published_at || '' })),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${xmlEsc(u.loc)}</loc>${u.lastmod ? `<lastmod>${xmlEsc(u.lastmod.slice(0, 10))}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`
}

/** feed.xml: the newest posts, for feed readers. */
export function feedXML(posts) {
  const list = (posts || []).slice(0, 30)
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>The Floofs blog</title>
<link>${SITE}/blog</link>
<atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>
<description>Desktop pets, phone pets and the little things that make a screen feel like home.</description>
<language>en</language>
${list.map((p) => `<item><title>${xmlEsc(p.title)}</title><link>${SITE}/blog/${xmlEsc(p.slug)}</link><guid isPermaLink="true">${SITE}/blog/${xmlEsc(p.slug)}</guid>${p.published_at ? `<pubDate>${new Date(p.published_at).toUTCString()}</pubDate>` : ''}<description>${xmlEsc(plain(p.description || p.summary))}</description></item>`).join('\n')}
</channel>
</rss>
`
}

/** llms.txt: what Floofs is, in plain words, with links, for AI assistants. */
export function llmsTXT(posts, app = {}) {
  const lines = [
    '# Floofs',
    '',
    '> Floofs puts tiny hand-drawn animals on your screen. On an Android phone they live on the status bar, app icons and home screen; on a Mac they live on the menu bar, Dock and windows; on a Windows PC they live on the taskbar and windows; on a Linux PC they live on the panel and windows. They nap, play, react when you touch them and keep each other company. Free to download; $4.99 once unlocks every squad, outfit, move and look. No ads, no subscription.',
    '',
    'Made by one independent developer. Original characters only.',
    '',
    '## Get it',
    '',
    `- [Download for Android, Mac, Windows or Linux](${SITE}/download): Android 8 or newer${app.version ? ` (version ${app.version})` : ''}; macOS 11 or newer, Apple chip or Intel${app.mac && app.mac.version ? ` (version ${app.mac.version})` : ''}; Windows 10 and 11${app.windows && app.windows.version ? ` (version ${app.windows.version})` : ''}; 64-bit Linux: Ubuntu, Linux Mint, Debian, Fedora, openSUSE and others${app.linux && app.linux.version ? ` (version ${app.linux.version})` : ''}.`,
    `- [Pricing](${SITE}/pricing): free, or $4.99 once for everything. Boxes of creatures are never sold.`,
    '',
    '## Facts',
    '',
    '- Platforms: Android phones, Macs, Windows PCs, Linux PCs.',
    '- What it is: a desktop pet and phone pet app; small animal characters that live around the edges of your screen.',
    '- Price: free download; one $4.99 purchase unlocks everything, on every device signed in with the same Google account.',
    '- No ads, no subscription. An account is optional (Google sign-in) and is only needed to collect, trade and battle creatures with friends.',
    `- [Privacy](${SITE}/privacy) · [Terms](${SITE}/terms)`,
    '',
  ]
  if (posts && posts.length) {
    lines.push('## Blog', '')
    for (const p of posts.slice(0, 100)) lines.push(`- [${p.title}](${SITE}/blog/${p.slug})${p.description || p.summary ? `: ${plain(p.description || p.summary)}` : ''}`)
    lines.push('')
  }
  return lines.join('\n')
}
