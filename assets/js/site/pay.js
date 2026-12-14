// The way to the checkout. From the app it arrives knowing whose account it is (?u=…);
// on the website the person signs in first. Then it's straight off to pay.
import { boot, footFloor, $, $$ } from './common.js'
import { ready, arrive, signIn, rpc } from './account.js'
import { shop, checkoutFor, UUID } from './shop.js'
import { count } from './count.js'

boot()
footFloor()
const show = (id) => { for (const el of $$('[data-state]')) el.hidden = el.dataset.state !== id }
$('#signin').addEventListener('click', () => { signIn() })

async function start() {
  const asked = new URLSearchParams(location.search).get('u')
  let who = asked && UUID.test(asked) ? asked.toLowerCase() : null
  const [me, info] = await Promise.all([ready ? arrive() : null, shop()])
  if (!checkoutFor(info, '00000000-0000-0000-0000-000000000000')) return show('soon')
  if (!who) {
    if (!me) return show('signin')
    who = me.user
    try { const p = await rpc('my_pass'); if (p && p.on) return show('have') } catch { /* asking is a nicety */ }
  }
  const to = checkoutFor(info, who)
  if (!to) return show('soon')
  $('#go-link').href = to
  show('go')
  count('checkout')
  location.replace(to)
}
start()
