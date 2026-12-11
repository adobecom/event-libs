# Design

**Goal:** match summit.adobe.com at desktop (1440px), tablet (768 and 1024px) and mobile (390px).

- **Base:** Milo C2 (`foundation: c2`) provides fonts (Adobe Clean), type scale, spacing tokens and buttons.
- **Typography and spacing:** Milo C2 tokens as they are. Small differences from the published pages are accepted.
- **New visual behaviours:** Milo block variants on Milo branch `summit-na` ([c2-opt-in-styles.md](../c2-opt-in-styles.md)), plus the new event-libs blocks. There is no da-events CSS and no event-libs page CSS.
- **Spacing:** comes from section metadata (`spacing-*`).
- **Buttons:**
  - **bold** link = filled
  - *italic* link = outline
  - `#_button-fill` = black pill, white on dark sections
- **Checks:** compare each page with the original at those widths before uploading.
