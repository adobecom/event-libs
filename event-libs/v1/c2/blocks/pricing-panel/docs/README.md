# pricing-panel

A grey pricing panel with one row per offer, such as a pass, ticket or plan, and up to four prices.

## Authoring

| Row | Content |
|---|---|
| Title (first row) | Heading and an optional note |
| Offer | Cell 1: name, then a note. Then up to 4 cells, each with a price and its label (e.g. `**Early Bird** thru Dec 31`) |

## Layout

- Rows alternate white and grey.
- From 1024px, prices sit right-aligned beside the offer name. Four prices share three quarters of the row; three take at least 56%.
- Below 1024px, prices wrap under the offer name. Three prices sit in columns as wide as their prices, 50px apart, from 600px; two prices sit at both ends of the row below 768px and 115px apart from 768px (130px from 1440px). A single price goes under the text below 768px.
- An amount ("$1,695 per pass") never wraps; below 1024px the tier name ("Early Bird thru Dec 31") is its own line.

First used on the Adobe Summit pricing page.
