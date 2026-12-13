// Port of app/thematic/character/Look.kt (see tools/PORTING.md). Keep in step with the Kotlin file.
//
// Conventions used here (and by outfits.js / packs.js):
// - Enums: `kEnum(typeName, entries)` builds a frozen object of frozen entries in declaration order.
//   Each entry has `name`, `ordinal` and the Kotlin constructor properties (`label`, `blurb`, ...), plus a
//   non-enumerable `toString()` (= name, like Kotlin). The enum object has non-enumerable `values()` (a fresh
//   array, like Kotlin), `entries` (same, as a getter) and `valueOf(name)` (throws for an unknown name).
// - Data classes: the constructor takes EITHER an options object with Kotlin's parameter names
//   (`new Look({ species: Species.CAT, body: 0xFF.., accent: 0xFF.. })`) OR positional arguments in Kotlin's
//   parameter order (`new Worn(Wear.CAPE, 0xFFE8434F)`). It is positional when there is more than one
//   argument, or the single argument is not a plain object (a primitive, an array, or an enum entry).
//   A missing (undefined) argument gets Kotlin's default. `copy(overrides)` keeps the current values of
//   everything not overridden (Kotlin copy semantics: defaults are NOT recomputed).
// - Colors are the Kotlin hex literals as plain numbers (`0xFF2B2235`, `.toInt()` dropped), so they are
//   unsigned; `Colors.argb` returns a signed 32-bit int (as `|` does in JS and Kotlin). Both work as paint colors.
// - `clamp` / `ktInt` below are private copies of the android.js helpers so this module loads on its own.

// ------------------------------------------------------------------ helpers

const ENUM_ENTRIES = new WeakSet()

/** Builds a Kotlin-like enum. `entries` = [['CAT', { label: 'Cat' }], ...] or ['NONE', 'BOB', ...]. */
export function kEnum(typeName, entries) {
  const list = entries.map((e, ordinal) => {
    const [name, props] = Array.isArray(e) ? e : [e, {}]
    const entry = { name, ordinal, ...props }
    Object.defineProperty(entry, 'toString', { value: () => name, enumerable: false })
    Object.freeze(entry)
    ENUM_ENTRIES.add(entry)
    return entry
  })
  Object.freeze(list)
  const type = {}
  for (const entry of list) type[entry.name] = entry
  Object.defineProperty(type, 'values', { value: () => list.slice(), enumerable: false })
  Object.defineProperty(type, 'entries', { get: () => list.slice(), enumerable: false })
  Object.defineProperty(type, 'valueOf', {
    value: function (name) {
      if (arguments.length === 0) return this // plain JS primitive conversion: behave like Object.prototype.valueOf
      const entry = list.find((it) => it.name === name)
      if (entry === undefined) throw new Error(`No enum constant ${typeName}.${name}`)
      return entry
    },
    enumerable: false,
  })
  Object.defineProperty(type, 'toString', { value: () => typeName, enumerable: false })
  return Object.freeze(type)
}

/** True for an entry made by kEnum. */
export function isKEnumEntry(x) {
  return x !== null && typeof x === 'object' && ENUM_ENTRIES.has(x)
}

/**
 * Data-class constructor arguments: returns an options object. `args` is the constructor's arguments,
 * `params` the Kotlin parameter names in order (used when the call is positional).
 */
export function kArgs(args, params) {
  const first = args[0]
  const positional = args.length > 1 || (args.length === 1 &&
    (first === null || typeof first !== 'object' || Array.isArray(first) || ENUM_ENTRIES.has(first)))
  if (!positional) return first ?? {}
  const o = {}
  for (let i = 0; i < params.length && i < args.length; i++) o[params[i]] = args[i]
  return o
}

/** Kotlin default parameter: `v` unless it was left out (undefined). */
function dflt(v, d) {
  return v === undefined ? d : v
}

// private copies of android.js's clamp (coerceIn) and ktInt (Float.toInt(): truncates, NaN -> 0, saturates)
function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x
}
function ktInt(x) {
  if (x !== x) return 0
  if (x >= 2147483647) return 2147483647
  if (x <= -2147483648) return -2147483648
  return Math.trunc(x)
}

// ------------------------------------------------------------------ Look.kt

export const Species = kEnum('Species', [
  ['CAT', { label: 'Cat' }], ['BUNNY', { label: 'Bunny' }], ['BEAR', { label: 'Bear' }], ['FROG', { label: 'Frog' }],
  ['GHOST', { label: 'Ghost' }], ['BLOB', { label: 'Slime' }],
  ['DINO', { label: 'Dino' }], ['PENGUIN', { label: 'Penguin' }], ['FOX', { label: 'Fox' }], ['AXOLOTL', { label: 'Axolotl' }],
  ['CHICK', { label: 'Chick' }],
  // v0.4: little people (heroes, royals, knights), bubble cars, cottages and café cups
  ['PERSON', { label: 'Tiny human' }], ['CAR', { label: 'Car' }], ['HOUSE', { label: 'House' }], ['CUP', { label: 'Cup' }],
  // v0.5: a snap-together toy: one glossy cube for head and body, noodle legs
  ['BLOCK', { label: 'Block toy' }],
  // v0.7: real animals, drawn by AnimalRenderer from a Breed (cats use CAT, bunnies BUNNY)
  ['DOG', { label: 'Dog' }], ['CAPYBARA', { label: 'Capybara' }], ['RED_PANDA', { label: 'Red panda' }], ['HAMSTER', { label: 'Hamster' }], ['OTTER', { label: 'Otter' }],
])

/** Hair for the little people: a cap over the top of the head, sometimes with more behind. */
export const Hair = kEnum('Hair', ['NONE', 'BOB', 'PIGTAILS', 'SPIKY', 'BUN', 'LONG', 'CURLY'])

/** Clothes and costume pieces. Each is drawn on top of (or behind) any body. */
export const Wear = kEnum('Wear', [
  'CAPE',        // behind, flaring from the shoulders; capes can fly
  'CLOAK',       // longer and heavier than a cape (knights, witches); color2 = star dots or lining
  'MASK',        // band across the eyes, tails at the back
  'EMBLEM_BOLT', 'EMBLEM_STAR', 'EMBLEM_HEART',  // a badge on the chest; color2 = badge, color = glyph
  'SKIRT',       // bell skirt from the waist; color2 = waist bow
  'SASH',        // royal sash, shoulder to hip
  'SCARF',       // wrapped at the neck with a knotted tail; color2 = stripes
  'SWEATER',     // knit pullover with a row of stitched diamonds; color2 = pattern
  'BELL',        // collar with a jingle bell
  'VAMPIRE',     // tall collar; color2 = lining
  'SHEET',       // a bedsheet ghost costume
  'SWORD',       // over the shoulder, behind
  'BOWTIE',
  'APRON',       // café / bakery
  // v0.5: sports
  'KIT',         // football kit: shirt (color) + shorts and collar (color2), a star roundel on the chest
  'TANK',        // basketball tank: vest (color), trim and long shorts (color2)
  'GLOVES',      // big keeper gloves
  // v0.5: everyday people
  'SUIT',        // jacket (color), white shirt, tie (color2)
  'MEDALS',      // dress uniform (color): gold buttons, epaulettes, ribbons
  'SHADES',      // sunglasses
  'GLASSES',     // round specs (color = frames)
  'CHAIN',       // a chunky gold chain
  // v0.5: clothes from around the world. color = cloth, color2 = border/sash, color3 = pattern
  'KEMIS',       // Ethiopian habesha kemis: white dress, tibeb strip down the front and round the hem
  'NETELA',      // Ethiopian netela: light white shawl over head and shoulders, tibeb edge
  'SHAMMA',      // Ethiopian shamma/netela worn over the shoulders, tibeb edge
  'GABI',        // Ethiopian gabi: thick, warm cream wrap
  'YUKATA',      // Japanese summer robe: crossed collar, obi
  'HANBOK',      // Korean: short jacket, long ribbon bow, high full skirt
  'LEHENGA',     // South Asian: full skirt with a gold hem, dupatta across the chest
  'AGBADA',      // West African: wide flowing robe with an embroidered chest panel
  'KILT',        // Scottish: tartan kilt and a sporran
  'FIESTA',      // Mexican: tiered ribbon skirt
])

/** data class Worn(val wear: Wear, val color: Int, val color2: Int = color, val color3: Int = color2) */
export class Worn {
  constructor(...args) {
    const o = kArgs(args, ['wear', 'color', 'color2', 'color3'])
    this.wear = o.wear
    this.color = o.color
    this.color2 = dflt(o.color2, this.color)
    this.color3 = dflt(o.color3, this.color2)
  }

  copy(overrides = {}) {
    return new Worn({ ...this, ...overrides })
  }
}

export const ArtStyle = kEnum('ArtStyle', [
  ['STICKER', { label: 'Sticker', blurb: 'Bold outline, die-cut border' }],
  ['LINE', { label: 'Line art', blurb: 'Soft ink lines, pastel fill' }],
  ['SOFT', { label: 'Soft', blurb: 'No outlines, plush shading' }],
  ['PIXEL', { label: 'Pixel', blurb: 'Crunchy 8-bit pixels' }],
])

export const Marking = kEnum('Marking', ['NONE', 'BELLY', 'PANDA', 'TABBY', 'SOCKS', 'SPOTS', 'MUZZLE', 'TUXEDO'])

export const Hat = kEnum('Hat', [
  'NONE', 'BOW', 'NIGHTCAP', 'CROWN', 'PARTY', 'HEADPHONES', 'LEAF', 'FLOWER', 'GOGGLES', 'BEANIE',
  // v0.4 wardrobe
  'SANTA', 'ELF', 'ANTLERS', 'WITCH', 'PUMPKIN', 'TIARA', 'ROSES', 'HELMET', 'WHIP', 'EARMUFFS',
  // v0.5
  'HEADBAND', 'CHEF', 'CAP', 'HARDHAT', 'SPACE', 'KUFI', 'GELE', 'FLOWER_CROWN',
])

export const Eyes = kEnum('Eyes', ['OPEN', 'SPARKLE', 'HAPPY', 'CLOSED', 'WIDE', 'DIZZY', 'X', 'HEART', 'STAR', 'SAD', 'TIRED', 'WINK', 'ANGRY', 'DOT'])

export const Mouth = kEnum('Mouth', ['SMILE', 'CAT', 'OPEN', 'BIG', 'FLAT', 'FROWN', 'WAVY', 'NOM', 'TONGUE', 'YAWN', 'NONE'])

/** Things a character can hold in its paws. */
export const Prop = kEnum('Prop', [
  'NONE', 'CAMERA', 'LETTER', 'HEART', 'POPCORN', 'PLUG', 'BATTERY', 'BINOCULARS', 'PHONE', 'CONTROLLER', 'BAG',
  'COFFEE', 'BOOK', 'MAGNIFIER', 'PENCIL', 'FISH', 'CARROT', 'COOKIE', 'ONIGIRI', 'STRAWBERRY', 'ICECREAM',
  'YARN', 'SIGN', 'SPARKLE', 'MUSIC', 'MAP', 'CALENDAR', 'WRENCH', 'COIN', 'PAINT', 'ALARM', 'UMBRELLA', 'FLAG',
  // v0.5
  'BALL', 'HOOPBALL', 'MIC', 'BRIEFCASE',
])

/** Static appearance of one character. Colors are ARGB ints. */
export class Look {
  constructor(...args) {
    const o = kArgs(args, [
      'species', 'body', 'accent', 'mark', 'marking', 'style', 'outline', 'eye', 'faceInk', 'cheek',
      'hat', 'hatColor', 'hair', 'hairColor', 'wear', 'breed', 'form', 'aura', 'auraColor',
    ])
    this.species = o.species
    this.body = o.body
    this.accent = o.accent
    this.mark = dflt(o.mark, this.accent)
    this.marking = dflt(o.marking, Marking.NONE)
    this.style = dflt(o.style, ArtStyle.STICKER)
    this.outline = dflt(o.outline, 0xFF2B2235)
    this.eye = dflt(o.eye, 0xFF2B2235)
    this.faceInk = dflt(o.faceInk, this.outline)
    this.cheek = dflt(o.cheek, 0xFFFF8FA3)
    this.hat = dflt(o.hat, Hat.NONE)
    this.hatColor = dflt(o.hatColor, 0xFFFF6B8B)
    this.hair = dflt(o.hair, Hair.NONE)
    this.hairColor = dflt(o.hairColor, 0xFF5B3A29)
    this.wear = dflt(o.wear, [])
    /** A real animal (cat, dog, capybara...) instead of a round chibi body. (Breed from breeds.js, or null) */
    this.breed = dflt(o.breed, null)
    /** How grown up a collected creature is: 0 little, 1 grown (everyone else), 2 mighty. */
    this.form = dflt(o.form, 1)
    /** Rare-looking creatures: 1 a couple of little motes drift round it (epic), 2 twinkling stars too (secret). */
    this.aura = dflt(o.aura, 0)
    this.auraColor = dflt(o.auraColor, 0)
  }

  wears(w) { return this.wear.some((it) => it.wear === w) }
  worn(w) { return this.wear.find((it) => it.wear === w) ?? null }

  copy(overrides = {}) {
    return new Look({ ...this, ...overrides })
  }
}

/**
 * One frame of animation. The engine mutates a Pose every frame and the renderer
 * draws it. Angles are degrees, lengths are in character units (1u = body height).
 */
export class Pose {
  constructor() {
    this.squash = 0          // >0 squash (wide), <0 stretch (tall)
    this.tilt = 0            // body rotation in degrees
    this.pivotY = 0          // rotation pivot, units above feet (positive = up)
    this.lift = 0            // raise the whole body (units)
    this.lookX = 0
    this.lookY = 0
    this.eyes = Eyes.OPEN
    this.mouth = Mouth.SMILE
    this.blink = 0           // 0 open .. 1 closed
    this.armL = 18           // 0 = straight down, 90 = sideways, 180 = straight up
    this.armR = 18
    this.armLenL = 0         // extra stretchy arm length
    this.armLenR = 0
    this.walk = 0            // walk cycle phase (radians)
    this.walkAmt = 0         // 0..1
    this.legsHidden = false
    this.earDroop = 0        // 0..1
    this.earWiggle = 0       // -1..1
    this.tail = 0            // -1..1 sway
    this.blush = 0.7
    this.facing = 1          // 1 right, -1 left
    this.prop = Prop.NONE
    this.propIcon = null     // Bitmap?
    this.propText = null     // String?
    this.propTint = 0
    this.hat = null          // overrides Look.hat when set
    this.alpha = 1
    this.holding = false     // paws together in front (holding prop)
    this.shiver = 0          // small jitter amount
    this.sweat = 0           // 0..1 sweat drop
    this.dirt = 0            // 0..1 grubby smudges (care)
    this.chub = 0            // 0..1 rounder body (care)
    // paws holding on to something: local unit coords (same frame as the body, before tilt/facing)
    this.gripL = false; this.gLX = 0; this.gLY = 0
    this.gripR = false; this.gRX = 0; this.gRY = 0
    this.gripFront = 0       // -1/1: that gripping arm stays in front of the body (the near arm on a climb)
    this.dangle = 0          // 0..1 legs hang loose (hanging, floating, falling)
    this.legSwing = 0        // sideways lag of dangling legs (units)
    this.splay = 0           // 0..1 animals: legs spread out like a little parachute (falling)
    this.headLevel = 0       // 0..1 animals: the head stays level whatever the body does (walking up a wall)
    this.fly = 0             // 0..1 winged animals: in the air, legs tucked, wings out
    this.flap = 0            // wing beat phase (radians)
    this.flapAmt = 0         // 0 glide (wings held out) .. 1 full beats
    this.gift = 0            // 0..1 a creature's gift showing (thunder, blink, frost...)
    this.ghost = 0           // 0..1 see-through: the fill fades, a dotted outline stays (Vanish)
    this.stone = 0           // 0..1 turned to a grey pebble statue (Stone)
    this.shape = 0           // Shapeshift: 0 itself, 1 a bread loaf, 2 a teapot, 3 a cloud
    this.wind = 0            // capes & scarves trail this way (local x, -1..1)
    this.windUp = 0          // 0..1 capes lift (flying, falling)
  }

  reset() {
    this.squash = 0; this.tilt = 0; this.pivotY = 0; this.lift = 0; this.lookX = 0; this.lookY = 0
    this.eyes = Eyes.OPEN; this.mouth = Mouth.SMILE; this.blink = 0
    this.armL = 18; this.armR = 18; this.armLenL = 0; this.armLenR = 0
    this.walk = 0; this.walkAmt = 0; this.legsHidden = false; this.earDroop = 0; this.earWiggle = 0
    this.tail = 0; this.blush = 0.7; this.facing = 1
    this.prop = Prop.NONE; this.propIcon = null; this.propText = null; this.propTint = 0
    this.hat = null; this.alpha = 1; this.holding = false; this.shiver = 0; this.sweat = 0; this.dirt = 0; this.chub = 0
    this.gripL = false; this.gripR = false; this.gripFront = 0; this.dangle = 0; this.legSwing = 0; this.wind = 0; this.windUp = 0
    this.splay = 0; this.headLevel = 0; this.fly = 0; this.flap = 0; this.flapAmt = 0; this.gift = 0; this.ghost = 0; this.stone = 0; this.shape = 0
  }

  copyFrom(o) {
    this.squash = o.squash; this.tilt = o.tilt; this.pivotY = o.pivotY; this.lift = o.lift; this.lookX = o.lookX; this.lookY = o.lookY
    this.eyes = o.eyes; this.mouth = o.mouth; this.blink = o.blink; this.armL = o.armL; this.armR = o.armR
    this.armLenL = o.armLenL; this.armLenR = o.armLenR; this.walk = o.walk; this.walkAmt = o.walkAmt
    this.legsHidden = o.legsHidden; this.earDroop = o.earDroop; this.earWiggle = o.earWiggle; this.tail = o.tail
    this.blush = o.blush; this.facing = o.facing; this.prop = o.prop; this.propIcon = o.propIcon; this.propText = o.propText
    this.propTint = o.propTint; this.hat = o.hat; this.alpha = o.alpha; this.holding = o.holding; this.shiver = o.shiver; this.sweat = o.sweat
    this.dirt = o.dirt; this.chub = o.chub
    this.gripL = o.gripL; this.gLX = o.gLX; this.gLY = o.gLY; this.gripR = o.gripR; this.gRX = o.gRX; this.gRY = o.gRY
    this.gripFront = o.gripFront; this.dangle = o.dangle; this.legSwing = o.legSwing; this.wind = o.wind; this.windUp = o.windUp
    this.splay = o.splay; this.headLevel = o.headLevel; this.fly = o.fly; this.flap = o.flap; this.flapAmt = o.flapAmt; this.gift = o.gift; this.ghost = o.ghost; this.stone = o.stone; this.shape = o.shape
  }
}

export const Colors = {
  a(c) { return (c >>> 24) & 0xFF },
  r(c) { return (c >> 16) & 0xFF },
  g(c) { return (c >> 8) & 0xFF },
  b(c) { return c & 0xFF },
  argb(a, r, g, b) {
    return (clamp(a, 0, 255) << 24) | (clamp(r, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(b, 0, 255)
  },

  mix(c1, c2, t) {
    const u = 1 - t
    return Colors.argb(
      ktInt(Colors.a(c1) * u + Colors.a(c2) * t), ktInt(Colors.r(c1) * u + Colors.r(c2) * t),
      ktInt(Colors.g(c1) * u + Colors.g(c2) * t), ktInt(Colors.b(c1) * u + Colors.b(c2) * t),
    )
  },

  darken(c, t) { return Colors.mix(c, Colors.argb(Colors.a(c), 0x2B, 0x22, 0x35), t) },
  lighten(c, t) { return Colors.mix(c, Colors.argb(Colors.a(c), 255, 255, 255), t) },
  alpha(c, f) { return Colors.argb(ktInt(Colors.a(c) * f), Colors.r(c), Colors.g(c), Colors.b(c)) },
  luminance(c) { return (0.299 * Colors.r(c) + 0.587 * Colors.g(c) + 0.114 * Colors.b(c)) / 255 },
}
