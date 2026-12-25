// After paying: say thanks, and (when signed in here) say so once the pass has really arrived.
import { boot, footFloor, $ } from './common.js'
import { ready, session, rpc } from './account.js'

// paid for a gift (gift.js left a note before the checkout): its page shows the link to send
try {
  const g = JSON.parse(localStorage.getItem('floofs.gift.pending'))
  if (g && Date.now() - g.at < 2 * 3600e3) location.replace('/gift#sent')
} catch { /* no gift */ }

boot()
footFloor()

async function watch() {
  if (!ready || !session()) return
  for (let i = 0; i < 8; i++) {
    try {
      const p = await rpc('my_pass')
      if (p && p.on) { $('#thanks-line').textContent = "It's on your account. Open Floofs and everything's there."; return }
    } catch { return }
    await new Promise((r) => setTimeout(r, 4000))
  }
}
watch()
