# C2 opt-in page styles

`event-libs/v1/c2/styles/c2-global.css` is loaded on every Milo C2 page (`foundation: c2`) that uses event-libs. Besides a few global fixes, it holds **opt-in** styles: each one changes nothing unless an author adds it. All rules are scoped to `:root:has(meta[name="foundation"][content="c2"])`, so C1 pages are never affected. Values and the reasons for each are documented next to the rule in the CSS.

How to author them:

- **Section styles:** add the name to the section's `Section Metadata` → `style` row, for example `style | container, two-up, info-grid`.
- **Rich Content options:** add the name to the block's options, for example `Rich Content (heading-1, center, page-intro, w-900)`.
- **Modal style:** in a modal fragment, `Modal Metadata` → `style | drawer`.

## Section styles

| Style | Effect |
| --- | --- |
| `info-grid` | Card grids (`two-up` / `three-up` / `four-up`) with 56px between rows from 768px; `three-up` shows 2 columns from 768px and 3 from 1024px; card photos in a 768:610 shape. With `media-natural`, photos keep their own shape instead. |
| `media-natural` | Base-card photos keep their own shape instead of Milo's 4:3 crop (for example a wide banner card spanning a `two-up, fill-last-row` grid). A 4:3 placeholder is kept until the photo loads, so lazy-loaded photos still load. |
| `media-portrait` | Base-card photos in a portrait 309:377 shape (for example speaker cards). |
| `card-pair` | A `two-up` base-card section as a centred pair of cards at most 385px wide (22px apart), 385:400 photos, card links as outlined pill buttons. |
| `card-hover` | Base-cards turn black with white text and a "+" icon on hover; the whole card is clickable. |
| `photo-tile` | Base-cards as photo tiles (eyebrow badge, heading on the photo, a list revealed over a dark overlay on hover / focus, always visible without hover). Two tiles in a `four-up` grid sit in the middle columns. |
| `photo-quote` | A quote banner over a `background` photo: banner height per breakpoint, quote kept clear of the photo's subject, hanging opening quote mark. |
| `rounded-below` | On a photo or dark opener: the next section overlaps its bottom edge with 32px rounded top corners. |
| `rounded-overlap` | On a dark band: the section before it gets 32px rounded bottom corners over the band. |
| `max-width-10` | With `container`: content uses 10 of the 12 grid columns, centred, from 768px. |

## Rich Content options

| Option | Effect |
| --- | --- |
| `page-intro` (+ `w-800`, `w-900`, `w-1000` or `w-1100`) | Page intro typography: eyebrow 16px/800 grey, heading 80px from 768px with normal wrapping, description 16/18/20px; `w-<px>` caps the intro width from 1024px. |
| `small-title` | The first heading becomes a small 16px title line and the paragraph after it a large headline (40px, 48px from 768px). The heading keeps its level for SEO. |
| `inline-list` | A short list of facts without bullets, side by side (36px apart) from 768px. |
| `list-columns` | A list in two 375px columns from 768px. |
| `narrow-text` | Paragraphs at most 500px wide from 1024px (for text over a photo). |

## Modal style

| Style | Effect |
| --- | --- |
| `drawer` | The modal opens as a full-height panel sliding in from the right over a dark curtain (375px wide below 1024px, 537px from 1024px) instead of a centred dialog; its content scrolls inside. |

## Notes

- Some styles bake in spacing (row gaps, overlap borders). These are documented exceptions to the "no hard-coded vertical spacing" rule; each is explained in the CSS.
- Selectors avoid direct-child and sibling combinators on editable elements, so they also work in the DA quick-edit canvas.
- First built for the Adobe Summit migration POC; see `docs/summit-migration/blocks.md` for the pages that use each style.
