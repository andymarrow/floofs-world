// The app's AnimalRenderer (real cats, dogs, capybaras...), translated in two parts (same line order as
// the Kotlin file) and put back together into one class here. See tools/PORTING.md.
import * as A from './animal-renderer-a.js'
import * as B from './animal-renderer-b.js'

export class AnimalRenderer {
  constructor() {
    A.fields(this)
    B.fields(this)
  }
}
Object.assign(AnimalRenderer.prototype, A.methods, B.methods)
// companion object: T_BODY.., GROOM.., SIT.., and the HatPainter "fun interface"
Object.assign(AnimalRenderer, A.companion)
