# Design

The rules the site is built to. Read this before changing how anything looks or moves.

## Brief

- **Subject:** mdshelf, six original long-form books for software engineers, plus four rooms to
  practise in (Lab, Board, Workshop, Bench). Free and open source.
- **Audience:** working engineers and people preparing for interviews. They come to read for an
  hour, and come back.
- **Job:** get someone from the home page into a chapter, or into a room, in one click, and make
  the reading itself a pleasure.
- **Constraint:** the content, the rooms and their interactive pieces stay as they are. This is a
  redesign of the system around them: type, colour, layout, motion, details.

## Concept

Three candidates, from different territories:

| | Idea | Anchor | Signature | O / F / Fe / P |
|---|---|---|---|---|
| A. Material | **Bound in cloth.** Every book is a real object in its own cloth, on a shelf lit by a reading lamp; the site is set like printed books (running heads, contents with leaders, a colophon) | each book really is as thick as its reading time, and each already has a cloth and cover | a spine turns to show its cover, and opening it carries the cloth into the book's own page | 4 / 5 / 5 / 2 |
| B. Name | **Markdown in the margin.** `#`, `>` and `---` hang in the margin as the site's ornaments | the name, md + shelf | headings keep their hash marks hanging outside the measure | 3 / 3 / 5 / 3 |
| C. Formal | **One minute, one length.** Reading time is the single unit of space on every page | the reading minutes of every chapter | the whole library laid end to end as one strip | 4 / 3 / 4 / 2 |

**Picked A.** It is the only one that fits every page (shelf, book, chapter, room, 404) and it
grows from a true fact the site already shows. From C it keeps one detail: a book's thickness
on the shelf comes from its real length. The figure itself is never printed: the site shows
no reading times anywhere (the owner's call), only chapter numbers and counts. Timed sets and
mock interviews keep their length, because that is a time limit, not a reading time.

```
Idea:        Six books bound in cloth, on a shelf under a reading lamp; take one down and open it.
Metaphor:    a bindery and its reading room: cloth, boards, spines, endpapers, contents, colophon.
Signature:   the shelf. A spine turns to show its cover while its title widens from spine
             lettering to cover lettering; opening it carries the cloth into the book's page
             (a shared-element view transition). The lamp's pool of light follows the pointer
             and drifts slowly at rest.
Emotion:     the hush of a good bookshop: everything quiet except the colour of the books.
Motion verb: slide off the shelf, turn like a cover. Things move on one axis, settle, and stop.
Screenshot:  the shelf at night: six cloth spines in lamplight, one turned to its cover.
```

## Palette

| Role | Light | Dark | Notes |
|---|---|---|---|
| ground (paper) | `#f7f6f2` | `#0f1011` | a reading-room page, cooler than cream on purpose |
| raised (leaf) | `#fdfdfb` | `#17191a` | panels that sit on the page |
| sunken | `#ebeae4` | `#222527` | wells: code, inputs |
| ink | `#141414` | `#ecebe6` | text, the shelf board, primary buttons |
| muted | `#53565a` | `#a9adb0` | secondary text, AA on ground |
| line | ink at 13% | ink at 14% | hairlines and rules |
| accent | the book's cloth | the book's cloth | there is no site accent; colour belongs to the books |

The six cloths (cobalt, teal, vermilion, burgundy, lavender, marigold) live in `lib/cloth.ts`
with their own text, print tones and ink. Everything inside a book's pages is dressed in its
cloth through `bookStyle()`.

## Type

- **Archivo** (variable weight and width, 62 to 125). Width is meaning:
  - *spine lettering*: condensed (wdth 68 to 80), 800, for book titles on spines, the book page
    and the 404. A title widens to wdth 100 when its book turns to face you.
  - *catalogue voice*: normal width, 480 to 600, tracking -0.025 to -0.04em, for headings
    and UI. Headings are large and not heavy.
- **Literata** is the book's own voice: chapter text, leads and statements, the drop cap that
  opens each chapter, the colophon.
- **Geist Mono** only for code.
- Scale: `--t-mega` (spine titles, 404), `--t-xl` (page titles), `--t-l` (section heads),
  `--t-m`, body 17 to 18 px, UI 14 to 15 px. Tabular figures for every count and minute.

## Grid and rhythm

- 12 columns, gutter `clamp(1.25rem, 2.5vw, 2rem)`, max width 96rem. Text hangs from column 1
  and column 5 (the lead edge of the shelf label).
- Section moods vary on purpose: the shelf is full height, rooms are a sticky narrative,
  contents are dense, the colophon is airy.
- No section repeats a layout family on the same page.

## Shape

- Books are square-cornered, as cloth on board is. Panels and buttons on the page take a 2 px
  radius, a hint rather than a pill.
- The shelf board is a 10 px bar of ink under every pile or row of books, on every page that
  shows books.
- No grey cards. A box that offers a next step (today's puzzle, a good first step) is a
  *slip*: a hairline rule with a 2.5 rem tab of cloth at its left end, like a bookmark.
- Each room's front page follows the Lab: words on the left (5 of 12 columns) and the room's
  own live figure on the right (the same piece the home page shows for that room).

## Mark

Two books stand on a shelf and a third leans against them: the moment just before a shelf is
full. Drawn on a 32-unit grid from rectangles only, with square corners like the rest of the
site. Each upright spine carries one band (the line stamped across a real cloth spine), and
the leaning book is set at 20° in marigold on the favicon. The favicon sits on an ink tile so
it reads on light and dark tabs alike; at 16 px the bands become a soft tick, and the lean,
the thing that identifies it, survives. In the header the tile goes, the books take the ink
of the page and the leaning book keeps its cobalt cloth on every page.

Files: `app/icon.svg` (the source), `app/favicon.ico` (16, 32 and 48), `app/apple-icon.png`
(180, full-bleed tile).

## Motion

- One ease: `cubic-bezier(0.22, 1, 0.36, 1)` for everything that settles; `cubic-bezier(0.65, 0, 0.35, 1)` for page turns.
- One clock: `lib/clock.ts` runs a single `requestAnimationFrame` loop; Lenis and the lamp both
  ride it. No other loops.
- Hover treatments (one per role):
  - *Primary buttons*: ink flooding up from the bottom in the cloth of the context, like a
    book drawn up out of a row; the arrow travels.
  - *Rows (chapters, rooms)*: the row slides out a few pixels and a cloth-coloured tab grows
    at its edge, like a book pulled half out to read its spine.
  - *Nav links*: a faint underline draws from the left; only the current page keeps the full
    rule, so a link under a resting pointer is never mistaken for the page you are on.
  - *Inline links*: underlined at rest; the underline rises into a band on hover.
  - *Utility links* (footer, legal): colour only.
- Page transitions: the shelf opens a book by morphing its cloth into the book page's cover;
  chapter to chapter turns the page (the old page slides left, the new one arrives from the
  right; previous does the reverse). Any other navigation lays the new page down like a leaf
  turned over from the right (a clip from the right edge on the turn ease) while the old one
  sinks away; the leaf carries the paper colour, so nothing shows through it. While a book
  opens, only its cloth moves: the small spine is dropped at once (a blown-up raster of it
  would blur) and the pages around it just fade. Every link into a book (shelf, contents
  tab, menu) is marked as opening one. On the way back to the shelf the order reverses:
  the cover stays on while it shrinks and the spine fades in only at the end, when it is
  nearly its own size (`cloth-back`). The header never moves.
- Idle: the lamp drifts slowly over the shelf when the pointer is still. Off under reduced
  motion, where the shelf is still and fully legible.
- Springs: `--spring` (a lively damped spring, about 23% overshoot) only for things that are
  thrown or dropped, which today is the leaning book in the mark; `--spring-soft` (about 8%)
  for icons that change shape. Never on colour or opacity. Both are sampled into CSS
  `linear()`, with a cubic fallback.
- Micro-interactions (each on a transform, each with a focus equivalent):
  - *Mark*: the leaning book swings upright beside the others and falls back; the wordmark
    widens a little on Archivo's width axis. The leaning book stays bound in cobalt
    everywhere, so the header is the same on every page.
  - *Menu*: three lines fold into a cross. *Lamp switch*: the moon sets as the sun rises.
    *Speaker*: its waves draw out when sound is on, a cross replaces them when off.
  - *Contents rows*: the chapter number slides up and away and an arrow takes its place.
  - *Presses*: buttons settle to 0.97, icons to 0.9, the mark to 0.94.
  - *Colophon*: the big "mdshelf" lets one wave of width run through it when it comes into
    view, then rests; under a mouse its letters widen where the pointer passes. Nothing on
    the site moves on its own for more than a few seconds, except the lamp's slow drift.
- Theme switch: every colour changes in the same frame (transitions are held for two frames),
  so the page never repaints at a dozen different speeds; only the sun and moon move.
- Reduced motion means fewer animations, not none: nothing travels, turns or grows (no smooth
  scroll, no page turns, no lamp sway, covers swap instead of turning), but colour and opacity
  still answer in 150 ms. All content visible.

## Sound

Every sound is made on the spot with the Web Audio API (`lib/sound.ts`): no files, about
3 KB of code, nothing loaded until the first press. All of it is paper, cloth and small
mechanisms, short (under a third of a second) and quiet, through a gentle low-pass.

| Cue | Sounds like | On |
|---|---|---|
| tap | a fingertip on paper | links that stay on the page or leave the site |
| page | a leaf riffled over | links to another page of the site |
| open | cloth sliding, then a cover landing | a book taken off the shelf |
| press | a soft knock on board | any other button |
| switch | a pull-chain lamp switch | light and dark |
| fold | a sheet folding open | the menu |
| run | a typewriter key | Run in the Workshop |
| copy | two small bells | Copy on a code block |
| on | two rising notes | sound turned back on |

**Typing** has its own voice, asked for by the owner: every key sounds as it goes down (the
click of the stem, then the cap knocking on the plate) and more softly as it comes back up.
No two keys sound alike. Each key's place on the keyboard decides its voice: the row sets
the pitch (number row highest, space bar lowest), the column sets where it sounds from, left
to right, and a hash of its name colours the knock. Space, Enter, Backspace, Tab, Escape,
arrows, digits and punctuation each have a family character (a deep bar with a rattling
stabiliser, a heavy press with a small ring, a double tick, and so on). A held key repeats
silently, except erasing, which chatters.

Rules: a press sounds, a hover never does, and with a mouse the sound fires on the way down,
in the same frame as the press it belongs to. It is never the only feedback: every cue has a visual twin. The speaker
in the header turns it all off, and the choice is kept (`localStorage.sound`, applied before
first paint). It is on by default because the owner asked for it; the audio context only
starts inside a press, as browsers require.

## Scrolling

There is no scrollbar anywhere, on the page or in any panel; everything still scrolls by
wheel, touch and keys. Lenis smooths the wheel (`lerp 0.072`, on the one clock); under
reduced motion it is off and scrolling is native.

## The first visit

On the first visit to the shelf in a session (`sessionStorage.opened`, set before first
paint), the title rises out of its two lines, the board is laid from the left, the books are
set on it one after another, and only then does the lamp come on. About two seconds, once;
never under reduced motion, never on a return. Section titles further down a page are inked
from the left as they come into view (`components/Reveals.tsx`); only titles that start out
of sight wait, so nothing on screen ever blinks out.

The header is solid paper, the same at every scroll position and on every page; the page
passes beneath it without showing through. A fine paper grain lies over every page, still,
at 5% (7% inverted in dark).

## Panels and editors

Wherever there is an editor (problems, labs, the arena, data, animated patterns), the panels
are resizable: a handle between the columns and one between the code and its console. The
animated patterns also size their drawing against its caption, and the Lab's diagram
players their diagram against the guide. A grip carries a column of dots, so it reads as
something to take hold of even at rest. A
handle is a thin line with a small grip; it lights in the accent when reached for. Drag it,
or focus it and use the arrow keys (Shift for bigger steps, Home and End for the limits,
Enter or a double click to reset). Sizes are kept per room (`localStorage split:*`).
Column handles only exist where the columns sit side by side (1024px and up).

## Dry runs

The code beside every animated pattern is a live editor on every tab: the line that runs is
lit as it plays, and typing in an approach's code makes it your own version. **Dry run**
runs whatever is in the editor, line by line, on the input on the left; the input box redraws
the drawing as you type. The **Your own** tab keeps your version: Python, or
pseudocode in the style the animations are written in (`for i from 0 to n - 1:`, `else if`,
`lo = 0, hi = n - 1`, `push x onto stack`, `stop`, `none`). Pseudocode may leave out a block's colon, or say `then`, `do`, `end if` or `endwhile`;
Enter after a line that opens a block indents the next one. Pseudocode is read into Python one
line for one line (`lib/workshop/dryrun.ts`), so the line numbers stay yours. The code runs
in Pyodide under Python's own tracer, which keeps every variable after each line; each
moment becomes a frame the player draws the same way as its own: lists as rows of cells with
`i`, `j`, `lo`, `hi` and the like pointing in, tables as grids, rows of text as maps, linked
lists as chains, sets and maps as lists. The editor lights the line that just ran. The input
is the one chosen on the left; its names are ready to use, with `n` (and `m`) when the code
uses them. Errors point at their line, and a pseudocode line that cannot be read shows how
it was read. A run stops after 1,500 steps, so a loop that never ends cannot hang the page.

## Further reading and the desk

What comes from other sites is set like our own, and always says whose it is. A link is a ruled
row: the title in the heading face, a line in Literata on what is waiting there, then its kind,
author, site and year in grey. No logos, no thumbnails, and none of the other site's colours.

The desk answers in the reading voice, under a slip with a cloth tab. The last sentence taken
from a page ends in a small raised number, and the numbers lead to the ruled rows below. When
the sites do not answer the question it says so and offers the pages that come closest. The
small print says what was sent, and to whom. The AI helper uses the same numbers, and lists in
grey each search it made and each page it read, in the order it did.

A lookup costs money and some seconds, so it starts only when the reader asks. While it runs,
the box cannot be changed, the progress line from the sign-in page moves (it stands still under
reduced motion) and the button says Stop. The box and the button are the same two elements all
along and never `disabled`, so that a reader on a keyboard keeps their place (`AskBtn` in
`components/workshop/ui.tsx`).

Links never give an exercise away. On the Board and in the Lab's incidents they appear once the
answer has been seen.

A company's brief is the one place a colour comes from outside. The company is the subject
there, so its brief is bound in its own colour, as a plain cloth book with its name on the cover
and no logo. The colour goes through the dye like every other cloth (`lib/cloth.ts`), so that
the lettering on it can always be read.

## Pages

```
HOME
┌──────────────────────────────────────────────────────────────┐
│ ▮▮╱ mdshelf   Chapters Lab Board Workshop Bench  ⌕ ♪ ◐  Menu │
├──────────────────────────────────────────────────────────────┤
│ Six books on building software           67 chapters, 105 h  │  statement row, Literata lead right
│                                                              │
│ ┃P┃┃S┃┃O┃┃L┃┃G┃┃A┃  (full-height shelf, lamp light)          │  shelf: the hero
│ ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀  │  board
│ Problem Patterns   description…          15 ch · 26 h  Open → │  shelf label follows the turned book
├──────────────────────────────────────────────────────────────┤
│ After reading, practise                                      │  sticky narrative:
│ ┌ Lab ──────┐   ┌──────────── live widget ───────────────┐   │  room index sticks left,
│ │ Board     │   │                                         │   │  each room's live piece
│ │ Workshop  │   └─────────────────────────────────────────┘   │  scrolls on the right
│ │ Bench     │                                                 │
├──────────────────────────────────────────────────────────────┤
│ Contents                                                     │  six columns of contents,
│ [cloth tab] 1 Two Indices                                     │  number flips to an arrow;
│                                                              │  book pages add each chapter's
│                                                              │  own first line beneath its title
├──────────────────────────────────────────────────────────────┤
│ COLOPHON: mdshelf (large)  set in…, bound in…, licence, links │  footer as finale
└──────────────────────────────────────────────────────────────┘

BOOK: cover opened flat (cloth, spine lettering at mega size, cover art), then contents with
leaders and a sticky summary.
CHAPTER: cloth rail with the contents, chapter opener (number in the cloth, title, meta),
practice notes as a ribbon list, drop cap, the page-turn link to the next chapter.
COMPANY BRIEF: the question on a slip; then the company as a cloth cover on the left, what it does
in the lead voice and our nearest pages on the right; then a ruled section for each subject its
engineers write on, their posts on the right and our pages under the subject's name on the left.
404: a gap on the shelf where the book should be, one book leaning into it.
AUTH (sign in, create an account, callback): the heading, three account notes and a shelf of
six cloth spines on the left; the form on a hairline-ruled leaf with a cobalt cloth tab on the
right. Sign in and create an account share the same frame and only swap their words and fields.
Neither page scrolls vertically: the frame fits the viewport at every size, dropping the notes,
shelf and lead as space runs short.
PLAN (and the locked-page paywall): three numbered steps on the left; the plan on a hairline leaf
with a cobalt tab, the price in spine lettering, every included room on a ruled row with a cloth
check, and a wide ink button to buy.
```

## Genericness test

- *Hero over a headline and a black button*: replaced by the shelf as the hero, with the lead
  set in Literata as a shelf label.
- *Four alternating split sections with grey bands*: replaced by one sticky room index.
- *Grey rounded cards*: gone; panels are hairline-ruled leaves, books are square.
- *Colour-swap hovers*: replaced by the flood, the pull-out row and the drawn underline.
- *Wide heavy grotesk on every heading*: replaced by condensed spine lettering for books only
  and a lighter, larger catalogue voice elsewhere.
