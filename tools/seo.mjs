// Keeps the pages' search details in step with the pages themselves:
//   node tools/seo.mjs
// For every page people can find: its one true address (canonical), the Blog in the menus, the title and
// description below, and structured data that says what Floofs is, what it costs, what it runs on, and the
// questions each page answers (read from the page's own <details>, so the two never disagree). Run it after
// changing a page's questions. Running it twice changes nothing.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const SITE = 'https://floofs-world.miheretab.space'
const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'))

const ORG = { '@type': 'Organization', '@id': SITE + '/#org', name: 'Floofs', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/assets/img/icon-180.png', width: 180, height: 180 } }
const APP = {
  '@type': 'SoftwareApplication', '@id': SITE + '/#app', name: 'Floofs',
  applicationCategory: 'EntertainmentApplication',
  operatingSystem: 'Android 8.0 or later, macOS 11 or later, Windows 10, Windows 11, Linux',
  description: 'Tiny hand-drawn animals that live on your screen: on an Android phone\'s status bar and home screen, a Mac\'s menu bar, Dock and windows, a Windows PC\'s taskbar and windows, and a Linux PC\'s panel and windows.',
  url: SITE + '/', downloadUrl: SITE + '/download', image: SITE + '/assets/img/og.png',
  offers: [
    { '@type': 'Offer', name: 'Floofs', price: '0', priceCurrency: 'USD' },
    { '@type': 'Offer', name: 'Everything, once', price: '4.99', priceCurrency: 'USD', description: 'Every squad, outfit, move and look, on every device signed in with the same account.' },
  ],
  publisher: { '@id': SITE + '/#org' },
}

const PAGES = {
  'index.html': {
    url: SITE + '/',
    title: 'Floofs — cute desktop pets for your phone, Mac and PC',
    description: 'Tiny hand-drawn animals that live on your screen. They nap on your clock, hang off your battery and ride your windows. Free for Android, Mac, Windows and Linux.',
    ld: () => [ORG, { '@type': 'WebSite', '@id': SITE + '/#site', name: 'Floofs', url: SITE + '/', publisher: { '@id': SITE + '/#org' }, inLanguage: 'en' }, APP],
  },
  'download.html': {
    url: SITE + '/download',
    title: 'Download Floofs for Android, Mac, Windows or Linux — free',
    ld: (faq) => [ORG, { ...APP, softwareVersion: app.version }, ...faq],
  },
  'pricing.html': {
    url: SITE + '/pricing',
    title: 'Floofs pricing: free, or $4.99 once for everything',
    ld: (faq) => [ORG, APP, ...faq],
  },
  'gift.html': {
    url: SITE + '/gift',
    title: 'Give Floofs — a gift that keeps',
    description: 'Give someone every squad, outfit, move and look, for keeps. $4.99, once. They get a link; one tap and it\'s theirs.',
    ld: () => [ORG, APP],
  },
  'privacy.html': { url: SITE + '/privacy' },
  'terms.html': { url: SITE + '/terms' },
  'delete.html': { url: SITE + '/delete' },
  // kept out of search engines: only the menus
  'pay.html': {}, 'thanks.html': {}, 'u.html': {},
}

const text = (html) => html.replace(/<span class="pm"[^>]*><\/span>/g, '').replace(/<(p|div|span)\b[^>]*\shidden\b[^>]*>[\s\S]*?<\/\1>/g, '')
  .replace(/<\/?(a|b|i|em|strong|span|u|code)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, '’').replace(/\s+/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim()
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** The page's own questions and answers, as written in its <details>. */
function questions(html) {
  const out = []
  for (const m of html.matchAll(/<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)) {
    const q = text(m[1]), a = text(m[2])
    // the download page asks some things once per device; the first answer stands for all
    if (q && a && !out.some((x) => x.name === q)) out.push({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })
  }
  return out.length ? [{ '@type': 'FAQPage', mainEntity: out }] : []
}

let changed = 0
for (const [file, cfg] of Object.entries(PAGES)) {
  const p = path.join(ROOT, file)
  let html = fs.readFileSync(p, 'utf8')
  const before = html

  if (cfg.title) {
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${cfg.title}</title>`)
    html = html.replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${attr(cfg.title)}$2`)
  }
  if (cfg.description) {
    html = html.replace(/(<meta name="description" content=")[^"]*(")/, `$1${attr(cfg.description)}$2`)
    html = html.replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${attr(cfg.description)}$2`)
  }
  // one true address
  if (!cfg.url) { /* not for search engines */ } else if (/<link rel="canonical"/.test(html)) html = html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${cfg.url}">`)
  else html = html.replace(/(<meta name="description" content="[^"]*">)/, `$1\n<link rel="canonical" href="${cfg.url}">`)
  // the blog in both menus, just before Pricing
  html = html.replace(/(<div class="island-links"><div>)([\s\S]*?)(<\/div><\/div>)/, (m, a, links, b) =>
    links.includes('href="/blog"') ? m : a + links.replace('<a href="/pricing"', '<a href="/blog">Blog</a><a href="/pricing"') + b)
  html = html.replace(/(<nav class="foot-links"[^>]*>)([\s\S]*?)(<\/nav>)/, (m, a, links, b) =>
    links.includes('href="/blog"') ? m : a + links.replace('<a href="/pricing"', '<a href="/blog">Blog</a><a href="/pricing"') + b)
  // what the page is, for search engines
  if (cfg.ld) {
    const graph = cfg.ld(questions(html))
    const block = `<script type="application/ld+json" data-seo>${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`
    if (/<script type="application\/ld\+json" data-seo>[\s\S]*?<\/script>/.test(html)) html = html.replace(/<script type="application\/ld\+json" data-seo>[\s\S]*?<\/script>/, block)
    else html = html.replace('</head>', block + '\n</head>')
  }
  if (html !== before) { fs.writeFileSync(p, html); changed++; console.log('updated', file) }
}
console.log(changed ? `${changed} pages updated` : 'all pages up to date')
