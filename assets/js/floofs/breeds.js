// Port of app/thematic/character/Breeds.kt (see tools/PORTING.md). Keep in step with the Kotlin file.
// Data classes take an options object or positional args (see the note at the top of look.js).
// Colors: BreedBook's c(0xFF...) (Long.toInt()) become the plain hex numbers.

import { kEnum, kArgs, isKEnumEntry } from './look.js'

/**
 * Real animals, drawn the way people actually love them: proper cat and dog bodies with fur,
 * markings and breed features, instead of the round chibi shapes. A [Breed] on a [Look] switches
 * the renderer to [AnimalRenderer].
 */
export const Kind = kEnum('Kind', ['CAT', 'DOG', 'CAPYBARA', 'RED_PANDA', 'HAMSTER', 'OTTER', 'BUNNY'])

/** Ear shapes. Cat ears stand on the head; dog ears can stand, fold or hang. */
export const Ears = kEnum('Ears', [
  'CAT',        // ordinary cat ears
  'BIG',        // tall, wide (siamese, sphynx)
  'FOLD',       // scottish fold: little caps folded forward
  'TUFT',       // lynx tips (maine coon)
  'SMALL',      // short and rounded (persian, british)
  'PRICK',      // dog ears that stand (shiba, husky, corgi)
  'BAT',        // huge round-tipped standing ears (frenchie, chihuahua)
  'DROP',       // long, hanging, flat (beagle, dachshund)
  'FLOP',       // soft triangles folding down at the top (golden, lab)
  'FLUFFY',     // long feathered hanging ears (cavalier, cocker)
  'ROSE',       // tiny folded-back (pug)
  'ROUND',      // small round ears on top (capybara, hamster, otter)
  'PANDA',      // big round ears with white rims (red panda)
  'LOP',        // bunny ears hanging down the sides
])

export const Tail = kEnum('Tail', [
  'CAT',     // long, round tip
  'PLUME',   // big fluffy tail (maine coon, persian, samoyed)
  'CURL',    // curls over the back (shiba, pug, pom)
  'STUB',    // nub (corgi, frenchie)
  'WHIP',    // thin dog tail (beagle, dachshund)
  'OTTER',   // thick and tapering
  'RINGED',  // fat striped (red panda)
  'TINY',    // almost nothing (capybara, hamster)
  'COTTON',  // bunny puff
])

export const Coat = kEnum('Coat', ['SHORT', 'FLUFFY', 'LONG', 'CURLY', 'BALD'])

/** What a collected creature can do. Every gift is something an animal could almost do anyway. */
export const Gift = kEnum('Gift', [
  ['NONE', { word: '' }],
  ['FLY', { word: 'Flies' }],        // feathered wings: a few beats, then a long glide
  ['THUNDER', { word: 'Thunder' }],  // a little cloud gathers overhead and drops one bolt beside it
  ['RAIN', { word: 'Rain' }],        // a small rain cloud follows it about
  ['BLINK', { word: 'Blink' }],      // fades out in a puff of stars and back again
  ['FROST', { word: 'Frost' }],      // snowflakes drift round it; frosty breath
  ['BLOOM', { word: 'Bloom' }],      // flowers pop up where it steps
  ['GLOW', { word: 'Glow' }],        // a little moon on its forehead that glows, brightest at night
  ['BUBBLES', { word: 'Bubbles' }],  // blows bubbles
  ['SPARKS', { word: 'Sparks' }],    // ember-bright tail rings, little sparks when it runs
  ['BREEZE', { word: 'Breeze' }],    // leaves swirl round it, ears blow back
  ['VANISH', { word: 'Vanish' }],    // goes see-through: only a dotted outline left, a shimmer when it moves
  ['TELEPORT', { word: 'Teleport' }],// poof: gone, and pops up somewhere else on the screen, then poofs home
  ['GIANT', { word: 'Giant' }],      // grows huge for a moment, a few heavy happy stomps, then back
  ['TINY', { word: 'Tiny' }],        // shrinks to a speck and scurries about, then pops back
  ['SHIELD', { word: 'Shield' }],    // a round bubble shield pops up round it
  ['ZOOM', { word: 'Zoom' }],        // super speed: zips off and back, a trail of copies behind
  ['COPIES', { word: 'Copies' }],    // two more of it pop out, copy what it does, then jump back in
  ['QUAKE', { word: 'Quake' }],      // one big stomp: a ripple runs along the ground, everyone hops
  ['HEAL', { word: 'Heal' }],        // a warm glow and little hearts; friends nearby perk up
  ['LIFT', { word: 'Lift' }],        // floats a ball of yarn with its mind
  ['ECHO', { word: 'Echo' }],        // one big meow (or woof) that comes out in rings
  ['STILL', { word: 'Freeze time' }],// everything else stops for a moment; a little clock spins over it
  ['CLOVER', { word: 'Lucky' }],     // a four-leaf clover pops up over its head, spins, floats away
  ['FIREFLIES', { word: 'Fireflies' }], // calls a few fireflies that circle round it, then drift off
  ['CHARM', { word: 'Charm' }],      // heart eyes, a little trail of hearts; friends nearby go soppy
  ['STRETCH', { word: 'Stretch' }],  // stretches long like warm toffee, then snaps back
  ['FLOAT', { word: 'Moon hop' }],   // one slow, floaty hop, as if the moon pulled it up
  ['STONE', { word: 'Stone' }],      // turns to a smooth pebble statue for a moment, then shakes it off
  ['STARFALL', { word: 'Starfall' }],// lifts a paw and a shower of tiny stars arcs out ahead of it
  ['SHAPESHIFT', { word: 'Shapeshift' }], // poof: a bread loaf, a teapot or a cloud (with its face), then poof back
])

/** Colour patterns. base = main coat, light = white/cream parts, dark = stripes/patches/points, third = calico orange / tan. */
export const Fur = kEnum('Fur', [
  'SOLID', 'TABBY', 'CALICO', 'TORTIE', 'TUXEDO', 'BICOLOR', 'POINTS', 'MITTED', 'SPOTS',
  'URAJIRO',    // shiba / corgi: cream cheeks, chest, belly and legs
  'HUSKY',      // dark cap and back, white face mask
  'TRICOLOR',   // beagle / bernese: dark saddle, tan face, white blaze
  'BLAZE',      // white stripe down the face and white chest (border collie, cavalier)
  'MASK',       // dark muzzle mask (pug, frenchie fawn)
  'DALMATIAN',
  'PANDA_FACE', // red panda: white eyebrows, cheeks, muzzle; dark legs
])

/** Kotlin default parameter: `v` unless it was left out (undefined). */
function dflt(v, d) {
  return v === undefined ? d : v
}

/**
 * data class Breed(kind, name, coat, ears, tail, fur, base, light, dark, third = dark, iris, nose, innerEar, chonk, legs,
 * long, fluff, head, earSize, muzzle, flat, brows, wrinkles, eyeSize, seed, yuzu, gift, wing, wingTip = wing, starry).
 * Like Kotlin, positional arguments may be followed by the named ones as a last options object:
 * `new Breed(Kind.CAT, 'Tabby', Coat.SHORT, Ears.CAT, Tail.CAT, Fur.TABBY, { base: 0xFF.., ... })`.
 */
export class Breed {
  constructor(...args) {
    let named = null
    const last = args[args.length - 1]
    if (args.length > 1 && last !== null && typeof last === 'object' && !Array.isArray(last) && !isKEnumEntry(last)) named = args.pop()
    const o = kArgs(args, [
      'kind', 'name', 'coat', 'ears', 'tail', 'fur', 'base', 'light', 'dark', 'third', 'iris', 'nose', 'innerEar',
      'chonk', 'legs', 'long', 'fluff', 'head', 'earSize', 'muzzle', 'flat', 'brows', 'wrinkles', 'eyeSize', 'seed', 'yuzu',
      'gift', 'wing', 'wingTip', 'starry',
    ])
    if (named) Object.assign(o, named)
    this.kind = o.kind
    this.name = o.name
    this.coat = o.coat
    this.ears = o.ears
    this.tail = o.tail
    this.fur = o.fur
    this.base = o.base
    this.light = o.light
    this.dark = o.dark
    this.third = dflt(o.third, this.dark)
    this.iris = dflt(o.iris, 0xFF7BA05B)
    this.nose = dflt(o.nose, 0xFFE88B9A)
    this.innerEar = dflt(o.innerEar, 0xFFF4B6BE)
    /** 0 slim .. 1 chonky */
    this.chonk = dflt(o.chonk, 0.5)
    /** leg length, 1 = ordinary (corgi 0.55) */
    this.legs = dflt(o.legs, 1)
    /** body length in profile, 1 = ordinary (dachshund 1.5) */
    this.long = dflt(o.long, 1)
    /** how much fur sticks out: 0 sleek .. 1 cloud */
    this.fluff = dflt(o.fluff, 0.4)
    this.head = dflt(o.head, 1)
    this.earSize = dflt(o.earSize, 1)
    /** dog snout length: 0 flat (pug) .. 1 long */
    this.muzzle = dflt(o.muzzle, 0.5)
    /** brachycephalic: squashed face, eyes wide apart */
    this.flat = dflt(o.flat, 0)
    /** tan dots over the eyes (bernese, dobermann, shiba) */
    this.brows = dflt(o.brows, false)
    this.wrinkles = dflt(o.wrinkles, false)
    this.eyeSize = dflt(o.eyeSize, 1)
    /** a small seed so two cats of the same breed get different patches */
    this.seed = dflt(o.seed, 1)
    /** a little yuzu balanced on the head, the way capybaras wear them in the hot springs */
    this.yuzu = dflt(o.yuzu, false)
    this.gift = dflt(o.gift, Gift.NONE)
    /** feathered wings (0 = none) and the colour of their long outer feathers */
    this.wing = dflt(o.wing, 0)
    this.wingTip = dflt(o.wingTip, this.wing)
    /** tiny stars in the coat that twinkle */
    this.starry = dflt(o.starry, false)
  }

  get winged() { return this.wing !== 0 }
  get cloudy() { return this.gift === Gift.THUNDER || this.gift === Gift.RAIN }

  copy(overrides = {}) {
    return new Breed({ ...this, ...overrides })
  }
}

// ------------------------------------------------------------------ object BreedBook
// The breed book: every real animal the packs are made from.

// ---------------------------------------------------------------- cats
const gingerTabby = new Breed(
  Kind.CAT, 'Ginger tabby', Coat.SHORT, Ears.CAT, Tail.CAT, Fur.TABBY, {
    base: 0xFFF2A75E, light: 0xFFFCEBD3, dark: 0xFFD9772B, iris: 0xFF9CC25B,
    chonk: 0.7, fluff: 0.35, seed: 3,
  },
)
const tuxedo = new Breed(
  Kind.CAT, 'Tuxedo', Coat.SHORT, Ears.CAT, Tail.CAT, Fur.TUXEDO, {
    base: 0xFF2C2A33, light: 0xFFFBF8F3, dark: 0xFF1E1C24, iris: 0xFFE8C547,
    nose: 0xFFE7909E, innerEar: 0xFFD98C99, chonk: 0.55, fluff: 0.3, seed: 7,
  },
)
const calico = new Breed(
  Kind.CAT, 'Calico', Coat.SHORT, Ears.CAT, Tail.CAT, Fur.CALICO, {
    base: 0xFFFBF7F1, light: 0xFFFFFFFF, dark: 0xFF3B3434, third: 0xFFEE9A45, iris: 0xFFE3B04B,
    chonk: 0.6, fluff: 0.35, seed: 11,
  },
)
const blackCat = new Breed(
  Kind.CAT, 'Black cat', Coat.SHORT, Ears.CAT, Tail.CAT, Fur.SOLID, {
    base: 0xFF27252E, light: 0xFF3A3742, dark: 0xFF1B1A20, iris: 0xFFF2C744,
    nose: 0xFF4A4250, innerEar: 0xFF5A4752, chonk: 0.5, fluff: 0.3, seed: 5,
  },
)
const british = new Breed(
  Kind.CAT, 'British shorthair', Coat.FLUFFY, Ears.SMALL, Tail.CAT, Fur.SOLID, {
    base: 0xFF9DA6B6, light: 0xFFB9C0CC, dark: 0xFF7D8698, iris: 0xFFEE9E3C,
    nose: 0xFF7E7F92, innerEar: 0xFFC79EAA, chonk: 1, fluff: 0.5, head: 1.08, seed: 13,
  },
)
const siamese = new Breed(
  Kind.CAT, 'Siamese', Coat.SHORT, Ears.BIG, Tail.CAT, Fur.POINTS, {
    base: 0xFFF4E7D5, light: 0xFFFBF3E8, dark: 0xFF5A4136, iris: 0xFF62B2F2,
    nose: 0xFF4B362D, innerEar: 0xFF8A6B5E, chonk: 0.3, fluff: 0.2, earSize: 1.15, seed: 17,
  },
)
const persian = new Breed(
  Kind.CAT, 'Persian', Coat.LONG, Ears.SMALL, Tail.PLUME, Fur.SOLID, {
    base: 0xFFF7EFE6, light: 0xFFFFFFFF, dark: 0xFFE4D3C1, iris: 0xFFE48A3A,
    chonk: 0.9, fluff: 1, flat: 0.8, head: 1.08, seed: 19,
  },
)
const scottishFold = new Breed(
  Kind.CAT, 'Scottish fold', Coat.FLUFFY, Ears.FOLD, Tail.CAT, Fur.TABBY, {
    base: 0xFFB9B4B0, light: 0xFFEDE9E4, dark: 0xFF7D7570, iris: 0xFFD9A441,
    chonk: 0.8, fluff: 0.45, eyeSize: 1.15, seed: 23,
  },
)
const maineCoon = new Breed(
  Kind.CAT, 'Maine coon', Coat.LONG, Ears.TUFT, Tail.PLUME, Fur.TABBY, {
    base: 0xFF9A7458, light: 0xFFEADCC9, dark: 0xFF4E3829, iris: 0xFFC9A23E,
    chonk: 0.85, fluff: 0.9, earSize: 1.1, seed: 29,
  },
)
const ragdoll = new Breed(
  Kind.CAT, 'Ragdoll', Coat.LONG, Ears.CAT, Tail.PLUME, Fur.MITTED, {
    base: 0xFFF3EAE0, light: 0xFFFFFFFF, dark: 0xFF8A7466, iris: 0xFF5AA8F0,
    nose: 0xFFD9909A, chonk: 0.75, fluff: 0.85, seed: 31,
  },
)
const sphynx = new Breed(
  Kind.CAT, 'Sphynx', Coat.BALD, Ears.BIG, Tail.CAT, Fur.SOLID, {
    base: 0xFFEBC6B8, light: 0xFFF4D9CE, dark: 0xFFD6A898, iris: 0xFF8BC56A,
    nose: 0xFFD98A92, innerEar: 0xFFE7A9AF, chonk: 0.35, fluff: 0, earSize: 1.25, wrinkles: true, eyeSize: 1.1, seed: 37,
  },
)
const bengal = new Breed(
  Kind.CAT, 'Bengal', Coat.SHORT, Ears.CAT, Tail.CAT, Fur.SPOTS, {
    base: 0xFFE3B270, light: 0xFFF7E6C9, dark: 0xFF5B3B22, third: 0xFFB5773D, iris: 0xFF9BBF4A,
    chonk: 0.45, fluff: 0.2, seed: 41,
  },
)

const cats = [gingerTabby, tuxedo, calico, blackCat, british, siamese, persian, scottishFold, maineCoon, ragdoll, sphynx, bengal]

// ---------------------------------------------------------------- dogs
const brownEye = 0xFF3A261C
const blackNose = 0xFF2A2226

const shiba = new Breed(
  Kind.DOG, 'Shiba', Coat.FLUFFY, Ears.PRICK, Tail.CURL, Fur.URAJIRO, {
    base: 0xFFE39A55, light: 0xFFFBF1E2, dark: 0xFFC77A3A, iris: brownEye, nose: blackNose,
    innerEar: 0xFFFBF1E2, chonk: 0.6, fluff: 0.5, muzzle: 0.5, brows: true, earSize: 0.9, seed: 43,
  },
)
const corgi = new Breed(
  Kind.DOG, 'Corgi', Coat.FLUFFY, Ears.PRICK, Tail.STUB, Fur.URAJIRO, {
    base: 0xFFE9A05E, light: 0xFFFFFAF2, dark: 0xFFC9803F, iris: brownEye, nose: blackNose,
    innerEar: 0xFFF6D2C2, chonk: 0.75, legs: 0.55, long: 1.25, fluff: 0.45, muzzle: 0.5, earSize: 1.35, seed: 47,
  },
)
const golden = new Breed(
  Kind.DOG, 'Golden retriever', Coat.LONG, Ears.FLOP, Tail.PLUME, Fur.SOLID, {
    base: 0xFFE9B86E, light: 0xFFF6DDB0, dark: 0xFFC99550, iris: 0xFF4A2E1E, nose: 0xFF3A2A26,
    chonk: 0.6, fluff: 0.55, muzzle: 0.65, seed: 53,
  },
)
const pug = new Breed(
  Kind.DOG, 'Pug', Coat.SHORT, Ears.ROSE, Tail.CURL, Fur.MASK, {
    base: 0xFFE8CFA6, light: 0xFFF4E4C6, dark: 0xFF3A3236, iris: brownEye, nose: blackNose,
    chonk: 0.85, muzzle: 0.1, flat: 0.9, wrinkles: true, eyeSize: 1.15, seed: 59,
  },
)
const frenchie = new Breed(
  Kind.DOG, 'French bulldog', Coat.SHORT, Ears.BAT, Tail.STUB, Fur.SOLID, {
    base: 0xFFEADBC6, light: 0xFFF7EEE2, dark: 0xFF8A7464, iris: brownEye, nose: 0xFF3B3236,
    innerEar: 0xFFF1BFBF, chonk: 0.7, muzzle: 0.15, flat: 0.8, earSize: 1.15, wrinkles: true, seed: 61,
  },
)
const husky = new Breed(
  Kind.DOG, 'Husky', Coat.FLUFFY, Ears.PRICK, Tail.CURL, Fur.HUSKY, {
    base: 0xFF5B6270, light: 0xFFF7F8FA, dark: 0xFF3E434E, iris: 0xFF7FC3F2, nose: 0xFF2A2830,
    innerEar: 0xFFF3D9DE, chonk: 0.55, fluff: 0.5, muzzle: 0.6, brows: true, seed: 67,
  },
)
const pomeranian = new Breed(
  Kind.DOG, 'Pomeranian', Coat.LONG, Ears.SMALL, Tail.CURL, Fur.SOLID, {
    base: 0xFFF0A75A, light: 0xFFFCE2C2, dark: 0xFFD88A3E, iris: brownEye, nose: blackNose,
    innerEar: 0xFFF8C7A8, chonk: 0.85, fluff: 1, muzzle: 0.3, head: 1.06, earSize: 0.85, seed: 71,
  },
)
const samoyed = new Breed(
  Kind.DOG, 'Samoyed', Coat.LONG, Ears.PRICK, Tail.CURL, Fur.SOLID, {
    base: 0xFFFBF8F3, light: 0xFFFFFFFF, dark: 0xFFE7DED2, iris: brownEye, nose: blackNose,
    innerEar: 0xFFF3C9CF, chonk: 0.7, fluff: 1, muzzle: 0.5, earSize: 0.85, seed: 73,
  },
)
const dachshund = new Breed(
  Kind.DOG, 'Dachshund', Coat.SHORT, Ears.DROP, Tail.WHIP, Fur.SOLID, {
    base: 0xFFB4643A, light: 0xFFD69369, dark: 0xFF7A3F22, iris: brownEye, nose: blackNose,
    chonk: 0.55, legs: 0.5, long: 1.6, muzzle: 0.8, seed: 79,
  },
)
const beagle = new Breed(
  Kind.DOG, 'Beagle', Coat.SHORT, Ears.DROP, Tail.WHIP, Fur.TRICOLOR, {
    base: 0xFFC98A4B, light: 0xFFFFFBF5, dark: 0xFF2E2A2E, third: 0xFFC98A4B, iris: brownEye, nose: blackNose,
    chonk: 0.6, muzzle: 0.6, seed: 83,
  },
)
const borderCollie = new Breed(
  Kind.DOG, 'Border collie', Coat.FLUFFY, Ears.FLOP, Tail.PLUME, Fur.BLAZE, {
    base: 0xFF2D2A30, light: 0xFFFBF9F6, dark: 0xFF1F1D22, iris: 0xFF6E4A2E, nose: 0xFF1F1D22,
    innerEar: 0xFF4A4048, chonk: 0.45, fluff: 0.45, muzzle: 0.7, earSize: 0.9, seed: 89,
  },
)
const cavalier = new Breed(
  Kind.DOG, 'Cavalier', Coat.LONG, Ears.FLUFFY, Tail.PLUME, Fur.BLAZE, {
    base: 0xFFB8653A, light: 0xFFFFFAF4, dark: 0xFF8E4A28, iris: brownEye, nose: blackNose,
    chonk: 0.55, fluff: 0.6, muzzle: 0.35, eyeSize: 1.15, seed: 97,
  },
)

const dogs = [shiba, corgi, golden, pug, frenchie, husky, pomeranian, samoyed, dachshund, beagle, borderCollie, cavalier]

// ---------------------------------------------------------------- the internet's favourite animals
const capybara = new Breed(
  Kind.CAPYBARA, 'Capybara', Coat.SHORT, Ears.ROUND, Tail.TINY, Fur.SOLID, {
    base: 0xFFA9754C, light: 0xFFC79A72, dark: 0xFF6E4A30, iris: 0xFF2B2024, nose: 0xFF3A2A26,
    innerEar: 0xFF7E563A, chonk: 0.9, legs: 0.45, long: 1.15, fluff: 0.2, eyeSize: 0.8, seed: 101, yuzu: true,
  },
)
const redPanda = new Breed(
  Kind.RED_PANDA, 'Red panda', Coat.FLUFFY, Ears.PANDA, Tail.RINGED, Fur.PANDA_FACE, {
    base: 0xFFC8572C, light: 0xFFFBF4EA, dark: 0xFF7A3524, third: 0xFFE9A86E, iris: 0xFF2B2024,
    nose: 0xFF2A2226, innerEar: 0xFF6E2E1C, chonk: 0.6, fluff: 0.55, seed: 103,
  },
)
const hamster = new Breed(
  Kind.HAMSTER, 'Hamster', Coat.FLUFFY, Ears.ROUND, Tail.TINY, Fur.BICOLOR, {
    base: 0xFFE9B477, light: 0xFFFFF8EE, dark: 0xFFC98E4E, iris: 0xFF1E1A1E, nose: 0xFFF09AA6,
    innerEar: 0xFFF6B9BF, chonk: 1, legs: 0.3, long: 0.8, fluff: 0.5, eyeSize: 0.95, seed: 107,
  },
)
const otter = new Breed(
  Kind.OTTER, 'Otter', Coat.SHORT, Ears.ROUND, Tail.OTTER, Fur.BICOLOR, {
    base: 0xFF8A6246, light: 0xFFE9D7C1, dark: 0xFF5E4030, iris: 0xFF1E1A1E, nose: 0xFF2A2226,
    innerEar: 0xFF6E4E3A, chonk: 0.55, legs: 0.5, long: 1.4, fluff: 0.25, seed: 109,
  },
)
const lopBunny = new Breed(
  Kind.BUNNY, 'Lop bunny', Coat.FLUFFY, Ears.LOP, Tail.COTTON, Fur.BICOLOR, {
    base: 0xFFD9C2A8, light: 0xFFFFFFFF, dark: 0xFFB79C80, iris: 0xFF2B2024, nose: 0xFFF09AA6,
    chonk: 0.85, legs: 0.6, fluff: 0.5, seed: 113,
  },
)

const dwarfHamster = hamster.copy({
  name: 'Dwarf hamster', base: 0xFFB9B6BE, light: 0xFFFFFFFF, dark: 0xFF7E7A86, chonk: 0.9, seed: 127,
})
const whiteLop = lopBunny.copy({
  name: 'Lop bunny', base: 0xFFFBF8F4, light: 0xFFFFFFFF, dark: 0xFFE4DCD2, seed: 131,
})
const seaOtter = otter.copy({
  name: 'Sea otter', base: 0xFF6B4A38, light: 0xFFF1E6D6, dark: 0xFF46302A, chonk: 0.75, seed: 137,
})
const babyCapybara = capybara.copy({
  name: 'Capybara', base: 0xFFB98A5E, dark: 0xFF7A5436, head: 1.1, chonk: 0.75, eyeSize: 0.92, seed: 139, yuzu: false,
})

const critters = [capybara, redPanda, hamster, otter, lopBunny]

/** The breed book: every real animal the packs are made from. */
export const BreedBook = Object.freeze({
  gingerTabby, tuxedo, calico, blackCat, british, siamese, persian, scottishFold, maineCoon, ragdoll, sphynx, bengal,
  cats,
  shiba, corgi, golden, pug, frenchie, husky, pomeranian, samoyed, dachshund, beagle, borderCollie, cavalier,
  dogs,
  capybara, redPanda, hamster, otter, lopBunny,
  dwarfHamster, whiteLop, seaOtter, babyCapybara,
  critters,
})
