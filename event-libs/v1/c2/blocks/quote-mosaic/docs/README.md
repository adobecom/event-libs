# quote-mosaic

A quote beside columns of photos that drift past each other as the page scrolls.

## Authoring

| Row | Content |
|---|---|
| 1 | The quote as a heading (it may start with “), then the attribution |
| 2 | Three cells, one per photo column |

- Photos are decorative, so leave their alt text empty.
- Use a `dark` section for light text.

## Layout

| Width | Layout |
|---|---|
| Below 768px | Quote above the photos |
| 768px and up | Quote beside the photos |
| 1024px and up | Three columns that move as the page scrolls |

From 1024px the quote and its attribution slide in from the left (60px, 0.3s) the first time the block comes into view, as on the source.

The photos and the quote stay still below 1024px and with reduced motion. First used on the Adobe Summit agenda and online pages.
