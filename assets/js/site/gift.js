// Giving Floofs: one ticket made out to someone. Write it (who it's for, a note), pay, send the link.
// Opening one (/gift?c=CODE): the link shows the gift to anyone; signing in makes it theirs.
// The database side is supabase/gifts.sql in the app's repository.
import { Packs, Act, clamp, makePet, prefs } from '../world/core.js'
import { Zone } from '../world/zone.js'
import { boot, footFloor, toast, $, $$ } from './common.js'
import { ready, session, arrive, signIn, rpc, rpcAny } from './account.js'
import { shop, checkoutFor } from './shop.js'
import { count } from './count.js'

boot()
footFloor()

// kept across the trip to Google and back (the address comes back without its ?c=), and across the checkout
const KEEP_CODE = 'floofs.gift.code', KEEP_FORM = 'floofs.gift.form', GO = 'floofs.gift.go', PENDING = 'floofs.gift.pending'
const ticket = $('#gift'), wrap = $('#g-wrap')
const plain = (c) => String(c || '').replace(/^.*[?&]c=/, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
const pretty = (c) => plain(c).replace(/(.{4})(?=.)/g, '$1-')
// always the site's own address, wherever the page was opened (a copy on another address, or a preview)
const SITE = 'https://floofs-world.miheretab.space'
const linkOf = (code) => `${SITE}/gift?c=${pretty(code)}`
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const json = (k, store = sessionStorage) => { try { return JSON.parse(store.getItem(k)) } catch { return null } }

// ------------------------------------------------------------------ what the page shows
function say(title, sub = '') {
  $('#g-title').textContent = title
  $('#g-sub').textContent = sub
  $('#g-sub').hidden = !sub
}
/** The ticket's moment: give, wait, sent, have, open, opened; or none (only words, and a way to give one). */
function mode(m) {
  wrap.hidden = !m
  $('#g-again').hidden = !!m
  if (!m) return
  ticket.dataset.mode = m
  for (const el of $$('[data-for]', ticket)) el.hidden = !el.dataset.for.split(' ').includes(m)
}
function made(g) {
  $('#g-to').textContent = (g && g.for) || 'someone'
  $('#g-from').textContent = g && g.from ? '@' + g.from : 'FLOOFS'
  const n = $('#g-note-show')
  n.textContent = g && g.note ? '“' + g.note + '”' : ''
  n.classList.toggle('empty', !(g && g.note))
}
function gone(title, sub = '', again = true) {
  say(title, sub)
  mode(null)
  $('#g-again').hidden = !again
}

// ------------------------------------------------------------------ two floofs looking after the gift
const zone = new Zone($('#top'), { priority: 4, gazeReach: 800 })
const stubL = zone.ledge($('#g-stub'), { inset: 18 })
const mainL = zone.ledge($('#g-main'), { inset: 24 })
let folk = []
function seat() {
  if (folk.length) return
  const all = Packs.all, i = Math.max(0, all.findIndex((p) => p.id === prefs.pack))
  const s = clamp(innerWidth / 18, 46, 70)
  const a = makePet(all[(i + 1) % all.length].members[0], 2, s)
  zone.add(a, { ledge: stubL, ux: 0.3, kind: 'sit' })
  const pack = all[(i + 4) % all.length]
  const b = makePet(pack.members[2] || pack.members[0], 3, s * 0.9)
  zone.add(b, { ledge: mainL, ux: 0.86, kind: 'sit' }); b.facing = -1
  folk = [a, b]
}
// a wave hello (a celebration throws bits of colour about, and the site keeps to no confetti)
function cheer() { for (const p of folk) p.setAct(Act.WAVE, 2.2) }

// ------------------------------------------------------------------ the link: copy, or the phone's share sheet
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text) } catch { toast('Copy the link above.'); return }
  const was = btn.textContent
  btn.textContent = 'Copied'
  setTimeout(() => { btn.textContent = was }, 1600)
}
function showLink(code, g) {
  const link = linkOf(code)
  $('#g-link').textContent = link
  $('#g-copy').onclick = () => copy(link, $('#g-copy'))
  const share = $('#g-share')
  share.hidden = !navigator.share
  share.onclick = () => navigator.share({ title: 'A Floofs gift', text: (g && g.note) || 'A little gift for you.', url: link }).catch(() => {})
}
function sendView(code, g) {
  made(g)
  say('Ready to send.', g && g.for ? `Send ${g.for} this link. It's theirs when they open it.` : "Send them this link. It's theirs when they open it.")
  mode('sent'); seat()
  showLink(code, g)
}

// ------------------------------------------------------------------ your gifts
async function mine() {
  let list
  try { list = await rpc('my_gifts') } catch { return }
  // a gift not paid for shows only for a little while (the payment may still be on its way)
  const show = (list || []).filter((g) => g.state !== 'unpaid' || Date.now() - Date.parse(g.at) < 3600e3)
  const ul = $('#g-list')
  ul.innerHTML = ''
  for (const g of show) {
    const li = document.createElement('li')
    const who = document.createElement('b')
    who.textContent = g.for ? 'For ' + g.for : 'A gift'
    const st = document.createElement('span')
    st.className = 'g-state g-state--' + g.state
    st.textContent = { ready: 'Not opened yet', opened: 'Opened', unpaid: 'Waiting for payment', refunded: 'Refunded' }[g.state] || ''
    li.append(who, st)
    if (g.state === 'ready') {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'btn btn--ghost g-mini'; b.textContent = 'Copy link'
      b.onclick = () => copy(linkOf(g.code), b)
      li.append(b)
    }
    ul.append(li)
  }
  $('#g-mine').hidden = !show.length
}

// ------------------------------------------------------------------ giving
async function giveFlow(me) {
  const info = await shop()
  if (!checkoutFor(info, '00000000-0000-0000-0000-000000000000')) return gone('Not on sale just yet.', 'Very soon. Everything is free in the meantime.', false)
  say('Give Floofs.', 'Everything, for keeps. For someone you like.')
  mode('give'); seat()
  const forIn = $('#g-for'), noteIn = $('#g-note')
  const kept = json(KEEP_FORM)
  sessionStorage.removeItem(KEEP_FORM)
  if (kept) { forIn.value = kept.for || ''; noteIn.value = kept.note || '' }
  const name = () => made({ for: forIn.value.trim(), note: noteIn.value.trim() })
  forIn.addEventListener('input', name)
  name()
  $('#g-signin-note').hidden = !!me
  ticket.addEventListener('submit', (e) => { e.preventDefault(); give(info) })
  if (me) mine()
  // back from signing in: straight on to paying
  if (me && kept && kept.go) give(info)
}

async function give(info) {
  const f = { for: $('#g-for').value.trim(), note: $('#g-note').value.trim() }
  if (!session()) {
    sessionStorage.setItem(KEEP_FORM, JSON.stringify(Object.assign(f, { go: true })))
    return signIn()
  }
  const btn = $('#g-give')
  btn.disabled = true
  let g
  try { g = await rpc('gift_start', { for_name: f.for || null, note: f.note || null }) } catch (e) {
    btn.disabled = false
    return toast(e.message === 'slow_down' ? "That's a lot of gifts at once. Try again tomorrow." : "Couldn't start it. Try again.")
  }
  const to = g && checkoutFor(info, g.id)
  if (!to) { btn.disabled = false; return toast("Couldn't start it. Try again.") }
  localStorage.setItem(PENDING, JSON.stringify({ id: g.id, at: Date.now() }))
  count('checkout')
  location.assign(to)
}

// After paying (the thank-you page sends the giver here): wait for the payment to arrive, then show the link.
async function sentFlow(me) {
  const p = json(PENDING, localStorage)
  history.replaceState(null, '', '/gift')
  if (!me || !p) return giveFlow(me)
  say('Wrapping it up…')
  mode('wait'); seat()
  for (let i = 0; i < 20; i++) {
    let list
    try { list = await rpc('my_gifts') } catch { break }
    const g = (list || []).find((x) => x.id === p.id)
    if (g && g.state !== 'unpaid') {
      localStorage.removeItem(PENDING)
      sendView(g.code, g); cheer(); mine()
      return
    }
    // paid for themselves instead (a gift started earlier and left): that thank-you is theirs
    if (i === 2) {
      try {
        const mp = await rpc('my_pass')
        if (mp && mp.on && mp.since && Date.now() - Date.parse(mp.since) < 15 * 60e3) { localStorage.removeItem(PENDING); return location.replace('/thanks') }
      } catch { /* keep waiting */ }
    }
    await wait(3000)
  }
  gone('Almost there.', 'Paid? It can take a minute. Your gift will show up on this page.', false)
  mine()
}

// ------------------------------------------------------------------ opening
async function openFlow(code, me) {
  let g
  try { g = await rpcAny('gift_peek', { code: plain(code) }) } catch { return gone("Can't reach Floofs.", 'Check your connection, then try again.', false) }
  const st = g && g.state
  if (st === 'unpaid') return gone("This gift isn't ready yet.", 'Ask whoever sent it to finish paying.')
  if (st === 'refunded') return gone('This gift was taken back.')
  if (st !== 'ready' && st !== 'opened') return gone("There's no gift here.", 'Check the link, or ask whoever sent it.')
  made(g)
  if (st === 'opened') return g.yours ? openedView() : gone('This gift has been opened.', 'Every gift opens once.')
  if (g.mine) return sendView(code, g)
  if (g.have) return haveView(code, g)
  say(g.for ? `A gift for ${g.for}.` : 'A gift for you.', g.from ? `From @${g.from}` : '')
  mode('open'); seat()
  const btn = $('#g-open')
  btn.onclick = async () => {
    if (!session()) {
      sessionStorage.setItem(KEEP_CODE, plain(code))
      sessionStorage.setItem(GO, '1')
      return signIn()
    }
    btn.disabled = true
    let r
    try { r = await rpc('gift_open', { code: plain(code) }) } catch { btn.disabled = false; return toast("Couldn't open it. Try again.") }
    landed(r && r.how, code, g)
  }
  // back from signing in to open it: open it
  if (me && sessionStorage.getItem(GO)) { sessionStorage.removeItem(GO); btn.click() }
}

function landed(how, code, g) {
  if (how === 'opened' || how === 'yours') return openedView()
  if (how === 'have') return haveView(code, g)
  if (how === 'mine') return sendView(code, g)
  if (how === 'taken') return gone('This gift has been opened.', 'Every gift opens once.')
  if (how === 'refunded') return gone('This gift was taken back.')
  gone("There's no gift here.", 'Check the link, or ask whoever sent it.')
}
function openedView() {
  say("It's yours.", 'Every squad, outfit, move and look, on every phone and computer you sign in to with this account.')
  mode('opened'); seat(); cheer()
}
function haveView(code, g) {
  say('You have everything already.', 'Pass it on: send this link to someone else.')
  mode('have'); seat()
  showLink(code, g)
}

// ------------------------------------------------------------------ which of them
async function start() {
  const q = new URLSearchParams(location.search)
  let code = q.get('c')
  const back = sessionStorage.getItem(KEEP_CODE)
  sessionStorage.removeItem(KEEP_CODE)
  const me = ready ? await arrive() : null
  if (!code && back) { code = back; history.replaceState(null, '', '/gift?c=' + pretty(back)) }
  if (!ready) return gone('Not on sale just yet.', '', false)
  if (code) return openFlow(code, me)
  if (location.hash === '#sent') return sentFlow(me)
  return giveFlow(me)
}
start()
