# Floofs World — design brief

**Floofs** is an Android app: tiny characters that live on your phone. They hang off the battery, nap on the
clock, carry your notifications and sit on your app icons, and they react to what you do. This site has two
pages: a landing page and a pricing page. Pricing is a placeholder: **$4.99, one time, everything**.

## The idea: the website *is* their phone

On a phone, Floofs use the status bar and the icons as furniture. On this site, they use **the website**:
the words in the headline are ledges, buttons are things to sit on, the top bar is a giant status bar with a
battery to hang from. Visitors don't read about Floofs; they play with them. Every interaction the app has
works here: poke, double-poke, grab, fling, watch them tumble, get up and walk home.

The characters are the app's own. The app's drawing code (Kotlin) is translated line by line to JavaScript
(`assets/js/floofs/`) and checked pixel by pixel against the app (`tools/parity`), so a Floof on the site is
exactly the Floof on your phone.

## References → principles → where they show up

| Reference | Principle we took | Where |
| --- | --- | --- |
| [Clucky](https://tryclucky.com): the alarm app with the rooster | The mascot is alive from the first second: it naps until you poke it, and it looks at you. The product's own object drives the scroll | Hero Floofs nap, wake when poked, follow the cursor. Scroll story told inside a phone whose battery, notifications and time change as you scroll |
| Clucky | Huge, heavy, short headlines ("Snooze is earned."), one line of support text, one hot accent colour | Display type 9–11 vw in Fredoka; one-liners; pink only on calls to action and the live bits |
| [Dribbble: SIZZL "Hello Hungry"](https://dribbble.com/search/mascot-landing-page-interactive) | Type and character interlock: the character stands on the letters | Floofs sit and land on headline words; a word dips like a trampoline when one lands |
| [Dribbble: PUSH "Born to Roll"](https://dribbble.com/search/mascot-landing-page-interactive) | Depth from layering the character between words | Hanging Floof swings in front of the status bar, behind the headline's first line |
| [Dribbble: Blob, "your pet's new best friend"](https://dribbble.com/search/mascot-landing-page-interactive) | A tiny character inline inside the headline | A live Floof inside the pricing headline and inside the final call to action |
| [Pinterest: Rainbow Friends / Koora](https://www.pinterest.com/search/pins/?q=playful%20website%20design%20cute%20characters) | Characters lined up on an edge, peeking | Squad cards: members stand on the card's top edge; footer: everyone you flung piles up on the floor |
| [Dribbble: Yumo, Nuva](https://dribbble.com/search/pricing-page-one-time-purchase-playful) | One product, one price, as the hero; objects float around it at different depths | Pricing hero: "$4.99" in giant type, a Floof hanging off the "$" |

## Pages

### Landing (`index.html`)
1. **Giant status bar + hero.** The top bar is a phone status bar blown up: the visitor's real time, a
   battery (their real battery level when the browser tells us), signal and Wi-Fi. A Floof hangs off the
   battery, one naps on the clock, one sits on Wi-Fi. Headline "Tiny roommates for your phone." Floofs stand
   on the words. "psst… grab one and fling it" (the app's own line). Buttons: *Get Floofs · $4.99* and
   *Meet the squads*.
2. **They notice things.** A phone stays in view while the page scrolls through five beats: low battery
   (tired), plugged in (party, crown at 100%), a message (they deliver it), a shake (they tumble, dizzy),
   bedtime (nightcaps, asleep). Short big lines beside the phone.
3. **Pick your squad.** Every pack from the app as a card you can drag through; members peek over the top
   of the card and wave when you come near. Open one to meet each member (name, personality, story), or let
   the whole squad out to roam the page.
4. **Look after them.** One Floof, three things: a snack (drag it to them), a bath (scrub), a game (toss a
   ball). Little meters and a streak, like the app.
5. **They have a life.** A little town strip where friends play football, dance, share coffee, high-five and
   chat, using the app's own "together" poses.
6. **Collect.** Free boxes: one every 12 hours, up to 3 waiting. Open one and a creature hops out and uses
   its power; all 48 alongside in their tier colours (Common, Rare, Epic, Secret), forms and gold coats.
   One quiet line: collecting uses a Google sign-in, nothing else needs an account.
7. **Make it yours.** The app's four looks (Sweet, Paper, Arcade, Street) re-skin the whole site with a
   ripple from where you tap. The four art styles (Sticker, Line, Soft, Pixel) redraw every Floof on the page.
   A hat rail dresses the hero Floof.
8. **$4.99. Once.** No subscription, no ads. The squad holds up the price sign. Footer floor
   where every Floof you flung ends up.

### Pricing (`pricing.html`)
Giant "$4.99" with a Floof hanging off the "$"; "once — not every month". A ticket card with everything
that's included, each line with its own tiny Floof. Buy button is a placeholder ("Coming soon" state with a
wave). A short FAQ with springy open/close. Final call back to the landing page's squads.

## System

- **Looks**: the app's four palettes and fonts, exactly (see `assets/css/site.css` custom properties).
  Default Sweet: cream `#FFF6EA`, ink `#2B2235`, pink `#F2467D`, sunshine `#FFD24D`, mint, sky, lilac, peach.
  Display Fredoka 600; text Nunito.
- **Motion**: springs, not easing curves — everything overshoots a little and settles, like the characters.
  Buttons squish when pressed. Cards tilt toward the pointer. Nothing moves without a reason.
- **Touch**: a finger on a Floof grabs it; anywhere else scrolls the page (the app's own rule).
- **Calm mode**: with "reduce motion" on, nothing roams or flies; Floofs still blink and respond to taps.
- **Words**: short, warm, plain. No tech words. Don't explain buttons.
- **Speed**: one canvas for the page's Floofs; scenes only animate while on screen; no frameworks.
- **Access**: real buttons and links, visible focus, the Floofs are decoration (hidden from screen
  readers) with every action also reachable without them.

## Download page v2: phone or Mac (2026-12-16)

The owner: "Get Floofs" should offer the phone app and the Mac app, both shown off as well as the phone is now,
and a Mac download must never need Terminal; Floofs has to land in Applications.

| Reference | Principle taken | Where it shows up |
|---|---|---|
| notion.com/desktop | The site picks the device you're on; one big button; the real product, big, right under it | The page opens on Mac for Mac visitors, Phone for everyone else; one Download button per device; the live MacBook right under the Mac button |
| obsidian.md/download | One file for every Mac ("Universal"), no chip question | One installer (Floofs.pkg) holding both apps, picking by itself; the meta line says "any Mac" |
| Dribbble "Clay for macOS", MT4 platform cards, "Media downloader: select the platform" | Each device is a card with a small picture of it | Two cards at the top, a phone and a laptop drawn flat with a floof living on each; the chosen one gets the accent outline |
| Dribbble "Never miss a prayer on your Mac" | Notch MacBook, the app living in the menu bar | The MacBook has a notch; a floof hangs off the menu-bar clock |
| catonchair.app | The device drawn simply, the pet living inside it; no 3D, no shadow | Flat MacBook (bezel, notch, menu bar, two windows, Dock), floofs in it you can grab, fling, rub; drag a window and the one on it rides along |

Mac install, no Terminal: Floofs.pkg (GitHub release on andymarrow/thematic) → macOS stops it once → System Settings,
Privacy & Security, Open Anyway → Installer → Floofs opens by itself from Applications. Steps drawn as small flat macOS
screens like the phone steps. Mac-only things (rub, typing buddy, nap when you're away) as three small live tiles.
Real Mac app screens (from MacScreensTest) in flat window frames for "Then the fun starts".

## Download page: Linux (2026-12-18)

A fourth card, Linux, beside Phone, Mac and Windows PC, with the same build as the Windows tab: one button, a live
laptop, three drawn steps, the app's own screens, what Floofs sees, and help.

| Reference | Principle taken | Where it shows up |
|---|---|---|
| code.visualstudio.com/download | One button per system names the file most people want ("Debian, Ubuntu"); the others are small quiet links under it | "Download for Ubuntu and Mint" (the .deb); under it "Fedora or openSUSE" and "Any other Linux" as small links with an arrow |
| obsidian.md/download | The page guesses your system and leads with one big button | Linux visitors open on the Linux card; Firefox on Fedora or openSUSE gets the Fedora file as the big button |
| Pinterest "cute linux desktop setup", "linux desktop pet"; the Linux research in the app repo (docs/linux/brief.md) | Linux desktops are personal; Mint and KDE keep a panel along the bottom with the menu at the left and the clock at the right | The laptop: soft green hills, a dark neutral panel (menu button, launchers, open windows, a paw, Wi-Fi, sound, battery, clock), round window buttons; no system's logo or colours |
| Dribbble "Breeze icons", KDE Plasma panel | Flat, quiet icons; the open windows marked with a short line | The panel's icons, the same flat set as the Windows taskbar |

Words: systems by the names people know, never file types; "the Floofs file", "panel", "app menu", "computer's
password". The steps: open the file from Downloads → Install (password if asked) → pick Floofs in the app menu. One
line for the "Any other Linux" file: Properties, allow it to run as a program, open it. Clicks on any of the three
count as `get-linux`; on /admin Linux is magenta (#c2409a, #e070b4 on the dark looks), checked with the palette
validator against the other three.

## The admin page (`/admin`)

For whoever runs Floofs: how many people visit the site, press download for the phone, the Mac, Windows or Linux,
open Floofs for the first time, and keep using it. Only an admin account sees numbers; the server checks.

| Reference | Principle we took | Where |
| --- | --- | --- |
| [Pinterest: "minimal analytics dashboard web visitors"](https://www.pinterest.com/search/pins/?q=minimal%20analytics%20dashboard%20web%20visitors), the store "Home" dashboard | One period switch at the top; a row of headline numbers, each with its change from the period before | 7 days / 30 days / 90 days / Year switch; Visits, New visitors, Downloads, New installs, Passes |
| [Dribbble: "minimal stats dashboard light"](https://dribbble.com/search/minimal-stats-dashboard-light), the links dashboard with one big total over daily bars | One colour of bars per day, exact numbers on hover, nothing else on the chart | Visits per day; downloads per day stacked by phone, Mac and Windows |
| Dribbble: "Modern Dashboard Inspiration", Website overview | Ranked lists with the number on the right and a faint bar behind | Pages and Came from |
| Dribbble: Gotics, "Dashboard design - light mode" | Flat white cards, thin borders, lots of room, no icons needed | Every card; no gradients, glows or shadows |

Colours: phone aqua, Mac orange, Windows blue, Linux magenta (checked for colour blindness on all four looks); visits violet.
Each chart has a Table view, and the per-platform cards carry the numbers in words.

## The blog (`/blog`) and how it's found

Posts are written on `/admin` (Blog), stored in Supabase (`supabase/blog.sql` in the app repo) and drawn as finished
HTML on the server by `assets/js/blog/render.js`, the same module the admin's preview uses. Search engines and AI
assistants read whole posts without running anything. Pages refresh within a minute of publishing.

| Reference | Principle we took | Where |
| --- | --- | --- |
| [Dribbble: "blog article page minimal"](https://dribbble.com/search/blog-article-page-minimal), the Untitled UI blog | Filter by kind, one large featured post, then a grid of cards with the kind and date above the title | `/blog`: All / Lists / Comparisons / Alternatives / Guides / Articles |
| [Pinterest: "blog post page design clean typography"](https://www.pinterest.com/search/pins/?q=blog%20post%20page%20design%20clean%20typography) | A narrow column (760px), kind, date and reading time above a big title, generous line height | Every post |
| [Dribbble: "cms blog editor admin"](https://dribbble.com/search/cms-blog-editor-admin), Contentstack's entries list | A table of posts with draft/published pills, search and a status filter | Admin → Blog |
| Same search, the document-style editors | The words on the left, the settings (address, description, cover, checklist) on the right | Admin → Blog → a post |

What helps a post get found and quoted (research, December 2026): the answer first ("In short", 25–80 words),
headings that match the questions people ask, honest tables, a few real questions at the end, a described cover,
links to Floofs and to other posts, one address that never changes (old addresses move to the new one). Structured
data: BlogPosting, BreadcrumbList, ItemList for lists, FAQPage for questions. `sitemap.xml`, `blog/feed.xml` and
`llms.txt` are drawn from the published posts; `robots.txt` welcomes every crawler; publishing tells Bing at once
(IndexNow, key file at the site's top). `node tools/seo.mjs` keeps the other pages' titles, canonical addresses,
menus and structured data in step.

## Christmas (Dec 1 – Jan 6, every year)

Each page's head sets `html[data-season="christmas"]` on those days, the same days the floofs wear their Christmas
clothes in the apps; `?season=christmas` or `?season=off` shows it either way. Everything is in one block at the end
of `site.css`, so it turns itself off on Jan 7 and needs no clean-up.

Looked at first (Dribbble "christmas landing page", "christmas website illustration flat"; Pinterest "christmas
website design flat"), and what was taken:

- "Merry Christmas" (Dribbble): a string of lights along the top edge frames the whole page without touching the
  content → lights hanging under the bar on every page; half of the bulbs go dark, then the other half (a flat
  colour change, no glow).
- "Landingpage Christmas" (Dribbble, the pet-tag page): snow lying along the top edge of a dark band, with a few
  drips → snow on the dark parade band, the squad stage and the price card; a cushion of snow on the highlighted
  word and on the main buttons.
- Snowy village pins (Pinterest): pine green, warm red and cream, with thick white snow on every roof → in the light
  looks the dark surfaces turn pine and the accent Christmas red (the gold highlight stays); the town gets white
  ground, snow on its roofs, snowy hills and little decorated trees.
- "Blogmas" (Pinterest): a flat snowy strip in two tones, white and pale blue → a snowbank along the footer's line
  for the floofs to stand in.
- "Cute Christmas Dog Illustrations" (Dribbble): the animals themselves dressed for the season carry it best → the
  floofs keep their own Christmas clothes; the page around them stays calm.
- "Hand Made Decorations Landing Page" (Dribbble): one festive touch on a calm cream page beats many → one short
  greeting at the top of the home page and one in every footer, nothing else written.

Left out on purpose: falling snow, confetti, glows and tilted stickers (the flat-and-calm rules).

## Giving Floofs (/gift)

Someone buys the pass for someone else and sends them a link. The database side is `supabase/gifts.sql` in the app's
repository; the payment is the pass's own checkout, with the gift as its reference.

Looked at first (Dribbble "gift subscription app", "send a gift redeem"; Pinterest "gift card redeem app ui"), and
what was taken:

- Ozon gift card (Pinterest): the gift is one card with the note printed on it, and the "done" screen shows that same
  card → one ticket, the pricing page's "Admit everyone" ticket made out to one person ("For Fred"), the same ticket
  while writing it, when it's ready to send, when it's opened and once it's yours.
- Apple Gift Card redemption (Pinterest): opening is one card and one button, the code in easy groups → "A gift for
  Fred." with the note and one "Open it"; codes in three groups of four, with no letters that look alike.
- Secret Santa app (Dribbble): the note sits right with the gift, and the price is in the button → "Give it · $4.99".
- "Buy a gift" (Pinterest): sending is a link and the ways to share it → the link, "Copy link", and the phone's own
  share sheet where there is one.

Little text: one heading and one line for each moment; the two floofs on the ticket wave when it's sent or opened
(no celebration bits, the site keeps to no confetti).
