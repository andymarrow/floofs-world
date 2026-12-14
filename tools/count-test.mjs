// node tools/count-test.mjs: the visit counter sends only page, source and first-visit, and stays quiet when asked.
import assert from 'node:assert/strict'
const sent = []
const store = new Map()
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
globalThis.fetch = async (url, o) => { sent.push({ url, ...o, body: JSON.parse(o.body) }); return {} }
globalThis.location = { protocol: 'https:', hostname: 'floofs-world.miheretab.space', pathname: '/download.html' }
globalThis.document = { referrer: 'https://www.google.com/search?q=floofs' }
Object.defineProperty(globalThis, 'navigator', { value: { webdriver: false, doNotTrack: null, globalPrivacyControl: false }, configurable: true })
const { visit, count } = await import('../assets/js/site/count.js')

visit()
assert.equal(sent.length, 1)
assert.match(sent[0].url, /\/rest\/v1\/rpc\/site_hit$/)
assert.deepEqual(sent[0].body, { page: 'download', src: 'www.google.com', fresh: true })
assert.equal(sent[0].credentials, 'omit')
visit()
assert.equal(sent[1].body.fresh, false, 'new only once')

location.pathname = '/'; document.referrer = 'https://floofs-world.miheretab.space/pricing.html'
visit()
assert.deepEqual(sent[2].body, { page: 'index', src: '', fresh: false }, 'moving around the site is not a source')

count('get')
assert.equal(sent[3].body.page, 'get')

navigator.globalPrivacyControl = true
visit(); count('checkout')
assert.equal(sent.length, 4, 'asked not to be tracked: nothing sent')
navigator.globalPrivacyControl = false; navigator.doNotTrack = '1'
visit()
assert.equal(sent.length, 4)
navigator.doNotTrack = null; location.protocol = 'http:'
visit()
assert.equal(sent.length, 4, 'local copies never count')
console.log('count ok')
