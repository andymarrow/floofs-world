// Port of app/thematic/character/Wilds.kt (see tools/PORTING.md). Keep in step with the Kotlin file.
// Data classes take an options object or positional args (see the note at the top of look.js).
// Colors: c(0xFF...) (Long.toInt()) become the plain hex numbers.
//
// `object Wilds` is built on first use, as a Kotlin object is (the JVM initialises it the first time it's
// touched). That also lets packs.js (Packs.member asks Wilds first) and this file import each other.

import { kEnum, kArgs, Species, ArtStyle, Look } from './look.js'
import { Kind, Fur, Gift, BreedBook } from './breeds.js'
import { Spot, Personality, Member } from './packs.js'

/**
 * The creatures you find in boxes. Every one is a real animal from the breed book.
 *  - Common: an ordinary animal. In a battle it does what that animal does (a pounce, a thump...).
 *  - Rare: one gift from nature: rain, frost, flowers, fireflies...
 *  - Epic: a power out of the films: flying, vanishing, going giant, stretching...
 *  - Secret: the grandest powers, and a coat you won't see on anything else.
 *
 * Ids are "wild.<name>" and never change: the server stores them. The server keeps its own copy of
 * each creature's tier, element and battle numbers (supabase/collect.sql); WildsSqlTest checks the two agree.
 */
export const Tier = kEnum('Tier', [
  ['COMMON', { label: 'Common', color: 0xFF9C8F82, rank: 0 }],
  ['RARE', { label: 'Rare', color: 0xFF3F86D6, rank: 1 }],
  ['EPIC', { label: 'Epic', color: 0xFF8A5BD6, rank: 2 }],
  ['SECRET', { label: 'Secret', color: 0xFFD99A1E, rank: 3 }],
])

/**
 * Seven elements. Six go round in a ring, each one beating the next: water puts out embers, warmth melts
 * frost, frost nips flowers, hedges break the wind, wind blows storms away, sparks crackle through water.
 * Star sits outside the ring: never ahead, never behind.
 */
export const Element = kEnum('Element', [
  ['SPLASH', { label: 'Splash', emoji: '💧', color: 0xFF3FA2CF }],
  ['EMBER', { label: 'Ember', emoji: '🔥', color: 0xFFEC8A45 }],
  ['FROST', { label: 'Frost', emoji: '❄️', color: 0xFF79B4EA }],
  ['BLOOM', { label: 'Bloom', emoji: '🌸', color: 0xFF5FB46C }],
  ['BREEZE', { label: 'Breeze', emoji: '🍃', color: 0xFF4FBF9E }],
  ['ZAP', { label: 'Zap', emoji: '⚡', color: 0xFFE3B72E }],
  ['STAR', { label: 'Star', emoji: '⭐', color: 0xFF7477DE }],
])
// companion object { val RING = listOf(SPLASH, EMBER, FROST, BLOOM, BREEZE, ZAP) }
export const RING = [Element.SPLASH, Element.EMBER, Element.FROST, Element.BLOOM, Element.BREEZE, Element.ZAP]
/** The one this beats (Star beats nothing). */
export function beats(e) { return e === Element.STAR ? null : RING[(RING.indexOf(e) + 1) % RING.length] }
/** The one that beats this. */
export function beatenBy(e) { return e === Element.STAR ? null : RING[(RING.indexOf(e) + RING.length - 1) % RING.length] }

/** data class Wild(id, name, tier, breed, spot, personality, bio, element) */
export class Wild {
  constructor(...args) {
    const o = kArgs(args, ['id', 'name', 'tier', 'breed', 'spot', 'personality', 'bio', 'element'])
    this.id = o.id
    this.name = o.name
    this.tier = o.tier
    this.breed = o.breed
    this.spot = o.spot
    this.personality = o.personality
    this.bio = o.bio
    this.element = o.element
  }

  get gift() { return this.breed.gift }
  /** Battle numbers before tier, growth and coat: Pep (how long it lasts), Power ×10 and Pace. */
  get pep() { return Wilds.kindStats(this.breed.kind)[0] }
  get pow10() { return Wilds.kindStats(this.breed.kind)[1] }
  get pace() { return Wilds.kindStats(this.breed.kind)[2] + (this.breed.seed % 5) - 2 }

  copy(overrides = {}) {
    return new Wild({ ...this, ...overrides })
  }
}

/** What you get from a box, and the sure things. The server rolls the boxes; these are its numbers. */
export const Odds = {
  COMMON: 60,
  RARE: 28,
  EPIC: 10,
  SECRET: 2,
  /** an epic or better at least once in this many boxes */
  EPIC_WITHIN: 12,
  /** a secret at least once in this many boxes */
  SECRET_WITHIN: 50,
  /** one in this many comes in a golden coat */
  GOLD_ONE_IN: 40,
  of(t) { switch (t) { case Tier.COMMON: return Odds.COMMON; case Tier.RARE: return Odds.RARE; case Tier.EPIC: return Odds.EPIC; default: return Odds.SECRET } },
}

// ------------------------------------------------------------------ object Wilds (private parts)
function w(name, tier, el, breed, spot, p, bio) {
  return new Wild('wild.' + name.toLowerCase(), name, tier, breed, spot, p, bio, el)
}

function makeAll() {
  return [
    // ---------------------------------------------------------------- common: real animals, real moves
    w('Toffee', Tier.COMMON, Element.EMBER, BreedBook.gingerTabby.copy({
      name: 'Cream tabby', base: 0xFFF0CFA0, light: 0xFFFFF6EA, dark: 0xFFD49A5E, seed: 201
    }), Spot.BATTERY, Personality.SLEEPY, 'Warm, soft, and always somehow on your charger.'),
    w('Smudge', Tier.COMMON, Element.BREEZE, BreedBook.british.copy({
      name: 'Smoke kitten', base: 0xFF8E8C94, light: 0xFFB3B1B8, dark: 0xFF6B6971, iris: 0xFFE7B54A, seed: 202
    }), Spot.CLOCK, Personality.CURIOUS, 'Leaves a little grey cloud of fluff everywhere it sits.'),
    w('Pretzel', Tier.COMMON, Element.ZAP, BreedBook.dachshund.copy({
      name: 'Chocolate dachshund', base: 0xFF6E4330, light: 0xFFB47A55, dark: 0xFF4A2B1E, seed: 203
    }), Spot.APPS, Personality.PLAYFUL, 'Long enough to sit on two apps at once.'),
    w('Inky', Tier.COMMON, Element.STAR, BreedBook.pug.copy({
      name: 'Black pug', base: 0xFF2E2B30, light: 0xFF46424A, dark: 0xFF1E1C20, seed: 204
    }), Spot.NOTIFICATIONS, Personality.GRUMPY, 'Snorts at every notification. Reads them all anyway.'),
    w('Hazel', Tier.COMMON, Element.BLOOM, BreedBook.lopBunny.copy({
      name: 'Chestnut lop', base: 0xFFA0714D, light: 0xFFE8D2BC, dark: 0xFF7A5136, seed: 205
    }), Spot.APPS, Personality.SHY, 'Hides behind your apps, ears first.'),
    w('Domino', Tier.COMMON, Element.ZAP, BreedBook.lopBunny.copy({
      name: 'Dutch lop', fur: Fur.BICOLOR, base: 0xFF2F2B2E, light: 0xFFFAF8F5, dark: 0xFF1F1C1F, seed: 206
    }), Spot.SIGNAL, Personality.ENERGETIC, 'Black and white and hopping all over.'),
    w('Button', Tier.COMMON, Element.FROST, BreedBook.hamster.copy({
      name: 'White hamster', base: 0xFFF6F1EA, light: 0xFFFFFFFF, dark: 0xFFE2D8CC, seed: 207
    }), Spot.BATTERY, Personality.SWEET, 'Stores snacks in its cheeks for later. Later never comes.'),
    w('Otis', Tier.COMMON, Element.SPLASH, BreedBook.otter.copy({ name: 'River otter', seed: 208 }),
      Spot.CAMERA, Personality.CURIOUS, 'Floats on its back and stares at the camera.'),
    w('Acorn', Tier.COMMON, Element.SPLASH, BreedBook.capybara.copy({
      name: 'Young capybara', base: 0xFF9A6B45, light: 0xFFBE916A, seed: 209
    }), Spot.CLOCK, Personality.SLEEPY, 'Nothing bothers it. Not even Mondays.'),
    w('Clem', Tier.COMMON, Element.BREEZE, BreedBook.corgi.copy({
      name: 'Tricolour corgi', fur: Fur.TRICOLOR, base: 0xFFD48A4A, light: 0xFFFFFAF2, dark: 0xFF2E2A2E, third: 0xFFD48A4A, seed: 210
    }), Spot.NOTIFICATIONS, Personality.ENERGETIC, 'Short legs, big plans.'),
    w('Kip', Tier.COMMON, Element.EMBER, BreedBook.shiba.copy({
      name: 'Sesame shiba', base: 0xFFC28A55, light: 0xFFFFF3E2, dark: 0xFF5A4232, seed: 225
    }), Spot.APPS, Personality.PLAYFUL, 'Bounces off every app it lands on.'),
    w('Maple', Tier.COMMON, Element.BLOOM, BreedBook.redPanda.copy({ name: 'Red panda', seed: 226 }),
      Spot.SIGNAL, Personality.CURIOUS, "Stands up on its back legs to look bigger. It isn't."),
    w('Flurry', Tier.COMMON, Element.FROST, BreedBook.whiteLop.copy({ name: 'Snow lop', seed: 227 }),
      Spot.CLOCK, Personality.SHY, 'White as fresh snow and just as quiet.'),
    w('Pebble', Tier.COMMON, Element.STAR, BreedBook.tuxedo.copy({ name: 'Tuxedo cat', seed: 228 }),
      Spot.NOTIFICATIONS, Personality.GRUMPY, "Sits on your notifications like it's guarding them."),

    // ---------------------------------------------------------------- rare: a gift from nature
    w('Glimmer', Tier.RARE, Element.STAR, BreedBook.hamster.copy({
      name: 'Moon hamster', base: 0xFFBDB6C6, light: 0xFFF7F4FA, dark: 0xFF8F87A0, gift: Gift.GLOW, seed: 211
    }), Spot.BATTERY, Personality.SWEET, 'A little moon on its forehead lights up at night.'),
    w('Wisp', Tier.RARE, Element.STAR, BreedBook.pomeranian.copy({
      name: 'Cream pom', base: 0xFFF6E3C4, light: 0xFFFFF8EE, dark: 0xFFE4C9A0, gift: Gift.GLOW, seed: 212
    }), Spot.CLOCK, Personality.SHY, 'Its forehead moon glows softly when the room goes dark.'),
    w('Splash', Tier.RARE, Element.SPLASH, BreedBook.otter.copy({ name: 'Bubble otter', gift: Gift.BUBBLES, seed: 213 }),
      Spot.NOTIFICATIONS, Personality.PLAYFUL, 'Blows bubbles at your notifications until they pop.'),
    w('Posy', Tier.RARE, Element.BLOOM, BreedBook.lopBunny.copy({
      name: 'Flower lop', base: 0xFFF2E6DA, light: 0xFFFFFFFF, dark: 0xFFDCC8B6, gift: Gift.BLOOM, seed: 214
    }), Spot.APPS, Personality.SWEET, 'Flowers come up wherever it hops.'),
    w('Icicle', Tier.RARE, Element.FROST, BreedBook.persian.copy({
      name: 'Frost persian', base: 0xFFF3F7FB, light: 0xFFFFFFFF, dark: 0xFFD3E2EE, iris: 0xFF6FB6E8,
      gift: Gift.FROST, seed: 215
    }), Spot.SIGNAL, Personality.GRUMPY, 'Its breath makes snowflakes. It does not find this magical.'),
    w('Cinder', Tier.RARE, Element.EMBER, BreedBook.redPanda.copy({
      name: 'Ember panda', base: 0xFFD6632E, third: 0xFFF2A85A, gift: Gift.SPARKS, seed: 216
    }), Spot.BATTERY, Personality.ENERGETIC, 'The rings on its tail glow like embers when it runs.'),
    w('Gale', Tier.RARE, Element.BREEZE, BreedBook.shiba.copy({ name: 'Wind shiba', gift: Gift.BREEZE, seed: 217 }),
      Spot.SIGNAL, Personality.PLAYFUL, 'Brings a breeze wherever it goes. Leaves included.'),
    w('Drizzle', Tier.RARE, Element.SPLASH, BreedBook.capybara.copy({
      name: 'Rain capybara', yuzu: false, gift: Gift.RAIN, seed: 218
    }), Spot.CLOCK, Personality.SLEEPY, 'Takes its own little rain cloud everywhere. Loves it.'),
    w('Mochi', Tier.RARE, Element.EMBER, BreedBook.capybara.copy({
      name: 'Hot spring capybara', base: 0xFFB0835A, light: 0xFFD2A97E, yuzu: true, gift: Gift.HEAL, seed: 229
    }), Spot.CLOCK, Personality.SLEEPY, 'Brings its own hot spring. Everyone nearby relaxes.'),
    w('Nutmeg', Tier.RARE, Element.BREEZE, BreedBook.beagle.copy({ name: 'Howling beagle', gift: Gift.ECHO, seed: 230 }),
      Spot.NOTIFICATIONS, Personality.ENERGETIC, 'One big howl and every app looks up.'),
    w('Waffle', Tier.RARE, Element.ZAP, BreedBook.golden.copy({ name: 'Golden retriever', gift: Gift.LIFT, seed: 231 }),
      Spot.APPS, Personality.PLAYFUL, 'Floats a ball of yarn with its mind. Still wants you to throw it.'),
    w('Clover', Tier.RARE, Element.BLOOM, BreedBook.cavalier.copy({ name: 'Lucky cavalier', gift: Gift.CLOVER, seed: 232 }),
      Spot.BATTERY, Personality.SWEET, 'Finds a four-leaf clover everywhere it sits.'),
    w('Flicker', Tier.RARE, Element.EMBER, BreedBook.gingerTabby.copy({
      name: 'Brown tabby', base: 0xFF9C7656, light: 0xFFE9D7C2, dark: 0xFF5C4332, iris: 0xFFD9B341, gift: Gift.FIREFLIES, seed: 233
    }), Spot.CAMERA, Personality.CURIOUS, 'Fireflies follow it home every night.'),
    w('Moss', Tier.RARE, Element.BLOOM, BreedBook.lopBunny.copy({
      name: 'Agouti lop', base: 0xFF8E8172, light: 0xFFE6DDD2, dark: 0xFF5E5348, gift: Gift.QUAKE, seed: 234
    }), Spot.APPS, Personality.ENERGETIC, 'One thump and the whole row of apps hops.'),
    w('Parsnip', Tier.RARE, Element.FROST, BreedBook.siamese.copy({ name: 'Blue-eyed siamese', gift: Gift.CHARM, seed: 235 }),
      Spot.CLOCK, Personality.SWEET, "One look from those blue eyes and you'll do anything."),
    w('Dumpling', Tier.RARE, Element.ZAP, BreedBook.pomeranian.copy({ name: 'Orange pom', gift: Gift.SHIELD, seed: 236 }),
      Spot.SIGNAL, Personality.GRUMPY, 'Puffs up a bubble round itself when anything comes near.'),

    // ---------------------------------------------------------------- epic: powers out of the films
    w('Skye', Tier.EPIC, Element.BREEZE, BreedBook.gingerTabby.copy({
      name: 'Winged cat', fur: Fur.SOLID, base: 0xFFF8F6F3, light: 0xFFFFFFFF, dark: 0xFFE4DDD6,
      iris: 0xFF6FB3E8, gift: Gift.FLY, wing: 0xFFFFFFFF, wingTip: 0xFFC4DFF2, seed: 219
    }), Spot.ROAM, Personality.CURIOUS, 'Flies from app to app. Lands like a feather.'),
    w('Halo', Tier.EPIC, Element.EMBER, BreedBook.golden.copy({
      name: 'Winged pup', chonk: 0.7, head: 1.04, gift: Gift.FLY, wing: 0xFFFFF9EE, wingTip: 0xFFF1DCB0, seed: 220
    }), Spot.NOTIFICATIONS, Personality.SWEET, 'Flies your messages straight to you.'),
    w('Nyx', Tier.EPIC, Element.STAR, BreedBook.blackCat.copy({
      name: 'Starry cat', starry: true, iris: 0xFFF2C744, gift: Gift.BLINK, seed: 221
    }), Spot.CAMERA, Personality.SHY, 'Blinks out in a puff of stars and back again.'),
    w('Squall', Tier.EPIC, Element.ZAP, BreedBook.corgi.copy({
      name: 'Storm corgi', gift: Gift.THUNDER, seed: 222
    }), Spot.SIGNAL, Personality.ENERGETIC, 'Its little cloud rumbles when it gets excited.'),
    w('Velvet', Tier.EPIC, Element.STAR, BreedBook.blackCat.copy({
      name: 'Lilac cat', base: 0xFF9D92AA, light: 0xFFC9C0D2, dark: 0xFF776C85, iris: 0xFFE7C35A, gift: Gift.VANISH, seed: 237
    }), Spot.CAMERA, Personality.SHY, 'Fades away until only its outline is left.'),
    w('Wren', Tier.EPIC, Element.BLOOM, BreedBook.lopBunny.copy({
      name: 'Cream lop', base: 0xFFF3E4CC, light: 0xFFFFFAF0, dark: 0xFFC9AE88, gift: Gift.TELEPORT, seed: 238
    }), Spot.APPS, Personality.PLAYFUL, 'Poof, gone. Poof, back on the other side of your screen.'),
    w('Truffle', Tier.EPIC, Element.EMBER, BreedBook.pug.copy({ name: 'Fawn pug', gift: Gift.GIANT, seed: 239 }),
      Spot.BATTERY, Personality.GRUMPY, 'Gets very big, very fast. Mostly to reach the top shelf.'),
    w('Tumble', Tier.EPIC, Element.BLOOM, BreedBook.dwarfHamster.copy({ gift: Gift.TINY, seed: 240 }),
      Spot.APPS, Personality.SHY, 'Shrinks to the size of a crumb and scurries off.'),
    w('Biscuit', Tier.EPIC, Element.BREEZE, BreedBook.corgi.copy({ name: 'Red corgi', gift: Gift.ZOOM, seed: 241 }),
      Spot.SIGNAL, Personality.ENERGETIC, 'Runs so fast it leaves copies of itself behind.'),
    w('Marble', Tier.EPIC, Element.SPLASH, BreedBook.calico.copy({ name: 'Calico', gift: Gift.COPIES, seed: 242 }),
      Spot.NOTIFICATIONS, Personality.PLAYFUL, 'Two more of it pop out. Nobody knows which one is real.'),
    w('Noodle', Tier.EPIC, Element.ZAP, BreedBook.dachshund.copy({ name: 'Red dachshund', gift: Gift.STRETCH, seed: 243 }),
      Spot.APPS, Personality.CURIOUS, 'Stretches across three apps to reach a snack.'),
    w('Hopscotch', Tier.EPIC, Element.FROST, BreedBook.frenchie.copy({ name: 'Cream frenchie', gift: Gift.FLOAT, seed: 244 }),
      Spot.CLOCK, Personality.PLAYFUL, "Jumps like there's no gravity. Lands like there is."),
    w('Cobble', Tier.EPIC, Element.BLOOM, BreedBook.british.copy({ name: 'British blue', gift: Gift.STONE, seed: 245 }),
      Spot.BATTERY, Personality.SLEEPY, 'Turns to stone when it wants to be left alone. Often.'),

    // ---------------------------------------------------------------- secret: the grandest powers, coats like nothing else
    w('Nimbus', Tier.SECRET, Element.ZAP, BreedBook.samoyed.copy({
      name: 'Thunder samoyed', base: 0xFFDCE0E7, light: 0xFFF6F7FA, dark: 0xFFB4BCC8, iris: 0xFF4E73A8,
      gift: Gift.THUNDER, seed: 223
    }), Spot.SIGNAL, Personality.CURIOUS, 'Calls a storm cloud with one paw. Then wants a treat.'),
    w('Marigold', Tier.SECRET, Element.BLOOM, BreedBook.maineCoon.copy({
      name: 'Sun-winged coon', fur: Fur.SOLID, base: 0xFFE6A852, light: 0xFFFBE8C8, dark: 0xFFBD7C2E,
      iris: 0xFF6E9E58, gift: Gift.FLY, wing: 0xFFFFF6E2, wingTip: 0xFFEFC468, seed: 224
    }), Spot.ROAM, Personality.PLAYFUL, 'Wings like late sunshine. Glides more than it flies.'),
    w('Comet', Tier.SECRET, Element.STAR, BreedBook.husky.copy({
      name: 'Night husky', base: 0xFF2F3656, light: 0xFFF4F2FA, dark: 0xFF1E2340, iris: 0xFFF2D27A,
      starry: true, gift: Gift.STARFALL, seed: 246
    }), Spot.ROAM, Personality.ENERGETIC, 'Lifts a paw and the stars come down to play.'),
    w('Whimsy', Tier.SECRET, Element.STAR, BreedBook.persian.copy({
      name: 'Opal persian', base: 0xFFE9DFF2, light: 0xFFFFFFFF, dark: 0xFFC9B7DD, iris: 0xFF9C7AC8,
      gift: Gift.SHAPESHIFT, seed: 247
    }), Spot.CAMERA, Personality.CURIOUS, 'Turns into a loaf, a teapot or a cloud. Always comes back.'),
    w('Sorrel', Tier.SECRET, Element.FROST, BreedBook.redPanda.copy({
      name: 'Silver panda', base: 0xFFA9B5C5, light: 0xFFFFFFFF, dark: 0xFF56606E, third: 0xFFD3DEEA,
      iris: 0xFF3D4C66, gift: Gift.STILL, seed: 248
    }), Spot.CLOCK, Personality.SLEEPY, 'Stops time for everyone else. Uses it to nap.'),
  ]
}

let all = null
let byId = null
function init() {
  if (all === null) {
    all = makeAll()
    byId = new Map(all.map((it) => [it.id, it]))
  }
}

const cache = new Map()

function build(wd, form, gold) {
  let b = wd.breed
  if (gold) b = b.copy({
    base: 0xFFE7B84C, light: 0xFFFFF0C8, dark: 0xFFC08A2C, third: 0xFFE7B84C,
    wing: b.winged ? 0xFFFFF4D2 : 0, wingTip: b.winged ? 0xFFE7B84C : 0,
  })
  // a little one: bigger head and eyes, softer and rounder; a mighty one: fuller coat
  switch (form) {
    case 0: b = b.copy({ head: b.head * 1.16, eyeSize: b.eyeSize * 1.14, chonk: b.chonk * 0.8, legs: b.legs * 0.9, earSize: b.earSize * 0.92, fluff: Math.min(b.fluff + 0.1, 1) }); break
    case 2: b = b.copy({ fluff: Math.min(b.fluff + 0.12, 1) }); break
    default: break
  }
  const look = new Look({
    species: (() => {
      switch (b.kind) {
        case Kind.CAT: return Species.CAT; case Kind.DOG: return Species.DOG; case Kind.CAPYBARA: return Species.CAPYBARA
        case Kind.RED_PANDA: return Species.RED_PANDA; case Kind.HAMSTER: return Species.HAMSTER; case Kind.OTTER: return Species.OTTER
        case Kind.BUNNY: return Species.BUNNY
      }
    })(),
    body: b.base, accent: b.light, mark: b.dark, style: ArtStyle.STICKER, breed: b,
    outline: 0xFF3B2A26, eye: 0xFF221C26, faceInk: 0xFF221C26,
    form,
    aura: wd.tier === Tier.EPIC ? 1 : wd.tier === Tier.SECRET ? 2 : 0,
    auraColor: wd.element.color,
  })
  return new Member(wd.id, wd.name, look, wd.spot, wd.personality, wd.bio)
}

export const Wilds = {
  get all() { init(); return all },

  wild(id) { init(); return byId.get(id) ?? null },
  isWild(id) { return id.startsWith('wild.') },
  count(t) { init(); return all.filter((it) => it.tier === t).length },

  /** Pep, Power ×10 and Pace for each kind of animal: sturdy capybaras, quick hamsters, cats that hit hard. */
  kindStats(k) {
    switch (k) {
      case Kind.CAT: return [96, 258, 53]
      case Kind.DOG: return [104, 252, 51]
      case Kind.CAPYBARA: return [112, 236, 46]
      case Kind.RED_PANDA: return [98, 255, 52]
      case Kind.HAMSTER: return [92, 250, 56]
      case Kind.OTTER: return [100, 252, 53]
      case Kind.BUNNY: return [95, 252, 55]
    }
  },

  /** Which form and coat this phone's copy has (from the collection); null = not owned here. */
  // var variant: (String) -> Pair<Int, Boolean>?  ->  (id) => [form, gold] or null
  variant: (_id) => null,

  /** The creature as a [Member], grown and coloured like the copy you own. */
  member(id) {
    init()
    const wd = byId.get(id)
    if (wd === undefined) return null
    const [form, gold] = Wilds.variant(id) ?? [0, false]
    const key = `${id}|${form}|${gold}`
    const it = cache.get(key)
    if (it !== undefined) return it
    const m = build(wd, form, gold)
    cache.set(key, m)
    return m
  },

  /** The same creature at any form and coat, for previews (the card, the reveal). */
  preview(id, form, gold) {
    init()
    const wd = byId.get(id)
    if (wd === undefined) return null
    const key = `${id}|${form}|${gold}`
    let m = cache.get(key)
    if (m === undefined) { m = build(wd, form, gold); cache.set(key, m) }
    return m
  },

  forms(t) { return t === Tier.COMMON ? 2 : 3 },
  formName(form) { switch (form) { case 0: return 'Little'; case 2: return 'Mighty'; default: return 'Grown' } },
}
