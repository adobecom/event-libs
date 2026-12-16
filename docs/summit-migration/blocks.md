# Blocks

What each Summit page pattern uses. Everything is Milo C2 unless marked **event-libs** or **Milo branch**.

- **event-libs blocks:** `event-libs/v1/c2/blocks/<name>/docs/README.md`.
- **Milo branch variants:** Milo branch `summit-na`, in `libs/c2/blocks/base-card`, `section-metadata`, `tabs` and `logo-ticker`. All opt-in (Milo PR #7308 review): nothing changes unless the option is authored.
- **Summit-only styles:** event-libs `event-libs/v1/c2/styles/c2-global.css` (`photo-quote`, `speaker-bio`, photo-tile badge colours, `garage-door-no-shift`), see [`docs/c2-opt-in-styles.md`](../c2-opt-in-styles.md).
- **Typography and spacing:** follow the Milo C2 tokens, as adobe.com renders them (design team, 2026-12-16); no overrides.
- **Design review round 1:** the rules from the Summit 27 pre-event review are in [authoring.md](authoring.md#design-review-rules). This page lists what each pattern uses after that review.

## Report

Counted from the working copy in `adobecom/da-bacom-events` under `/drafts/summit/`: 15 pages, nav, footer and fragments.

| # | Category | Count | Blocks |
|---|---|---|---|
| 1 | Milo blocks used as is | 11 | `rich-content` (incl. `narrow`), `base-card` (incl. `featured`), `tabs`, `aside-c2`, `modal`, `fragment`, `section-metadata` (incl. `rounded-corners`, `rounded-corners-bottom`, `grid-width-6`, colour `background`), `metadata`, `global-navigation` (incl. `universal-nav`), `global-footer`, `logo-ticker` |
| 2 | event-libs blocks used as is | 0 | Every event-libs block used needed C2 support or new options (see 4) |
| 3 | Variations on Milo blocks | 12 | Variants on Milo branch `summit-na` (below), for contribution back to Milo |
| 4 | Variations on event-libs blocks | 2 | `image-links`, `event-carousel` (below) |
| 5 | Net new blocks | 7 | `faq-panel`, `pricing-panel`, `quote-mosaic`, `media-split-hero`, `count-up`, `sponsor-form`, `promo-variants` (below) |

### Variations on Milo blocks (12, Milo branch `summit-na`)

| Milo block | Variant | Why |
|---|---|---|
| `base-card` | `card-hover` | Black card with a "+" icon on hover / focus; the whole card opens the bio |
| `base-card` | `photo-tile` (+ `badge-light`) | Tall photo tile with a badge; the schedule appears on hover |
| `base-card` | `media-natural` | The photo keeps its own shape (wide banner cards) |
| `base-card` | `media-portrait` | Portrait speaker photos |
| `base-card` | `featured` with a list | A featured card with a list and no link ("Level up your skills" topics) shows the list in the right half, in two columns, from 1024px. Milo's featured grid only places a heading, text and a link |
| Section | `row-gap-xl` | 40px between wrapped card rows at every width (Milo: 8px from 1280px), and a `grid-width-*` card grid stays a grid below 768px so stacked cards keep their gap (they touched) |
| Section | `show-more` | Shows the first N blocks of a section and a button that reveals the next ones (`show-more-step`) or the rest (the speakers lists: 12, then 24 more per click, "View more speakers"). Milo C2 had nothing for an authored grid; Milo C1's `collapse-ups-mobile` is mobile-only |
| Section | `parallax-text-reveal` | The prototype's heading-group reveal (items fade in and rise 10px one after another). Milo's `parallax-garage-door-reveal` does this only together with moving the whole section, which suits photo bands, not plain heading sections |
| `base-card` | `featured` + `featured-stacked` | The prototype and the page rebuilds put a featured card's copy under the photo; Milo's featured card splits title and link into a row. The photo doesn't zoom on scroll |
| Section | `nav-offset` | C2 pulls the page up under the overlay nav, and only Milo's hero blocks add the nav height. A first section of `Rich Content` had its text under the nav (375–1024px). The option adds the nav height above the section's own spacing |
| `tabs` | `fit` | Below 768px the two pills share the column and labels wrap; Milo's sideways-scrolling row was clipped by the block, so the last pill was cut off |
| `logo-ticker` | `pictures` | The block only reads icons from the federal icon set, which has no sponsor logos. `Logo Ticker (pictures)` also takes pictures |

Also on the branch:
- photo tiles without a link take keyboard focus, so their list can be revealed;
- a garage-door band that ends the page doesn't shift (it pulled the footer up over its photo);
- a link inside a base card's text ("View pricing.") stays clickable above the card-wide link (non-card-hover cards with a standalone link).

**Dropped:** these styles only tuned typography or spacing to match the published pages, so the pages now follow C2. They were `page-intro`, `w-800`…`w-1100`, `small-title`, `inline-list`, `list-columns`, `narrow-text`, `info-grid`, `card-pair` and `max-width-10`. The rounded overlaps use Milo's own `rounded-corners` styles.

### Variations on event-libs blocks (2)

| Block | Variation | Why |
|---|---|---|
| `image-links` | New C2 version: `large` / `medium` / `small` | Only a C1 version existed; sponsor grids. The logos slide in left to right on scroll (Milo C2 `parallax-stagger-ltr`, from 768px); a short last row is centred under the tier heading. Its `ticker` option is no longer used: the home ribbon is Milo `logo-ticker` |
| `event-carousel` | `base-cards`: works with Milo `base-card` | Featured speakers row with arrows. The row leaves 4px for the `card-hover` outline, cards run off the left edge once scrolled, and when every card fits (e.g. 1920px and up) the cards are centred and the arrows hidden |

### Net new blocks (7)

| Block | Pages | Why nothing existing fit |
|---|---|---|
| `faq-panel` | faq, faq/online, certifications, preconference | Milo `faq` always opens its first item and has no categories, nested rows or course rows |
| `pricing-panel` | pricing | No Milo or event-libs block lays out offers with several price columns |
| `quote-mosaic` | agenda, summit-online | No block animates photo columns on scroll; Milo `quote` / `social-proof` show one image |
| `media-split-hero` | none of the 15 pages any more: the three online pages open with the light page intro (review D10). Kept in event-libs | Milo openers put text over the video; the source puts the video beside a solid panel |
| `count-up` | attend | No Milo or event-libs block animates numbers |
| `sponsor-form` | become-a-sponsor | The source form posts to the sponsor lead action (Adobe I/O Runtime) and the subscription API; Milo's forms (Marketo, email collection) and event-libs' forms (event registration, mailing list) post elsewhere |
| `promo-variants` | pricing | The source swaps the hero copy by URL hash (`#tapa`, `#mailing`); no Milo or event-libs block changes copy by hash. The block never shows: with a matching hash, the hero h1 and description take that row's copy |

## Page patterns

| Pattern | Block or style | Pages |
|---|---|---|
| Photo or video opener with Register | `Rich Content (heading-1, center, narrow)` in a `dark, scrim` section with a `background`; eyebrow paragraph above the H1; Register is bold + `#_button-fill`; photo openers add `rounded-corners-bottom` | home (left-aligned, no `center`), attend, certifications, preconference |
| Online opener | `Rich Content (heading-1, center, narrow)` with an eyebrow, like the other page intros (was `Media Split Hero`, review D10) | faq/online, speakers/online, sponsors/online |
| Page intro | `Rich Content (heading-1, center, narrow)` | agenda, pricing, sponsors, summit-online, hotels, faq, become-a-sponsor, thank-you |
| Section intro | `Rich Content (center, narrow)` | most pages |
| Card grid | `Base Card` in `two-up` / `three-up` sections. 2-up grids add `grid-width-6` (960px from 1280px screens) | home, agenda, summit-online, attend, certifications, preconference, pricing |
| Full-row card | **`Base Card (featured, featured-stacked)`**, copy under the photo (home: 2.2:1 image from 1024px, 4:3 below; subpage promo banners add `media-natural`) in its own `container, grid-width-6` section | home, attend, certifications, preconference |
| Hotel cards | `Base Card` in a `two-up, grid-width-6` section | hotels |
| Agenda day tiles, in-person / online toggle | **`Base Card (photo-tile)`** + `Tabs (center, fit)` | agenda |
| Featured speakers row | **`Event Carousel (base-cards)`** + **`Base Card (media-portrait)`**: plain cards without a bio modal, as on the live home page since its December 2026 update (decided 2026-12-16; the prototype opens a modal) | home |
| Speaker grid with bios | **`Base Card (card-hover)`**; each bio is a fragment with a **`speaker-bio`** section that opens in Milo's standard modal | speakers/online |
| Full speaker list | 3 fragments (an Edge Delivery document holds at most 200 images; 569 speakers) included with `#_inline` into one `container, four-up` section, so the cards form one grid; **`show-more`** shows 12, then 24 more per click ("View more speakers"); the featured speakers grid works the same way | speakers/online |
| Experience tiles | `Base Card` in `two-up, grid-width-6` sections; "Level up your skills" is **`Base Card (featured)`** with its topics list | home |
| Cards on a dark band | `Base Card` CTAs are italic (white outline) | home |
| Sponsor logo grids | **`Image Links`** (`large` / `medium` / `small`) | sponsors, sponsors/online |
| Sponsors band | Light band (`background` `#f8f8f8`): `Rich Content (center, narrow)` heading, "View all sponsors" (bold + `#_button-fill`) and "Become a sponsor" (italic), then **`Logo Ticker`** with picture logos | home |
| Stats that count up | `Base Card (heading-super)` + **`Count Up`** | attend |
| Quote over a photo | **`photo-quote`** section (event-libs) | attend, pricing |
| Quote beside a photo mosaic | **`Quote Mosaic`** | agenda, summit-online |
| Dark promo band | `dark` section with `rounded-corners` | agenda, summit-online |
| Pricing passes | **`Pricing Panel`** | pricing |
| FAQ groups | **`FAQ Panel`**, rows closed ("Top questions" too); deep links to every row | faq, faq/online |
| Certification exams | **`FAQ Panel (nested)`** | certifications |
| Course lists | **`FAQ Panel (courses, ids-full-day)`** / `(courses, ids-half-day)`: source ids `#full-day-<title>` | preconference |
| Text over a photo band | `Rich Content (heading-3)` | hotels |
| Video beside text | `Aside (media-first)` with an Adobe TV video | become-a-sponsor, thank-you |
| Nav | C2 `global-navigation`; `universal-nav \| profile, appswitcher` on every page; Register pill; no hand-authored Sign in | all |
| Footer | C2 `global-footer` event layout: Community, Resources, Event support, Sponsorship; Sign up; social; legal row; Adobe Summit wordmark | all |

## Still missing

| Gap | What the page does instead |
|---|---|
| Registration, sign-in, live sessions (out of scope) | Links to summit.adobe.com |
| Sign in and app switcher in the nav | `universal-nav` is set, but they don't render on the `aem.page` previews: the browser blocks the Adobe sign-in check for that origin. Expected to work on the production domain |
| "#AdobeSummit" above the footer social icons | Milo's C2 footer drops text in the social block; needs a Milo footer change |
| 2-up cards at 1280px wide on very large screens | `grid-width-6` is a fixed 960px; the C2 Cards Figma shows 1280px at 2560. Matching every width needs Milo to compute grid widths from the available space |
| Featured card photos cut for 2.2:1 | The source banners are cropped |
| Home featured speakers open a bio modal (prototype) | Plain cards, like the live home page; 3 of the 7 new speakers have no bio |
| New speaker modal layout (role above name, photo below, sticky button) | Spacing only (`speaker-bio`); the layout needs design and production sign-off |
| Home Figma items outside the review: registration ribbon, featured + 3-up cards, "Level up" hover list, quote carousel, router marquee | Not migrated |
| Pricing "Terms" side panels | Not migrated |
| Sponsor detail side panels | Logos link to the sponsor's site |
| Speaker search and filters | Full list (one grid from 3 inline fragments), 72 shown first |
| Tablet / mobile hero videos, personalised offer text | Desktop video everywhere; default text only |
| Pricing quote carousel | One slide |
