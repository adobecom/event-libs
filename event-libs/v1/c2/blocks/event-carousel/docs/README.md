# event-carousel

Carousel controls (heading, filter pills, prev/next arrows) for a track of `event-card`
cards. This block only builds the *controls* — the scrollable track itself is a
separate sibling element in the DOM.

## Locating the track

`locateTrack(el)` looks for an existing `.carousel-track` as a previous/next sibling.
If none exists yet, it scans for a run of adjacent `.event-card` siblings (forward, then
backward) and wraps them in a new `.carousel-track` div. This lets the block work
whether the track markup is authored explicitly or the cards are just placed next to
the event-carousel block.

## Milo base-card cards

With the `base-cards` option (`Event Carousel (base-cards)`), the track can also hold Milo C2 `base-card` blocks (e.g. speaker cards that open a bio modal). Without it, only `event-card` blocks are picked up, so a Base Card next to a carousel stays in its own layout:
place the `event-carousel` block directly before the cards, in a section without an `-up` grid
style. `locateTrack`, the arrow scroll step and the resize observer use the `CARD_SELECTOR`
(`.event-card, .base-card` with the option, `.event-card` without). Base-cards have no width of their own, so `event-carousel.css`
sizes them with a peek of the next card (`--carousel-per-view`: 1.5 below 768px, 2.5 from
768px, 4.5 from 1024px, 5.5 from 1600px, 6.5 from 1920px; 8px gaps), keeps the arrows at the
inline end on mobile and keeps the arrow row inside the viewport. Base-cards get `height: auto` so
every card stretches to the tallest one in the row (Milo's `height: 100%` would keep each at its
own content height). For base-card tracks:

- **Bleed:** the track runs edge to edge. The first card starts after a leading gutter
  (`--carousel-gutter`: 16px / 24px from 768px / 12px from 1024px), set as that card's
  `margin-inline-start`. `scroll-padding-inline-start` snaps every card to the gutter, and once
  scrolled, cards pass it and run off the leading edge of the page. The gutter is not track
  padding, so `getLeadingGutter()` stays `0`, the track starts at `scrollLeft` 0 and the
  previous arrow starts disabled.
- **Hover room:** a scrolling track clips in both axes. `--carousel-hover-room` (4px) of
  block and trailing padding keeps the Milo `card-hover` outline (4px) whole, and the track's
  block margins shrink by the same amount (28px + 4px), so the space around the row doesn't change.
- **No paging needed:** when every card fits (cards' span plus the gutter on both sides is at
  most the track width, e.g. 6 speakers at 6.5 per view from 1920px), `updateArrowState` adds
  `is-static` to the track. The cards are centered without the leading gutter and the arrow row is
  hidden. The check uses `--carousel-gutter`, not the first card's margin, so it gives the same
  result whether or not the cards are centered. It runs on every resize.

event-card carousels are unchanged.

## Layout notes

- On tablet and larger viewports (`768px` and up), an `event-carousel` block directly
  inside a section with Section Metadata `style: stretch` or `stretch-right`, or
  inside that section's direct `featured-sessions` block, gets `margin-right: 24px`.
  This leaves a gap at the controls block's physical right edge,
  without changing the section, sibling card track, or other blocks. Mobile and
  `stretch-left` sections keep their existing margins.
- The mobile centered-peek gutter (`padding-inline-start` on `.carousel-track`, see
  `event-carousel.css`) is real padding, so `scrollLeft` never reaches `0` at that breakpoint —
  the first card's resting position already sits past the gutter. `getLeadingGutter()`
  reads that padding so arrow-disabled-state math (`updateArrowState`) accounts for it;
  it's `0` on desktop where there's no such padding.
- `scroll-snap-align` only affects where the browser snaps *after* a scroll gesture —
  it never auto-positions the initial scroll offset. `alignInitialScroll()` sets
  `track.scrollLeft` to the gutter width on load so the peek gutter doesn't render as
  dead blank space in front of the first card.
- The `.carousel-controls` UI (heading/pills/arrows) is desktop-only — hidden below
  900px in CSS. The track itself is a separate sibling, so it keeps scrolling/swiping
  at mobile/tablet regardless; only the controls disappear.
- The 32px vertical margin on `.carousel-track` (28px margin + 4px hover room on base-card tracks) is an engineering-owned, intra-component
  offset (Figma spec: gap between the controls and the card row), not authorable section
  spacing.

## Arrow enable/disable state

`updateArrowState` runs on every `scroll` event, plus is wrapped in a `ResizeObserver`
watching both the track and its first card. The initial synchronous pass runs before
cards are decorated/sized, so `scrollWidth` still equals `clientWidth` and "next" would
wrongly report disabled until the first scroll — the resize observer catches decoration
settling, image loads, and viewport resizes so the state stays correct without requiring
a user scroll first.

Same right-arrow icon SVG is reused for both buttons — "prev" is rotated 180deg via CSS
(`.carousel-arrow-prev`), matching the Figma component (one icon asset, two directions).

## Theme

Light (the default) or dark. Pure CSS, no JS involved — mirrors `event-card.css`'s own
approach. `event-carousel.css` styles `.section.dark .carousel-controls .carousel-arrow`
directly off the ancestor `.section`'s own `dark` class (the same plain class
`decorate.js`'s `applyAreaTheme()`/DA's Section Metadata `style: dark` authoring already
lands on the section) — nothing to configure per block or per link, and no dependency on
`init()` having run yet. The default arrow is a dark/frosted glass circle with a white
icon, built to sit on a light section; the dark-section rules invert that to a
light/frosted circle with a black icon so it stays visible against a dark section
instead. A `dark-carousel` class present on the carousel container itself is honored
too, as a manual override — `event-carousel.css` matches `.carousel-controls.dark-carousel`
the same way.
