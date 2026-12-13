// Standing on letters, not on text boxes: where the top of the glyph under a Floof's feet is.
export const fontPx = (el) => parseFloat(getComputedStyle(el).fontSize)
const mctx = document.createElement('canvas').getContext('2d')
export function textOf(el) { let t = ''; for (const n of el.childNodes) if (n.nodeType === 3) t += n.textContent; return t.trim() }
export function baselineOf(el) {
  let mk = el.querySelector(':scope > .bl')
  if (!mk) { mk = document.createElement('span'); mk.className = 'bl'; mk.setAttribute('aria-hidden', 'true'); mk.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;overflow:hidden'; el.append(mk) }
  return mk.getBoundingClientRect().top - el.getBoundingClientRect().top
}
export function fontOf(el) {
  const cs = getComputedStyle(el)
  mctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  try { mctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing } catch {}
  return cs
}
/** y of the top of the letter at fraction `ux` across the word, from the top of the element's box */
export function glyphTop(el, ux) {
  const cs = fontOf(el)
  let t = textOf(el); if (cs.textTransform === 'uppercase') t = t.toUpperCase()
  const W = mctx.measureText(t).width
  let acc = 0, ch = t[0] || 'x'
  for (const c of t) { const w = mctx.measureText(c).width; if (acc + w >= ux * W) { ch = c; break } acc += w }
  if (ch === '.' || ch === ' ') ch = 'o'
  return baselineOf(el) - mctx.measureText(ch).actualBoundingBoxAscent
}
/** a ledge whose surface is the letters' x-height (for things falling onto words) */
export function letterLedge(L) {
  const cs = fontOf(L.el)
  const t = cs.textTransform === 'uppercase' ? 'X' : 'x'
  L.topInset = baselineOf(L.el) - mctx.measureText(t).actualBoundingBoxAscent
}
/** a home standing on the actual letter under the feet */
export function onLetters(home) { home.dy = glyphTop(home.ledge.el, home.ux) - home.ledge.topInset; return home }
