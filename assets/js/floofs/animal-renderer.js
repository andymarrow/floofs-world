// The app's AnimalRenderer (real cats, dogs, capybaras...), translated in three parts (same line order as
// the Kotlin file: A, gifts, B) and put back together into one class here. See tools/PORTING.md.
import * as A from './animal-renderer-a.js'
import * as G from './animal-renderer-gifts.js'
import * as B from './animal-renderer-b.js'

export class AnimalRenderer {
  constructor() {
    A.fields(this)
    G.fields(this)
    B.fields(this)
  }
}
Object.assign(AnimalRenderer.prototype, A.methods, G.methods, B.methods)
// companion object: T_BODY.., GROOM.., SIT.., and the HatPainter "fun interface"
Object.assign(AnimalRenderer, A.companion)
