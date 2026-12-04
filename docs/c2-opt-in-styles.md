# C2 page styles

`event-libs/v1/c2/styles/c2-global.css` holds no opt-in page styles on this branch. Pages follow the Milo C2 typography and spacing tokens. New visual behaviours are Milo block variants on Milo branch `summit-na`, to be contributed back to Milo.

Test with `?milolibs=summit-na`.

| Variant | Milo file | How to author |
|---|---|---|
| `card-hover` | `libs/c2/blocks/base-card/base-card.css` | `Base Card (card-hover)` |
| `photo-tile` (+ `badge-light`) | same | `Base Card (photo-tile)` |
| `media-natural` | same | `Base Card (media-natural)` |
| `media-portrait` | same | `Base Card (media-portrait)` |
| `drawer` | `libs/c2/blocks/modal/modal.css` | In a modal fragment: `Modal Metadata` → `style \| drawer` |
| `photo-quote` | `libs/c2/blocks/section-metadata/section-metadata.css` | `Section Metadata` → `style \| …, photo-quote` |

For rounded overlaps, use Milo's own section styles: `rounded-corners`, `rounded-corners-top` and `rounded-corners-bottom`.
