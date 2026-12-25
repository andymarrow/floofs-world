// Signing in on the website with the same Google account as in the app, and asking the Floofs
// server things as that person. The browser goes to Google and comes back with a one-time code,
// which is swapped here for a session kept on this device. No password ever touches this site.
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js'

const KEEP = 'floofs.session', PROOF = 'floofs.proof'
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const nowS = () => Math.floor(Date.now() / 1000)

export const ready = !!(SUPABASE_URL && SUPABASE_KEY)

export function session() {
  try { const s = JSON.parse(localStorage.getItem(KEEP)); return s && s.access && s.user ? s : null } catch { return null }
}
function keep(s) { if (s) localStorage.setItem(KEEP, JSON.stringify(s)); else localStorage.removeItem(KEEP) }

async function ask(path, body, bearer) {
  const res = await fetch(SUPABASE_URL + path, {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, bearer ? { Authorization: 'Bearer ' + bearer } : {}),
    body: JSON.stringify(body || {}),
  })
  const text = await res.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch { /* not json */ }
  if (!res.ok) { const e = new Error((json && (json.message || json.error_description || json.msg)) || 'server'); e.status = res.status; throw e }
  return json
}

const made = (r) => ({ access: r.access_token, refresh: r.refresh_token, until: r.expires_at || nowS() + (r.expires_in || 3600), user: r.user && r.user.id })

/** Off to Google, and back to this same page. */
export async function signIn() {
  const proof = b64(crypto.getRandomValues(new Uint8Array(48)))
  localStorage.setItem(PROOF, proof)
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof)))
  const back = location.origin + location.pathname
  location.assign(`${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(back)}` +
    `&code_challenge=${challenge}&code_challenge_method=s256`)
}

/** Call when a page opens: finishes a sign-in that just came back, and returns who is signed in (or null). */
export async function arrive() {
  const q = new URLSearchParams(location.search)
  const code = q.get('code')
  if (!code && !q.get('error')) return session()
  // the code is single-use: take it out of the address right away
  q.delete('code'); q.delete('error'); q.delete('error_code'); q.delete('error_description')
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash)
  const proof = localStorage.getItem(PROOF)
  localStorage.removeItem(PROOF)
  if (!code || !proof) return session()
  try {
    const s = made(await ask('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: proof }))
    if (s.access && s.refresh && s.user) keep(s)
  } catch { /* the code was old or used: they can press the button again */ }
  return session()
}

async function fresh() {
  const s = session()
  if (!s) { const e = new Error('signed_out'); e.status = 401; throw e }
  if (s.until - 60 > nowS()) return s
  try {
    const n = made(await ask('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh }))
    keep(n); return n
  } catch (e) {
    if (e.status === 400 || e.status === 401) keep(null)
    throw e
  }
}

/** The signed-in person's pass for the server, fresh (for uploads). */
export async function bearer() {
  return (await fresh()).access
}

/** Calls one of the server's doors as the signed-in person. */
export async function rpc(name, args) {
  const s = await fresh()
  return ask('/rest/v1/rpc/' + name, args, s.access)
}

/** Calls a door that is open to everyone: as the signed-in person when there is one, else as a visitor. */
export async function rpcAny(name, args) {
  if (session()) { try { return await rpc(name, args) } catch (e) { if (e.status !== 401 && e.message !== 'signed_out') throw e } }
  return ask('/rest/v1/rpc/' + name, args)
}

export function signOut() {
  const s = session()
  keep(null)
  if (s) ask('/auth/v1/logout?scope=local', {}, s.access).catch(() => {})
}
