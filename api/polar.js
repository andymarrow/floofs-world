// Polar calls this when someone has paid for the pass, or was refunded.
// It checks that the call really is from Polar, then tells the Floofs database, which gives or ends the pass.
//
// Set in the host's environment (Vercel > Settings > Environment Variables), never in this repo:
//   POLAR_WEBHOOK_SECRET  the secret Polar shows for this webhook endpoint (starts with whsec_)
//   FLOOFS_HOOK_KEY       the long random text also given to the database with private.set_hook_key(...)
//   POLAR_PRODUCT_ID      optional: only this product gives the pass (use it if the Polar account sells other things)
const crypto = require('crypto')
const site = require('./_site.js')

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FIVE_MINUTES = 300

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (c) => { size += c.length; if (size > 1e6) { reject(new Error('too big')); req.destroy() } else chunks.push(c) })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b)

// Standard Webhooks: "v1," + base64(HMAC-SHA256(key, id.timestamp.body)).
// Polar's newer secrets use the bytes after "whsec_" (base64); older ones use the whole text. Both are tried.
function signedByPolar(secret, id, timestamp, body, header, now = Date.now() / 1000) {
  if (!secret || !id || !timestamp || !header) return false
  const t = Number(timestamp)
  if (!Number.isFinite(t) || Math.abs(now - t) > FIVE_MINUTES) return false
  const keys = [Buffer.from(secret, 'utf8')]
  if (secret.startsWith('whsec_')) keys.push(Buffer.from(secret.slice(6), 'base64'))
  const signed = Buffer.concat([Buffer.from(`${id}.${timestamp}.`, 'utf8'), body])
  const wanted = keys.map((k) => crypto.createHmac('sha256', k).update(signed).digest())
  for (const part of String(header).split(' ')) {
    const [version, value] = part.split(',')
    if (version !== 'v1' || !value) continue
    const got = Buffer.from(value, 'base64')
    if (wanted.some((w) => same(w, got))) return true
  }
  return false
}

// What an event means for the pass: { give, who, email, ref }, or null for events that change nothing.
function reading(event, productId) {
  const d = event && event.data
  if (!d || !d.id) return null
  let give
  if (event.type === 'order.paid') give = true
  else if (event.type === 'order.refunded' && d.status === 'refunded') give = false   // a part refund keeps the pass
  else return null
  if (productId && d.product_id !== productId) return null
  const meta = d.metadata || {}
  const customer = d.customer || {}
  const who = [meta.reference_id, customer.external_id].find((v) => typeof v === 'string' && UUID.test(v)) || null
  const email = typeof customer.email === 'string' && customer.email.includes('@') ? customer.email : null
  return { give, who, email, ref: String(d.id) }
}

async function tellDatabase(r, key, fetcher = fetch) {
  const res = await fetcher(`${site.SUPABASE_URL}/rest/v1/rpc/pass_set`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: site.SUPABASE_KEY, Authorization: `Bearer ${site.SUPABASE_KEY}` },
    body: JSON.stringify({ key, who: r.who, email: r.email, ref: r.ref, give: r.give }),
  })
  if (!res.ok) throw new Error(`database said ${res.status}`)
  return res.json()
}

async function handler(req, res) {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end('POST only') }
  const secret = process.env.POLAR_WEBHOOK_SECRET
  const key = process.env.FLOOFS_HOOK_KEY
  if (!secret || !key) { res.statusCode = 500; return res.end('not set up') }
  let body
  try { body = await readBody(req) } catch { res.statusCode = 400; return res.end('bad body') }
  const h = req.headers
  if (!signedByPolar(secret, h['webhook-id'], h['webhook-timestamp'], body, h['webhook-signature'])) {
    res.statusCode = 403; return res.end('bad signature')
  }
  let event
  try { event = JSON.parse(body.toString('utf8')) } catch { res.statusCode = 400; return res.end('bad json') }
  const r = reading(event, process.env.POLAR_PRODUCT_ID)
  if (!r) { res.statusCode = 200; return res.end('nothing to do') }
  try {
    const out = await tellDatabase(r, key, handler.fetch || fetch)
    // no names or emails in the log: only what happened
    console.log(`pass ${r.give ? 'given' : 'ended'}: ${out && out.how} (${event.type})`)
    res.statusCode = 200; return res.end(out && out.how ? String(out.how) : 'ok')
  } catch (e) {
    console.error(`pass not recorded: ${e.message}`)
    res.statusCode = 500; return res.end('try again')    // Polar sends it again later
  }
}

module.exports = handler
module.exports.signedByPolar = signedByPolar
module.exports.reading = reading
