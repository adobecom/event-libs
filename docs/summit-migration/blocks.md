# Blocks

What each Summit page pattern uses. Everything is stock Milo C2 unless marked **event-libs**.

- **event-libs blocks:** `event-libs/v1/c2/blocks/<name>/docs/README.md`.
- **QE blocks and section styles:** `photo-tile`, `fit-tab`, and `picture-ticker` are Event-libs blocks; `row-gap-xl`, `nav-offset`, and `parallax-text-reveal` use stock Section Metadata. See [C2 opt-in styles](../c2-opt-in-styles.md).
- **Typography and spacing:** use the shared Event-libs C2 tokens. QA should flag differences from the original Milo design reference.
- **Design review round 1:** the rules from the Summit 27 pre-event review are in [authoring.md](authoring.md#design-review-rules). This page lists what each pattern uses after that review.

## Report

Counted from the pages in `adobecom/da-bacom-events`: the 12 in-scope pages under `/summit/` (and, before the scope change, the 15 pages under `/drafts/summit/`), nav, footer and fragments.

The Speakers (online), Sponsors and Sponsors (online) pages are out of scope (they need a dynamic data fetch), so their blocks were removed from this PR.

| # | Category | Count | Blocks |
|---|---|---|---|
| 1 | Milo blocks used as is | 11 | `rich-content` (incl. `narrow`), `base-card` (incl. `featured`), `tabs`, `aside-c2`, `modal`, `fragment`, `section-metadata` (incl. `rounded-corners`, `rounded-corners-bottom`, `grid-width-6`, colour `background`), `metadata`, `global-navigation` (incl. `universal-nav`), `global-footer`, `logo-ticker` |
| 2 | event-libs blocks used as is | 0 | Every event-libs block used needed C2 support or new options (see 4) |
| 3 | Event-libs layouts and section options | 9 | Event-libs adaptations used with stock Milo (below) |
| 4 | Variations on event-libs blocks | 1 | `event-carousel` (below) |
| 5 | Net new blocks | 6 | `faq-panel`, `pricing-panel`, `quote-mosaic`, `count-up`, `sponsor-form`, `promo-variants` (below) |

### Event-libs layouts and section options

| Block or section | Option | Why |
|---|---|---|
| `photo-tile` | Default (+ `badge-light`) | Tall photo tile with a badge; the schedule appears on hover or focus |
| `photo-tile` | `media-natural` | The photo keeps its own shape (wide banner cards) |
| `photo-tile` | `media-portrait` | Portrait speaker photos |
| Section | `row-gap-xl` | 40px between wrapped card rows at every width (Milo: 8px from 1280px), and a `grid-width-*` card grid stays a grid below 768px so stacked cards keep their gap (they touched) |
| Section | `parallax-text-reveal` | The prototype's heading-group reveal (items fade in and rise 10px one after another). Milo's `parallax-garage-door-reveal` does this only together with moving the whole section, which suits photo bands, not plain heading sections |
| `photo-tile` | `featured` + `featured-stacked` | Featured copy sits under the photo. The photo doesn't zoom on scroll |
| Section | `nav-offset` | C2 pulls the page up under the overlay nav, and only Milo's hero blocks add the nav height. A first section of `Rich Content` had its text under the nav (375–1024px). The option adds the nav height above the section's own spacing |
| `fit-tab` | Default (+ `center`) | Below 768px the two pills share the column and labels wrap |
| `picture-ticker` | Default | The logo row accepts both pictures and icons |

Also on the branch:
- photo tiles without a link take keyboard focus, so their list can be revealed;
- a garage-door band that ends the page doesn't shift (it pulled the footer up over its photo);
- a link inside a base card's text ("View pricing.") stays clickable above the card-wide link (cards with a standalone link).

**Dropped:** these styles only tuned typography or spacing to match the published pages, so the pages now follow C2. They were `page-intro`, `w-800`…`w-1100`, `small-title`, `inline-list`, `list-columns`, `narrow-text`, `info-grid`, `card-pair` and `max-width-10`. The rounded overlaps use Milo's own `rounded-corners` styles.

### Variations on event-libs blocks (1)

| Block | Variation | Why |
|---|---|---|
| `event-carousel` | `base-cards`: works with Milo `base-card` and Event-libs `photo-tile` | Featured speakers row with arrows. Cards run off the left edge once scrolled, and when every card fits (e.g. 1920px and up) the cards are centred and the arrows hidden |

### Net new blocks (6)

| Block | Pages | Why nothing existing fit |
|---|---|---|
| `faq-panel` | faq, faq/online, certifications, preconference | Milo `faq` always opens its first item and has no categories, nested rows or course rows |
| `pricing-panel` | pricing | No Milo or event-libs block lays out offers with several price columns |
| `quote-mosaic` | agenda, summit-online | No block animates photo columns on scroll; Milo `quote` / `social-proof` show one image |
| `count-up` | attend | No Milo or event-libs block animates numbers |
| `sponsor-form` | become-a-sponsor | The source form posts to the sponsor lead action (Adobe I/O Runtime) and the subscription API; Milo's forms (Marketo, email collection) and event-libs' forms (event registration, mailing list) post elsewhere |
| `promo-variants` | pricing | The source swaps the hero copy by URL hash (`#tapa`, `#mailing`); no Milo or event-libs block changes copy by hash. The block never shows: with a matching hash, the hero h1 and description take that row's copy |

## Page patterns

| Pattern | Block or style | Pages |
|---|---|---|
| Photo or video opener with Register | `Rich Content (heading-1, center, narrow)` in a `dark, scrim` section with a `background`; eyebrow paragraph above the H1; Register is bold + `#_button-fill`; photo openers add `rounded-corners-bottom` | home (left-aligned, no `center`), attend, certifications, preconference |
| Online opener | `Rich Content (heading-1, center, narrow)` with an eyebrow, like the other page intros (review D10) | faq/online, speakers/online, sponsors/online |
| Page intro | `Rich Content (heading-1, center, narrow)` | agenda, pricing, sponsors, summit-online, hotels, faq, become-a-sponsor, thank-you |
| Section intro | `Rich Content (center, narrow)` | most pages |
| Card grid | `Base Card` in `two-up` / `three-up` sections. 2-up grids add `grid-width-6` (960px from 1280px screens) | home, agenda, summit-online, attend, certifications, preconference, pricing |
| Full-row card | **`Photo Tile (featured, featured-stacked)`**, copy under the photo (home: 2.2:1 image from 1024px, 4:3 below; subpage promo banners add `media-natural`) in its own `container, grid-width-6` section | home, attend, certifications, preconference |
| Hotel cards | `Base Card` in a `two-up, grid-width-6` section | hotels |
| Agenda day tiles, in-person / online toggle | **`Photo Tile`** + **`Fit Tab (center)`** | agenda |
| Featured speakers row | **`Event Carousel (base-cards)`** + **`Photo Tile (media-portrait)`**: speaker cards without a bio modal | home |
| Experience tiles | `Base Card` in `two-up, grid-width-6` sections; "Level up your skills" is **`Base Card (featured)`** with its topics list | home |
| Cards on a dark band | `Base Card` CTAs are italic (white outline) | home |
| Sponsors band | Light band (`background` `#f8f8f8`): `Rich Content (center, narrow)` heading, "View all sponsors" (bold + `#_button-fill`) and "Become a sponsor" (italic), then **`Picture Ticker`** | home |
| Stats that count up | `Base Card (heading-super)` + **`Count Up`** | attend |
| Quote over a photo | **`photo-quote`** section (event-libs) | attend, pricing |
| Quote beside a photo mosaic | **`Quote Mosaic`** | agenda, summit-online |
| Dark promo band | `dark` section with `rounded-corners` | agenda, summit-online |
| Pricing passes | **`Pricing Panel`** | pricing |
| FAQ groups | **`FAQ Panel`**, rows closed ("Top questions" too); deep links to every row | faq, faq/online |
| Certification exams | **`FAQ Panel (nested)`** | certifications |
| Course lists | **`FAQ Panel (courses, ids-full-day)`** / `(courses, ids-half-day)`: source ids `#full-day-<title>` | preconference |
| Text over a photo band | `Rich Content (heading-3)` | hotels |
| Video beside text | `Aside (media-first)` with an Adobe TV video | thank-you |
| Form beside video | One `container, two-up` section: `Sponsor Form (panel)` and a `Base Card` with the Adobe TV video as its media and the text below | become-a-sponsor |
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
| New speaker modal layout (role above name, photo below, sticky button) | Not migrated; the layout needs design and production sign-off |
| Home Figma items outside the review: registration ribbon, featured + 3-up cards, "Level up" hover list, quote carousel, router marquee | Not migrated |
| Pricing "Terms" side panels | Not migrated |
| Sponsor detail side panels | Logos link to the sponsor's site |
| Speaker search and filters | Full list (one grid from 3 inline fragments), 72 shown first |
| Tablet / mobile hero videos, personalised offer text | Desktop video everywhere; default text only |
| Pricing quote carousel | One slide |
