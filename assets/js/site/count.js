// Counts visits for the people who run Floofs: which page, which site someone came from, and whether
// it's the first visit on this browser. No cookies, nothing about who they are, and nothing at all
// when the browser asks not to be tracked. The numbers show up for admins only: in the app and on /admin.
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js'

const off = () =>
  !SUPABASE_URL || location.protocol !== 'https:' || navigator.webdriver ||
  navigator.globalPrivacyControl === true || navigator.doNotTrack === '1'

function from() {
  try {
    const h = document.referrer ? new URL(document.referrer).hostname : ''
    return h && h !== location.hostname ? h.toLowerCase() : ''
  } catch { return '' }
}

/** One count for `page` ('index', 'download'… 'get-phone', 'get-mac', 'get-win' or 'get-linux' for a download button, 'checkout' on the way to pay). */
export function count(page, fresh = false) {
  try {
    if (off()) return
    fetch(SUPABASE_URL + '/rest/v1/rpc/site_hit', {
      method: 'POST', keepalive: true, credentials: 'omit',
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ page, src: from(), fresh }),
    }).catch(() => {})
  } catch { /* counting never gets in the way */ }
}

/** This page, once per load. */
export function visit() {
  // a blog post counts as "blog-<its address>"
  const parts = location.pathname.split('/').filter(Boolean)
  const page = parts[0] === 'blog' ? (parts[1] && parts[1] !== 'feed.xml' ? 'blog-' + parts[1] : 'blog')
    : (parts.pop() || '').replace(/\.html$/, '') || 'index'
  let fresh = false
  try { if (!off() && !localStorage.getItem('floofs.seen')) { localStorage.setItem('floofs.seen', '1'); fresh = true } } catch { /* private mode */ }
  count(page, fresh)
}
