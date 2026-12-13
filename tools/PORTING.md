# Porting the Floofs character renderer from Kotlin (Android) to JavaScript

The website draws the *real* Floofs: the app's own drawing code, translated line by line to JavaScript and
run on a tiny Android-graphics look-alike (`assets/js/floofs/android.js`). The goal is pixel parity with the app,
so translate **faithfully and mechanically**. Don't "improve", simplify, reorder or skip anything.

Kotlin sources live in the app repository: `/home/user/thematic/app/src/main/java/app/thematic/`.

## Output: plain ES modules

- Files go in `/home/user/floofs-world/assets/js/floofs/`. No build step, no TypeScript, no dependencies.
- `import { Paint, Path, RectF, Rect, Matrix, Canvas, Bitmap, PorterDuff, Typeface, clamp, ktInt } from './android.js'` as needed.
- Enums, data classes, etc. from `character/Look.kt` come from `./look.js` (see "Enums" below).
- Keep every name the same as in Kotlin (functions, fields, parameters, local variables) so the two files can be diffed by eye.
- Keep comments (shortened is fine). Keep the order of functions.

## Android graphics API: call it exactly as Kotlin does

`android.js` provides the same names and semantics, so keep the calls as they are:

| Kotlin | JavaScript |
| --- | --- |
| `Path()` | `new Path()` |
| `Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }` | `(() => { const p = new Paint(Paint.ANTI_ALIAS_FLAG); p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND; return p })()` |
| `RectF()`, `rect.set(l, t, r, b)`, `rect.centerX()`, `rect.width()` | same |
| `Matrix()`, `m.setRotate(deg, px, py)`, `m.postTranslate(x, y)`, `m.setScale(sx, sy, px, py)`, `m.setTranslate(x, y)` | same |
| `p.moveTo/lineTo/quadTo/cubicTo/close/reset/rewind/set(other)/addCircle/addOval/addRect/addRoundRect/addArc/arcTo/transform(m)/op(a, b, Path.Op.X)/op(b, Path.Op.X)/offset(dx, dy)` | same (`Path.Direction.CW` exists) |
| `paint.color = 0xFF3A2A33.toInt()` | `paint.color = 0xFF3A2A33` (any 32-bit ARGB number; signed or unsigned both work) |
| `paint.alpha = 128`, `paint.strokeWidth`, `paint.style`, `paint.strokeCap`, `paint.strokeJoin`, `paint.isAntiAlias`, `paint.isFilterBitmap`, `paint.textSize`, `paint.typeface`, `paint.textAlign` | same |
| `line.getFillPath(src, dst)` | same |
| `c.save()`, `c.restore()`, `c.restoreToCount(n)`, `c.translate`, `c.rotate(deg)`, `c.rotate(deg, px, py)`, `c.scale(sx, sy)`, `c.scale(sx, sy, px, py)`, `c.clipPath(p)`, `c.clipRect(...)`, `c.saveLayerAlpha(l, t, r, b, alpha)` | same |
| `c.drawPath/drawCircle/drawOval/drawRect/drawRoundRect/drawLine/drawArc/drawText/drawBitmap/drawColor` | same argument order as Android |
| `Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)`, `Canvas(bitmap)` | `Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)`, `new Canvas(bitmap)` |

## Kotlin → JavaScript rules (watch these)

- `val`/`var` → `const`/`let`. Class fields → `this.name`. Private functions → methods called as `this.name(...)`.
- Float literals `0.5f` → `0.5`. `1f` → `1`.
- **Integer division**: in Kotlin `Int / Int` truncates. If both sides are Int, write `ktInt(a / b)`. `x.toInt()` → `ktInt(x)` (truncates toward zero). `toFloat()` → nothing.
- `x.coerceIn(a, b)` → `clamp(x, a, b)`; `coerceAtLeast(a)` → `Math.max(x, a)`; `coerceAtMost(b)` → `Math.min(x, b)`.
- `abs, sin, cos, sqrt, min, max, PI, atan2, hypot, floor, round` → `Math.*`. Note Kotlin `roundToInt()` → `Math.round` (fine for our ranges).
- `when (x) { A, B -> …; else -> … }` → `switch` with `case`s (remember `break`), or an if-chain. `when { cond -> … }` → if/else chain. `when` / `if` used as an *expression* → a ternary chain or an IIFE; never lose a branch.
- `for (i in 0 until n)` → `for (let i = 0; i < n; i++)`; `for (i in 0..n)` → `i <= n`; `downTo`, `step` likewise. `for (side in intArrayOf(-1, 1))` → `for (const side of [-1, 1])`. `repeat(n) { … }` → a for loop (`it` = index).
- `list.indices`, `isNotEmpty()`, `add(i, x)` (→ `splice(i, 0, x)`), `clear()` (→ `length = 0`), `size` → `length`, `in` for collections → `includes` / `has`.
- Bit ops: `shr` → `>>`, `ushr` → `>>>`, `shl` → `<<`, `and` → `&`, `or` → `|`, `xor` → `^`, `inv()` → `~`.
- Null safety: `a?.b` → `a?.b`, `a!!` → `a`, `a ?: b` → `a ?? b`.
- `java.util.IdentityHashMap` / `HashMap` → `Map`. A `Long` key built from floats → build a string key instead.
- `arrayOf(...)`, `floatArrayOf(...)`, `FloatArray(n)` → arrays (`new Array(n).fill(0)` for `FloatArray`).
- `data class` → a small class with the same fields and a `copy(overrides)` method if `copy` is used.
- Extension functions (`fun Foo.bar()`) → plain functions taking the receiver as the first parameter, named the same.
- `@Suppress(...)`, `internal`, `private`, `override` → drop.

## Enums

`look.js` exports each Kotlin enum as a frozen object of frozen entries, keeping declaration order:

```js
export const Species = kEnum('Species', [['CAT', { label: 'Cat' }], ['BUNNY', { label: 'Bunny' }], ...])
Species.CAT.name === 'CAT'; Species.CAT.ordinal === 0; Species.CAT.label === 'Cat'; Species.values() // array
```

Compare with `===`. Use them in `switch` directly (`case Species.CAT:`). Sets of enums (`setOf(Wear.KIT, …)`) → `new Set([...])`.

## What to hand back

Your module(s), plus a short note listing anything you were unsure of (line numbers). Don't run anything in a browser.
