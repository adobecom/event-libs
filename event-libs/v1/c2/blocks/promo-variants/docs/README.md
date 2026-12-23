# promo-variants

Alternative hero copy chosen by the URL hash, like the summit.adobe.com pricing page: `/pricing#tapa` and `/pricing#mailing` show a promo heading and description instead of the default ones. First used on the Adobe Summit pricing page.

## Authoring

Put the block in the hero's section, after the hero `Rich Content`:

| Promo Variants | | |
|---|---|---|
| `tapa` | Register by December 31 and save. | Save $600 … with promo code S27TAPA. Pay just $1,695. [Terms ›](/…/fragments/pricing/terms-tapa#terms-tapa) |
| `mailing` | Register by December 31 and save. | Save $600 … with promo code S27ML. … |

- Column 1: the hash, without `#`.
- Column 2: the heading text; it replaces the section's `h1`.
- Column 3: the description; it replaces the paragraph after the `h1`. Links are kept, e.g. a Terms link that opens a modal fragment.

## Behaviour

- The hash is read once, on load, as on the source. Changing it later does nothing until a reload.
- The hero's buttons and eyebrow stay.
- The block never shows. It is removed once read, so without a matching hash the default hero shows.
