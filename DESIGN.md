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
grows from a true fact the site already shows. From C it keeps one detail: a book's thickness,
and the length of the bar in its contents, both come from real minutes.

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
  would blur) and the pages around it just fade. The header never moves.
- Idle: the lamp drifts slowly over the shelf when the pointer is still. Off under reduced
  motion, where the shelf is still and fully legible.
- Reduced motion: no smooth scroll, no page turns, no sway in the lamp (it hangs still over the
  book that faces you), and books swap covers instantly instead of turning. All content visible.

## Pages

```
HOME
┌──────────────────────────────────────────────────────────────┐
│ ▮▮▮ mdshelf   Chapters Lab Board Workshop Bench   ⌕  ◐  Menu │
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
│ [cloth tab] 1 Two Indices ………………… 108                       │  dot leaders, tabular minutes
├──────────────────────────────────────────────────────────────┤
│ COLOPHON: mdshelf (large)  set in…, bound in…, licence, links │  footer as finale
└──────────────────────────────────────────────────────────────┘

BOOK: cover opened flat (cloth, spine lettering at mega size, cover art), then contents with
leaders and a sticky summary.
CHAPTER: cloth rail with the contents, chapter opener (number in the cloth, title, meta),
practice notes as a ribbon list, drop cap, the page-turn link to the next chapter.
404: a gap on the shelf where the book should be, one book leaning into it.
```

## Genericness test

- *Hero over a headline and a black button*: replaced by the shelf as the hero, with the lead
  set in Literata as a shelf label.
- *Four alternating split sections with grey bands*: replaced by one sticky room index.
- *Grey rounded cards*: gone; panels are hairline-ruled leaves, books are square.
- *Colour-swap hovers*: replaced by the flood, the pull-out row and the drawn underline.
- *Wide heavy grotesk on every heading*: replaced by condensed spine lettering for books only
  and a lighter, larger catalogue voice elsewhere.
