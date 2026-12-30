# Session Details Page

Covers the four C2 blocks that make up the MAX 2026 Individual Session Page
([MWPW-200288](https://jira.corp.adobe.com/browse/MWPW-200288)):

| Block | Ticket | Role |
|---|---|---|
| `event-session-details` | MWPW-203474 | Anchor block — eyebrow, title, copy, action row, abstract |
| `event-session-resources` | MWPW-203473 | Downloadable/openable session files |
| `event-featured-products` | MWPW-203469 | Product tiles linking to product pages |
| `event-speakers` | MWPW-203471 | Speaker avatar + name/role rows |

Mobile-first. Desktop layout is owned by the section-grid feature, not by these blocks.

## Data sources: page metadata vs. the catalog

The split matters, because it decides what is available synchronously.

**Page metadata (synchronous, no fetch).** Individual Session Pages carry the session's
own identity in `<head>`: `session-id`, `session-times` (a JSON array whose entries hold
`startTimeMillis` / `endTimeMillis` / `timezone` and a `videos[]` sibling),
`custom-attributes` (the raw RainFocus `customAttributes` blob), `description`,
`speakers`, `material-list`, `title`, `url`, `session-length-in-minutes`. Everything the
state engine and all four blocks render comes from here.

**The RainFocus catalog (async).** Only the favorite / add-to-schedule actions need it,
via `utils/session-store.js` (`initSessionState()` → `sessions`, `favorited`,
`scheduled`, `auth` signals). Favorite keys on `rfSessionId`, schedule on `rfCode` —
neither is in page metadata, so those two CTAs resolve a minimal session immediately and
upgrade to the real catalog object when it lands.

## `event-session-details`

`init()` mounts sub-features in mobile stack order:

```
eyebrow (status) → title → GDPR/IPOD copy → closed caption
→ [primary CTA + favorite + share] → description clamp → quick facts → legal disclaimer
```

It calls `initTierOneEventConfig()` first so `getProduct` can read the Tier 1 Event
Configurator config; the call is idempotent and no-ops if `decorateEvent` already ran it.

The eyebrow now holds only the status slot, created as a **persistent live region**
(`role="status" aria-live="polite"`) — see Accessibility below. Track tags were removed
from the eyebrow (they are no longer part of the design).

## Session state engine (`session-state-view.js`)

State is a **pure client-side time comparison**, per the ticket — there is no status
field to read, so it never waits on the catalog:

| State | Condition | Eyebrow | Closed captions |
|---|---|---|---|
| `upcoming` | `now` is before every slot's start | `Nov 11, 9:00am PST` | hidden |
| `live` | `now` is inside **any** slot (inclusive) | red dot + `Live` | hidden |
| `on-demand` | anything else — after a slot, or between slots | `On-demand` / `Available soon` | shown |

**Pure in-person IPOD sessions override this table entirely** — no date, no `Live`, and no CTA;
the eyebrow reflects only whether the recording exists yet. See *In-person IPOD sessions* below.

#### Authored status labels

The three status **labels** are author-overridable via optional rows on the
`event-session-details` block (same authored-row pattern as `Background`). The key is
case-insensitive; an absent or empty row falls back to the default:

| Row key | Default | Shown when |
|---|---|---|
| `Live label` | `Live` | state is `live` |
| `On-demand label` | `On-demand` | state is `on-demand` and a recording exists |
| `IPOD pending label` | `Available soon` | in-person IPOD session whose recording isn't posted yet |

`readStatusLabels(el)` reads these before the block clears its children; `mountSessionState`
threads them into `renderStatus`. Because session pages are template-generated, putting these
rows in the template propagates a wording change to every session on the next regeneration.

The `upcoming` state renders a formatted date, not a fixed word, so it has no label row. The
**CTA** strings (`Watch now`, `Add to schedule`) are deliberately **not** authored here — they
are shared across `event-session-details` and `sessions-guide` (and already disagree:
`Added to schedule` vs `Scheduled`), so they belong in the Tier 1 Configurator as event-wide
copy. Tracked as a follow-up; see [known-issues.md](known-issues.md).

The **primary CTA is resolved separately from the state**, because "can I still schedule
this?" is not the same question as "is it on now?":

| Condition | Primary CTA |
|---|---|
| `live` | Watch now |
| **Format has no `online`** | **none** — see below |
| `now < finalEnd` (the latest slot's end) | Add to schedule |
| otherwise | none |

A **pure in-person IPOD** session (IPOD **and not** `online`) short-circuits this table: its CTA
is always **none**. An IPOD session that is *also* `online` is a hybrid — it keeps the normal
CTA logic and stays schedulable (its session time is virtual).

### Add to schedule is gated on Format `online`

`addSession` posts `virtual: true` — required, or RainFocus defaults to in-person-only and
rejects with `responseCode 27`. But RainFocus accepts `virtual: true` **only** for a session
time flagged `virtualTime`, otherwise failing with *"Cannot schedule virtually for a session
time that is not virtual"*. So the button must only appear where that flag is set.

**`virtualTime` is not synced to the page** — `session-times` entries carry
`startTimeMillis` / `endTimeMillis` / `videos` / `location`, and no virtual flag. Format
`online` predicts it exactly across all 166 published MAX26 sessions, with zero violations:

| Format | Sessions | Has a virtual session time |
|---|---|---|
| `In person` | 132 | 0 |
| `Online` | 31 | 31 |
| `In person + Online` | 3 | 3 |

So `online` is the gate. It is deliberately **not** keyed on IPOD
([MWPW-205503](https://jira.corp.adobe.com/browse/MWPW-205503) reports an IPOD page showing a
pre-event schedule button, and this fixes it, but IPOD is the wrong axis):

- A pure IPOD session has no `online`, so it gets no button — the reported bug.
- An IPOD session that **is** also online is schedulable, and an IPOD rule would wrongly hide it.
- A plain `In person` session is **not** IPOD yet is equally unschedulable — an IPOD rule
  would show a button whose click fails. All 132 of them.

The button is **not built at all** rather than built and withheld, so `renderSchedule()` never
runs and never subscribes to the `scheduled` signal on a page that could not schedule anyway.
Favorite and share are unaffected by this gate (share is hidden only on a pending pure IPOD
session — see *In-person IPOD sessions*), and Watch now still appears if an unschedulable
session goes `live`.

⚠️ Test sessions `1001` and `1002` declare `Online` in Format but have `virtualTime: false`,
the only violations of the correlation above. They will still error on click; no client-side
rule can fix that, and they fail in Northstar too. Owner: Sekhar.

Transitions happen with **no reload**: `evaluate()` re-arms a `setTimeout` at the next
boundary. Delays are clamped to `MAX_TIMEOUT` (`2**31 - 1`) and re-armed, because a
far-future session would otherwise overflow a 32-bit delay and fire immediately.

### Multiple time slots

A session can hold several `session-times` entries — a repeat in-person lab, or a 10am
session with a 6pm premiere. `getAllSessionTimes()` returns **every** slot, **sorted by
start**, each with its own `session-length-in-minutes` end fallback. `getSessionTimes()`
returns the earliest, and is what the `upcoming` eyebrow date renders from.

**Sorting is load-bearing, not tidiness.** RainFocus does not order `sessionTimes`
chronologically: of the 40 published multi-slot MAX26 sessions, **21 have a first array
entry that is not the earliest** (e.g. `L6317` is `[Nov 12 13:30, Nov 11 08:00]`). Reading
index 0 would show the later date in the eyebrow and report `upcoming` straight through the
session's real first occurrence. `mapEslPayloadToRawSessions()` sorts for the same reason.

`getState()` accepts either a slot array or a single `{start, end}`, so a 10am/6pm session
walks `upcoming → live → on-demand → live → on-demand`, and `nextBoundary()` finds the
soonest of every remaining start and end — so the page wakes for the premiere instead of
stopping at the first slot's end. It returns `null` only once all slots have ended, which
is what finally cancels the timer.

**The video player is not involved.** `video-player` decides once at init and never
re-evaluates, gating on `now >= sessionTimes[0].endTimeMillis` — i.e. past the **earliest**
slot's end, not the final one. That is intentional: the first on-demand window already
carries the recording, and the player stays put through the premiere. The only thing that
changes across a premiere boundary is the eyebrow status and the primary CTA.

⚠️ That gate reads `sessionTimes[0]` **unsorted** (the block lives on the unmerged
`latest-playlist` branch). For a session authored premiere-first — `[{6pm}, {10am}]` — it
compares against 7pm, so the 10:45–18:00 on-demand window would render **no player at all**,
contradicting the intended behavior. Sorting there is a prerequisite; owner Hari.

### In-person IPOD sessions

A **pure in-person IPOD** session (`isInPersonIpodSession`) is handled specially: it drops the
`upcoming`/`live` eyebrow (no date, no `Live`) and has **no CTA** (no Watch now, no Add to schedule).
The eyebrow is binary — `Available soon` until the recording is available to watch, then `On-demand`:

| Recording available to watch? | Eyebrow | CTA | Closed captions | Share |
|---|---|---|---|---|
| no | `Available soon` (`IPOD pending label`) | none | hidden | hidden |
| yes | `On-demand` (`On-demand label`) | none | shown | shown |

Share is hidden while the recording is pending because there is nothing to watch at the shared
link yet ([MWPW-209087](https://jira.corp.adobe.com/browse/MWPW-209087)). It is toggled with the
`hidden` attribute (`.session-action[hidden]` restores `display: none` over `inline-flex`), so the
DVR-unlock re-render reveals it without a reload.

**"Available" matches the video player's render gate.** `hasPlayableVideo()` is true only when the
session **has ended** *and* an embeddable recording exists — the same two conditions the player uses
to mount the video, reusing the shared `currentSessionHasEnded` + `EMBEDDABLE_PROVIDERS` from
`c2/utils/video-session.js`. So the eyebrow can never read `On-demand` while the player shows nothing
(the bug seen on fixture 1003: a recording present but the session dated in the future → the eyebrow
led the player). The `On-demand` transition is therefore time-gated, unlike the `upcoming`/`live`
distinction the IPOD path ignores. No ticker is scheduled — matching the player, which also only
resolves on load, so neither updates across the boundary without a reload
([MWPW-206828](https://jira.corp.adobe.com/browse/MWPW-206828)). Moot on real data: the recording
only enters `session-times` post-event via a sync that reloads the page anyway.

**IPOD (In-Person On Demand)** — delivered in person, then posted as a recording. There is **no
explicit IPOD attribute**; the classifier is the `Format` custom attribute carrying **both**
`in-person` **and** `on-demand-post-event`. Format values are compared on an alphanumeric-only
normalization, because the same value appears as the slug `on-demand-post-event` and the label
`On demand, post event`, and real data includes values with an empty label.

**"Pure" means not `online`.** An IPOD session that is *also* `online` is a hybrid with a virtual
session time — it stays on the normal state machine (date → live/Watch now → on-demand) and is
schedulable, so it is **excluded** here: the gate is `isIpodSession && !isSchedulableSession`.

Only IPOD needs this because only IPOD has a real gap: an online session's recording is essentially
its stream archive and lands immediately, whereas the real MPC template carries
`DVR Timing (in hours)` of **772** (~32 days).

**Aligned with the player.** `hasPlayableVideo` reuses the player's own `findEmbeddableVideos`
(provider-only: `mpc`/`youtube`, **no `kind` filter**), so the eyebrow says `On-demand` exactly when
the player would embed a video. Per product (Sekhar): the presence of an MPC/YouTube id means there is
an on-demand recording, so a leftover `liveStream`- or `dvr`-tagged `mpc`/`youtube` entry on an ended
session reads `On-demand`, not `Available soon`. Only a non-embeddable provider (`mobilerider`) or no
video at all stays pending. Real data carries all three kinds on one session:

```json
[ { "provider": "youtube",     "kind": "liveStream", "url": "…/watch?v=…" },
  { "provider": "mpc",         "kind": "onDemand",   "url": "…/v/3433462?…" },
  { "provider": "mobilerider", "kind": "dvr",        "url": "…/video/…" } ]
```

**Still open — DVR timing offset.** Per Sekhar the recording should appear at **session end +
`DVR Timing (in hours)`** (e.g. the MPC template's **772h ≈ 32 days**), but `hasPlayableVideo` (and the
player's `currentSessionHasEnded`) currently gate on session end alone, with no DVR offset. Applying
`end + DVR` needs to happen in the shared `video-session.js` gate so the eyebrow, player, and playlist
stay aligned — tracked toward MWPW-206782.

`renderStatus` adds `session-status--ipod-pending` for the pending case; it carries no
styling of its own, so the state is targetable if design wants it differentiated. It is named
for the state (not the label text), so it stays accurate when the `IPOD pending label` is
re-authored.

See [known-issues.md](known-issues.md) for the eyebrow ↔ `video-player` alignment
and the `mobilerider`/`dvr` question.

### Watch now destination

`renderWatchNow()` resolves the href through `getWatchDestination()` (Daniel Oliva's
helper in `utils/session-state.js`), fed a session object built from **page metadata** so
the link stays on the no-catalog path:

| Field it reads | Page source |
|---|---|
| `isLivestreamed` | `Livestreamed Content` attribute `=== 'live'` |
| `isOnline` | `Format` attribute includes `online` |
| `sessionPageUrl` | the page's own `url` metadata |

When the helper yields nothing, the button uses the event config's `broadcastPath`. MAX pages then
fall back to `MAX_BROADCAST_URL`; on any other event there is no button — see known-issues.

## Action row sizing

Per design, the row is 32px tall and the three controls are styled differently:

| Control | Box | Border | Icon |
|---|---|---|---|
| Primary CTA (Watch now / Add to schedule) | pill, **height 32** | none | 18px |
| Favorite | **32×32 circle** | 1px, radius 999px | **16px** |
| Share | **no box** | none | **20px** |

`.session-action` therefore carries only what favorite and share share — flex centring, no
padding, `currentColor`, and the focus ring. The circle lives on `.session-favorite` alone, so
share is a bare icon that aligns via the row's `align-items: center` (all three centre on the
same y).

The favorite icon is 16px inside a 32px circle while share is a bare 20px, which is why the
icon sizes are set per control rather than on `.session-action`.

**Both heart states stay optically identical.** The supplied outline heart is a 16-unit
viewBox and the existing filled heart is 20-unit, but each occupies ~90% of its box
(14.4/16 vs 18.0/20), so both render to the same 14.4px of visible artwork at 16px — no size
jump on toggle. Design supplied only the unfavorited outline; if a matching filled 16-unit
heart arrives it is a drop-in replacement for `ICON_HEART_FILLED`.

## Favorite, Add to schedule, Share

**Favorite** (`favorite.js`) and **Add to schedule** (`schedule.js`) reuse the production
engine rather than reimplementing it: `toggleFavoriteWithFeedback` /
`toggleScheduleWithFeedback` from `services/sessions/action-feedback.js`, which fire the
login/registration toast and the schedule-conflict modal automatically. Each paints from
its signal (`favorited` / `scheduled`), so state survives changes made elsewhere on the
page.

Both start from a minimal `{ id }` session so the control renders immediately, then
subscribe to `sessions` and swap in the real catalog object once it arrives (needed for
`rfSessionId` / `rfCode`).

**Share** (`share.js`) is hidden on a pure in-person IPOD session until its recording is
available (see *In-person IPOD sessions*). It **always copies the link** and confirms with the
shared `features/toast/toast.js` toast, reading the published `url` metadata and falling back to
`window.location.href`.

It deliberately does **not** use `navigator.share`
([MWPW-205502](https://jira.corp.adobe.com/browse/MWPW-205502)). The native sheet listed a
long set of OS targets where design wants one predictable action, and because it resolved
before the toast line was reached, a *successful* share produced no feedback at all — the
toast only ever appeared on the non-`navigator.share` fallback path. A failed copy now shows a
negative toast rather than failing silently, so the click always confirms one way or the other.

The toast copy is **"Link copied"**. This block briefly said "Link copied to clipboard",
because the whole handler was copied from `event-marquee`.

It is deliberately *not* matched to `sessions-guide`, which says "Link copied!" since
`29ce11db` (MWPW-200314 part 5). The two differ by an exclamation mark only; toast copy is not
an analytics value, so nothing aggregates on it and the difference is cosmetic.

⚠️ There are **four** share handlers in this repo and **three** different strings:

| Where | Copy | `navigator.share` first? |
|---|---|---|
| `event-session-details/share.js` | `Link copied` | no — fixed here |
| `sessions-guide/components/SessionDetailOverlay.js` | `Link copied!` | **yes** |
| `c2/blocks/event-marquee/event-marquee.js` | `Link copied to clipboard` | **yes** |
| `c2/blocks/mobile-rider/mobile-rider.js` | `Link copied to clipboard` | **yes** |

The three that still try `navigator.share` first all carry the defect
[MWPW-205502](https://jira.corp.adobe.com/browse/MWPW-205502) describes: the OS share sheet,
and no toast on the path that succeeds. Consolidating into one shared helper would fix all
three and settle the wording in a single place.

## Quick facts, disclaimers

**Quick facts** (`quick-facts.js`) renders a `<dl>` of label/value rows from
custom-attributes, ordered per the MWPW-200288 abstract: Technical level, Track, AI
Focus, Audience, Category. Each row renders only when its attribute has values.

`Product` is deliberately **not** a quick fact, even though the abstract lists it —
`event-featured-products` already renders the same `Product` attribute as tiles on the same
page, so a row here duplicated it.

**Disclaimer / CC / Legal** (`disclaimer-cc-legal.js`) renders three verbatim text slots,
each only when its attribute is populated: `IPOD or GDPR Copy` (under the title),
`Closed Caption Information` (under the title, visibility state-gated by the state
engine), `Legal Disclaimer` (end of the abstract).

## Description clamp (`description-clamp.js`)

Reads the full session abstract from the `event-details` metadata — **not** the shorter
`description`, which is the SEO summary (both are present on a page, with different copy).

On mobile and tablet (< 1024px) the description collapses to `--desc-lines` (6) via a
native `line-clamp`, with a Show more/less toggle. From 1024px (desktop) the full text
shows with no clamp and no toggle (MWPW-210273). No character-count truncation —
line-based, so it stays responsive.

**Line breaks.** Plain-text metadata is run through `normalizeMultilineText()` (CRLF and
literal `\n` / `\t` escapes → real newlines / spaces), set via `textContent`, and rendered
with `white-space: pre-line` (`.is-plain-text`), so authored paragraph and list breaks show
as soon as the metadata carries them. Metadata containing HTML tags is rendered as markup
instead, without `pre-line`, in a `<div class="session-description-text is-rich-text">` (a
`<div>` because the authored HTML brings its own `<p>`/`<ul>` blocks). Its paragraphs and
lists use the Sessions Guide detail overlay's spacing (`margin: 0 0 0.75em`, list indent
`1.25em`, no margin after the last block; MWPW-210941). The Sessions Guide detail overlay and Session Broadcast info
panel follow the same split for catalog descriptions: HTML goes through `descriptionHtml()`
(the vendored sanitizer, links forced to a new tab) and renders as markup (`.is-rich-text`);
plain text keeps the `pre-line` rule. The Mobile Rider info bar does the same, through
`sanitizedRichText()` (MWPW-210449, MWPW-211615). Text-only surfaces — Guide card previews,
search, and `.ics` files — use the tag-free `descriptionText` that `normalizeSessions()`
derives with `htmlToPlainText()`.

The clamp's **automatic ellipsis is the affordance**. It replaced an earlier
gradient-fade-to-card: fading otherwise-legible text pushes it under the 4.5:1 contrast
minimum (WCAG 1.4.3), while the ellipsis renders at full contrast. Same `-webkit-box` +
`line-clamp` pattern already used by `profile-cards` and `sessions-hub`, including the
same stylelint exception.

The toggle is revealed only when the text actually overflows. Line count depends on width
**and** the loaded font, both of which settle after first paint, so a single check misses:
a `ResizeObserver` on the paragraph catches width/layout changes and `document.fonts`
`loadingdone` catches the late web-font swap, so it self-corrects without a resize.

## `event-session-resources`

Rows of "name … Open/Download" from the top-level `material-list` (RainFocus `files[]`),
filtered to entries that are published and have a `fileURL`. "No materials available for this
session" empty state
when none qualify. Links open in a new tab. First 2 shown, rest revealed by Show more;
two-up grid from 900px.

Per [MWPW-205400](https://jira.corp.adobe.com/browse/MWPW-205400) resources arrive from
**two** places, rendered in this order:

**1. `material-list`** — presentation files. The shape the RF → DA sync actually emits,
verified against `max/2026/sessions/acom-master-test-session-1002`:

```json
{ "description": "Final Presentation",
  "title": "MAX 2025 Breakout Recording Process.pdf",
  "url": "https://static.rainfocus.com/…/finalpresentation/….pdf",
  "materialId": "4e287893-…", "materialSource": "external", "ordinal": 0 }
```

Note `url` / `description` / `title` — **not** `fileURL` / `fileTypeName` / `fileName`, and
no `published` at all: the sync filters unpublished files out upstream, so the block only
guards an explicit `published: false`. The older spelling is still accepted, so a sync change
in either direction cannot blank the block. Rows are ordered by `ordinal`, not array order.

**Row label** comes from `description` (RF's `fileTypeName`, e.g. "Final Presentation"),
**not** `title` — authored file names are frequently unusable
(`Screenshot 2026-08-13 at 11.23.26 AM.png`, `Magdiel_Lopez_MAX_2026_Session_Outline`). With
neither, it falls back to the URL's extension: `Resource (PDF)`, `Resource (PPTX)` (query
stripped, uppercased), or plain `Resource`.

**2. Two single-URL custom attributes**, appended after the files:

| Attribute | Row label | attributeId |
|---|---|---|
| `Dropbox Link for Session Page` | `Dropbox Link` | `e485c1c4-9688-4e5a-9891-9563ea5d89ac` |
| `CC Library Link for Session Page` | `CC Library Link` | `2503567c-d1ce-4be2-bb1e-b0f5678dcd59` |

Matched by name; blank values are skipped. Both are extensionless destinations, so they get
**Open** rather than Download and are therefore **not** sign-in gated.

The ticket states a session carries at most 3 files. The block does not enforce that — a cap
would silently hide data — so the count is whatever the sync delivers plus up to two links.

**Empty-state wording** follows the Figma frame verbatim: *"No materials available for this
session"*. Note it says **materials** while the heading says **Session resources**, and the
[naming thread](https://www.figma.com/design/716muSMQegdQmIhmDMt24S/Sessions-Detail-VizD-R1-8.17.26?node-id=8-6711&m=dev)
settled on *resources* as the user-facing noun — *materials* is RainFocus's internal word
(`material-list`). The shape matches `event-speakers`' *"No speakers available for this
session"*, so the two blocks are consistent with each other; whether the noun should be
*resources* is still Kat's call.

**CTA label** is inferred from the file URL — `Download` for known document/media
extensions, else `Open`. RainFocus may later supply explicit CTA text. `Download` CTAs also
carry the `download` attribute, which is currently **inert**: the assets are cross-origin on
`static.rainfocus.com`, and browsers honour `download` only same-origin. It is kept so the
behaviour is already right once the asset is served from an Adobe origin — see known-issues
item 1, which covers why a `Download` on a PDF opens a preview today.

**Download gating.** `Download` CTAs require sign-in **and** event registration;
`Open` links are ungated. The click calls `assertAuthorized()` (the shared guard behind
`checkViewAccess` and both toggle actions) and, on failure, `preventDefault()`s and shows
the same login/registration toast via the now-exported `showAuthToast`. Gating on click
rather than rendering a disabled link means the row works the moment the visitor signs in,
with no re-render.

`initSessionState()` **must** be called for this to work — `auth` defaults to
`{ isLoggedIn: null }` and the guard throws unless `isLoggedIn === true`, so without it
every click is blocked, including signed-in users.

An authorized `Download` click confirms with a **"Session resource downloaded"** toast. It
reports that the download *started*, not that it finished — the browser owns the transfer once
the click goes through and reports nothing back. It fires only on the authorized path, so it
can never appear alongside the login/registration toast, and never on an `Open` link.

⚠️ This is a **UX gate, not access control** — see known-issues.

## `event-featured-products`

Tiles (colored product logo + name + ↗ arrow) from the `Product` custom-attribute. Icon
and page link per product come from the Tier 1 Event Configurator's `products` map
(`getProduct` → `{ icon, pageUrl }`); logos are colored SVGs resolved via
`fetchFederalProductIcon`. The icon slot is rendered **only** when the product has a
configured icon that resolves — a product with no icon (e.g. `Not Product Specific`) or one
whose icon fails to resolve renders label-only, with no reserved blank space
([MWPW-206819](https://jira.corp.adobe.com/browse/MWPW-206819)). A product
with no `pageUrl` renders as a non-interactive `<span>` rather than a fake link. Count
shown next to the title; 2-col grid; links open in a new tab.

## `event-speakers`

Avatar + name + title/company rows from the top-level `speakers` JSON, count next to the
title, first 5 shown.

Photo shape differs by source: da.live sync nests `speaker.photo.imageUrl` (+ `altText`),
the RainFocus API returns a flat `photoURL`. Both are supported, with an initials fallback
when a speaker has no headshot.

## Show-more limits

| Block | Shown before "Show more" | Constant |
|---|---|---|
| Session resources | 2 | `VISIBLE_LIMIT` |
| Speakers | 5 | `VISIBLE_LIMIT` |
| Featured products | 6 | `VISIBLE_LIMIT` |
| Description | 6 lines | `--desc-lines` |

Unconfirmed against the ticket — see known-issues.

## Analytics (DAA)

Most of this is **already handled by Milo** and deliberately left alone
([MWPW-205399](https://jira.corp.adobe.com/browse/MWPW-205399)). Milo's decoration pass
assigns standard section and block identifiers and auto-derives a `daa-ll` for every link
and button from its visible text:

| Level | Value | Source |
|---|---|---|
| Section | `s1`, `s2` | Milo — standard section naming |
| Block | `b1\|event-session-d`, `b2\|event-session-r`, … | Milo (block name, truncated) |
| Product tile | `Photoshop-1--Featured products 7` | Milo — carries the product name |
| Resource CTA | `Download-1--Session resources` | Milo |

We add an explicit `daa-ll` in exactly three situations, and nowhere else:

**1. The element is created after Milo's pass.** `Watch now` is swapped into the CTA slot at
a state boundary, long after decoration, so it is never auto-tagged — measured as
`daa-ll: null` on a page in the `live` state. It carries `Watch-Now` from construction.
(`Add to schedule` *is* auto-tagged when the page happens to load in `upcoming`, but relying
on that would leave it untagged whenever the page loads mid-gap and the CTA is inserted
later.)

**2. The label changes after the first paint.** Favorite and Add to schedule both flip
visible state, and Milo tags once — so the auto value freezes at whatever it was on load
(and truncates: `Favorite this sessio-2--…`). Both set `daa-ll` inside their `paint()`, which
already runs on mount and on every signal change, so add and remove are distinguishable:

| Control | Values |
|---|---|
| Favorite | `Add-to-Favorites` / `Remove-from-Favorites` |
| Add to schedule | `Add-to-Schedule` / `Remove-from-Schedule` |
| Watch now | `Watch-Now` |
| Share | `Share` |

**3. The Show more/Show less toggles.** Same freezing problem as situation 2: the visible
label flips between "Show more" and "Show less" on click, but Milo's
`decorateSectionAnalytics` derives `daa-ll` from `textContent` once, during
`documentPostSectionLoading`, and never revisits it
([MWPW-205937](https://jira.corp.adobe.com/browse/MWPW-205937)). Each toggle sets `daa-ll`
explicitly at construction (collapsed state) and again in its click handler, so expand and
collapse are distinguishable regardless of click count:

| Toggle | Values |
|---|---|
| Speakers | `Show-More-Speakers` / `Show-Less-Speakers` |
| Featured products | `Show-More-Products` / `Show-Less-Products` |
| Session resources | `Show-More-Resources` / `Show-Less-Resources` |
| Description | `Show-More-Description` / `Show-Less-Description` |

This block's own show-more toggles are covered above; `sessions-guide`'s separate show-more
controls have a different, unrelated defect (no `daa-ll` at all) tracked separately.

**Labels are copied verbatim from `sessions-guide`** (`components/LiveCard.js`,
`SessionDetailOverlay.js`) so the same action rolls up across both surfaces rather than
splitting into two report lines.

Deliberately **not** used here: `updateAnalyticTag()` from `utils/decorate.js`. It appends
`|<event-title>`, which is right for the RSVP button but would make every session's label
unique and defeat roll-up. Per-session breakdown comes from the page dimension instead.

Product tiles keep Milo's auto value because it already includes the product name, which is
more useful than `sessions-guide`'s generic `Featured-Product`.

## Accessibility decisions

These are deliberate and were verified; changing them regresses a WCAG criterion.

- **Status is a live region.** The eyebrow status slot is created once as
  `role="status" aria-live="polite"` and its contents updated. The state changes on a
  **timer** at the session boundary, not from a user action, so the swap has to be
  announced (4.1.3).
- **The CTA swap defers while focused.** If the boundary fires while the user is on
  "Add to schedule", replacing it would remove the focused element and drop focus to
  `<body>` (2.4.3). `setCta()` holds the new CTA in `pending` and applies it on
  `focusout`. `pending` is deliberately tri-state: `undefined` means nothing is deferred,
  while `null` means "a deferred clear" — so a CTA that should disappear is not mistaken for
  no pending change. `apply()` sets the CTA **before** the status so the announcement lands on a
  DOM that already offers it.
- **Favorite:** stable accessible name + `aria-pressed`. **Schedule:** `aria-pressed` too,
  and no `aria-label` — the visible text is the accessible name (2.5.3 Label in Name).
  This reverses an earlier call to omit `aria-pressed` on the grounds that the visible label
  already flips to "Added to schedule". That label states a *state*, not an *action*, so
  nothing in it tells the user the button toggles back off — `aria-pressed` is what carries
  that, and both `sessions-guide` surfaces set it. The mild redundancy of hearing
  "Added to schedule, pressed" is worth the affordance.
- **Injected SVGs get `aria-hidden` + `focusable="false"`.** `resolveIcon` and
  `fetchFederalProductIcon` return raw sprite SVGs that may carry a `<title>`, which would
  otherwise be announced alongside the adjacent label — or added to a tile link's
  accessible name (1.1.1, 4.1.2).
- **Speaker photo `alt` falls back to `''`, not the name.** The name is the very next
  element, so a name fallback announces it twice; the initials placeholder is
  `aria-hidden` for the same reason (1.1.1).
- **Resource CTAs are named.** `aria-label` is `Download <name> (opens in new tab)` —
  visible text is only "Open"/"Download" and the name is a sibling, so a link list would
  otherwise be a row of identical "Download"s (2.4.4, 3.2.5). Product tiles announce the
  new tab too.
- **All four Show more toggles** are real `<button>`s with `aria-expanded` maintained on
  every toggle and `aria-controls` pointing at the region, using a per-instance id counter
  so multiple instances on a page stay unique (1.3.1). Chevron rotation is driven from
  `[aria-expanded="true"]` in CSS so the visual state cannot drift from the announced one.
- **Live status is not color-alone.** The red dot is `aria-hidden` and the word "Live" is a
  sibling (1.4.1).
- **Card/tile borders use `--s2a-color-gray-500` (`#8f8f8f`, 3.23:1).** It is the lightest
  step in the ramp that clears the 3:1 required for a UI component boundary — `gray-300`
  is 1.64:1 and `gray-400` only 1.71:1, so there is no intermediate token. This matters
  more now that rows are white on a non-white card, where the fill difference alone is
  ~1.17:1 and the border is the only perceivable boundary (1.4.11).
- **Focus rings** use `outline: 2px solid var(--s2a-color-gray-1000, #000)` with
  `outline-offset: 2px` on `:focus-visible`, matching the C2 convention. Nothing sets
  `outline: none`.
