# Video Player (C2)

Authored on an Individual Session Page. This block handles embedding and
tracking the current session's own video only; it does not resolve or
render any playlist itself (see the separate `session-video-playlist` block's own
README for the topic playlist).

**Two separate `.session-video-player` instances are authored on every session
page** — one inside a full-width, player-only section, one inside a
two-column section alongside `session-video-playlist` (see that block's own
README) — and only ONE of them ever actually embeds/plays a video. See
"Which instance actually plays" below for how the two coordinate. They
communicate only through `localStorage`, page-wide `CustomEvent`s, and one
shared `BlockMediator` store — never a direct reference — so either block
can load independently, in either order.

## Authoring

The Individual Session Page template already carries the current session's
own identity as **page metadata** — `session-id` and `session-times` (this
session's own ready-to-embed `videos[]`) — so nothing needs to be authored
on the block itself:

```
| Video Player |  |
| --- | --- |
```

| Field | Required | Default | Notes |
|---|---|---|---|
| `session-id` | No | page's own `session-id` metadata | Only needed as a fallback if that metadata is missing. |

**Each of the two containing SECTIONS also needs one marker class**, authored
via that Section Metadata block's own "Style" row (standard Milo
convention — adds the given class(es) to the section) — `session-video-container`
on the full-width, player-only section; `session-video-playlist-container` on the
two-column section shared with `session-video-playlist` (and any other blocks
authored alongside it, e.g. `event-featured-products`/`event-speakers`/
`event-session-resources`). See `session-video-playlist`'s own README, "Which
instance actually plays," for exactly how these drive the winner/loser
removal.

Both sections are also commonly authored with a `spacing-sm` Style value
(external, section-level vertical padding) — `.session-video-container`'s own
default is too generous for this specific layout, so `session-video-player.css`
overrides it directly (`padding-bottom: 10px`) scoped to `.section.session-video-container`.
Since that rule targets the class, not any inferred structure, it only ever
applies when this section is actually present (the winning instance); when
`session-video-playlist` wins instead, `.session-video-container` is removed from the DOM
entirely, leaving nothing for the override to match — the other section's
own `spacing-sm` padding is never affected either way.

The same file also zeroes `.session-video-playlist-container`'s own `padding-top`
(`.section.session-video-container ~ .section.session-video-playlist-container`), but only
via a real CSS sibling combinator — so it too only ever applies when
`.session-video-container` is actually present, tracking the DOM live as it's
removed, with no extra JS coordination needed. This assumes
`.session-video-container` is authored **before** `.session-video-playlist-container`
in the page (the current template's own order — a general sibling
combinator only matches a *following* sibling); if that order were ever
reversed, this rule simply stops applying rather than doing anything
wrong — both sections would just fall back to their own default
`spacing-sm` padding.

If the current session hasn't ended yet (checked against its own
`session-times` `endTimeMillis`), or it has no embeddable video source at
all, this block removes itself. There's no empty state.

## Loading the current session's own video

The Individual Session Page's own `session-times` metadata carries this
session's ready-to-embed `videos[]` — entries shaped like `{ provider:
'mpc', url: 'https://video.tv.adobe.com/v/3458940?autoplay=true&quality=9&
end=nothing&learn=on', kind: 'onDemand' }` — confirmed against real data.
`pickEmbeddableVideo()` is **strictly `onDemand`-only** — a `youtube`/`mpc`
entry with any other `kind` (e.g. `liveStream`) is never selected. In the
on-demand phase, if no matching entry exists, the block falls back to the
session's `MPC ID`, then `YouTube ID` custom attribute. With neither a
matching entry nor a fallback ID, it removes itself. This deliberately
does not embed a YouTube livestream; the DVR-buffer path uses MobileRider.
MPC metadata URLs are used as supplied; recognized YouTube sources are
converted to embed URLs client-side.

If a `.milo-video` is already mounted inside this block, its iframe is
replaced. **Real pages have been seen with no video block authored at
all** — in that case (or if only a `.mobile-rider` is present, which can't
host either embed as-is), a fresh `.milo-video` container is built and
appended, mirroring Milo's own `adobetv.js`/`youtube.js` autoblock markup
(same classes/attrs), so it picks up the same global sizing
(`libs/styles/iframe.css`) a real Milo-decorated embed would.

Both `mpc` and `youtube` providers are handled — **`youtube`'s exact url
shape is unconfirmed against real data** (no real sample seen yet), so
`extractYouTubeId()` extracts an id defensively from whatever shape shows
up (embed URL, watch URL, or a bare id) rather than assuming one. YouTube
additionally gets `enablejsapi=1` and a `player-<videoId>` ID, needed for
state tracking below and the Launch analytics contract.

## YouTube Heartbeat registration

No new block rows or upstream data fields are required. Both the
`session-times` video source and the `YouTube ID` fallback get
`enablejsapi=1`, `rel=0`, and `videotype=vod`. The type is derived from this
block's on-demand-only YouTube playback path, not from a chat flag or a
new authoring key. The iframe title uses page `title` metadata, then
`en-title`, then "YouTube video player".

The existing `www.youtube.com` embed host, `origin`, and autoplay behavior
are preserved. Shared helpers in `c2/utils/youtube-analytics.js` provide
unique IDs across this block and event-youtube, and call
`window._satellite.track('trackYoutube')` once per connected iframe after
document completion. Only the winning layout instance registers; newly
inserted replacement iframes register separately. An iframe removed before
document completion is not registered. Unrecognized YouTube sources keep
the existing raw-URL fallback and are not registered with Launch.

Missing Launch or registration errors are logged without preventing
playback. Registration is not retried when Launch is absent.

**One `YT.Player` per iframe.** Launch sends the media analytics from its own
`YT.Player`. A second one on the same iframe stops both, so analytics, resume,
progress, and playlist state all share one player:

- Launch loads the YouTube API. If this block loads it first, Launch misses the
  one-time ready callback and sends no media analytics. The block loads it only
  if nobody has after 5s, or 3s when Launch isn't on the page (e.g. blocked).
- The block polls for `YT.Player` instead of using `onYouTubeIframeAPIReady`,
  which Launch replaces and also calls before the API exists.
- The block adds its listeners to Launch's player. It creates its own only if
  Launch hasn't attached 2s after document completion.
- `activateLaunchYouTube()` asks Launch to re-scan 1s after registration, and
  only if the iframe still has no player. During that scan, other videos
  on the page keep the player they already have.

Known limits: if Launch itself arrives after the block has loaded the API, that
page view sends no YouTube media analytics. On `/max` pages other than session
pages, Launch's own observer still re-creates every player when a second YouTube
video is added, which stops the first one. Both need a change in the Launch rule.

Before release, Marketing Tech must verify the Launch plugin can attach
alongside the existing `YT.Player` without breaking resume, progress,
playlist advancement, or producing duplicate Heartbeat events. Test an
actual session page with martech enabled, including metadata and
custom-attribute video sources, both layout winners, and delayed on-demand
availability. Confirm play/pause/progress/completion requests in the
Network panel and the resulting data in Adobe Analytics; unit tests cannot
prove that delivery.

## Playback state reporting

This block only **reports** raw playback state — it makes no decision
about what should happen when the video ends (e.g. whether to advance to
another session). Mechanism for detecting state depends on provider, since
MPC and YouTube signal it completely differently:

- **`mpc`**: listens for the `window.postMessage` envelope AdobeTV's own
  player posts — `{ type: 'mpcStatus', state: 'load'|'pause'|'tick'|'complete',
  id, currentTime, length }` from `https://video.tv.adobe.com` (origin-checked).
  `tick` (which only ever arrives while actually playing) maps to `'play'`,
  `pause` to `'pause'`, `complete` to `'ended'`.
- **`youtube`**: watches the iframe's shared `YT.Player` (see "One `YT.Player`
  per iframe" above) for `onReady`/`onStateChange`, mapping `PLAYING`/`PAUSED`/`ENDED` the same way.

Either path dispatches a page-wide `session-video-player:state` `CustomEvent`
(detail: `{ sessionId, state }`) on `window` for each transition. The
`session-video-playlist` block (a separate block/fragment, if present on this
page) is the one that actually owns the "Play all" decision — it listens
for this event, reads its own `session-video-playlist:play-all` toggle state on
`'ended'`, and resolves/navigates to the next session by reading
`data-href` off its own rendered rows. This block has no knowledge of
"Play all," the topic playlist, or where "next" even is — see
`session-video-playlist`'s own README for that logic.

## Watch progress + resume

This block saves the current session's own watch progress to
`localStorage` (`session-video-playlist:progress`, keyed by **session id**, not
any provider's video id — only the session's own page ever embeds its
video, so which session is playing is always unambiguous). `saveVideoProgress`/
`getVideoProgress` here read/write this map; the same data drives two things:

1. **Resume on load** — `MPC_STATE_LOAD` (`resumeMpcVideo`) or YouTube's
   `onReady` seeks the player to the last-saved position, unless that
   position is within `RESUME_RESTART_THRESHOLD_SECONDS` (30s) of the end
   (a finished session shouldn't "resume" 1s before its own end).
2. **Live progress updates elsewhere on the page** — whenever progress is
   saved, this block dispatches a page-wide `session-video-player:progress`
   `CustomEvent` (detail: `{ sessionId }`) on `window`. `session-video-playlist.js`
   (a separate block, if present) listens for this to update its own
   "now playing" row's progress bar/duration live, without either block
   referencing the other directly.

MPC ticks are throttled to `PROGRESS_TICK_SECONDS` (5s); YouTube has no
equivalent continuous event, so progress is polled via
`getCurrentTime()`/`getDuration()` on the same cadence while
`PlayerState.PLAYING`.

Client-only persistence (no backend field exists for per-viewer watch
progress today).

## Which instance actually plays

Because two `.session-video-player` instances exist on the page, embedding a video
immediately in each one's own `init()` would start both playing at once —
visibly, briefly, until one is torn down. Instead, neither instance embeds
right away; each registers as pending and waits for a single page-wide
decision, made by `session-video-playlist.js`, about whether a real topic playlist
is actually going to render:

- If `session-video-playlist` has something to show, the **`session-video-playlist-container`
  instance** wins (embeds); the whole `.session-video-container` section is removed
  (with a fade-out — see `.is-collapsing` in the CSS) so no empty space is
  left behind. `.session-video-container` only ever holds a `.session-video-player`, so
  removing the whole thing is safe.
- If `session-video-playlist` has nothing to show (any of its own gates failing, or
  removed for having no video to recommend from), the **`session-video-container`
  instance** wins instead. Only the specific `.session-video-player` and
  `.session-video-playlist` elements inside `.session-video-playlist-container` are
  removed — never the container itself, since it's shared with other
  unrelated blocks (confirmed live: `event-featured-products`/
  `event-speakers`/`event-session-resources`).
- If no `session-video-playlist` block is authored on the page at all, the
  `session-video-container` instance still wins after a `DECISION_FALLBACK_MS` (4s)
  timeout — nothing will ever announce a decision in that case.

**A late-arriving decision never tears out an already-playing video.** The
session catalog fetch `session-video-playlist.js`'s own decision depends on can be
slow enough that BOTH instances' `DECISION_FALLBACK_MS` timers fire first —
per the fallback logic above, `session-video-container` always wins that race (it
resolves `true` on timeout regardless of the other instance), embeds, and
moves on. If the catalog call then finally responds afterward and
`announceVideoDecision` runs for real, it would otherwise remove
`session-video-container` a second time — visibly tearing out a video the visitor
is already watching, with nothing to replace it (the `session-video-playlist`-
container instance already gave up at its own timeout and never
re-subscribes). `loadVideoPlayer()` sets `el.dataset.embedded = 'true'` the
moment an instance actually commits to embedding (not merely "decided to
try"); `announceVideoDecision` checks this before removing either side's
`.session-video-player`, and leaves an already-embedded one alone even if the
decision technically says it should have lost. The visitor keeps watching
whatever won the race, rather than the video disappearing entirely.

The decision is set exactly once by `session-video-playlist.js`
(`announceVideoDecision`) on a shared `BlockMediator` store
(`videoLayoutDecision`), read via `BlockMediator.get`/`.subscribe` — the
same getter/setter/subscriber pattern `session-store.js` already uses for
`imsProfile`/`rsvpData`, so either block can read the current decision or
subscribe to it regardless of load order, with no direct reference between
the two files.

Each instance determines whether it's the `session-video-playlist-container` one
via `isInsidePlaylistContainer()` — `el.closest('.session-video-playlist-container')`,
the author-applied marker class (see Authoring above), not an inferred DOM
structure. An earlier version of this check walked up through
`.grid-column`/`.closest('.section')` to find a sibling column's own
`.session-video-playlist` — that broke outright once the two columns turned out to
be separate `.fragment > .section` trees with no section reachable from
either side via `.closest()`, so the explicit marker class replaced it
entirely.

While waiting, only the full-width instance shows a lightweight loader
(`.session-video-player-loader`) in a reserved 16:9 slot (`.session-video-loading`, with the
same 8px bottom padding as the embedded player), since `session-video-playlist.js`'s own
catalog fetch (driving this decision) has been measured at ~3.5s and that
instance is otherwise the more common winner; the `session-video-playlist`-container
instance just stays empty until confirmed the winner. The slot is only reserved when a video
is expected to mount on load (`expectsVideoOnLoad()`: the clock-based phase is DVR/on-demand
and has an embeddable video; a MobileRider-stream session counts as live until its scheduled
end, so upcoming and live sessions never flash a placeholder that then collapses). It's
removed when the iframe mounts, when the MobileRider player first takes up space, when the
instance loses the decision or the phase isn't playable, on errors, and after
`LOADER_MAX_MS` (15s) at most (MWPW-210476). The decision flow
itself is **not awaited** by `init()` — Milo decorates sections
sequentially, so blocking on this would stall every later section on the
page for up to `DECISION_FALLBACK_MS`.
