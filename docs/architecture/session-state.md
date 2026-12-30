# Shared session state and data contracts

[session-store.js](../../event-libs/v1/utils/session-store.js) is a page-level
signal store, initialized idempotently from `tier-1-event-config` metadata.
`decorateEvent()` loads it in the background and starts it, on Tier 1 pages only.
Blocks that use it call `initSessionState()` in their own `init()`, because it may
not have started by then.
`getEventApiConfig()` only reads the metadata, so it works before the store starts.
It fetches the Events catalog, starts the shared MR poller/session-state ticker,
bridges IMS profile updates, and fetches attendee data through RainFocus.
Unlike the timing plugin's one-time status fetch, this shared MR service polls
([poller.js](../../event-libs/v1/services/sessions/poller.js)): every 30s, backing
off with jitter up to 5 minutes (or `Retry-After`) after 403/429/5xx/network
errors, skipping scheduled polls in hidden tabs, and polling again as soon as the
tab is shown. Polls only run inside the Tier 1 `eventStartDateTime`–`eventEndDateTime`
window (by `getNowMs()`, so `?servertime=` applies): before the start the first
poll waits for it, and from the end on every registrant stops with no requests.
At the end the poller also publishes every tracked stream as inactive, so a stream
that was live at the cutoff doesn't stay "live" on an open page.
Without those bounds it polls as before.
Without a valid config or an event ID, the store requests nothing and sets
`sessionsStatus` to `error`, so the guide and Broadcast say so instead of staying blank.
MAX's built-in values (RainFocus IDs, event pages, start date) replace missing settings
on MAX pages only. Read them through `maxDefault()` in
[tier-1-event-config.js](../../event-libs/v1/utils/tier-1-event-config.js), which logs
the missing setting on any other event.
See [configurators](configurators.md) for authoring the Global metadata.

## Separate scheduling pipelines

```text
Tier 1 metadata -> session-store -> Events session catalog + MR poller
                               -> RainFocus attendee favorites/schedule
                               -> C2 guide/cards/details/broadcast/playlist

Schedule Maker link -> auto-block mapper -> chrono-box -> timing worker
                                                    -> published fragments
                                                    -> embedded MR streamend
```

The catalog pipeline is independent of
[Schedule Maker](schedule-maker.md) and the [Timing Framework](timing-framework.md).
Attendee `scheduled` and `favorited` signals describe RainFocus user actions,
not page fragment schedules.

## Producer and consumer shapes

Shared catalog records use `startTimeUtc`/`endTimeUtc` ISO dates and provider
fields such as `mrStreamId`, `mpcId`, `youTubeId`, `mrDvrVideoId`, and
`dvrDelayHours`. Page-level `session-times` uses `startTimeMillis`/
`endTimeMillis` and video entries. These differ from Schedule Maker's
`startDateTime`/`fragmentPath`; do not interchange them.
Playback classification and provider-specific rendering are covered in
[video players](video-players.md).

C1 commonly uses BlockMediator (`imsProfile`, `rsvpData`, `eventData`).
C2 catalog surfaces share signals from `session-store.js`: Preact consumers
read `.value`, vanilla consumers subscribe. Replace Sets when mutating signals.
Guide-local Context owns UI-only drawer/view/filter state, not its own copy of
the shared catalog, authentication, or attendee data.

Use `action-feedback.js`/`session-actions.js` for authorization and attendee
mutations rather than writing Sets or calling RainFocus directly.
Schedule writes (`addSession`/`removeSession`) set an explicit state, so
`toggleSchedule` re-sends the same call once after a network error or 5xx.
Favorites use RainFocus's server-side `toggleSessionInterest`, so they are never
re-sent after a network error or 5xx: that could undo a request that already
landed. The one exception is a favorite RainFocus rejected for a missing RF token:
after the event, when Tier 1 `autoCreateRfAttendee` is on, it creates the user's
RF record through VEAL (`rf-attendee.js`), reloads `myData`, and retries the
favorite once, only if RainFocus doesn't already have the wanted state.
Event-wide overlap policy comes from Tier 1 `allowDoubleBooking`, not a
guide-local capability flag. For tests and lifecycle verification, see
[testing](testing.md). Existing
[Session Guide implementation notes](../sessions-guide-implementation-notes.md)
provide additional component detail.
