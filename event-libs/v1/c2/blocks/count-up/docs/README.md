# count-up

C2 behaviour-only block: the big stat numbers of the Milo C2 base-cards in the same section count up from 0 each time they come into view.

## Authoring

An empty `Count Up` block in the section, after the stat cards:

| Count Up |
| --- |
| |

- Targets: base-card headings with `heading-super` (for example `Base Card (heading-super)` cards whose heading is "95%").
- The first number in the heading is animated; text around it (`%`, `+`, `$`, grouping commas, decimals) is kept.
- The block renders nothing (hidden, so it takes no grid cell in a `four-up` section).

## Behaviour

- Each number counts 0 → value in about 1.5s (linear) when any part of it enters the viewport, and again every time it comes back into view; it keeps its final value while out of view. A restart replaces a count still running.
- The authored value is what search engines, no-JS and reduced-motion users get; while counting, the heading carries the final value as its accessible name.

First built for the Adobe Summit migration POC (`/na/attend` attendee stats).
