# pricing-panel

C2 pricing panel: a grey panel with a title, then one row per offer (pass, ticket, plan) with up to four prices.

## Authoring

| Pricing Panel |  |  |  |  |
| --- | --- | --- | --- | --- |
| heading + optional note (one cell) | | | | |
| offer name (first paragraph) + note | price (first paragraph) + label | price + label | … | (up to 4 prices) |

- A price label can carry emphasis, for example `<strong>Early Bird</strong> thru Dec 31`.

## Layout

- Rows alternate white / panel grey.
- From 1024px the prices line up in four right-aligned columns; a row with fewer prices fills the last columns.
- Below 1024px the prices wrap under the offer name (a single price stays beside it).

First built for the Adobe Summit migration POC (`/na/pricing`: full conference passes, preconference and add-ons).
