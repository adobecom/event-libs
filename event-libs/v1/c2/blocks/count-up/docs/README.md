# count-up

Makes the big stat numbers on base-cards count up from 0 each time they scroll into view.

## Authoring

Put an empty `Count Up` block in the same section, after the stat cards (`Base Card (heading-super)`, with headings like "95%").

## Behaviour

- **What counts:** the first number in each `heading-super` heading. Text around it, such as `%`, `+`, `$` or commas, is kept.
- **When:** about 1.5s, every time the number comes into view. It keeps the final value while out of view.
- **The block itself:** renders nothing and takes no grid cell.
- **Without animation:** search engines, no-JS and reduced-motion users see the authored number.
- **Screen readers:** while the number counts, the heading holds the counting number (hidden from assistive tech) and the final value (visually hidden), so the final value is what is read.

First used on the Adobe Summit attend page.
