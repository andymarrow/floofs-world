// The blog's pages: the status bar and the floor with their Floofs, like every page, and the kind tabs on /blog.
// The pages themselves are drawn on the server (assets/js/blog/render.js).
import { boot, footFloor, $$ } from './common.js'

boot()
footFloor()

for (const b of $$('.bl-tabs button')) b.addEventListener('click', () => {
  for (const x of $$('.bl-tabs button')) x.setAttribute('aria-pressed', String(x === b))
  const k = b.dataset.kind
  for (const c of $$('.bl-index .bl-card')) c.hidden = !!k && c.dataset.kind !== k
})
