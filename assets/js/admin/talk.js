// The admin's Talking: the experiment where people the admin picks talk with their floofs by voice (Google's
// Gemini Live). The Gemini key is pasted here once; the database keeps it and only ever says back its last four
// characters (voice_key_set, voice_state: people.sql). Who may talk is switched on in People.
import { rpc } from '../site/account.js'
import { $, $$, esc, nf, toast, ago } from './kit.js'

const missing = (e) => !!e && (e.status === 404 || /voice_state|schema cache|PGRST202/.test(String(e.message || '')))

export async function talkView(root) {
  root.innerHTML = `
<div class="ad-head"><div><h1 class="ad-title">Talking</h1><p class="ad-muted">Talk with a floof by voice. Only for the people you pick.</p></div></div>
<div id="tk-body"><div class="ad-skel"></div></div>`
  load(root)
}

async function load(root) {
  const box = $('#tk-body', root)
  let st, people
  try {
    ;[st, people] = await Promise.all([rpc('voice_state'), rpc('people_list', { q: '', sort: 'seen', kind: 'voice', lim: 200, skip: 0 })])
  } catch (e) {
    box.innerHTML = missing(e)
      ? '<div class="ad-empty"><h2>One more step</h2><p class="ad-muted">Run <b>people.sql</b> in Supabase\'s SQL Editor, then come back.</p></div>'
      : '<div class="ad-empty"><p>Couldn\'t load this.</p><button class="btn btn--ghost" type="button">Try again</button></div>'
    const again = $('button', box)
    if (again) again.addEventListener('click', () => load(root))
    return
  }
  const key = st.set
    ? `<div class="tk-key"><span class="tk-dot on" aria-hidden="true"></span><div><b>Gemini key saved</b>
<span class="ad-muted">Ends in ${esc(st.hint)} · ${esc(ago(st.at))}</span></div>
<div class="tk-acts"><button class="btn btn--ghost" type="button" id="tk-new">Replace</button><button class="btn btn--ghost tk-del" type="button" id="tk-del">Remove</button></div></div>`
    : ''
  const form = `<form class="tk-form" id="tk-form"${st.set ? ' hidden' : ''} autocomplete="off">
<label for="tk-k"><b>Gemini key</b></label>
<div class="tk-row"><input class="ad-find" id="tk-k" type="password" autocomplete="new-password" spellcheck="false" placeholder="Paste the key" required minlength="20" maxlength="200">
<button class="btn btn--accent" type="submit">Save</button></div>
<p class="ad-muted">From Google AI Studio. Kept on the server, never in the apps.</p></form>`
  const who = people.length
    ? `<ul class="tk-people">${people.map((p, i) => `<li><div><b>${esc(p.name || p.email || 'Someone')}</b><span class="ad-muted">${esc(p.email || '')}</span></div>
<button type="button" role="switch" class="pp-sw" data-i="${i}" aria-checked="true" aria-label="Let ${esc(p.name || p.email || 'them')} talk"><span></span></button></li>`).join('')}</ul>`
    : '<p class="ad-muted">Nobody yet. Turn it on for someone in <a href="#people">People</a>.</p>'
  box.innerHTML = `
<section class="ad-card">${key}${form}</section>
<div class="ad-tiles tk-tiles">
  <div class="ad-tile"><div class="ad-tile-l">Can talk</div><div class="ad-tile-n">${nf.format(st.people)}</div></div>
  <div class="ad-tile"><div class="ad-tile-l">Talks today</div><div class="ad-tile-n">${nf.format(st.today)}</div></div>
  <div class="ad-tile"><div class="ad-tile-l">This week</div><div class="ad-tile-n">${nf.format(st.week)}</div></div>
</div>
<section class="ad-card"><div class="ad-card-head"><h2>Can talk</h2></div>${who}</section>`
  const f = $('#tk-form', box)
  f.addEventListener('submit', async (e) => {
    e.preventDefault()
    const input = $('#tk-k', f)
    const v = input.value.trim()
    if (v.length < 20) return
    const b = $('button[type="submit"]', f)
    b.disabled = true
    try {
      await rpc('voice_key_set', { k: v })
      input.value = ''
      toast('Key saved')
      load(root)
    } catch (err) {
      toast(/bad_key/.test(String(err && err.message)) ? 'That doesn\'t look like a key.' : 'Couldn\'t save the key. Try again.', { error: true })
      b.disabled = false
    }
  })
  const again = $('#tk-new', box)
  if (again) again.addEventListener('click', () => { f.hidden = false; $('#tk-k', f).focus() })
  const del = $('#tk-del', box)
  if (del) del.addEventListener('click', async () => {
    if (!confirm('Remove the key? Nobody can talk with the floofs until a new one is saved.')) return
    try { await rpc('voice_key_set', { k: '' }); toast('Key removed'); load(root) } catch { toast('Couldn\'t remove the key.', { error: true }) }
  })
  for (const s of $$('[role="switch"]', box)) s.addEventListener('click', async () => {
    const p = people[+s.dataset.i]
    const on = s.getAttribute('aria-checked') !== 'true'
    s.setAttribute('aria-checked', String(on)); s.disabled = true
    try { await rpc('voice_allow', { person: p.id, allow: on }) } catch { s.setAttribute('aria-checked', String(!on)); toast('Couldn\'t change that.', { error: true }) }
    s.disabled = false
  })
}
