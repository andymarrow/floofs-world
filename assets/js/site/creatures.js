// The creatures from boxes, as the site shows them: tier colours and a still portrait on a canvas.
import { Canvas, fitCanvas, renderer } from '../world/core.js'
import { Pose } from '../floofs/look.js'
import { Wilds, Tier } from '../floofs/wilds.js'

export { Wilds, Tier }
export const tierHex = (t) => '#' + ((t.color >>> 0) & 0xFFFFFF).toString(16).padStart(6, '0')
export const TIERS = Tier.values()

/** A creature drawn once, still, feet near the bottom of the canvas. */
export function stillWild(cv, look, o = {}) {
  const w = o.w || cv.clientWidth || 80, h = o.h || cv.clientHeight || 80
  fitCanvas(cv, w, h, 2)
  const ctx = cv.getContext('2d'), d = cv._dpr
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(d, 0, 0, d, 0, 0)
  const po = o.pose || new Pose()
  if (!o.pose) { po.blush = 0.6; po.facing = o.facing || 1 }
  renderer.draw(new Canvas(ctx), look, po, w / 2, h * (o.foot || 0.94), h * (o.zoom || 0.5), o.time ?? 0.6)
}
