# Design

**Goal:** match summit.adobe.com at desktop (1440px), tablet (768 and 1024px) and mobile (390px).

- **Base:** Milo C2 (`foundation: c2`) provides fonts (Adobe Clean), type scale, spacing tokens and buttons.
- **Typography and spacing:** Milo C2 tokens as they are. Small differences from the published pages are accepted.
- **Opt-in styles:** Event-libs supplies the Photo Tile variants and Summit section styles. Milo branch `summit-na` supplies the fit tabs and picture logo ticker. See [C2 page styles](../c2-opt-in-styles.md).
- **Spacing:** comes from section metadata (`spacing-*`).
- **Buttons:**
  - **bold** link = filled
  - *italic* link = outline
  - `#_button-fill` = black pill, white on dark sections
- **Checks:** compare each page with the original at those widths before uploading.
