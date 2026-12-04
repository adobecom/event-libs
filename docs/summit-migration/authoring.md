# Authoring guide

## How the migration was done

1. **Scope:** the sitemap has 30 URLs, 15 pages and 15 redirects. The 15 pages were grouped into 5 templates.
2. **Import:** for each template, the page parts were mapped to Milo and event-libs blocks, import scripts were written, and all pages were imported and compared with the original.
3. **Extras:** nav and footer, 3 speaker-grid fragments, 537 speaker-bio fragments, 4 hero videos and 11 sponsor logos.
4. **Milo C2:** all pages moved to C2 (`foundation: c2`). Each difference from the original was fixed in the import scripts or in event-libs, then re-imported and checked.
5. **event-libs:**
   - 5 new blocks: `faq-panel`, `pricing-panel`, `quote-mosaic`, `media-split-hero`, `count-up`.
   - C2 support for `image-links`, plus options on `event-card` and `event-carousel`.
   - Visual variants for Milo blocks: Milo branch `summit-na`.
6. **Second round (`/drafts/summit-na/`):** after a front-end review, the pages follow the C2 typography and spacing tokens. The typography and spacing overrides were dropped, and the visual variants moved to a Milo branch.

**Status:** 15 pages are in DA under `/drafts/summit-na/` and previewed; none are published.

**Gaps:** registration and sign-in (out of scope), pricing "Terms" and sponsor detail panels, the sponsor form fields, per-viewport hero videos.

## Before you edit

- Edit in [DA](https://da.live/#/adobecom/da-events/drafts/summit-na), then **Preview**.
- Check the preview with `?eventlibs=summit-na&milolibs=summit-na`, and hard refresh (Cmd+Shift+R).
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
| `Event Carousel` | Empty block before the cards; the cards become one swipeable row |
| `Image Links` (`large` / `medium` / `small`, `ticker`) | Row 1: title. Then one linked logo per cell |
| `Tabs (center)` | Row 1: a list of labels. Row 2: `id`, then the name |
| `FAQ Panel` (`plain` / `nested` / `courses`) | Rows: h3 category, then h4 questions and answers |
| `Pricing Panel` | Row 1: title. Then one row per offer: name, then up to 4 prices |
| `Quote Mosaic` | Row 1: quote and attribution. Row 2: three cells of photos |
| `Media Split Hero` (`media-end`) | One cell with the video or picture, one with the text |
| `Count Up` | Empty block after the stat cards |
| `Modal Metadata` → `style \| drawer` | In a fragment: the modal opens as a side panel (Milo branch) |

Details for each block: `event-libs/v1/c2/blocks/<name>/docs/README.md`.

## Media and fragments

- **Video:** upload the mp4 to `/drafts/summit-na/media/` and preview it. Then link the `…/media_<hash>.mp4` address it redirects to. `content.da.live` links don't play.
- **Images:** paste them in and keep meaningful alt text.
- **Fragments:** in `/drafts/summit-na/fragments/`; speaker bios are in `fragments/speakers/<name>`.
