# Authoring guide

## How the migration was done

1. **Scope:** the sitemap has 30 URLs, 15 pages and 15 redirects. The 15 pages were grouped into 5 templates.
2. **Import:** for each template, the page parts were mapped to Milo and event-libs blocks, import scripts were written, and all pages were imported and compared with the original.
3. **Extras:** nav and footer, 3 speaker-grid fragments, 537 speaker-bio fragments, 4 hero videos and 11 sponsor logos.
4. **Milo C2:** all pages moved to C2 (`foundation: c2`). Each difference from the original was fixed in the import scripts or in event-libs, then re-imported and checked.
5. **event-libs:**
   - 5 new blocks: `faq-panel`, `pricing-panel`, `quote-mosaic`, `media-split-hero`, `count-up`.
   - C2 support for `image-links`, plus a `base-cards` option on `event-carousel`.
   - Visual variants for Milo blocks: Milo branch `summit-na`.
6. **Second round (`/drafts/summit-na/`):** after a front-end review, the pages follow the C2 typography and spacing tokens. The typography and spacing overrides were dropped, and the visual variants moved to a Milo branch.
7. **da-bacom-events copy (`/drafts/summit/`):**
   - The pages were copied to `adobecom/da-bacom-events`, which is now the working copy.
   - Following the C2 Cards Figma ("Base Cards – 2up"), the home experience tiles became `Base Card`, and 2-up card grids use `grid-width-8`.
   - The home sponsor ribbon became Milo `Logo Ticker`; Milo branch `summit-na` lets it show picture logos.

**Status:** 15 pages are in DA, previewed and not published, in two places:

- `adobecom/da-bacom-events` under `/drafts/summit/`, the working copy.
- `adobecom/da-events` under `/drafts/summit-na/`, which doesn't have the step 7 changes.

**Gaps:** registration and sign-in (out of scope), pricing "Terms" and sponsor detail panels, the sponsor form fields, per-viewport hero videos.

## Before you edit

- Edit in [DA](https://da.live/#/adobecom/da-bacom-events/drafts/summit), then **Preview**.
- Check the preview on the `summit-na` code branch: `https://summit-na--da-bacom-events--adobecom.aem.page/drafts/summit/<page>?eventlibs=summit-na&milolibs=summit-na`, and hard refresh (Cmd+Shift+R).
  - On `main--da-bacom-events`, sections lose their styles until da-bacom-events PR #3 is merged.
  - The DA **Preview** button opens that `main--` address.
- Every page's `Metadata` needs `foundation | c2`, or none of the styles apply.
- Re-importing a page replaces DA edits to it. Agree who owns a page first.

## Buttons

| Type | Result |
|---|---|
| **Bold** link alone in a paragraph | Filled button |
| *Italic* link alone in a paragraph | Outline button |
| `#_button-fill` at the end of the URL | Black pill (white on dark sections) |
| Plain link | Text link |

## Sections

In `Section Metadata` → `style`:

- **Layout:** `container`, `two-up` / `three-up` / `four-up`, `fill-last-row`.
- **Narrower grid:** `grid-width-8` keeps the content to the middle 8 of 12 columns; it needs `container`. All 2-up card grids use it. Milo also has `grid-width-6` and `grid-width-10`.
- **Spacing:** `spacing-xs` … `spacing-5xl`, optionally `-top` / `-bottom`.
- **Look:** `dark`, `scrim`, plus a `background` row (an image, or a video link ending `#_autoplay`).
- **Rounded edges:** `rounded-corners`, `rounded-corners-top`, `rounded-corners-bottom` (Milo).
- **Quote banner:** `photo-quote` (Milo branch).
- **Tabs:** a `tab | <id>, <n>` row makes the section panel *n* of `Tabs` with that `id`.

## Blocks

| Block | Structure |
|---|---|
| `Rich Content (options)` | One cell: eyebrow, heading, text, buttons. Options include `heading-1`, `center` |
| `Base Card (options)` | Cell 1: text and link. Cell 2: image. Variants (Milo branch): `card-hover`, `photo-tile`, `media-natural`, `media-portrait` |
| `Event Carousel (base-cards)` | Empty block before the cards; the base cards become one swipeable row |
| `Image Links` (`large` / `medium` / `small`) | Row 1: title. Then one linked logo per cell |
| `Logo Ticker` | Row 1: one cell with one logo per paragraph (a picture, or a `:icon:`). Row 2: `screen-reader label \|\| play label \|\| pause label`. Put the heading before the block |
| `Tabs (center)` | Row 1: a list of labels. Row 2: `id`, then the name |
| `FAQ Panel` (`plain` / `nested` / `courses`) | Rows: h3 category, then h4 questions and answers |
| `Pricing Panel` | Row 1: title. Then one row per offer: name, then up to 4 prices |
| `Quote Mosaic` | Row 1: quote and attribution. Row 2: three cells of photos |
| `Media Split Hero` (`media-end`) | One cell with the video or picture, one with the text |
| `Count Up` | Empty block after the stat cards |

Details: event-libs blocks in `event-libs/v1/c2/blocks/<name>/docs/README.md`; Milo blocks in `libs/c2/blocks/<name>/` on Milo.

## Media and fragments

- **Video:** upload the mp4 to `/drafts/summit/media/` and preview it. Then link the `…/media_<hash>.mp4` address it redirects to. `content.da.live` links don't play.
- **Images:** paste them in and keep meaningful alt text.
- **Fragments:** in `/drafts/summit/fragments/`; speaker bios are in `fragments/speakers/<name>`.
