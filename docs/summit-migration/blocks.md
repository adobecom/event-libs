# Blocks

What each Summit page pattern uses. Everything is Milo C2 unless marked **event-libs**.

- Block reference: `event-libs/v1/c2/blocks/<name>/docs/README.md`.
- Style reference: [c2-opt-in-styles.md](../c2-opt-in-styles.md).

## Report

Counted from the migrated content: 15 pages, nav, footer and fragments.

| # | Category | Count | Blocks |
|---|---|---|---|
| 1 | Milo blocks used as is | 10 | `rich-content`, `base-card`, `tabs`, `aside-c2`, `modal`, `fragment`, `section-metadata`, `metadata`, `global-navigation`, `global-footer` |
| 2 | event-libs blocks used as is | 0 | Every event-libs block used needed C2 support or new options (see 4) |
| 3 | Variations on Milo blocks | 16 | Opt-in styles in event-libs `c2-global.css` (below) |
| 4 | Variations on event-libs blocks | 3 | `image-links`, `event-card`, `event-carousel` (below) |
| 5 | Net new blocks | 5 | `faq-panel`, `pricing-panel`, `quote-mosaic`, `media-split-hero`, `count-up` (below) |

### Variations on Milo blocks (16)

| Milo block | Variations | Why |
|---|---|---|
| `rich-content` | `page-intro` (+ `w-800`…`w-1100`), `small-title`, `inline-list`, `list-columns`, `narrow-text` | Source intro sizes, widths and list layouts |
| `base-card` (section styles) | `info-grid`, `media-natural`, `media-portrait`, `card-pair`, `card-hover`, `photo-tile` | Source grid spacing, photo shapes, hover and tile looks |
| Section (`section-metadata`) | `photo-quote`, `rounded-below`, `rounded-overlap`, `max-width-10` | Quote banners, rounded overlaps, narrower content |
| `modal` | `drawer` | Speaker bios open as a side panel |

### Variations on event-libs blocks (3)

| Block | Variation | Why |
|---|---|---|
| `image-links` | New C2 version: `large` / `medium` / `small`, `ticker` | Only a C1 version existed; sponsor grids and the scrolling logo ribbon |
| `event-card` | `media-auto`, `card-fluid`, `card-tile`, `card-rich`, `list-columns` | Experience tiles with uncropped photos and rich text |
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
| Photo or video opener with Register | `Rich Content (heading-1, center)` in a `dark, scrim` section with a `background`; photo openers add **`rounded-below`** | `/na`, attend, certifications, preconference |
| Home hero title and dates | `Rich Content` with **`small-title`**, **`inline-list`** | `/na` |
| Online opener: video beside a red panel | **`Media Split Hero`** | faq/online, speakers/online, sponsors/online |
| Page intro (eyebrow, big heading, text) | `Rich Content (…, page-intro, w-800…w-1100)` | agenda, pricing, sponsors, summit-online, hotels |
| Card grid | `Base Card` in `two-up` / `three-up` sections with **`info-grid`**; wide banner cards add **`media-natural`** | agenda, summit-online, attend, certifications, preconference |
| Hotel cards | `Base Card` with **`card-pair`** | hotels |
| Agenda day tiles, in-person / online toggle | `Base Card` with **`photo-tile`**, plus `Tabs (center)` | agenda |
| Featured speakers row | **`Event Carousel`** + `Base Card`, with **`media-portrait`** and **`card-hover`** | `/na` |
| Speaker grid with bio panel | `Base Card` with **`card-hover`**; each bio is a fragment with **`drawer`** | `/na`, speakers/online |
| Experience tiles | **`Event Card (media-auto, card-fluid, card-tile, card-rich)`** | `/na` |
| Sponsor logos, scrolling ribbon | **`Image Links`** (`large` / `medium` / `small`, `ticker`) | `/na`, sponsors, sponsors/online |
| Stats that count up | `Base Card (heading-super)` + **`Count Up`** | attend |
| Quote over a photo | **`photo-quote`** section | attend, pricing |
| Quote beside a photo mosaic | **`Quote Mosaic`** | agenda, summit-online |
| Dark promo band | `dark` section with **`rounded-overlap`**, **`list-columns`**, **`max-width-10`** | agenda, summit-online |
| Pricing passes | **`Pricing Panel`** | pricing |
| FAQ groups | **`FAQ Panel`** (`plain` on the online page) | faq, faq/online |
| Certification exams | **`FAQ Panel (nested)`** | certifications |
| Course lists | **`FAQ Panel (courses)`** | preconference |
| Text over a photo band | `Rich Content (heading-3, narrow-text)` | hotels |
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
