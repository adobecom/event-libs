# Block catalog and usage

See [architecture and loading](overview.md) for C1/C2 selection and registration.
Source paths below are relative to the Git repository root.

Author normal blocks as DA tables with the block name and optional modifiers.
Many consume page metadata rather than all visible content coming from cells.
Configurator-link blocks consume generated `data-*` JSON attributes; an empty
table is not an equivalent configuration. See [configurators](configurators.md).

## Blocks present in both foundations

These have separate implementations under `event-libs/v1/blocks/` and
`event-libs/v1/c2/blocks/`.

| Block | Usage and foundation differences |
| --- | --- |
| `chrono-box` | Replace scheduled content with Milo fragments. Both use the shared Timing Framework; C1 additionally reapplies page theme rules after swaps. |
| `grid-column` | Load a fragment from the authored anchor into a grid column. C1 warns but continues for a non-fragment link; C2 refuses links whose URL pathname lacks `/fragments/`, preventing recursive loading of session links. |
| `mobile-rider` | Embed the MR SDK from a configuration table or recognized anchor. C1 supports concurrent-video selection/drawer; C2 supports a session information bar instead. |
| `image-links` | Authored title row, then linked logo/image cells (image alt names the link). C1: small logos with single/odd layouts. C2: uncropped logos on tiles with `large`/`medium` (default)/`small` sizes and a `ticker` variant (one auto-scrolling row, pause/play button, static under reduced motion); vertical spacing around the block comes from section metadata. |

## C1-only blocks (`event-libs/v1/blocks/`)

| Block | Primary use/input |
| --- | --- |
| `bento-cards` | Authored card rows/cells with icon/background images and copy; responsive carousel behavior. |
| `daa-injection` | Apply `daa-lh` and per-link `daa-ll` values to the following sibling block, then remove the configuration block. |
| `event-agenda` | Render `agenda` JSON with event timezone, optional venue image, `24h`/collapsible variants, and post-event visibility. |
| `event-map` | Render venue/address and `venue-map-image` from `venue`/`photos` metadata, with optional additional-info action. |
| `event-partners` | Sponsor logos/links from `sponsors`, gated by `show-sponsors: true`, ordered by ordinal. |
| `event-product-blades` | Alternate the orientation of nested Milo `.media` blades. |
| `event-schema` | Inject Event JSON-LD from event/venue/photo metadata and remove the visible block. |
| `event-subscription-form` | Campaign subscription form with email/consent handling and a confirmation view. |
| `events-form` | Event RSVP/registration form, profile and consent handling, errors, and registration-dependent success views. |
| `preview-bar` | Dismissible event/preview/status information, shown only with `previewMode` in the query string. |
| `profile-cards` | Speaker/profile cards from `speakers` metadata or static rows; simple, blade, modal, and carousel variants. |
| `promotional-content` | Load promotional fragments from `custom-attributes`' `promotionalItems`, with legacy `promotional-items` configuration fallback. |
| `sessions-hub` | Metadata-driven session list with filters, speaker details, calendar downloads, and event/session registration actions. |
| `venue-additional-info` | Venue additional information/image, commonly used in a modal fragment; post-event metadata controls visibility. |
| `venue-map` | Style authored map/image columns; distinct from the metadata-driven `event-map`. |
| `youtube-chat` | YouTube video with optional live chat, autoplay iframe or lightweight click-to-play presentation. |

## C2-only blocks (`event-libs/v1/c2/blocks/`)

| Block | Primary use/input |
| --- | --- |
| `event-card` | Media/text/CTA card with layout variants; optional session dataset drives time/status-dependent CTA behavior. |
| `event-carousel` | Heading/controls around an adjacent `.carousel-track` or consecutive sibling `event-card` blocks (also Milo C2 `base-card` blocks with the `base-cards` option). |
| `featured-sessions` | Curated entries from `data-featured-sessions-config`; composes `event-card` and `event-carousel`. |
| `upcoming-sessions` | Entries from `data-upcoming-sessions-config`, removing past sessions and synchronizing favorite/schedule actions. |
| `event-marquee` | Optional background row plus final foreground text/asset row; section metadata configures video title/countdown. `attach-upcoming` requires an immediately following `upcoming-sessions` block. Rotation belongs to the surrounding schedule, not the marquee. |
| `sessions-guide` | Configurator-driven session discovery, filters, favorites, attendee schedule, and detail views. Widget mode mounts a body portal; configuration is `data-session-guide-config`. |
| `sessions-guide-full-page` | Dedicated full-page entry forcing `surface: 'page'`, reusing guide components/store. |
| `session-broadcast` | Catalog-driven live/simulive player page with current/up-next choices, ended state, and same-page session switching. |
| `session-video-player` | Session-detail playback for DVR-buffer/on-demand phases, using `session-id`, `session-times`, and video custom attributes. |
| `session-video-playlist` | Related on-demand sessions, playback progress, favorites, and Play all navigation; coordinates the player layout. |
| `in-person-banner` | Authored message gated for all, signed-in, or in-person attendees; optional navigation overlay. |
| `event-session-details` | Session heading, state/primary CTA, favorite/share, description, quick facts, caption/legal copy from page metadata. |
| `event-featured-products` | Product custom attributes mapped through Tier 1 configuration to product icons/links, with overflow expansion. |
| `event-speakers` | Speaker metadata ordered for the session, with avatars and overflow expansion. |
| `event-session-resources` | Published `material-list` and Dropbox/CC Library attributes; resource links with download authorization handling. |
| `event-youtube` | C2 YouTube video/chat presentation with shared analytics and player-scroll guard. |
| `count-up` | Behaviour-only block placed after Milo C2 `base-card` stat cards: counts each `heading-super` number up from 0 (~1.5s) every time it comes into view and keeps the final value while out of view; the authored value stays for no-JS and reduced motion. Hidden, takes no grid cell. Docs: `c2/blocks/count-up/docs/README.md`. |
| `quote-mosaic` | Quote beside a mosaic of photo columns that drift past each other on scroll from 1024px (static below 1024px and with reduced motion). Row 1: quote (heading) and attribution; row 2: one cell of photos per column. Docs: `c2/blocks/quote-mosaic/docs/README.md`. |
| `pricing-panel` | Grey pricing panel: row 1 title (heading + note), then one row per offer (name + note, up to 4 price cells of amount + label). Equal right-aligned price columns from 1024px, prices wrap under the name below; rows alternate white/grey. Docs: `c2/blocks/pricing-panel/docs/README.md`. |
| `faq-panel` | FAQ panel: optional title row, then category rows (h3 category + h4 questions with answers) that open on click (native `details`, closed by default), or one open card of questions. Content before a category's first question is its intro; an h3-only row starts a group inside the panel. Options: `plain` (no panel, grey rows, +/x icon), `nested` (each question is its own closed row), `courses` (rows are courses with display-font titles and Milo buttons). Docs: `c2/blocks/faq-panel/docs/README.md`. |
| `media-split-hero` | Page opener with media beside a coloured text panel: one row of video (Milo autoplay video link) or picture, and heading, optional text and buttons. Side by side from 1024px (`media-end` puts the media on the right), stacked below. Docs: `c2/blocks/media-split-hero/docs/README.md`. |
| `session-state-demo` | Developer reference for reading shared signals and invoking session actions; not a production event-page surface. |

C2 pages also get opt-in section and Rich Content styles from `c2/styles/c2-global.css`
(`info-grid`, `media-natural`, `page-intro`, `drawer`, …); see [C2 opt-in page styles](../c2-opt-in-styles.md).

For behavior beyond the catalog, read [timing](timing-framework.md),
[players](video-players.md), or [session state](session-state.md).
