# Blocks

What each Summit page pattern uses. Everything is Milo C2 unless marked **event-libs** or **Milo branch**.

- **event-libs blocks:** `event-libs/v1/c2/blocks/<name>/docs/README.md`.
- **Milo branch variants:** Milo branch `summit-na`, in `libs/c2/blocks/base-card`, `section-metadata` and `logo-ticker`.
- **Typography and spacing:** follow the Milo C2 tokens; no overrides.

## Report

Counted from the migrated content in `/drafts/summit-na/`: 15 pages, nav, footer and fragments.

| # | Category | Count | Blocks |
|---|---|---|---|
| 1 | Milo blocks used as is | 10 | `rich-content`, `base-card`, `tabs`, `aside-c2`, `modal`, `fragment`, `section-metadata` (incl. `rounded-corners`, `rounded-corners-bottom`, `grid-width-8`), `metadata`, `global-navigation`, `global-footer` |
| 2 | event-libs blocks used as is | 0 | Every event-libs block used needed C2 support or new options (see 4) |
| 3 | Variations on Milo blocks | 6 | Variants on Milo branch `summit-na` (below), for contribution back to Milo |
| 4 | Variations on event-libs blocks | 2 | `image-links`, `event-carousel` (below) |
| 5 | Net new blocks | 5 | `faq-panel`, `pricing-panel`, `quote-mosaic`, `media-split-hero`, `count-up` (below) |

### Variations on Milo blocks (6, Milo branch `summit-na`)

| Milo block | Variant | Why |
|---|---|---|
| `base-card` | `card-hover` | Black card with a "+" icon on hover / focus; the whole card opens the bio |
| `base-card` | `photo-tile` (+ `badge-light`) | Tall photo tile with a badge; the schedule appears on hover |
| `base-card` | `media-natural` | The photo keeps its own shape (wide banner cards) |
| `base-card` | `media-portrait` | Portrait speaker photos |
| Section | `photo-quote` | Quote banner over a background photo |
| `logo-ticker` | Picture logos | The block only read icons from the federal icon set, which has no sponsor logos. The logo row now also takes pictures |

Also on the branch: a `base-card` fix that keeps authored buttons centred.

**Dropped:** these styles only tuned typography or spacing to match the published pages, so the pages now follow C2. They were `page-intro`, `w-800`…`w-1100`, `small-title`, `inline-list`, `list-columns`, `narrow-text`, `info-grid`, `card-pair` and `max-width-10`. The rounded overlaps use Milo's own `rounded-corners` styles.

### Variations on event-libs blocks (2)

| Block | Variation | Why |
|---|---|---|
| `image-links` | New C2 version: `large` / `medium` / `small` | Only a C1 version existed; sponsor grids. Its `ticker` option is no longer used: the home ribbon is Milo `logo-ticker` |
| `event-carousel` | Works with Milo `base-card` | Featured speakers row with arrows |

### Net new blocks (5)

| Block | Pages | Why nothing existing fit |
|---|---|---|
| `faq-panel` | faq, faq/online, certifications, preconference | Milo `faq` always opens its first item and has no categories, nested rows or course rows |
| `pricing-panel` | pricing | No Milo or event-libs block lays out offers with several price columns |
| `quote-mosaic` | agenda, summit-online | No block animates photo columns on scroll; Milo `quote` / `social-proof` show one image |
| `media-split-hero` | faq/online, speakers/online, sponsors/online | Milo openers put text over the video; the source puts the video beside a solid panel |
| `count-up` | attend | No Milo or event-libs block animates numbers |

## Page patterns

| Pattern | Block or style | Pages |
|---|---|---|
| Photo or video opener with Register | `Rich Content (heading-1, center)` in a `dark, scrim` section with a `background`; photo openers add `rounded-corners-bottom` | home, attend, certifications, preconference |
| Online opener: video beside a red panel | **`Media Split Hero`** | faq/online, speakers/online, sponsors/online |
| Page intro | `Rich Content (heading-1, center)` | agenda, pricing, sponsors, summit-online, hotels |
| Card grid | `Base Card` in `two-up` / `three-up` sections; wide banner cards are **`Base Card (media-natural)`**. 2-up grids add `grid-width-8` (8 of 12 columns, from the C2 Cards Figma "Base Cards – 2up") | home, agenda, summit-online, attend, certifications, preconference, pricing |
| Hotel cards | `Base Card` in a `two-up, grid-width-8` section | hotels |
| Agenda day tiles, in-person / online toggle | **`Base Card (photo-tile)`** + `Tabs (center)` | agenda |
| Featured speakers row | **`Event Carousel`** + **`Base Card (media-portrait, card-hover)`** | home |
| Speaker grid with bios | **`Base Card (card-hover)`**; each bio is a fragment that opens in Milo's standard modal | home, speakers/online |
| Experience tiles | `Base Card` in `two-up, grid-width-8` sections, styled like the C2 Cards Figma; the wide card is **`Base Card (media-natural)`** with a plain topic list | home |
| Sponsor logo grids | **`Image Links`** (`large` / `medium` / `small`) | sponsors, sponsors/online |
| Scrolling sponsor ribbon | `Rich Content (center)` heading, then **`Logo Ticker`** with picture logos | home |
| Stats that count up | `Base Card (heading-super)` + **`Count Up`** | attend |
| Quote over a photo | **`photo-quote`** section | attend, pricing |
| Quote beside a photo mosaic | **`Quote Mosaic`** | agenda, summit-online |
| Dark promo band | `dark` section with `rounded-corners` | agenda, summit-online |
| Pricing passes | **`Pricing Panel`** | pricing |
| FAQ groups | **`FAQ Panel`** (`plain` on the online page) | faq, faq/online |
| Certification exams | **`FAQ Panel (nested)`** | certifications |
| Course lists | **`FAQ Panel (courses)`** | preconference |
| Text over a photo band | `Rich Content (heading-3)` | hotels |
| Video beside text | `Aside (media-first)` with an Adobe TV video | become-a-sponsor, thank-you |

## Still missing

| Gap | What the page does instead |
|---|---|
| Registration, sign-in, live sessions (out of scope) | Links to summit.adobe.com |
| Pricing "Terms" side panels | Not migrated |
| Sponsor detail side panels | Logos link to the sponsor's site |
| Sponsor interest form fields | Heading and intro only |
| Speaker search and filters | Full list, in 3 fragments |
| Tablet / mobile hero videos, personalised offer text | Desktop video everywhere; default text only |
| Pricing quote carousel | One slide |
