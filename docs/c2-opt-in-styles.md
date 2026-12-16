# C2 page styles

Pages follow the Milo C2 typography and spacing tokens. Generic, tokenized visual variants are Milo block options on Milo branch `summit-na`, to be contributed back to Milo. Summit-only styles are opt-in classes in `event-libs/v1/c2/styles/c2-global.css` (moved there after the Milo PR #7308 review). Nothing changes unless the class or option is authored.

Test with `?eventlibs=summit-na&milolibs=summit-na`.

## Milo branch `summit-na` (generic)

| Option | Milo file | How to author |
|---|---|---|
| `card-hover` | `libs/c2/blocks/base-card/base-card.css` | `Base Card (card-hover)` |
| `photo-tile` | same (neutral badge) | `Base Card (photo-tile)` |
| `media-natural`, `media-portrait` | same | `Base Card (media-natural)` |
| `featured-stacked` | same + `base-card.js` | `Base Card (featured, featured-stacked)` |
| `list-aside` | same | `Base Card (featured, list-aside)` |
| `row-gap-xl` | `base-card.css`, `section-metadata.css` | `Section Metadata` → `style \| …, row-gap-xl` |
| `nav-offset`, `parallax-text-reveal` | `libs/c2/blocks/section-metadata/section-metadata.css` | `style \| …, nav-offset` |
| `show-more`, `show-more-step`, `show-more-label` | `section-metadata.js` | rows in `Section Metadata` |
| `fit` | `libs/c2/blocks/tabs/tabs.css` | `Tabs (center, fit)` |
| `pictures` | `libs/c2/blocks/logo-ticker/logo-ticker.js` | `Logo Ticker (pictures)` |

## event-libs `c2-global.css` (Summit only)

| Class | What it does | How to author |
|---|---|---|
| `photo-quote` | Quote banner over a background photo, Summit sizes | `style \| …, photo-quote` |
| `speaker-bio` | Speaker modal spacing | `style \| …, speaker-bio` (speaker-bio fragments) |
| `photo-tile` badge colours | Blue badge, white with `badge-light`; two tiles in a four-up row centred | `Base Card (photo-tile, badge-light)` |
| `garage-door-no-shift` | A garage-door photo band that ends the page doesn't shift (no footer overlap) | `style \| …, parallax-garage-door-reveal, garage-door-no-shift` |

For rounded overlaps, use Milo's own section styles: `rounded-corners`, `rounded-corners-top` and `rounded-corners-bottom`.
