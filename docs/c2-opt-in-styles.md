# C2 opt-in page styles

These styles live in `event-libs/v1/c2/styles/c2-global.css`. They only apply on Milo C2 pages (`foundation: c2`), and only when an author adds them. Values and reasons are commented in the CSS.

## How to add them

| Kind | Where |
|---|---|
| Section style | `Section Metadata` → `style`, e.g. `container, two-up, info-grid` |
| Rich Content option | In the block name, e.g. `Rich Content (heading-1, center, page-intro, w-900)` |
| Modal style | In a modal fragment: `Modal Metadata` → `style \| drawer` |

## Section styles

| Style | Effect |
|---|---|
| `info-grid` | Card grids with 56px between rows. `three-up` shows 2 columns from 768px. Photos are 768:610 |
| `media-natural` | Card photos keep their own shape instead of being cropped to 4:3 |
| `media-portrait` | Portrait card photos (309:377) |
| `card-pair` | A centred pair of narrow cards (up to 385px each): 24px titles, grey text, outline-button links |
| `card-hover` | Cards turn black with white text on hover; the whole card is clickable |
| `photo-tile` | Photo tiles that reveal a list on hover |
| `photo-quote` | A quote over a `background` photo |
| `rounded-below` | The next section overlaps this one with rounded top corners |
| `rounded-overlap` | The section before this one gets rounded bottom corners over it |
| `max-width-10` | Content uses 10 of 12 columns, centred |

## Rich Content options

| Option | Effect |
|---|---|
| `page-intro` + `w-800` … `w-1100` | Large page intro (80px heading), capped at that width |
| `small-title` | Small title line above a large headline |
| `inline-list` | A short list without bullets, side by side |
| `list-columns` | A list in two columns |
| `narrow-text` | Paragraphs at most 500px wide, for text over a photo |

## Modal style

| Style | Effect |
|---|---|
| `drawer` | The modal opens as a side panel from the right: 375px wide, 537px from 1024px |

First built for the Adobe Summit migration ([pages](summit-migration/blocks.md)).
