# Design

**Goal:** match summit.adobe.com at desktop (1440px), tablet (768 and 1024px) and mobile (390px).

- **Base:** Milo C2 (`foundation: c2`) provides fonts (Adobe Clean), type scale, spacing tokens and buttons.
- **Typography and spacing:** use the shared Event-libs C2 tokens. Record any differences from the design reference during QA.
- **New visual behaviours:** Event-libs blocks and opt-in section styles ([C2 opt-in styles](../c2-opt-in-styles.md)). The QE build uses stock Milo, with no da-bacom-events page CSS.
- **Spacing:** comes from section metadata (`spacing-*`).
- **Buttons:**
  - **bold** link = filled
  - *italic* link = outline
  - `#_button-fill` = black pill, white on dark sections
- **Checks:** compare each page with the original at those widths before uploading.
