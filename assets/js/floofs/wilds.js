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
 * The creatures you find in boxes. Every one is a real animal from the breed book; the rarer ones
 * have a gift (wings, a thunder cloud, a starry coat...) that still moves like an animal would.
 *
 * Ids are "wild.<name>" and never change: the server stores them.
 */
export const Tier = kEnum('Tier', [
  ['COMMON', { label: 'Common', color: 0xFF9C8F82, rank: 0 }],
  ['RARE', { label: 'Rare', color: 0xFF3F86D6, rank: 1 }],
  ['EPIC', { label: 'Epic', color: 0xFF8A5BD6, rank: 2 }],
  ['SECRET', { label: 'Secret', color: 0xFFD99A1E, rank: 3 }],
])

/** data class Wild(id, name, tier, breed, spot, personality, bio) */
export class Wild {
  constructor(...args) {
    const o = kArgs(args, ['id', 'name', 'tier', 'breed', 'spot', 'personality', 'bio'])
    this.id = o.id
    this.name = o.name
    this.tier = o.tier
    this.breed = o.breed
    this.spot = o.spot
    this.personality = o.personality
    this.bio = o.bio
  }

  copy(overrides = {}) {
    return new Wild({ ...this, ...overrides })
  }
}

// ------------------------------------------------------------------ object Wilds (private parts)
const brownEye = 0xFF3A261C

function w(name, tier, breed, spot, p, bio) {
  return new Wild('wild.' + name.toLowerCase(), name, tier, breed, spot, p, bio)
}

function makeAll() {
  return [
    // ---------------------------------------------------------------- common
    w('Toffee', Tier.COMMON, BreedBook.gingerTabby.copy({
      name: 'Cream tabby', base: 0xFFF0CFA0, light: 0xFFFFF6EA, dark: 0xFFD49A5E, seed: 201,
    }), Spot.BATTERY, Personality.SLEEPY, 'Warm, soft, and always somehow on your charger.'),
    w('Smudge', Tier.COMMON, BreedBook.british.copy({
      name: 'Smoke kitten', base: 0xFF8E8C94, light: 0xFFB3B1B8, dark: 0xFF6B6971, iris: 0xFFE7B54A, seed: 202,
    }), Spot.CLOCK, Personality.CURIOUS, 'Leaves a little grey cloud of fluff everywhere it sits.'),
    w('Pretzel', Tier.COMMON, BreedBook.dachshund.copy({
      name: 'Chocolate dachshund', base: 0xFF6E4330, light: 0xFFB47A55, dark: 0xFF4A2B1E, seed: 203,
    }), Spot.APPS, Personality.PLAYFUL, 'Long enough to sit on two apps at once.'),
    w('Inky', Tier.COMMON, BreedBook.pug.copy({
      name: 'Black pug', base: 0xFF2E2B30, light: 0xFF46424A, dark: 0xFF1E1C20, seed: 204,
    }), Spot.NOTIFICATIONS, Personality.GRUMPY, 'Snorts at every notification. Reads them all anyway.'),
    w('Hazel', Tier.COMMON, BreedBook.lopBunny.copy({
      name: 'Chestnut lop', base: 0xFFA0714D, light: 0xFFE8D2BC, dark: 0xFF7A5136, seed: 205,
    }), Spot.APPS, Personality.SHY, 'Hides behind your apps, ears first.'),
    w('Domino', Tier.COMMON, BreedBook.lopBunny.copy({
      name: 'Dutch lop', fur: Fur.BICOLOR, base: 0xFF2F2B2E, light: 0xFFFAF8F5, dark: 0xFF1F1C1F, seed: 206,
    }), Spot.SIGNAL, Personality.ENERGETIC, 'Black and white and hopping all over.'),
    w('Button', Tier.COMMON, BreedBook.hamster.copy({
      name: 'White hamster', base: 0xFFF6F1EA, light: 0xFFFFFFFF, dark: 0xFFE2D8CC, seed: 207,
    }), Spot.BATTERY, Personality.SWEET, 'Stores snacks in its cheeks for later. Later never comes.'),
    w('Otis', Tier.COMMON, BreedBook.otter.copy({ name: 'River otter', seed: 208 }),
      Spot.CAMERA, Personality.CURIOUS, 'Floats on its back and stares at the camera.'),
    w('Acorn', Tier.COMMON, BreedBook.capybara.copy({
      name: 'Young capybara', base: 0xFF9A6B45, light: 0xFFBE916A, seed: 209,
    }), Spot.CLOCK, Personality.SLEEPY, 'Nothing bothers it. Not even Mondays.'),
    w('Clem', Tier.COMMON, BreedBook.corgi.copy({
      name: 'Tricolour corgi', fur: Fur.TRICOLOR, base: 0xFFD48A4A, light: 0xFFFFFAF2, dark: 0xFF2E2A2E, third: 0xFFD48A4A, seed: 210,
    }), Spot.NOTIFICATIONS, Personality.ENERGETIC, 'Short legs, big plans.'),

    // ---------------------------------------------------------------- rare
    w('Glimmer', Tier.RARE, BreedBook.hamster.copy({
      name: 'Honey hamster', base: 0xFFEFC07E, gift: Gift.GLOW, seed: 211,
    }), Spot.BATTERY, Personality.SWEET, 'Its cheeks light up at night, like a tiny lamp.'),
    w('Wisp', Tier.RARE, BreedBook.pomeranian.copy({
      name: 'Cream pom', base: 0xFFF6E3C4, light: 0xFFFFF8EE, dark: 0xFFE4C9A0, gift: Gift.GLOW, seed: 212,
    }), Spot.CLOCK, Personality.SHY, 'Glows softly when the room goes dark.'),
    w('Splash', Tier.RARE, BreedBook.otter.copy({ name: 'Bubble otter', gift: Gift.BUBBLES, seed: 213 }),
      Spot.NOTIFICATIONS, Personality.PLAYFUL, 'Blows bubbles at your notifications until they pop.'),
    w('Posy', Tier.RARE, BreedBook.lopBunny.copy({
      name: 'Flower lop', base: 0xFFF2E6DA, light: 0xFFFFFFFF, dark: 0xFFDCC8B6, gift: Gift.BLOOM, seed: 214,
    }), Spot.APPS, Personality.SWEET, 'Flowers come up wherever it hops.'),
    w('Icicle', Tier.RARE, BreedBook.persian.copy({
      name: 'Frost persian', base: 0xFFF3F7FB, light: 0xFFFFFFFF, dark: 0xFFD3E2EE, iris: 0xFF6FB6E8,
      gift: Gift.FROST, seed: 215,
    }), Spot.SIGNAL, Personality.GRUMPY, 'Its breath makes snowflakes. It does not find this magical.'),
    w('Cinder', Tier.RARE, BreedBook.redPanda.copy({
      name: 'Ember panda', base: 0xFFD6632E, third: 0xFFF2A85A, gift: Gift.SPARKS, seed: 216,
    }), Spot.BATTERY, Personality.ENERGETIC, 'The rings on its tail glow like embers when it runs.'),
    w('Gale', Tier.RARE, BreedBook.shiba.copy({ name: 'Wind shiba', gift: Gift.BREEZE, seed: 217 }),
      Spot.SIGNAL, Personality.PLAYFUL, 'Brings a breeze wherever it goes. Leaves included.'),
    w('Drizzle', Tier.RARE, BreedBook.capybara.copy({
      name: 'Rain capybara', yuzu: false, gift: Gift.RAIN, seed: 218,
    }), Spot.CLOCK, Personality.SLEEPY, 'Takes its own little rain cloud everywhere. Loves it.'),

    // ---------------------------------------------------------------- epic
    w('Skye', Tier.EPIC, BreedBook.gingerTabby.copy({
      name: 'Winged cat', fur: Fur.SOLID, base: 0xFFF8F6F3, light: 0xFFFFFFFF, dark: 0xFFE4DDD6,
      iris: 0xFF6FB3E8, gift: Gift.FLY, wing: 0xFFFFFFFF, wingTip: 0xFFC4DFF2, seed: 219,
    }), Spot.ROAM, Personality.CURIOUS, 'Flies from app to app. Lands like a feather.'),
    w('Halo', Tier.EPIC, BreedBook.golden.copy({
      name: 'Winged pup', chonk: 0.7, head: 1.04, gift: Gift.FLY, wing: 0xFFFFF9EE, wingTip: 0xFFF1DCB0, seed: 220,
    }), Spot.NOTIFICATIONS, Personality.SWEET, 'Flies your messages straight to you.'),
    w('Nyx', Tier.EPIC, BreedBook.blackCat.copy({
      name: 'Starry cat', starry: true, iris: 0xFFF2C744, gift: Gift.BLINK, seed: 221,
    }), Spot.CAMERA, Personality.SHY, 'Blinks out in a puff of stars and back again.'),
    w('Squall', Tier.EPIC, BreedBook.corgi.copy({
      name: 'Storm corgi', gift: Gift.THUNDER, seed: 222,
    }), Spot.SIGNAL, Personality.ENERGETIC, 'Its little cloud rumbles when it gets excited.'),

    // ---------------------------------------------------------------- secret
    w('Nimbus', Tier.SECRET, BreedBook.samoyed.copy({
      name: 'Thunder samoyed', base: 0xFFDCE0E7, light: 0xFFF6F7FA, dark: 0xFFB4BCC8, iris: 0xFF4E73A8,
      gift: Gift.THUNDER, seed: 223,
    }), Spot.SIGNAL, Personality.CURIOUS, 'Calls a storm cloud with one paw. Then wants a treat.'),
    w('Marigold', Tier.SECRET, BreedBook.maineCoon.copy({
      name: 'Sun-winged coon', fur: Fur.SOLID, base: 0xFFE6A852, light: 0xFFFBE8C8, dark: 0xFFBD7C2E,
      iris: 0xFF6E9E58, gift: Gift.FLY, wing: 0xFFFFF6E2, wingTip: 0xFFEFC468, seed: 224,
    }), Spot.ROAM, Personality.PLAYFUL, 'Wings like late sunshine. Glides more than it flies.'),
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
  })
  return new Member(wd.id, wd.name, look, wd.spot, wd.personality, wd.bio)
}

export const Wilds = {
  get all() { init(); return all },

  wild(id) { init(); return byId.get(id) ?? null },
  isWild(id) { return id.startsWith('wild.') },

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
