// Port of the pose part of app/src/main/java/app/thematic/engine/Engine.kt:
//   dp (Engine.kt:111), bodyH (:196), bodyR (:836), buildPose (:2576), hangPose (:2935), loc (:2947),
//   pinPaws (:2950), drawSize (:3023), drawY (:3024).
// Translated mechanically: same names, same order. See tools/PORTING.md.
//
// ============================================================================================
// ENGINE CONTRACT
// PoseBuilder is constructed with `engine`, an object the website provides. These are the only
// things read from it (Kotlin type, and what it is in Engine.kt):
//
// Fields (read every frame; plain properties or getters are both fine):
//   engine.time        Float    Engine.kt:71  `val time get() = (clock % ANIM_WRAP).toFloat()`: the animation
//                               clock in seconds, wrapped every hour (ANIM_WRAP = 3600.0, :3155). buildPose
//                               uses `time + p.index * 1.7` for most wobbles, and raw `time` for Act.CHASE.
//   engine.headphones  Boolean  Engine.kt:86  headphones plugged in (PhoneEvent.Headphones) -> everyone wears Hat.HEADPHONES.
//   engine.night       Boolean  Engine.kt:87  it's night (PhoneEvent.Night) -> Hat.NIGHTCAP while Act.SLEEP.
//   engine.airplane    Boolean  Engine.kt:88  airplane mode on (PhoneEvent.Airplane) -> Hat.GOGGLES on the Spot.SIGNAL pet.
//   engine.charging    Boolean  Engine.kt:83  phone is charging (PhoneEvent.Battery / PowerConnected).
//   engine.battery     Int      Engine.kt:82  battery level 0..100 (default 76). charging && battery >= 100 ->
//                               Hat.CROWN on the Spot.BATTERY pet.
//   engine.world       World    Engine.kt:37  the screen model (World.kt:33). Read here:
//     engine.world.dp      Float    World.kt:36  px per dp (default 3). Engine's private `dp` getter (:111) = world.dp.
//                                   Used by Act.SWAT (4 dp dead zone), hero-flight lean (500 dp/s),
//                                   cape wind (700 dp/s) and drawY (5 dp rise while ENTERing).
//     engine.world.cutout  RectF?   World.kt:39  the front-camera cut-out rect in screen px, or null. Only
//                                   `.centerX()` is called (Act.SWAT faces it).
//   engine.renderer    CharacterRenderer  Engine.kt:54  the character renderer (ported separately). Called:
//     engine.renderer.bodyHeight(species: Species): Float   CharacterRenderer.kt:138  body height in character
//                                   units (`geo(species).h`). Used via bodyH/bodyR for tumble/hang pivots.
//     engine.renderer.hangLength(look: Look): Float          CharacterRenderer.kt:116  grip height above the feet
//                                   when hanging, in units (`geo(look.species).h + 0.2`). Used by hangPose.
//     engine.renderer.toLocal(pose: Pose, x: Float, y: Float, size: Float, px: Float, py: Float, out: FloatArray): Unit
//                                   CharacterRenderer.kt:125  screen point (px, py) -> the body's own unit coords
//                                   (inverse of the draw transform for a pet at x, y drawn at size); writes
//                                   out[0], out[1]. Used by pinPaws.
//
// Engine functions (non-renderer) called: none. buildPose touches no physics, fx or drawing.
// Randomness: none (buildPose is deterministic given the pet and the fields above).
// ============================================================================================

import { clamp } from './android.js'
import { Eyes, Mouth, Hat, Prop } from './look.js'
import { Spot } from './packs.js'
import { Mode, Perch, Act, Surf } from './pet.js'

// java.lang.Math.toDegrees
const toDegrees = (angrad) => angrad * (180 / Math.PI)

export class PoseBuilder {
  constructor(engine) {
    this.engine = engine
  }

  get dp() { return this.engine.world.dp }

  bodyH(p, size = p.size) { return this.engine.renderer.bodyHeight(p.look.species) * size }

  bodyR(p) { return this.bodyH(p) * 0.5 }

  // ------------------------------------------------------------------
  // Pose
  // ------------------------------------------------------------------

  buildPose(p) {
    const time = this.engine.time
    const dp = this.dp
    const po = p.pose
    po.reset()
    const t = time + p.index * 1.7
    po.facing = p.facing
    po.blink = p.blink
    po.lookX = p.lookX * p.facing
    po.lookY = p.lookY
    po.squash = p.squash + Math.sin(t * 2.3) * 0.025
    po.tail = Math.sin(t * 2.1) * 0.7
    po.earWiggle = (Math.sin(t * 0.9) > 0.93) ? Math.sin(t * 40) : 0
    po.blush = 0.45 + 0.5 * (p.joy / 100)
    if (this.engine.headphones) po.hat = Hat.HEADPHONES
    if (this.engine.night && (p.act === Act.SLEEP)) po.hat = Hat.NIGHTCAP
    if (this.engine.airplane && p.spot === Spot.SIGNAL) po.hat = Hat.GOGGLES
    if (this.engine.charging && p.spot === Spot.BATTERY && this.engine.battery >= 100) po.hat = Hat.CROWN
    let holdable
    const center = this.bodyR(p) / p.size     // pivot for tumbling and righting

    switch (p.mode) {
      case Mode.PERCH: case Mode.ENTER:
        switch (p.stance) {
          case Perch.HANG: {
            // a dead hang: both paws on the hold, long arms, body heavy and pear-shaped underneath,
            // legs loose and trailing the swing a beat behind
            this.hangPose(p, po, t)
            holdable = false
            break
          }
          case Perch.NAP: {
            po.legsHidden = true
            po.squash += 0.1
            po.armL = 70; po.armR = 70
            po.mouth = Mouth.SMILE
            po.tilt = -toDegrees(p.swing) * 0.5
            holdable = true
            break
          }
          case Perch.SIT: case Perch.ORBIT: {
            po.walk = t * 2; po.walkAmt = (p.homeSurf === Surf.ICON && !p.travel) ? 0.25 : 0
            po.tilt = -toDegrees(p.swing)
            holdable = true
            break
          }
          case Perch.CLING: {
            po.tilt = (p.clingSide === 1) ? -90 : 90
            po.facing = 1
            po.lookY = -1 * p.clingSide * 0.2
            po.armL = 40; po.armR = 40
            holdable = true
            break
          }
        }
        break
      case Mode.WALK: {
        po.walk = p.walkPhase; po.walkAmt = 1
        po.lift = Math.abs(Math.sin(p.walkPhase)) * 0.04
        po.armL = 22 + Math.sin(p.walkPhase) * 18; po.armR = 22 - Math.sin(p.walkPhase) * 18
        po.lookX = p.facing * 0.8
        holdable = true
        break
      }
      case Mode.JUMP: {
        const pre = p.modeT < p.jPre
        if (pre) {
          // wind-up: crouch low, arms back, eyes on where we're going
          const k = clamp(p.modeT / Math.max(p.jPre, 0.01), 0, 1)
          po.squash += 0.32 * k
          po.armL = -25; po.armR = -25
          po.lookX = p.facing * 0.7; po.lookY = (p.jy1 < p.jy0) ? -0.8 : 0.4
          po.eyes = Eyes.OPEN; po.mouth = Mouth.FLAT
        } else {
          const tt = clamp((p.modeT - p.jPre) / p.jDur, 0, 1)
          if (p.leapGrab) {
            // reaching for the bar the whole way up
            po.armL = 172; po.armR = 168; po.armLenL = 0.2 + 0.3 * tt; po.armLenR = 0.2 + 0.3 * tt
            po.squash = p.squash - 0.2
            po.dangle = 0.6
            po.eyes = Eyes.WIDE; po.mouth = Mouth.OPEN; po.lookY = -1
          } else {
            // up: stretched and reaching; over the top: tucked; down: legs ready
            po.armL = 150 - 60 * tt; po.armR = 150 - 60 * tt
            po.squash = p.squash - 0.15 * Math.sin(tt * Math.PI)
            po.eyes = Eyes.HAPPY; po.mouth = Mouth.BIG
            po.lookY = (tt > 0.5) ? 0.8 : -0.4
          }
          po.tilt = p.spin * p.facing
          po.pivotY = center
        }
        holdable = false
        break
      }
      case Mode.FALL: {
        // tumbling: arms and legs flailing, spinning with the roll
        po.armL = 120 + Math.sin(t * 18) * 40; po.armR = 120 + Math.cos(t * 18) * 40
        po.walk = t * 16; po.walkAmt = 0.8; po.dangle = 0.5
        po.eyes = (p.bounces > 2) ? Eyes.DIZZY : Eyes.WIDE; po.mouth = Mouth.OPEN
        po.tilt = toDegrees(p.ang)
        po.pivotY = center
        holdable = false
        break
      }
      case Mode.DRAG: {
        po.armL = 15 + Math.sin(t * 9) * 15; po.armR = 15 + Math.cos(t * 9) * 15
        po.walk = t * 14; po.walkAmt = 0.9; po.dangle = 0.7
        po.legSwing = clamp(-p.swingV * 0.03, -0.1, 0.1)
        po.tilt = -toDegrees(p.swing)
        po.pivotY = this.bodyH(p) / p.size * 1.0
        po.eyes = (p.joy > 50) ? Eyes.HAPPY : Eyes.WIDE
        po.mouth = (p.joy > 50) ? Mouth.BIG : Mouth.OPEN
        if (p.pull) { po.squash = p.squash - 0.12; po.eyes = Eyes.WIDE; po.mouth = Mouth.WAVY }
        holdable = false
        break
      }
      case Mode.CLIMB: {
        // upright against the edge, leaning in, looking up; feet scrabble for grip
        // lean into the edge; stretch long on the reach, bunch up at the top of each pull
        const u = p.climbU
        po.tilt = p.climbSide * (8 + 7 * Math.sin(u * Math.PI))
        po.pivotY = center
        po.facing = p.climbSide
        po.squash += (u < 0.4) ? -0.1 * Math.sin(u / 0.4 * Math.PI) : 0.07 * Math.sin((u - 0.4) / 0.6 * Math.PI)
        po.walk = p.walkPhase * Math.PI; po.walkAmt = (p.climbRest > 0) ? 0 : 0.9
        po.dangle = (p.climbRest > 0) ? 1 : 0.45
        // feet push against the wall, in turn
        po.legSwing = (p.climbRest > 0) ? 0.04 : 0.1 + 0.05 * Math.sin(p.walkPhase * Math.PI)
        po.lookY = -1; po.lookX = 0.6
        po.eyes = Eyes.OPEN; po.mouth = Mouth.FLAT
        po.squash -= 0.06
        holdable = false
        break
      }
      case Mode.SHIMMY: {
        this.hangPose(p, po, t)
        po.walk = p.walkPhase; po.walkAmt = 0.7
        po.lookX = 1; po.lookY = -0.2
        po.eyes = Eyes.OPEN; po.mouth = Mouth.CAT
        holdable = false
        break
      }
      case Mode.MANTLE: {
        const tt = clamp(p.modeT / 0.7, 0, 1)
        const up = p.mantleDir > 0
        // effort: stretched while pulling, a squash as it plops into the seat
        po.squash = p.squash + (up ? ((tt < 0.7) ? -0.12 : 0.15 * Math.sin((tt - 0.7) / 0.3 * Math.PI)) : -0.08)
        po.dangle = up ? (1 - tt) : tt
        po.walk = t * 10; po.walkAmt = up ? 0.8 * (1 - tt) : 0.3
        po.eyes = (up && tt < 0.7) ? Eyes.CLOSED : Eyes.OPEN
        po.mouth = (up && tt < 0.7) ? Mouth.FLAT : Mouth.CAT
        po.lookY = -0.6
        holdable = false
        break
      }
      case Mode.FLOAT: {
        if (p.flyCape) {
          // hero flight: laid out along the way we're going, one fist forward
          const sp = Math.hypot(p.vx, p.vy)
          const lean = clamp(sp / (500 * dp), 0, 1) * 62
          po.tilt = p.facing * lean
          po.pivotY = center
          po.armR = 172; po.armLenR = 0.12; po.armL = 25
          po.dangle = 0.8; po.legSwing = -p.facing * 0.05
          po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG
          po.lookX = 1
        } else {
          // one paw up on the balloon string, the rest just dangling along for the ride
          const inflating = p.balloon < 1
          po.armR = inflating ? 40 : 172; po.armLenR = inflating ? 0.05 : 0.16
          po.armL = 25 + Math.sin(t * 2) * 12
          po.dangle = inflating ? 0 : 1
          po.legSwing = Math.sin(t * 1.7) * 0.05
          po.tilt = -toDegrees(p.swing)
          po.pivotY = this.bodyH(p) / p.size
          po.eyes = inflating ? Eyes.CLOSED : Eyes.HAPPY
          po.mouth = inflating ? Mouth.OPEN : Mouth.CAT
          po.lookY = -0.6
          if (inflating) po.blush = 1
        }
        holdable = false
        break
      }
      case Mode.HIDDEN: { holdable = false; break }
    }
    // getting back up after a tumble: roll back onto the feet with a wobble
    if (p.getUp > 0 && p.mode === Mode.PERCH) {
      const g = p.getUp
      po.tilt = toDegrees(p.getUpFrom) * g * g + Math.sin((1 - g) * 15) * 7 * g
      po.pivotY = center
      po.squash += 0.12 * Math.sin(g * Math.PI)
      po.eyes = (p.act === Act.DIZZY) ? Eyes.DIZZY : Eyes.CLOSED
      po.mouth = Mouth.WAVY
    }

    // ------ act layer ------
    const at = p.actT
    switch (p.act) {
      case Act.IDLE: break
      case Act.SLEEP: {
        po.eyes = Eyes.CLOSED; po.mouth = (Math.sin(t * 1.5) > 0.6) ? Mouth.OPEN : Mouth.SMILE
        po.squash += Math.sin(t * 1.6) * 0.04; po.earDroop = 0.45; po.blush = 0.5
        if (p.stance !== Perch.HANG) po.walkAmt = 0
        break
      }
      case Act.EAT: { po.eyes = Eyes.HAPPY; po.mouth = Mouth.NOM; po.blush = 1; break }
      case Act.DANCE: {
        const beat = t * 2 * Math.PI * 2
        po.squash += Math.sin(beat) * 0.08
        if (p.stance !== Perch.HANG) { po.tilt += Math.sin(beat / 2) * 9; po.armL = 90 + Math.sin(beat) * 70; po.armR = 90 - Math.sin(beat) * 70 }
        else po.walkAmt = 1
        po.eyes = Eyes.HAPPY; po.mouth = Mouth.CAT
        break
      }
      case Act.WAVE: {
        if (p.stance !== Perch.HANG && p.mode === Mode.PERCH) po.armR = 150 + Math.sin(at * 14) * 22
        else { po.armR = 120 + Math.sin(at * 14) * 30; po.armLenR = 0.15 }
        po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG
        break
      }
      case Act.CELEBRATE: {
        if (p.stance !== Perch.HANG) { po.armL = 165; po.armR = 165; po.lift = Math.abs(Math.sin(at * 9)) * 0.15 }
        po.eyes = Eyes.STAR; po.mouth = Mouth.BIG
        break
      }
      case Act.TIRED: {
        po.eyes = Eyes.TIRED; po.mouth = Mouth.FROWN; po.sweat = 1; po.earDroop = 0.8
        if (p.stance === Perch.HANG) { po.armR = 20; po.armLenR = 0; po.walkAmt = 0.08 }
        break
      }
      case Act.EXHAUSTED: {
        po.eyes = (Math.sin(t * 0.8) > 0) ? Eyes.X : Eyes.TIRED; po.mouth = Mouth.WAVY; po.sweat = 1; po.earDroop = 1
        if (p.stance === Perch.HANG) { po.armR = 10; po.armLenR = 0; po.walkAmt = 0; po.armLenL = 0.6 }
        else po.squash += 0.12
        break
      }
      case Act.ALERT: case Act.SURPRISED: { po.eyes = Eyes.WIDE; po.mouth = Mouth.OPEN; if (p.stance !== Perch.HANG && p.mode === Mode.PERCH) { po.armL = 120; po.armR = 120 } break }
      case Act.LOVE: { po.eyes = Eyes.HEART; po.mouth = Mouth.CAT; po.blush = 1; break }
      case Act.DIZZY: { po.eyes = Eyes.DIZZY; po.mouth = Mouth.WAVY; po.tilt += Math.sin(t * 6) * 10; break }
      case Act.BORED: { po.eyes = Eyes.TIRED; po.mouth = Mouth.FLAT; po.lookX = -p.facing * 0.8; po.earDroop = 0.5; break }
      case Act.HUNGRY: { po.eyes = Eyes.SAD; po.mouth = Mouth.FROWN; po.shiver = (Math.sin(t * 3) > 0.85) ? 1 : 0; break }
      case Act.TYPE: { po.lookY = 1; po.lookX = Math.sin(t * 3) * 0.6; po.eyes = Eyes.OPEN; po.mouth = Mouth.CAT; break }
      case Act.CHARGE: {
        po.eyes = (at % 4 < 2.5) ? Eyes.SPARKLE : Eyes.HAPPY; po.mouth = Mouth.BIG
        po.shiver = 0.3
        break
      }
      case Act.SEARCH: { po.eyes = Eyes.OPEN; po.lookX = Math.sin(at * 1.5); po.lookY = -0.5; po.mouth = Mouth.WAVY; break }
      case Act.SHIVER: { po.shiver = 1; po.eyes = Eyes.SAD; po.mouth = Mouth.WAVY; break }
      case Act.POSE: { po.eyes = Eyes.WINK; po.mouth = Mouth.TONGUE; if (p.stance !== Perch.HANG) po.armR = 160; break }
      case Act.THINK: { po.eyes = Eyes.OPEN; po.lookY = -1; po.lookX = 0.6; po.mouth = Mouth.FLAT; break }
      case Act.STRETCH: {
        const s = Math.sin(Math.min(at / 2, 1) * Math.PI)
        if (p.stance !== Perch.HANG) { po.armL = 175; po.armR = 175; po.armLenL = 0.1 * s; po.armLenR = 0.1 * s }
        po.squash -= 0.25 * s; po.eyes = Eyes.CLOSED; po.mouth = Mouth.YAWN
        break
      }
      case Act.YAWN: { po.eyes = Eyes.CLOSED; po.mouth = Mouth.YAWN; po.squash -= 0.06; break }
      case Act.PLAY: { po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG; po.lookY = 0.5; break }
      case Act.GIGGLE: { po.eyes = Eyes.HAPPY; po.mouth = Mouth.BIG; po.blush = 1; po.tilt += Math.sin(at * 22) * 4; break }
      case Act.SIGN: { po.eyes = Eyes.SPARKLE; po.mouth = Mouth.CAT; break }
      case Act.DELIVER: { po.eyes = (at < 0.6) ? Eyes.WIDE : Eyes.SPARKLE; po.mouth = Mouth.OPEN; break }
      case Act.SAD: { po.eyes = Eyes.SAD; po.mouth = Mouth.FROWN; break }
      case Act.STUCK: {
        // reaching back towards home, wobbling, teary
        po.eyes = Eyes.SAD; po.mouth = Mouth.WAVY; po.sweat = 0.8
        po.armL = 150 + Math.sin(at * 7) * 18; po.armR = 150 - Math.sin(at * 7) * 18
        po.tilt += Math.sin(at * 3) * 5
        break
      }
      case Act.SPIN: { po.eyes = Eyes.STAR; po.mouth = Mouth.BIG; break }
      case Act.BATH: {
        // eyes squeezed shut, wiggling under the suds
        po.eyes = (Math.sin(at * 3) > 0.3) ? Eyes.CLOSED : Eyes.HAPPY; po.mouth = Mouth.CAT; po.blush = 1
        po.tilt += Math.sin(at * 9) * 5; po.squash += Math.sin(at * 12) * 0.03; po.earDroop = 0.3
        break
      }
      case Act.WORKOUT: {
        // determined, sweaty, fists up
        po.eyes = Eyes.ANGRY; po.mouth = (p.mode === Mode.JUMP) ? Mouth.OPEN : Mouth.FLAT; po.sweat = 0.8
        if (p.stance !== Perch.HANG) { po.armL = 140 + Math.sin(at * 10) * 25; po.armR = 140 - Math.sin(at * 10) * 25 }
        break
      }
      case Act.STUFFED: {
        // can't eat another bite: puffed cheeks, paws on the belly
        po.eyes = Eyes.TIRED; po.mouth = Mouth.WAVY; po.squash += 0.08 + Math.sin(at * 2) * 0.02; po.blush = 1
        if (p.stance !== Perch.HANG) { po.armL = -40; po.armR = -40; po.armLenL = 0.05; po.armLenR = 0.05 }
        break
      }
      case Act.SWAT: {
        const swat = Math.sin(at * 8)
        // world.cutout?.let { ... } ?: p.facing
        const toward = ((it) => {
          if (it == null) return p.facing
          const d = it.centerX() - p.x
          return (Math.abs(d) < 4 * dp) ? p.facing : Math.sign(d)
        })(this.engine.world.cutout)
        po.facing = toward
        if (p.stance === Perch.HANG) { po.armR = 168 + swat * 12; po.armLenR = 0.3 + 0.12 * swat }
        else po.armR = 110 + swat * 50
        po.eyes = Eyes.SPARKLE; po.mouth = Mouth.CAT; po.lookX = 1; po.lookY = -1
        break
      }
      case Act.PEEK: {
        po.eyes = Eyes.SPARKLE; po.mouth = Mouth.CAT
        if (p.stance === Perch.CLING) po.lift = (Math.sin(at * 2) * 0.5 + 0.5) * 0.18
        else po.tilt += Math.sin(at * 2.5) * 8
        break
      }
      case Act.READ: { po.lookY = 0.8; po.eyes = (Math.sin(at * 2) > 0.97) ? Eyes.CLOSED : Eyes.OPEN; po.mouth = Mouth.SMILE; break }
      case Act.SIP: { po.eyes = ((at % 3) < 1) ? Eyes.CLOSED : Eyes.OPEN; po.mouth = Mouth.SMILE; po.blush = 0.9; break }
      // ---- together with a friend ----
      case Act.KICK: {
        // wind up, then the front foot swings through and the body leans back
        const u = clamp(at / 0.45, 0, 1)
        const swing = (u < 0.35) ? -u / 0.35 : -1 + (u - 0.35) / 0.65 * 2.4
        po.walk = Math.min(swing, 1.2) * 1.3; po.walkAmt = 1.4
        po.tilt -= 10 * Math.sin(u * Math.PI)
        po.armL = 70; po.armR = 40 + 50 * Math.sin(u * Math.PI)
        po.eyes = (u < 0.5) ? Eyes.ANGRY : Eyes.SPARKLE; po.mouth = Mouth.OPEN; po.lookY = 0.6
        break
      }
      case Act.STIR: {
        // big spoon, little circles, very serious chef face
        po.armR = 62 + Math.sin(at * 5) * 16; po.armLenR = 0.12 + Math.cos(at * 5) * 0.04
        po.armL = 30; po.lookY = 0.8; po.lookX = 0.6
        po.eyes = (Math.sin(at * 0.9) > 0.8) ? Eyes.CLOSED : Eyes.OPEN; po.mouth = Mouth.CAT
        po.tilt += 6
        break
      }
      case Act.TASTE: {
        po.armR = 140; po.armLenR = -0.02; po.eyes = Eyes.CLOSED; po.mouth = Mouth.NOM
        po.tilt -= 4; po.blush = 1
        break
      }
      case Act.HUG: {
        po.armL = 82; po.armR = 96; po.armLenL = 0.14; po.armLenR = 0.16
        po.eyes = (Math.sin(at * 1.3) > -0.6) ? Eyes.HAPPY : Eyes.CLOSED; po.mouth = Mouth.CAT; po.blush = 1
        po.tilt += Math.sin(at * 2.4) * 3; po.squash += 0.05
        break
      }
      case Act.CHASE: {
        const ph = time * 15 + p.index
        po.walk = ph; po.walkAmt = 1
        po.armL = 70 + Math.sin(ph) * 40; po.armR = 70 - Math.sin(ph) * 40
        po.tilt += 7; po.squash += Math.abs(Math.sin(ph)) * 0.05
        po.eyes = Eyes.SPARKLE; po.mouth = Mouth.BIG; po.blush = 1
        break
      }
      case Act.HIGHFIVE: { po.armR = 160; po.armLenR = 0.18; po.armL = 60; po.eyes = Eyes.STAR; po.mouth = Mouth.BIG; break }
      case Act.CHAT: {
        po.mouth = (Math.sin(at * 18) > 0) ? Mouth.OPEN : Mouth.SMILE
        po.armR = 75 + Math.sin(at * 6) * 25
        po.eyes = Eyes.SPARKLE; po.tilt += Math.sin(at * 4) * 3
        break
      }
      case Act.SULK: {
        po.eyes = Eyes.ANGRY; po.mouth = Mouth.FLAT; po.armL = -30; po.armR = -30; po.armLenL = 0.06; po.armLenR = 0.06
        po.lookX = -0.8; po.squash += 0.05; po.earDroop = 0.4
        break
      }
      case Act.POUR: {
        po.armR = 55 + 20 * Math.sin(Math.min(at * 1.4, Math.PI)); po.armLenR = 0.12
        po.lookY = 0.8; po.eyes = Eyes.OPEN; po.mouth = Mouth.CAT
        break
      }
    }
    // leaning into a hug or a nap, or a little hop with a friend
    if (p.meet != null) {
      if (p.meetLean !== 0) { po.tilt += p.meetLean; po.pivotY = 0 }   // canvas tilt is in screen space: + leans right
      po.lift += p.meetLift
    }

    // hold props when we can, otherwise they show in a bubble (see draw)
    if (p.actProp !== Prop.NONE && holdable && p.act !== Act.IDLE) {
      po.prop = p.actProp; po.propIcon = p.actIcon; po.propText = p.actText; po.propTint = p.actTint
      po.holding = true
      if (p.act !== Act.WAVE && p.act !== Act.STRETCH && p.act !== Act.POSE) {
        po.armL = -68; po.armR = -68; po.armLenL = 0.15; po.armLenR = 0.15
      }
    }
    // hanging on by one paw while the other waves, bats or droops
    const freeR = p.stance === Perch.HANG && p.mode === Mode.PERCH &&
      (p.act === Act.WAVE || p.act === Act.TIRED || p.act === Act.EXHAUSTED || p.act === Act.SWAT || p.act === Act.POSE)
    if (freeR) po.tilt += 5 * po.facing
    // capes, cloaks and scarf tails trail against the motion and lift when they're airborne
    if (p.look.wear.length > 0) {
      const ref = 700 * dp
      const sp = Math.hypot(p.velX, p.velY)
      po.wind = clamp(-(p.velX / ref) * po.facing, -1, 1)
      switch (p.mode) {
        case Mode.FALL: case Mode.JUMP: case Mode.FLOAT: case Mode.DRAG: po.windUp = clamp(sp / ref, 0, 1); break
        case Mode.WALK: po.windUp = 0.12; break
        default: po.windUp = 0
      }
      if (p.mode === Mode.FLOAT && p.flyCape) { po.windUp = Math.max(po.windUp, 0.85); if (Math.abs(po.wind) < 0.3) po.wind = -0.6 }
    }
    this.pinPaws(p, po, freeR)
    po.alpha = 1
  }

  /** Hanging (at home or on the way): long arms up to the hold, a heavy pear-shaped body, loose legs. */
  hangPose(p, po, t) {
    po.walk = t * 2.6; po.walkAmt = 0.18
    po.tilt = -toDegrees(p.swing)
    po.pivotY = this.engine.renderer.hangLength(p.look)
    po.squash = po.squash * 0.5 - 0.12
    po.dangle = 1
    po.legSwing = clamp(-p.swingV * 0.035, -0.12, 0.12)
    po.eyes = Eyes.OPEN; po.mouth = Mouth.CAT
    po.lookY = Math.max(po.lookY, 0.15)
    po.earDroop = Math.max(po.earDroop, 0.15)
  }

  loc = new Array(2).fill(0)

  /** Paws holding real things on screen: pin them there in the body's own frame (arms stretch to reach). */
  pinPaws(p, po, freeR) {
    const a = p.pawL; const b = p.pawR
    if (!a.on && !b.on) return
    const s = this.drawSize(p); const y = this.drawY(p)
    let ax = 0; let ay = 0; let bx = 0; let by = 0
    const loc = this.loc
    if (a.on) { this.engine.renderer.toLocal(po, p.x, y, s, a.x, a.y, loc); ax = loc[0]; ay = loc[1] }
    if (b.on) { this.engine.renderer.toLocal(po, p.x, y, s, b.x, b.y, loc); bx = loc[0]; by = loc[1] }
    // whichever paw is further left in the body's frame belongs to the left arm
    if (a.on && b.on) {
      if (ax <= bx) { po.gripL = true; po.gLX = ax; po.gLY = ay; po.gripR = true; po.gRX = bx; po.gRY = by }
      else { po.gripL = true; po.gLX = bx; po.gLY = by; po.gripR = true; po.gRX = ax; po.gRY = ay }
    } else if (a.on) {
      if (ax < 0) { po.gripL = true; po.gLX = ax; po.gLY = ay } else { po.gripR = true; po.gRX = ax; po.gRY = ay }
    } else {
      if (bx < 0) { po.gripL = true; po.gLX = bx; po.gLY = by } else { po.gripR = true; po.gRX = bx; po.gRY = by }
    }
    if (freeR) po.gripR = false
    // climbing: the arm holding lower on the wall is the near one, drawn over the body
    if (p.mode === Mode.CLIMB && po.gripL && po.gripR) po.gripFront = (po.gLY > po.gRY) ? -1 : 1
  }

  drawSize(p) { return p.size * (0.9 + 0.1 * p.vis) }
  drawY(p) { return p.y - ((p.mode === Mode.ENTER && p.stance !== Perch.CLING) ? (1 - p.vis) * 5 * this.dp : 0) }
}
