# Section spacing

How far apart sections sit on the Summit pages. The rules come from the published adobe.com C2 pages, measured at 375, 768 and 1440px:

- https://www.adobe.com/
- https://www.adobe.com/products/firefly.html
- https://www.adobe.com/acrobat.html
- https://www.adobe.com/products/photoshop.html
- https://www.adobe.com/products/premiere.html
- https://www.adobe.com/acrobat/pdf-and-document-essentials.html
- https://www.adobe.com/creativecloud/creativity-and-design.html
- https://www.adobe.com/creativecloud/pro.html
- https://www.adobe.com/acrobat/acrobat-studio.html
- https://www.adobe.com/acrobat/plans.html

Spacing is set only with the Milo C2 `Section Metadata` → `style` tokens. No block or page CSS adds vertical space.

## Tokens

The values on the Summit branches (`?eventlibs=summit-na&milolibs=summit-na`):

| Token | 375 | 768–1279 | 1280+ | Used for |
|---|---|---|---|---|
| `spacing-xs` | 24 | 24 | 32 | Section intro → its own content |
| `spacing-md` | 24 | 24 | 48 | More rows of the same group |
| `spacing-lg` | 32 | 32 | 64 | Page-title intro → its content; FAQ groups |
| `spacing-xl` | 40 | 80 | 128 | New topic; band edges; end of the page |

On adobe.com, `spacing-3xl` and `spacing-4xl` are also 128px from 1280px, so they're treated as `xl` here. Until event-libs `summit-na`, event-libs' token copy made `spacing-xl` 124px on event pages. It is now 128px, as in Milo.

## What adobe.com does

| Pattern | Tokens on adobe.com | At 1440 |
|---|---|---|
| A new topic (a section intro) | `spacing-xl-top` / `-3xl-top` / `-4xl-top` | 128 above |
| Section intro → its own content | `spacing-xs-bottom` on the intro (sometimes `-2xs`), no top on the content | 32 (24) |
| Page-title intro → its content (plans) | `spacing-xl-top spacing-lg-bottom` | 128 above, 64 below |
| End of a topic | `spacing-3xl-bottom` / `-xl-bottom` | 128 |
| Two sections on the same background | Only one side carries the space | ~128, never 128 + 128 |
| The edge of a dark, photo or colour band | Both sides keep their padding | 128–256 |
| Last section → footer | `spacing-xl-bottom` | 128 |

## Summit rules

Classify each section, then set its top and bottom:

| Section | Top | Bottom |
|---|---|---|
| First section of the page | Unchanged (an opener keeps its own padding) | As below |
| Section with its own background (photo / video / colour `background`, `photo-quote`, `Quote Mosaic`, `Media Split Hero`) | Unchanged | Unchanged |
| **Page-title intro** (`Rich Content (heading-1)`, light) | `spacing-xl` | none |
| **Section intro** (only `Rich Content`, with a heading), or **heading + blocks** in one section | `spacing-xl` | none |
| Content right after its section intro | `spacing-xs` | none |
| Content right after a page-title intro | `spacing-lg` | none |
| More of the same group: card rows, a featured card after its rows, logo tiers, pricing panels | `spacing-md` (FAQ groups: `spacing-lg`) | none |
| Content that starts a new topic without an intro | `spacing-xl` | none |
| Any section whose neighbour has a different background (light ↔ dark, or a band) | `spacing-xl` on that side | `spacing-xl` on that side |
| Last section of the page | | `spacing-xl` |

Two consequences:

- **One side only.** Between two sections on the same background, the space is the next section's top. The previous section has no bottom.
- **Bands keep both sides.** A dark or photo band has its own padding, and the light section next to it keeps its own too, so text never touches the band's edge.

Examples:

- Become a sponsor: page intro → "Sponsorship interest form" (new topic) 128px; → "Why sponsor Adobe Summit" (new topic) 128px; then the footer after 128px.
- Home: "Experience everything…" intro → first card row 32px; → featured card 48px; → next card row 48px.
- Pricing: page intro → pass cards 64px; → pricing panels 48px.

## How it's applied

The import applies the rules to every page (`summit-review-r1.js`, `normalizeSpacing`), so a re-import keeps them. The import decides which content starts a new topic (an `xl` top) and which rows belong to the same group (`md` / `lg`). The rule pass then sets all spacing tokens from that. Fragments (speaker bios, speaker grids) keep their own spacing.

## Measured result

All 15 pages, gaps between the content of neighbouring sections:

| Pattern | 375 | 768 | 1440 |
|---|---|---|---|
| Section intro → content | 24 | 24 | 32 |
| Page-title intro → content | 32 | 32 | 64 |
| New topic | 40 | 80 | 128 |
| Same group | 24 | 24 | 48 (FAQ groups 64) |
| Band edges | 40–172 | 80–376 | 128–392 (band padding on both sides) |

Known exception: under the home speaker carousel, the gap is 128px plus the carousel's own 28px margin under its cards.

## Differences from the design review handoff

The handoff (B7) asked for at least `spacing-lg` between an intro and its cards. These rules follow adobe.com's `spacing-xs` (32px) instead.
