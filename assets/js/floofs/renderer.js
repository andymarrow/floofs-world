// The app's CharacterRenderer, translated in four parts (same line order as the Kotlin file) and put
// back together into one class here.
import * as A from './renderer-a.js'
import * as B from './renderer-b.js'
import * as C from './renderer-c.js'
import * as D from './renderer-d.js'

export class CharacterRenderer {
  constructor() {
    A.fields(this)
    B.fields(this)
    C.fields(this)
    D.fields(this)
  }
}
Object.assign(CharacterRenderer.prototype, A.methods, B.methods, C.methods, D.methods)
