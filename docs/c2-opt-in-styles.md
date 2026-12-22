# C2 page styles

Summit pages follow Milo C2 typography and spacing tokens. The variants below apply only when the class or option is authored.

Preview with `?eventlibs=summit-na-lean&milolibs=summit-na`.

## Milo branch `summit-na`

| Option | Milo file | How to author |
|---|---|---|
| `fit` | `libs/c2/blocks/tabs/tabs.css` | `Tabs (center, fit)` |
| `pictures` | `libs/c2/blocks/logo-ticker/logo-ticker.js` | `Logo Ticker (pictures)` |

## Event-libs Photo Tile

On `/summit/` and `/drafts/summit/`, Event-libs routes the following `Base Card` variants through `photo-tile`, which uses Milo's standard Base Card markup. Keep the existing authored block names and two-cell structure; unqualified `Base Card` blocks stay with Milo.

| How to author | What it does |
|---|---|
| `Base Card (photo-tile)` or `Base Card (photo-tile, badge-light)` | Photo overlay with a badge and a schedule revealed on hover or focus; the schedule is visible on touch. Use `badge-light` for a white badge. |
| `Base Card (media-natural)` | Preserves the image's natural aspect ratio. |
| `Base Card (media-portrait)` | Crops the image for portrait cards. |
| `Base Card (featured, featured-stacked)` | Stacks the copy under the featured image and disables the image zoom. |

## Event-libs section styles

Use the existing Milo `Section Metadata` block and comma-separated `style` row. Milo still decorates the section; Event-libs applies the opted-in classes from `event-libs/v1/c2/styles/c2-global.css`.

| Class | What it does | How to author |
|---|---|---|
| `row-gap-xl` | Keeps the card row gap across widths, including stacked card grids on phones | `style \| …, row-gap-xl` |
| `nav-offset` | Offsets the first section below the overlay navigation without moving its background down | `style \| …, nav-offset` |
| `parallax-text-reveal` | Reveals a heading group without shifting the section; inactive for reduced motion or without scroll-timeline support | `style \| …, parallax-text-reveal` |
| `photo-quote` | Quote banner over a background photo, Summit sizes | `style \| …, photo-quote` |
| `garage-door-no-shift` | A garage-door photo band that ends the page doesn't shift (no footer overlap) | `style \| …, parallax-garage-door-reveal, garage-door-no-shift` |

For rounded overlaps, use Milo's own section styles: `rounded-corners`, `rounded-corners-top` and `rounded-corners-bottom`.
