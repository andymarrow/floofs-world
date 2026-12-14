// The little note the site keeps about the app: the newest version, where its file is, and whether
// the pass is on sale (app.json). The app reads the same note.
let note
export function shop() {
  note = note || fetch('app.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  return note
}

/** The checkout address for one account, or null when the pass isn't on sale. */
export function checkoutFor(info, who) {
  if (!info || !info.selling || !info.checkout || !who) return null
  let url
  try { url = new URL(info.checkout) } catch { return null }
  if (url.protocol !== 'https:' || !(url.hostname === 'polar.sh' || url.hostname.endsWith('.polar.sh'))) return null
  url.searchParams.set('reference_id', who)
  return url.toString()
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
