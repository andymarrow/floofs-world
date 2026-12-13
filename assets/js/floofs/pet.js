// Port of app/src/main/java/app/thematic/engine/Pet.kt (plus Surf from engine/Nav.kt, which Pet needs).
// Translated mechanically: same names, same order, same defaults. See tools/PORTING.md.

import { RectF } from './android.js'
import { Pose, Prop, kEnum } from './look.js'

/** What a character is standing on, holding or travelling along. (Nav.kt) */
export const Surf = kEnum('Surf', ['FLOOR', 'ICON', 'KEYS', 'WALL', 'CEIL', 'STRIP', 'AIR'])

export const Mode = kEnum('Mode', ['ENTER', 'PERCH', 'WALK', 'JUMP', 'FALL', 'DRAG', 'CLIMB', 'SHIMMY', 'MANTLE', 'FLOAT', 'HIDDEN'])

/** One paw holding on to a real place on screen (px). Moves to a new hold with a quick reach. */
export class Paw {
  constructor() {
    this.on = false
    this.x = 0; this.y = 0        // where it is now
    this.fx = 0; this.fy = 0      // reaching from
    this.tx = 0; this.ty = 0      // reaching to
    this.t = 1                    // 0..1 reach progress (1 = holding)
    this.dur = 0.17               // how long this reach takes (s)
  }
  hold(px, py) { this.on = true; this.x = px; this.y = py; this.fx = px; this.fy = py; this.tx = px; this.ty = py; this.t = 1 }
  reach(px, py, time = 0.17) { this.fx = this.x; this.fy = this.y; this.tx = px; this.ty = py; this.t = 0; this.dur = time }
  get reaching() { return this.t < 1 }
}

/** How a character holds on to its spot. */
export const Perch = kEnum('Perch', [
  'HANG',      // dangling below an icon by its paws
  'NAP',       // lying in the status bar strip
  'SIT',       // sitting on top of something (icon, keyboard, floor)
  'CLING',     // stuck to a screen edge, peeking in
  'ORBIT',     // playing around the camera hole
])

export const Act = kEnum('Act', [
  ['IDLE', { label: 'Chilling' }], ['SLEEP', { label: 'Sleeping' }], ['EAT', { label: 'Snacking' }], ['DANCE', { label: 'Dancing' }], ['WAVE', { label: 'Waving' }],
  ['CELEBRATE', { label: 'Celebrating' }], ['TIRED', { label: 'Low battery' }], ['EXHAUSTED', { label: 'Running on empty' }], ['ALERT', { label: 'Alert!' }],
  ['LOVE', { label: 'In love' }], ['DIZZY', { label: 'Dizzy' }], ['BORED', { label: 'Bored' }], ['HUNGRY', { label: 'Hungry' }], ['TYPE', { label: 'Watching you type' }],
  ['CHARGE', { label: 'Charging' }], ['SEARCH', { label: 'Looking for signal' }], ['SHIVER', { label: 'Shivering' }], ['POSE', { label: 'Posing' }],
  ['THINK', { label: 'Thinking' }], ['STRETCH', { label: 'Stretching' }], ['YAWN', { label: 'Yawning' }], ['PLAY', { label: 'Playing' }], ['GIGGLE', { label: 'Giggling' }],
  ['SIGN', { label: 'Holding a sign' }], ['DELIVER', { label: 'Delivering' }], ['SURPRISED', { label: 'Surprised' }], ['SAD', { label: 'Sad' }], ['SPIN', { label: 'Spinning' }],
  ['SWAT', { label: 'Batting the camera' }], ['PEEK', { label: 'Peeking' }], ['READ', { label: 'Reading' }], ['SIP', { label: 'Coffee break' }], ['STUCK', { label: 'Help, I fell!' }],
  ['BATH', { label: 'Bath time' }], ['WORKOUT', { label: 'Working out' }], ['STUFFED', { label: 'Too full' }],
  // together with a friend
  ['KICK', { label: 'Playing football' }], ['STIR', { label: 'Cooking' }], ['TASTE', { label: 'Tasting' }], ['HUG', { label: 'Hugging' }], ['CHASE', { label: 'Playing tag' }],
  ['HIGHFIVE', { label: 'High five' }], ['CHAT', { label: 'Chatting' }], ['SULK', { label: 'Sulking' }], ['POUR', { label: 'Making coffee' }],
])

export class Pet {
  constructor(member, index) {
    this.member = member
    this.index = index
    this.look = member.look
    this.spot = member.spot

    // position = point between the feet, in screen px
    this.x = 0
    this.y = 0
    this.vx = 0
    this.vy = 0
    this.size = 120          // px per character unit (current, animated)
    this.targetSize = 120
    this.facing = 1
    this.appear = 0          // 0..1 progress of the soft fade-in
    this.vis = 0             // 0..1 drawn opacity (fades, never pops)
    this.appearDelay = 0     // stagger before fading back in
    this.teleport = false    // home moved while settled: fade out, fade in there
    this.wandered = false    // knocked off its spot (fall, drag): hop back home
    this.stranded = false    // fell off while the phone is held tilted: stays down, upset, until upright
    this.strandT = 0         // stagger before hopping home once the phone is upright again
    this.unwantedT = 0       // how long the host has wanted this one gone (filters one-frame blips)
    this.dirt = 0            // care: 0 clean .. 1 grubby
    this.chub = 0            // care: 0 fit .. 1 round

    this.mode = Mode.HIDDEN
    this.modeT = 0
    this.perch = Perch.SIT
    this.anchorId = null
    this.iconId = null               // app icon we're sitting on
    this.clingSide = 1               // 1 right edge, -1 left edge
    this.homeX = 0
    this.homeY = 0
    this.homeValid = false

    // jump arc
    this.jx0 = 0; this.jy0 = 0; this.jx1 = 0; this.jy1 = 0; this.jDur = 0.5; this.jH = 0
    this.jumpSpin = 0
    this.landPerch = null

    // walking
    this.walkTo = 0
    this.walkSpeed = 0
    this.walkPhase = 0
    this.ledgeL = 0
    this.ledgeR = 0

    // action layer
    this.act = Act.IDLE
    this.actT = 0
    this.actDur = 0
    this.actProp = Prop.NONE
    this.actIcon = null
    this.actText = null
    this.actTint = 0
    this.think = 2
    this.bubble = null

    // springs & life
    this.swing = 0; this.swingV = 0
    this.squash = 0; this.squashV = 0
    this.tilt = 0
    this.spin = 0
    this.blinkIn = 2.5
    this.blink = 0
    this.lookX = 0; this.lookY = 0
    this.lookTX = 0; this.lookTY = 0
    this.fxTimer = 0
    this.recover = 0

    // needs (0..100)
    this.hunger = 85
    this.energy = 85
    this.joy = 75
    this.sinceTouch = 0

    // getting around (see Nav): what we're on and whether we're on our way somewhere
    this.surface = Surf.FLOOR
    this.surfId = null
    this.stance = Perch.SIT          // how it holds on right now (the perch, or what the trip calls for)
    this.travel = false
    this.legWait = 0                 // a breath between legs of a trip
    this.walkY = 0
    this.snapBack = false            // arms snapping back after a pull
    this.restSurf = Surf.AIR         // what a fall came to rest on
    this.restId = null
    this.tripT = 0
    this.legs = 0
    this.landSurf = Surf.FLOOR       // where the current hop lands
    this.landId = null
    this.jPre = 0                    // anticipation crouch before a hop
    this.leapGrab = false            // this jump ends hanging from the bar
    this.climbSide = 1
    this.climbT = 0        // time into the current reach-and-pull
    this.climbU = 0        // 0..1 through it (poses read this)
    this.climbY0 = 0       // where this pull started
    this.climbFrom = 0     // where the whole climb started
    this.climbRest = 0     // catching a breath halfway up a long climb
    this.climbRested = false
    this.mantleDir = 1               // 1 pull up into the status bar, -1 lower down to hang
    this.mantleX = 0; this.mantleY0 = 0; this.mantleY1 = 0
    this.gripX = 0; this.gripY = 0   // the hold we hang from (px)
    this.gripHalf = 0.2              // half the distance between the paws on the bar (units)
    this.pawL = new Paw()
    this.pawR = new Paw()
    this.balloon = 0                 // 0..1 balloon inflated (floating home)
    this.floatX = 0; this.floatY = 0
    this.flyCape = false             // heroes fly instead of floating
    this.homeSize = 120
    this.homeSurf = Surf.FLOOR
    this.homeId = null
    // free roam: a place picked for fun, visited for a while
    this.roam = null                 // Goal?
    this.roamPerch = Perch.SIT
    this.roamT = 0
    // doing something with a friend (see Together.kt)
    this.meet = null                 // Meet?
    this.meetHidden = false          // inside the play-fight cloud
    this.meetLean = 0                // lean towards the friend (degrees, +right)
    this.meetLift = 0                // a little hop (units)

    // tumbling (falls)
    this.ang = 0; this.angV = 0      // body rotation (rad)
    this.restT = 0
    this.bounces = 0
    this.impact = 0
    this.getUp = 0                   // 1 -> 0 while righting itself after a tumble
    this.getUpFrom = 0
    this.ghost = new Set()           // icons we were dropped inside of: ignored until we're out

    // dragging
    this.pull = false                // dragged while hanging: arms stretch, then let go
    this.dragX = 0; this.dragY = 0
    this.dragPrevX = 0
    /** Where the finger holds the body (px above the feet), kept for the whole drag so nothing jumps. */
    this.grabOff = 0
    // smoothed on-screen velocity (px/s), whatever moved them: capes and scarves trail against it
    this.lastX = NaN; this.lastY = NaN
    this.velX = 0; this.velY = 0
    this.dragVx = 0

    this.pose = new Pose()
    this.bounds = new RectF()
  }

  get id() { return this.member.id }

  /** Approx top of the head on screen, for bubbles and food. */
  headY() {
    switch (this.stance) {
      case Perch.HANG: return (this.mode === Mode.PERCH || this.mode === Mode.SHIMMY) ? this.y - this.size * 0.95 : this.y - this.size * 0.85
      case Perch.CLING: return this.y - this.size * 0.4
      default: return this.y - this.size * 0.85
    }
  }

  headX() {
    if (this.mode === Mode.PERCH && this.stance === Perch.CLING) return this.x - this.clingSide * this.size * 0.5
    else return this.x
  }

  setAct(a, dur, prop = Prop.NONE, icon = null, text = null, tint = 0) {
    this.act = a; this.actT = 0; this.actDur = dur; this.actProp = prop; this.actIcon = icon; this.actText = text; this.actTint = tint
  }

  kick(amount) { this.squashV += amount }
}
