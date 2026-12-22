# C2 page styles

Summit uses stock Milo with the same Event-libs C2 tokens, breakpoints and video styles as MAX. QA should flag any Summit-specific differences for review.

Test with `?eventlibs=summit-na`.

## Event-libs blocks

| Block | How to author |
|---|---|
| `photo-tile` | `Photo Tile` for the overlay; add `badge-light` for a light badge. Use `media-natural`, `media-portrait`, or `featured, featured-stacked` for the other layouts. |
| `fit-tab` | `Fit Tab (center)` for mobile tabs with equal widths and wrapping labels. |
| `picture-ticker` | `Picture Ticker` for a row of pictures or icons. |

Existing Summit content using `Base Card` with one of these layouts, `Tabs (fit)`, or `Logo Ticker (pictures)` routes to the Event-libs blocks before Milo loads the blocks.

## Section Metadata styles

| Class | What it does | How to author |
|---|---|---|
| `row-gap-xl` | On Summit, 40px between Base Card and Photo Tile rows, including stacked rows on mobile | `style \| …, row-gap-xl` |
| `nav-offset` | On Summit, offsets the first content section below the overlay navigation, with the background extending behind it | `style \| …, nav-offset` |
| `parallax-text-reveal` | Reveals rich-content items on scroll without shifting the section; off for reduced motion | `style \| …, parallax-text-reveal` |
| `photo-quote` | Quote banner over a background photo, Summit sizes | `style \| …, photo-quote` |
| `garage-door-no-shift` | A garage-door photo band that ends the page doesn't shift (no footer overlap) | `style \| …, parallax-garage-door-reveal, garage-door-no-shift` |

Stock Milo's Section Metadata adds the `style` tokens to the section as usual. The opt-in rules live in `event-libs/v1/c2/styles/c2-global.css`. For rounded overlaps, use Milo's `rounded-corners`, `rounded-corners-top` and `rounded-corners-bottom`.
