# Blocks

What each Summit page pattern uses. Everything is Milo C2 unless marked **event-libs**.

- Block reference: `event-libs/v1/c2/blocks/<name>/docs/README.md`.
- Style reference: [c2-opt-in-styles.md](../c2-opt-in-styles.md).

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
| Video beside text | `Media` with an Adobe TV link | become-a-sponsor |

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

## New and changed blocks (event-libs)

- **New:** `faq-panel`, `pricing-panel`, `quote-mosaic`, `media-split-hero`, `count-up`.
- **C2 version of an existing block:** `image-links`.
- **Opt-in options:** `event-card` (`media-auto`, `card-fluid`, `card-tile`, `card-rich`, `list-columns`) and `event-carousel` (works with base-cards).
