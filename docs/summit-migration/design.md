# Design

**Goal:** match summit.adobe.com at desktop (1440px), tablet (768 and 1024px) and mobile (390px).

- **Base:** Milo C2 (`foundation: c2`) provides fonts (Adobe Clean), type scale, spacing tokens and buttons.
- **Summit look:** recreated with opt-in styles and blocks in event-libs ([c2-opt-in-styles.md](../c2-opt-in-styles.md)), using values measured on the source. There is no da-events CSS.
- **Spacing:** comes from section metadata (`spacing-*`). A style that bakes in spacing documents why in its CSS.
- **Buttons:**
  - **bold** link = filled
  - *italic* link = outline
  - `#_button-fill` = black pill, white on dark sections
- **Checks:** compare each page with the original at those widths before uploading.
