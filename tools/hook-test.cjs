// Checks api/polar.js without Polar or the database:  node tools/hook-test.cjs
const assert = require('assert')
const crypto = require('crypto')
const { EventEmitter } = require('events')
const fs = require('fs')
const path = require('path')
const handler = require('../api/polar.js')
const site = require('../api/_site.js')

const UID = '7b0e7f0e-1111-4222-8333-444455556666'
const now = () => Math.floor(Date.now() / 1000)
const sign = (key, id, ts, body) => 'v1,' + crypto.createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64')

function call({ method = 'POST', headers = {}, body = '' }) {
  return new Promise((resolve) => {
    const req = new EventEmitter()
    req.method = method; req.headers = headers; req.destroy = () => {}
    const res = { statusCode: 0, end(text) { resolve({ status: this.statusCode, text }) } }
    handler(req, res)
    setImmediate(() => { if (body) req.emit('data', Buffer.from(body)); req.emit('end') })
  })
}

const order = (over = {}) => ({
  type: 'order.paid',
  data: Object.assign({
    id: 'order-1', status: 'paid', paid: true, product_id: 'prod-floofs',
    metadata: { reference_id: UID }, customer: { email: 'Buyer@Example.com', external_id: null },
  }, over),
})

;(async () => {
  // the public values match the ones the pages use
  const pages = fs.readFileSync(path.join(__dirname, '../assets/js/config.js'), 'utf8')
  assert(pages.includes(`'${site.SUPABASE_URL}'`) && pages.includes(`'${site.SUPABASE_KEY}'`), 'api/_site.js matches assets/js/config.js')

  // ── signatures: both ways Polar makes keys, several signatures, stale and forged ones
  const newSecret = 'whsec_' + Buffer.from('a-32-byte-secret-for-the-new-way').toString('base64')
  const oldSecret = 'whsec_plain_old_style_secret'
  const ts = String(now()), body = JSON.stringify(order())
  const buf = Buffer.from(body)
  const newKey = Buffer.from(newSecret.slice(6), 'base64')
  assert(handler.signedByPolar(newSecret, 'evt_1', ts, buf, sign(newKey, 'evt_1', ts, body)), 'new-style secret')
  assert(handler.signedByPolar(oldSecret, 'evt_1', ts, buf, sign(Buffer.from(oldSecret), 'evt_1', ts, body)), 'old-style secret')
  assert(handler.signedByPolar(newSecret, 'evt_1', ts, buf, 'v1,AAAA ' + sign(newKey, 'evt_1', ts, body)), 'one good signature among several')
  assert(!handler.signedByPolar(newSecret, 'evt_1', ts, buf, sign(Buffer.from('someone else'), 'evt_1', ts, body)), 'wrong key')
  assert(!handler.signedByPolar(newSecret, 'evt_2', ts, buf, sign(newKey, 'evt_1', ts, body)), 'another event id')
  assert(!handler.signedByPolar(newSecret, 'evt_1', ts, Buffer.from(body + ' '), sign(newKey, 'evt_1', ts, body)), 'changed body')
  const old = String(now() - 3600)
  assert(!handler.signedByPolar(newSecret, 'evt_1', old, buf, sign(newKey, 'evt_1', old, body)), 'an hour old')
  assert(!handler.signedByPolar(newSecret, 'evt_1', ts, buf, ''), 'no signature')
  assert(!handler.signedByPolar('', 'evt_1', ts, buf, sign(Buffer.from(''), 'evt_1', ts, body)), 'no secret set')

  // ── what each event means
  assert.deepStrictEqual(handler.reading(order()), { give: true, who: UID, email: 'Buyer@Example.com', ref: 'order-1' })
  assert.deepStrictEqual(handler.reading(order({ metadata: {}, customer: { email: 'a@b.c', external_id: UID } })).who, UID, 'the customer id works too')
  assert.strictEqual(handler.reading(order({ metadata: { reference_id: "x'; drop table" } })).who, null, 'a made-up id is ignored')
  assert.strictEqual(handler.reading(order(), 'prod-other'), null, 'another product gives nothing')
  assert.strictEqual(handler.reading(order(), 'prod-floofs').give, true)
  assert.strictEqual(handler.reading({ type: 'order.refunded', data: order({ status: 'refunded' }).data }).give, false)
  assert.strictEqual(handler.reading({ type: 'order.refunded', data: order({ status: 'partially_refunded' }).data }), null, 'a part refund keeps the pass')
  assert.strictEqual(handler.reading({ type: 'order.created', data: order().data }), null, 'not paid yet')
  assert.strictEqual(handler.reading({ type: 'checkout.updated', data: { id: 'c1', status: 'succeeded' } }), null)
  assert.strictEqual(handler.reading({}), null)

  // ── the whole door
  const sent = []
  let dbStatus = 200
  handler.fetch = async (url, init) => { sent.push({ url, init }); return { ok: dbStatus === 200, status: dbStatus, json: async () => ({ ok: true, how: 'given' }) } }
  const good = () => ({ 'webhook-id': 'evt_9', 'webhook-timestamp': ts, 'webhook-signature': sign(newKey, 'evt_9', ts, body) })

  delete process.env.POLAR_WEBHOOK_SECRET; delete process.env.FLOOFS_HOOK_KEY
  assert.strictEqual((await call({ headers: good(), body })).status, 500, 'not set up yet')
  process.env.POLAR_WEBHOOK_SECRET = newSecret; process.env.FLOOFS_HOOK_KEY = 'the-website-key-0123456789abcdef'

  assert.strictEqual((await call({ method: 'GET' })).status, 405)
  assert.strictEqual((await call({ headers: {}, body })).status, 403, 'unsigned')
  assert.strictEqual((await call({ headers: Object.assign(good(), { 'webhook-signature': 'v1,' + Buffer.from('nope').toString('base64') }), body })).status, 403, 'forged')
  assert.strictEqual(sent.length, 0, 'nothing reached the database')

  const ok = await call({ headers: good(), body })
  assert.strictEqual(ok.status, 200); assert.strictEqual(ok.text, 'given')
  assert.strictEqual(sent.length, 1)
  assert.strictEqual(sent[0].url, site.SUPABASE_URL + '/rest/v1/rpc/pass_set')
  assert.deepStrictEqual(JSON.parse(sent[0].init.body), { key: 'the-website-key-0123456789abcdef', who: UID, email: 'Buyer@Example.com', ref: 'order-1', give: true })
  assert.strictEqual(sent[0].init.headers.apikey, site.SUPABASE_KEY)

  // an event that changes nothing is taken and forgotten
  const other = JSON.stringify({ type: 'customer.updated', data: { id: 'c' } })
  const r2 = await call({ headers: { 'webhook-id': 'evt_10', 'webhook-timestamp': ts, 'webhook-signature': sign(newKey, 'evt_10', ts, other) }, body: other })
  assert.strictEqual(r2.status, 200); assert.strictEqual(sent.length, 1)

  // the database is down: Polar is told to try again
  dbStatus = 503
  assert.strictEqual((await call({ headers: good(), body })).status, 500)

  // only the Floofs product
  dbStatus = 200; process.env.POLAR_PRODUCT_ID = 'prod-other'
  const before = sent.length
  assert.strictEqual((await call({ headers: good(), body })).status, 200)
  assert.strictEqual(sent.length, before, 'another product: nothing sent')

  console.log('hook tests passed')
})().catch((e) => { console.error(e); process.exit(1) })
