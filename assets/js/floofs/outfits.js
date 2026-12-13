// Port of app/thematic/character/Outfits.kt (see tools/PORTING.md). Keep in step with the Kotlin file.
// Data classes take an options object or positional args (see the note at the top of look.js).
// seasonOn takes a JS Date (default: now): getMonth() is 0-based like Calendar.MONTH, getDate() = DAY_OF_MONTH.

import { kEnum, kArgs, Hat, Wear, Worn } from './look.js'

/** Dress-up seasons. While one is on, the squad wears its clothes unless you picked something else. */
export const Season = kEnum('Season', [
  ['EVERYDAY', { label: 'Everyday', emoji: '✨', blurb: 'Wear any time', adj: 'fun' }],
  ['CHRISTMAS', { label: 'Christmas', emoji: '🎄', blurb: 'Dec 1 – Jan 6', adj: 'festive' }],
  ['HALLOWEEN', { label: 'Halloween', emoji: '🎃', blurb: 'Oct 1 – Nov 2', adj: 'spooky' }],
  ['VALENTINE', { label: "Valentine's", emoji: '💘', blurb: 'Feb 7 – Feb 15', adj: 'sweet' }],
  // Ethiopian holidays
  ['GENNA', { label: 'Genna', emoji: '🕯️', blurb: 'Jan 7', adj: 'festive' }],
  ['TIMKAT', { label: 'Timkat', emoji: '💧', blurb: 'Jan 18 – Jan 20', adj: 'joyful' }],
  ['ENKUTATASH', { label: 'Enkutatash', emoji: '🌼', blurb: 'Sep 10 – Sep 13', adj: 'fresh' }],
  ['MESKEL', { label: 'Meskel', emoji: '🔥', blurb: 'Sep 26 – Sep 28', adj: 'bright' }],
  /** Clothes from around the world: any time. */
  ['WORLD', { label: 'Around the world', emoji: '🌍', blurb: 'Wear any time', adj: 'cultural' }],
])

/** A set of clothes: an optional hat plus pieces worn on the body. */
export class Outfit {
  constructor(...args) {
    const o = kArgs(args, ['id', 'name', 'emoji', 'season', 'hat', 'hatColor', 'wear'])
    this.id = o.id
    this.name = o.name
    this.emoji = o.emoji
    this.season = o.season
    this.hat = o.hat === undefined ? null : o.hat
    this.hatColor = o.hatColor === undefined ? 0 : o.hatColor
    this.wear = o.wear === undefined ? [] : o.wear
  }

  copy(overrides = {}) {
    return new Outfit({ ...this, ...overrides })
  }
}

// java.util.Calendar month constants (0-based, same as Date.getMonth())
const Calendar = {
  JANUARY: 0, FEBRUARY: 1, MARCH: 2, APRIL: 3, MAY: 4, JUNE: 5,
  JULY: 6, AUGUST: 7, SEPTEMBER: 8, OCTOBER: 9, NOVEMBER: 10, DECEMBER: 11,
}

/** Java String.hashCode(): s[0]*31^(n-1) + ... + s[n-1], 32-bit wrapping, over UTF-16 code units. */
export function hashCode(s) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0
  return h
}

/** Java Math.floorMod(x, y) for ints. */
export function floorMod(x, y) {
  return ((x % y) + y) % y
}

// private const vals of object Outfits
const RED = 0xFFD7263D
const DEEP_RED = 0xFF940004
const PINE = 0xFF0E6B3C
const CREAM = 0xFFF3E9DC
const GOLD = 0xFFFFC93C
const BROWN = 0xFF8A5A3B
const PURPLE = 0xFF6B4FA0
const ORANGE = 0xFFFF8A1F
const NIGHT = 0xFF2A2433
const SKY = 0xFF7FB8FF
const NAVY = 0xFF27315C
const PINK = 0xFFFF7AA8
const WHITE = 0xFFFFFFFF
const COTTON = 0xFFFBF8F1
const T_GREEN = 0xFF3F6E4D
const T_GOLD = 0xFFD1A43F
const T_RED = 0xFFA5372C
const T_PURPLE = 0xFF2C295D
const ADEY = 0xFFFEE503

export const Outfits = {
  /** "none" means: plain, no clothes (even during an event). */
  NONE: 'none',

  all: [
    // Christmas
    new Outfit('santa', 'Santa hat', '🎅', Season.CHRISTMAS, Hat.SANTA, RED),
    new Outfit('reindeer', 'Reindeer', '🦌', Season.CHRISTMAS, Hat.ANTLERS, BROWN, [new Worn(Wear.BELL, RED, GOLD)]),
    new Outfit('elf', 'Little elf', '🧝', Season.CHRISTMAS, Hat.ELF, PINE, [new Worn(Wear.SCARF, RED, CREAM)]),
    new Outfit('sweater', 'Holiday sweater', '🧶', Season.CHRISTMAS, null, 0, [new Worn(Wear.SWEATER, DEEP_RED, CREAM)]),
    new Outfit('snowday', 'Snow day', '❄️', Season.CHRISTMAS, Hat.EARMUFFS, SKY, [new Worn(Wear.SCARF, PINE, CREAM)]),
    // Halloween
    new Outfit('witch', 'Little witch', '🧙', Season.HALLOWEEN, Hat.WITCH, PURPLE, [new Worn(Wear.CLOAK, NIGHT, GOLD)]),
    new Outfit('vampire', 'Vampire', '🧛', Season.HALLOWEEN, null, 0, [new Worn(Wear.VAMPIRE, NIGHT, DEEP_RED), new Worn(Wear.CAPE, NIGHT, DEEP_RED)]),
    new Outfit('pumpkin', 'Pumpkin head', '🎃', Season.HALLOWEEN, Hat.PUMPKIN, ORANGE),
    new Outfit('sheet', 'Bedsheet ghost', '👻', Season.HALLOWEEN, null, 0, [new Worn(Wear.SHEET, 0xFFF8F6FF)]),
    // Valentine's
    new Outfit('cupid', 'Sweetheart', '💘', Season.VALENTINE, Hat.ROSES, PINK, [new Worn(Wear.BOWTIE, PINK)]),
    // any time
    new Outfit('hero', 'Hero cape', '🦸', Season.EVERYDAY, null, 0, [new Worn(Wear.CAPE, RED, GOLD), new Worn(Wear.MASK, NAVY)]),
    new Outfit('royal', 'Royal', '👑', Season.EVERYDAY, Hat.CROWN, GOLD, [new Worn(Wear.CAPE, PURPLE, GOLD), new Worn(Wear.SASH, SKY)]),
    new Outfit('party', 'Party animal', '🥳', Season.EVERYDAY, Hat.PARTY, PINK, [new Worn(Wear.BOWTIE, SKY)]),
    new Outfit('barista', 'Barista', '☕', Season.EVERYDAY, Hat.BEANIE, BROWN, [new Worn(Wear.APRON, 0xFF3E6B5A, CREAM)]),
    new Outfit('knight', 'Brave knight', '🛡️', Season.EVERYDAY, Hat.HELMET, 0xFFC9D1DB, [new Worn(Wear.CLOAK, 0xFF4A6061, 0xFF4A6061), new Worn(Wear.SWORD, 0xFFDDE3EA, GOLD)]),
    new Outfit('kit', 'Football kit', '⚽', Season.EVERYDAY, null, 0, [new Worn(Wear.KIT, 0xFFE63946, WHITE)]),
    new Outfit('hoops', 'Basketball', '🏀', Season.EVERYDAY, Hat.HEADBAND, WHITE, [new Worn(Wear.TANK, 0xFFFF6B35, NAVY)]),
    new Outfit('chef', 'Little chef', '🍳', Season.EVERYDAY, Hat.CHEF, WHITE, [new Worn(Wear.SCARF, RED, RED)]),
    new Outfit('boss', 'Big boss', '💼', Season.EVERYDAY, null, 0, [new Worn(Wear.SUIT, 0xFF33364A, 0xFF14B8A6)]),
    new Outfit('cool', 'Too cool', '😎', Season.EVERYDAY, Hat.BEANIE, NIGHT, [new Worn(Wear.SHADES, 0xFF1E1A1A), new Worn(Wear.CHAIN, GOLD)]),
    new Outfit('astronaut', 'Astronaut', '🚀', Season.EVERYDAY, Hat.SPACE, 0xFFF2F4F8, [new Worn(Wear.EMBLEM_STAR, ORANGE, NAVY)]),
    new Outfit('builder', 'Builder', '👷', Season.EVERYDAY, Hat.HARDHAT, 0xFFFFD23F),
    // around the world: real clothes, worn with love (no flags, no costumes of costumes)
    new Outfit('habesha', 'Habesha kemis', '🌼', Season.WORLD, null, 0, [new Worn(Wear.KEMIS, COTTON, T_GREEN, T_GOLD), new Worn(Wear.NETELA, WHITE, T_GREEN, T_GOLD)]),
    new Outfit('shamma', 'Kuta & shamma', '🌼', Season.WORLD, null, 0, [new Worn(Wear.SHAMMA, WHITE, T_RED, T_GOLD)]),
    new Outfit('gabi', 'Warm gabi', '🧣', Season.WORLD, null, 0, [new Worn(Wear.GABI, 0xFFEADAB7)]),
    new Outfit('adey', 'Adey Abeba', '🌼', Season.WORLD, Hat.FLOWER_CROWN, ADEY, [new Worn(Wear.KEMIS, COTTON, T_PURPLE, T_GOLD)]),
    new Outfit('yukata', 'Yukata', '👘', Season.WORLD, null, 0, [new Worn(Wear.YUKATA, 0xFF3D4E8C, RED, GOLD)]),
    new Outfit('hanbok', 'Hanbok', '🎀', Season.WORLD, null, 0, [new Worn(Wear.HANBOK, 0xFFFFD86B, PINK, RED)]),
    new Outfit('lehenga', 'Lehenga', '✨', Season.WORLD, null, 0, [new Worn(Wear.LEHENGA, 0xFFC81D3A, 0xFFF5A623, GOLD)]),
    new Outfit('agbada', 'Agbada & fila', '🧵', Season.WORLD, Hat.KUFI, 0xFF2F6FB0, [new Worn(Wear.AGBADA, 0xFF2F6FB0, GOLD, WHITE)]),
    new Outfit('gele', 'Gele', '💛', Season.WORLD, Hat.GELE, ORANGE, [new Worn(Wear.SKIRT, ORANGE, GOLD)]),
    new Outfit('kilt', 'Kilt', '🎶', Season.WORLD, null, 0, [new Worn(Wear.KILT, 0xFF2E6B4A, 0xFFC81D3A, 0xFFFFD23F)]),
    new Outfit('fiesta', 'Fiesta', '🌺', Season.WORLD, Hat.FLOWER_CROWN, 0xFFFF5C8A, [new Worn(Wear.FIESTA, 0xFFFF5C8A, 0xFFFFC93C, 0xFF1FB5A6)]),
    // Ethiopian holidays
    new Outfit('genna', 'Genna whites', '🕯️', Season.GENNA, null, 0, [new Worn(Wear.KEMIS, COTTON, T_GOLD, T_RED), new Worn(Wear.NETELA, WHITE, T_GOLD, T_RED)]),
    new Outfit('timkat', 'Timkat best', '💧', Season.TIMKAT, null, 0, [new Worn(Wear.KEMIS, COTTON, 0xFF2F6FB0, T_GOLD), new Worn(Wear.NETELA, WHITE, 0xFF2F6FB0, T_GOLD)]),
    new Outfit('enkutatash', 'New Year flowers', '🌼', Season.ENKUTATASH, Hat.FLOWER_CROWN, ADEY, [new Worn(Wear.KEMIS, COTTON, T_GREEN, T_GOLD)]),
    new Outfit('meskel', 'Meskel', '🔥', Season.MESKEL, Hat.FLOWER_CROWN, ADEY, [new Worn(Wear.SHAMMA, WHITE, T_RED, T_GOLD)]),
  ],

  byId(id) { return Outfits.all.find((it) => it.id === id) ?? null },

  /** The season on a given day (null = no event on). */
  seasonOn(cal = new Date()) {
    const m = cal.getMonth(); const d = cal.getDate()
    if (m === Calendar.DECEMBER || (m === Calendar.JANUARY && d <= 6)) return Season.CHRISTMAS
    else if (m === Calendar.JANUARY && d === 7) return Season.GENNA
    else if (m === Calendar.JANUARY && d >= 18 && d <= 20) return Season.TIMKAT
    else if (m === Calendar.SEPTEMBER && d >= 10 && d <= 13) return Season.ENKUTATASH
    else if (m === Calendar.SEPTEMBER && d >= 26 && d <= 28) return Season.MESKEL
    else if (m === Calendar.OCTOBER || (m === Calendar.NOVEMBER && d <= 2)) return Season.HALLOWEEN
    else if (m === Calendar.FEBRUARY && d >= 7 && d <= 15) return Season.VALENTINE
    else return null
  },

  of(season) { return Outfits.all.filter((it) => it.season === season) },

  /**
   * What a character wears: their own pick if they have one, else (during an event, with seasonal
   * dress-up on) one of the season's outfits, the same one everywhere for the same character.
   * `picks`: Map<String, String> as a JS Map (a plain object keyed by member id also works).
   */
  pick(member, picks, season) {
    const it = picks instanceof Map ? picks.get(member.id) : picks[member.id]
    if (it != null) return it === Outfits.NONE ? null : Outfits.byId(it)
    if (season == null) return null
    const opts = Outfits.of(season)
    if (opts.length === 0) return null
    return opts[floorMod(hashCode(member.id), opts.length)]
  },

  /** A look with the outfit put on. The character's own hat makes way for the outfit's. */
  dress(look, outfit) {
    if (outfit == null) return look
    // costumes that cover the head don't stack on built-in headwear (a knight keeps their helmet)
    const keepsOwn = look.hat === Hat.HELMET || look.hat === Hat.WITCH
    const hat = outfit.hat != null && !keepsOwn ? outfit.hat : look.hat
    const hatColor = outfit.hat != null && !keepsOwn ? outfit.hatColor : look.hatColor
    // one of each piece: the outfit's replaces the character's own
    const mine = look.wear.filter((w) => !outfit.wear.some((it) => it.wear === w.wear))
    return look.copy({ hat, hatColor, wear: mine.concat(outfit.wear) })
  },

  /** Caped characters fly home instead of climbing. */
  hasCape(look) { return look.wears(Wear.CAPE) },
}
