# Authoring guide

## How the migration was done

1. **Scope:** the sitemap has 30 URLs, 15 pages and 15 redirects. The 15 pages were grouped into 5 templates.
2. **Import:** for each template, the page parts were mapped to Milo and event-libs blocks, import scripts were written, and all pages were imported and compared with the original.
3. **Extras:** nav and footer, 3 speaker-grid fragments, 537 speaker-bio fragments, 4 hero videos and 11 sponsor logos.
4. **Milo C2:** all pages moved to C2 (`foundation: c2`). Each difference from the original was fixed in the import scripts or in event-libs, then re-imported and checked.
5. **event-libs:**
   - 5 new blocks: `faq-panel`, `pricing-panel`, `quote-mosaic`, `media-split-hero`, `count-up`.
   - C2 support for `image-links`, plus a `base-cards` option on `event-carousel`.
   - Visual variants for Milo blocks: Milo branch `summit-na`.
6. **Second round (`/drafts/summit-na/`):** after a front-end review, the pages follow the C2 typography and spacing tokens. The typography and spacing overrides were dropped, and the visual variants moved to a Milo branch.
7. **da-bacom-events copy (`/drafts/summit/`):**
   - The pages were copied to `adobecom/da-bacom-events`, which is now the working copy.
   - Following the C2 Cards Figma ("Base Cards – 2up"), the home experience tiles became `Base Card`.
   - The home sponsor ribbon became Milo `Logo Ticker`; Milo branch `summit-na` lets it show picture logos.
8. **Design review round 1** ("Summit 27 Pre-Event Site - Round 1"): every comment was applied as a pattern on all 15 pages. See [Design review rules](#design-review-rules).
   - Content: nav, footer, marquee, buttons, sponsors band, `narrow`, `featured`, `grid-width-6` and spacing, through the import scripts.
   - event-libs `event-carousel`: hover outline room, cards running off the left edge, centred cards when no paging is needed.
   - Milo branch `summit-na`: `speaker-bio` modal spacing, and the `featured` card layout for a list.
9. **Prototype review, batch 1** (fix list of 2026-12-15, against the C2 home prototype and six page rebuilds):
   - Milo branch `summit-na`: `nav-offset` (first section below the nav), `Tabs (fit)`, gaps between stacked cards on phones, 40px between card rows at every width.
   - event-libs `faq-panel`: deep links, row states, open and close animation.
   - Content: card actions as links, light openers on faq/online and speakers/online, closed "Top questions" rows, no empty last section, link and label fixes.
10. **Prototype review, batch 2:**
   - Milo branch `summit-na`: `parallax-text-reveal`, `Base Card (featured, featured-stacked)`, `show-more-step`, keyboard focus on photo tiles, no section shift when a garage-door band ends the page.
   - event-libs: `count-up` reads the final value to screen readers, `quote-mosaic` quote slide-in, `pricing-panel` price columns.
   - Content: white panels with rounded corners at the photo openers and above the quote bands, heading reveals, `#000` dark bands, stacked featured cards, speakers shown 12 at a time.
11. **Milo PR #7308 review:** every Milo branch change is opt-in (nothing changes on other pages unless authored). The global row gap and mobile grid became `row-gap-xl`, the featured list layout `list-aside`, `stacked` became `featured-stacked`, Logo Ticker pictures need `pictures`. Summit-only styles moved to event-libs `c2-global.css` (`photo-quote`, `speaker-bio`, photo-tile badge colours, `garage-door-no-shift`). The inline-fragment id fix left core Milo (duplicate speaker ids are open again, SPKON-14).

12. **Pricing REBUILD files:** the pricing Terms panels became fragments (`fragments/pricing/terms-group`, `terms-tapa`, `terms-mailing`) opened in the Milo modal, the hero promo copy for `#tapa` / `#mailing` became the `Promo Variants` block (event-libs), and the photo-quote text inset follows the rebuild (attend, pricing). The rebuild's page CSS (raw px spacing, 900px hero, its own off-canvas dialog) was not used: Milo C2 as on adobe.com (design team, 2026-12-16).
13. **Why-attend REBUILD files:** the attend, certifications and preconference heroes now use the live photo crops per width (section background: phone, tablet, desktop). The rebuild's page CSS (band heights, spacing, quote overlap, source line type) was not used: Milo C2 as on adobe.com.
14. **Preconference REBUILD files:** copy and session ids already matched the live page. FAQ Panel deep links now land below the sticky navigation (all FAQ Panel pages). The rebuild's page CSS (columns, spacing, a phone crop for the certifications promo) was not used: Milo C2 as on adobe.com.
15. **Hotels REBUILD files:** the health and safety band uses the live photo crops per width, and the Venetian map and LVCVA links open in a new window (`#_blank`), as on live. The rebuild's page CSS (792px card grid, 1100px hero, raw px spacing) was not used: Milo C2 as on adobe.com.
16. **Certifications REBUILD files:** copy, links and all 27 exam ids already matched the live page; nested exam deep links open their category and land below the navigation. The rebuild's page CSS (columns, spacing) was not used: Milo C2 as on adobe.com.
17. **Agenda REBUILD files:** copy, links and the Awards photo crops already matched the live page; the Awards "Learn more" now opens in a new window (`#_blank`), as on live. The rebuild's page CSS (1200 / 1360px containers, per-card stagger offsets, raw px spacing) was not used: Milo C2 as on adobe.com.

**Status:** 15 pages are in DA, previewed and not published, in two places:

- `adobecom/da-bacom-events` under `/drafts/summit/`, the working copy.
- `adobecom/da-events` under `/drafts/summit-na/`, which doesn't have the step 7 and 8 changes.

**Gaps:** registration and sign-in (out of scope), sponsor detail panels, per-viewport hero videos. Open review items are in [blocks.md](blocks.md#still-missing).

## Before you edit

- Edit in [DA](https://da.live/#/adobecom/da-bacom-events/drafts/summit), then **Preview**.
- Check the preview with the Summit branches: `https://main--da-bacom-events--adobecom.aem.page/drafts/summit/<page>?eventlibs=summit-na&milolibs=summit-na`, and hard refresh (Cmd+Shift+R).
  - The preview needs an `@adobe.com` sign-in (AEM Sidekick).
  - Without `?eventlibs=summit-na&milolibs=summit-na` the Summit blocks and Milo variants don't load.
- Every page's `Metadata` needs `foundation | c2`, or none of the styles apply. Every page also has `universal-nav | profile, appswitcher`.
- Re-importing a page replaces DA edits to it. Agree who owns a page first.
- Milo branch `summit-na` also receives merges from Milo `stage`. After a merge, check the pages again: one merge changed `fill-last-row`, and the featured cards moved into their own sections.

## Design review rules

Apply these to every page and every new section.

| Topic | Rule |
|---|---|
| Marquee | Eyebrow as a plain paragraph, then the H1 statement headline, then the description, dates (one paragraph, a line break between them, no bullets), CTA and supplemental text |
| Rich-content width | Every marquee (`heading-1`) and every centred intro gets `narrow` (heading 800px, body 515px on desktop) or `narrow-xs` for very short intros |
| Buttons on dark | No blue buttons on `dark` / `scrim` sections: the primary action is bold + `#_button-fill` (white filled), others are italic (white outline) |
| 2-up cards | `Base Card` in `container, two-up, grid-width-6`. `grid-width-8` is a fixed 1280px, wider than the content at 1440, so it doesn't narrow anything below about 1540px |
| Full-row card | `Base Card (featured)` in its own `container, grid-width-6` section, not a lone card in a `two-up` grid: Milo applies `fill-last-row` only between 768 and 1279px |
| Spacing | Follow [spacing.md](spacing.md): a new topic `spacing-xl` (40 / 80 / 128px), a section intro to its own content `spacing-xs` (24 / 24 / 32px), a page-title intro to its content `spacing-lg`, more of the same group `spacing-md`, the last section `spacing-xl` bottom. Only one side carries the space between same-background sections; bands keep their own padding |
| Sponsors band | Light band (`background \| #f8f8f8`) directly above the footer: centred heading, "View all sponsors" (filled) and "Become a sponsor" (outline), then `Logo Ticker` |
| Speaker bios | One section with style `container, spacing-md, speaker-bio`: photo, then a `Rich Content` with the name (H2), the title and the bio paragraphs, then the Sessions list. No empty paragraphs or line-break spacers |
| Nav | No hand-authored "Sign in"; the Adobe sign-in and app switcher come from `universal-nav` |
| Footer | The shared `/drafts/summit/footer` fragment only: Community, Resources, Event support, Sponsorship; "Keep up with Adobe Summit." + Sign up; social links; contact support; legal row; wordmark |
| First section | Style `nav-offset` on every page's first section, so its text starts below the nav. Photo openers use `spacing-md-top` (the home marquee text then starts 128px from the top at 1280px+), light openers `spacing-xl-top` |
| Card actions | A card's link is a plain link (not bold or italic): Milo shows it as a standalone link with a chevron, and the whole card is clickable. Buttons stay for marquee and section CTAs outside cards |
| Online openers | faq/online and speakers/online open with the light page intro (`Rich Content (heading-1, center, narrow)`, `container, spacing-xl-top`) like their sibling pages, not the red `Media Split Hero` |
| Milo C2 first | Where the prototype differs from a Milo C2 component (widths, grids, radius tiers, marquee, speaker card and modal, nav, footer, motion), follow what Milo C2 renders on adobe.com (design team, 2026-12-16) |
| Type | Milo C2 tokens, as adobe.com renders them (design team, 2026-12-16): h1 56px from 768px, section h2 32 / 48 / 56px at 768 / 1024 / 1440px. No Summit-only type overrides, even where the prototype differs. event-libs' own token copy yields to Milo's (`:where(:root)`) |
| Heading groups | A section that starts with a `Rich Content` heading (not the opener, not a photo band) gets `parallax-text-reveal`: eyebrow, heading, text and buttons fade in and rise one after another |
| White panels | After a photo opener, the next section is a white panel over the photo: `rounded-corners-top` and `background \| #fff` (the opener has no rounded corners). The section before a `photo-quote` band (and, on home, before the dark band) ends with `rounded-corners-bottom` and `background \| #fff`. The home sponsors band has `rounded-corners-top` |
| Dark bands | A `dark` section without a photo has `background \| #000` |
| Featured cards | `Base Card (featured, featured-stacked)`: the copy sits under the photo. Promo banners on subpages add `media-natural`, so the banner keeps its shape |
| Copy | Don't change copy, years or URLs beyond the review; flag them. The review's proposed copy is applied as a draft for the content owners (listed as "Done (draft copy)" in [SUMMIT-FIX-STATUS.md](SUMMIT-FIX-STATUS.md)) |
| Oversized logos | Edge Delivery rejects SVGs over 40KB. Render the logo to a 2x PNG and host it in DA under `/drafts/summit/media/sponsors/` (or `sponsors-online/`); the import swaps it in by file name |

## Buttons

| Type | Result |
|---|---|
| **Bold** link alone in a paragraph | Filled button (blue on light sections) |
| *Italic* link alone in a paragraph | Outline button (white outline on dark sections) |
| Plain link alone in a paragraph inside a `Base Card` | Standalone link (label and chevron; the whole card is clickable) |
| **Bold** link with `#_button-fill` at the end of the URL | Black pill on light sections, white pill on dark sections |
| Plain link | Text link |

Two buttons in one paragraph sit side by side, e.g. `**[View all sponsors](/drafts/summit/sponsors#_button-fill)** *[Become a sponsor](/drafts/summit/become-a-sponsor)*`.

## Sections

In `Section Metadata` → `style`:

- **Layout:** `container`, `two-up` / `three-up` / `four-up`, `fill-last-row` (768–1279px only).
- **Narrower grid:** `grid-width-6` / `-8` / `-10` limit the content to a fixed 960 / 1280 / 1600px (6, 8 or 10 of 12 columns of Milo's 1920px grid). They need `container`. A `grid-width` section without `-up` is a single-column grid; use it for a featured card.
- **Spacing:** `spacing-xs` … `spacing-5xl`, optionally `-top` / `-bottom`. Which token goes where: [spacing.md](spacing.md).
- **Look:** `dark`, `scrim`, plus a `background` row: an image, a video link ending `#_autoplay`, or a colour such as `#f8f8f8`.
- **First section:** `nav-offset` (Milo branch) starts the section's content below the overlay nav; the background still runs under the nav.
- **Rounded edges:** `rounded-corners`, `rounded-corners-top`, `rounded-corners-bottom` (Milo).
- **Quote banner:** `photo-quote` (event-libs `c2-global.css`).
- **Card rows:** `row-gap-xl` (Milo branch): 40px between card rows at every width, also when stacked on phones. The import adds it to every card section.
- **Last photo band:** `garage-door-no-shift` (event-libs) on a `parallax-garage-door-reveal` band that ends the page, so it doesn't slide over the footer.
- **Scroll effects** (Milo C2, as on the adobe.com C2 pages; skipped for reduced motion):
  - `parallax-stagger-ltr` on card grids (`two-up` / `three-up` / `four-up`) and asides: the blocks slide in one after another (768px+). Not on a `show-more` list.
  - `parallax-double-garage-door` on a dark band that is a single section (e.g. agenda's promo band): it slides up over the section before it. Not on bands split into several dark sections or followed by another dark section; the parts would slide over each other.
  - `parallax-garage-door-reveal` on a photo band with text (`background` image, no rounded corners, e.g. `photo-quote`, the hotels band).
  - `parallax-text-reveal` (Milo branch) on heading groups: the text half of the garage-door reveal, without moving the section.
  - Automatic, nothing to author: base-card photos zoom out (`parallax-scale-down`; not on `featured-stacked` cards), featured card corners grow, FAQ Panel rows rise and fade in, `Image Links` logos slide in left to right (not the `ticker`).
- **Speaker bio:** `speaker-bio` (event-libs `c2-global.css`), in speaker-bio fragments only.
- **Show more:** rows `show-more | <count>`, `show-more-step | <n>` and `show-more-label | <text>` (Milo branch) show the first <count> blocks and a button that shows <n> more per click (all the rest without `show-more-step`). Use counts that fill whole rows, e.g. 12 and 24 in a `four-up` grid.
- **One grid from several fragments:** add `#_inline` to the fragment links and put them in their own `container, four-up` section; the fragments' cards join that section's grid. Needed when a list has more than 200 images (the per-document limit).
- **Tabs:** a `tab | <id>, <n>` row makes the section panel *n* of `Tabs` with that `id`.

## Blocks

| Block | Structure |
|---|---|
| `Rich Content (options)` | One cell: eyebrow, heading, text, buttons. Options include `heading-1`, `center`, `narrow`, `narrow-xs` |
| `Base Card (options)` | Cell 1: text and link. Cell 2: image. Options: `featured` (full row, 2.2:1 image; a list without a link shows in two columns beside the text), `featured-stacked` with `featured` (Milo branch: copy under the photo, no zoom on scroll), `list-aside` with `featured` (a list without a link beside the text). Variants (Milo branch): `card-hover`, `photo-tile`, `media-natural`, `media-portrait` |
| `Event Carousel (base-cards)` | Empty block before the cards; the base cards become one swipeable row. When every card fits, they are centred and the arrows hidden |
| `Image Links` (`large` / `medium` / `small`) | Row 1: title. Then one linked logo per cell |
| `Logo Ticker (pictures)` | Row 1: one cell with one logo per paragraph (a picture, or a `:icon:`; pictures need the `pictures` option). Row 2: `screen-reader label \|\| play label \|\| pause label`. Put the heading before the block |
| `Tabs (center, fit)` | Row 1: a list of labels. Row 2: `id`, then the name. `fit` (Milo branch): below 768px the tabs share the column and labels wrap |
| `FAQ Panel` (`plain` / `nested` / `courses`, `ids-<prefix>`) | Rows: h3 category, then h4 questions and answers. Every row has an id: `page#id` opens it, opening a row puts its id in the address bar. `ids-full-day` gives `#full-day-<title>` ids |
| `Pricing Panel` | Row 1: title. Then one row per offer: name, then up to 4 prices |
| `Quote Mosaic` | Row 1: quote and attribution. Row 2: three cells of photos |
| `Media Split Hero` (`media-end`) | One cell with the video or picture, one with the text |
| `Count Up` | Empty block after the stat cards |
| `Sponsor Form` | Row 1: heading and intro. Then `endpoint`, `event-host`, `subscription`, `redirect`, `consent` (and optional `error`) rows. Previews do a dry run; `?sponsor-form=live` sends for real |
| `Promo Variants` | In the hero's section, after the hero Rich Content. One row per promo: `key` (the URL hash, without `#`) \| heading \| description (text and links). With `page#key` the hero shows that heading and description; the buttons stay. Never shows on its own |

Details: event-libs blocks in `event-libs/v1/c2/blocks/<name>/docs/README.md`; Milo blocks in `libs/c2/blocks/<name>/` on Milo.

## Media and fragments

- **Video:** upload the mp4 to `/drafts/summit/media/` and preview it. Then link the `…/media_<hash>.mp4` address it redirects to. `content.da.live` links don't play.
- **Images:** paste them in and keep meaningful alt text. Featured cards crop to 2.2:1, so use photos that work at that shape.
- **Fragments:** in `/drafts/summit/fragments/`; speaker bios are in `fragments/speakers/<name>`, pricing Terms in `fragments/pricing/terms-<key>`. A link to a fragment with a `#hash` (`…/terms-group#terms-group`) opens it in the Milo modal.
- **Nav and footer:** `/drafts/summit/gnav` and `/drafts/summit/footer` (the `#event` footer layout).
