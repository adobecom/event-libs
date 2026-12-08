# SWAN Notifications: UNC Dependency Guide

SWAN (Site-Wide Alerts and Notifications) lets an attendee who schedules a session see
a reminder when it's about to go live, and again when it becomes available on-demand.
The reminder is rendered by **UNC**, Adobe's Universal Notification Client — the engine
behind the notification bell embedded in the nav. This guide documents the contract with
UNC — both the engine's own API and the way milo loads and exposes it on the page — as of
the UNC team's official web-host integration wiki ("Local Storage Reminder Campaigns in
UNC Web Host Integration"), cross-checked directly against UNC's own engine source
(`OneAdobe/unc`, branch `anjali1/MAX` — the branch that actually implements the feature the
wiki describes, not `main`).

Implementation lives in
[`event-libs/v1/features/swan-notifications/`](../event-libs/v1/features/swan-notifications/).
There is no authoring app and no per-event configuration — see
[Configuration](#configuration) below.

## How this works

Everything is client-side, on-device only. There is no server component:

```
RainFocus (schedule source of truth)
        │  session-store.js: toggleSchedule() / scheduled signal
        ▼
event-libs SWAN feature (this repo)
        │  compute timing, register a UNC rule for the current stage (generateNotification:
        │  true fires it immediately; schedule_at/schedule_after control when it's shown),
        │  delete the previous stage's rule
        ▼
window.UniversalNav.getComponent('notifications')   (milo's gnav, already on the page)
        │  lazily loads NotificationLoader chunk → loads the real UNC engine bundle
        │  (adobeccstatic.com/unc/<version>/UNC-shared.js) → constructs it, resolves
        │  { instance }
        ▼
UNC engine instance (unc-client.js)
        ▼
UNC bell UI
```

No ANS (Adobe Notification Service), no ESP bookkeeping resource, no cross-device sync.
A user's notification state can be out of sync between two of their own devices, and
**two tabs open on the same device will each independently fire the same transition**
(there's no dedupe/read-back API in the real contract to prevent this — an accepted,
known limitation, not a bug) — the only real requirement is that RainFocus (what's
scheduled) and UNC (what's shown) roughly agree on the device/tab the user is using.

## The real UNC contract (per the official wiki, cross-checked against engine source)

UNC is instantiated on the page as `new window.UNC.default(notificationContext)` by
whatever hosts the engine. The wiki's own testing guide is explicit that a page like ours
should NOT do this itself: *"On an Adobe page where UNav is running, UNC is already
initialized by UNav — use that instance instead."* Since SWAN requires UNav anyway (for the
bell/Widget UI), this feature reuses UNav's already-initialized shared instance
(`window.UniversalNav.getComponent('notifications')`) rather than constructing a second,
redundant one — this is the wiki's own prescribed pattern for our exact scenario, not a
deviation from it. Once that instance is available, it exposes two relevant named methods:

- **`UpsertReminderFeatureFlag({ type: 'rule', action: 'upsert', campaignRules: [{ campaignId, campaignRule }] })`**
  — registers a rule. Confirmed network-free: registration is a pure in-memory write plus
  (for `local_storage`-tracked campaigns) a localStorage write, no HTTP call. `campaignId`
  casing is not actually load-bearing — the engine's `RulesStore.js` accepts `campaignID`,
  `campaignId`, and a typo'd `campignId`, all three, so this repo's choice of `campaignId`
  is just alignment with the wiki, not a hard requirement. The top-level `type`/`action`
  fields are similarly decorative for this call path — confirmed not read by the direct
  engine handlers, only by a separate CCD/UXP-only inter-plugin IPC layer unreachable from
  a browser — but included anyway for spec alignment.
- **`DeleteReminderFeatureFlag({ type: 'rule', action: 'delete', campaignRules: [{ campaignId }] })`**
  — removes a registered rule's in-memory tracking and, for a rule whose notification
  channel has `channel_details.local: true`, its localStorage record too. Confirmed against
  engine source (`_handleDeleteReminderFeatureFlag`) that this `local` flag is the exact same
  field the wiki documents (`local: true` = local/instant notification, `false` = server-
  delivered) — not a separate native-OS-channel concept. SWAN sets `local: true` on every
  stage's channel, so this cleanup path is always reached; confirmed live via console logs
  (`LocalStorageStore: deleteTrackingData called` / `removed ... track=swan-...-reminder`)
  for every superseded stage across a real multi-session test. An earlier draft of this doc
  wrongly read this gate as native-channel-only and reported a cleanup bug to the UNC team —
  that finding was a misinterpretation and has been retracted; no bug report was filed.

**The one field that actually enables persistence**: `campaignRule.session_tracking_mechanism`
must be the literal string `'local_storage'` — confirmed in engine source
(`ReminderManager.ts`'s `isLocalStorageReminder`) to be the switch that routes storage to
`localStorageStore`, writing to the exact key `unc_reminder_tracking_states`, scoped as
`{ userIds: { [userId]: { [category]: { [campaignId]: {...} } } } }` (`category` is usually
the appID, but can be the sentinel `'uncGlobal'`/`'baseUNC'` for global/surface-independent
reminders). Rule fields and UNC-owned tracking fields (`stage`, `event_qualified_timestamp`,
etc.) share the same flat record — never sent by this feature, never colliding with rule
field names.

**Trigger mechanism**: `campaignRule.generateNotification: true` causes UNC to self-inject
a synthesized "host event" using the rule's own `event_details[].event_data` immediately
upon upsert (subject to `cooldown_timestamp` already being complete — always true for a
fresh `campaignId` since this feature never reuses one). This feature sets it unconditionally
on every stage; `channel_details.schedule_at`/`schedule_after` (below) control purely *when*
the resulting notification is *shown*, independent of when it's internally qualified. An
earlier design instead registered a rule and then separately called a distinct
`AnalyticsEventFromHost` method to fire it — that mechanism still exists on the engine as a
general-purpose host-driven trigger, but this wiki's own testing guide never demonstrates it
for reminder campaigns, so this feature no longer uses it.

**`notification_type`/`notification_subtype`**: set to `com.adobe.reminder.v1` (generic,
platform-neutral) and `swan-session-reminder` (this feature's own descriptive constant) —
deliberately not the wiki's own example values (`com.adobe.reminder.v1` /
`com.adobe.ccd.route_path`). The second one has "ccd" (Creative Cloud **Desktop**) baked into
the string, which is backwards for a web integration given the wiki's own "Web vs CCD"
distinction. No evidence either field gates rendering behavior for local notifications (only
`payload.timeline.viewtype` does that per
[swan-notification-content-schema.md](./swan-notification-content-schema.md)) — they read as
informational/categorization only, so there's no reason to borrow a platform-mismatched string.

**`schedule_at`/`schedule_after` are epoch SECONDS, not milliseconds — the wiki says ms, but
this is a documentation bug.** Confirmed against engine source: `ChannelHandler.ts` compares
`schedule_at` directly against `Math.floor(Date.now() / 1000)`, and
`AddNotificationManager.jsx` explicitly does `parseInt(schedule_at, 10) * 1000` to convert to
ms internally. Worth reporting back to the UNC/wiki team — any integrator trusting the
wiki's stated units verbatim will send timestamps 1000x too large.

**A single rule can only ever deliver one notification, ever** — confirmed by reading
`ReminderManager.isValidStageSequence()`/`isLastEventOfJourney()`/`scheduleNextReminderProcess()`:
multi-stage rule chaining is a drop-off/escalation model (only the terminal stage's content
fires, or an earlier stage's content fires as a stall/abandonment fallback), not "the same
notification, edited three times." So this feature registers **three independent
single-stage rules per scheduled session** — `swan-<rfCode>-reminder`,
`swan-<rfCode>-live`, `swan-<rfCode>-ondemand` — and is responsible for calling
`DeleteReminderFeatureFlag` on the previous stage's rule at the exact moment it registers
the next one, or bell entries would stack up. Confirmed (both by source and live test) that
this delete fully cleans up UNC's own persisted record for SWAN's campaigns — see the
`DeleteReminderFeatureFlag` bullet above. See
[`swan-payload.js`](../event-libs/v1/features/swan-notifications/swan-payload.js)'s
`buildStageCampaignRule()` and
[`swan-notifications-unc.js`](../event-libs/v1/features/swan-notifications/swan-notifications-unc.js)'s
`applyStage()`.

A `local: true` notification channel with a **`schedule_at`** (absolute epoch seconds) is
held back by UNC's own engine and fired later by its internal ~60-second poller — no host
timer required. This feature uses it for the reminder stage only: it's registered once,
at schedule-time, with `schedule_at` baked in, so UNC's own poller delivers it on time.
Live/on-demand transitions still need this feature's own ticker to decide *when* (there's
no way to express "become live when the previous stage's condition ends" declaratively),
so those are registered with `schedule_after: 0` (fire immediately) exactly when the
ticker determines the transition is due. Never set `contentURL` (fetches from Adobe's ODIN
CDN) — the notification content is always an inline `payload` object (see
[swan-notification-content-schema.md](./swan-notification-content-schema.md)), keeping this
feature network-free.

## How the page obtains the live UNC instance

- Milo's `global-navigation.js` loads
  `https://{prod,stage}.adobeccstatic.com/unav/1.6/UniversalNav.js` — the nav *shell*, not
  the notification engine itself.
- That shell exposes `window.UniversalNav.getComponent(name)`: for `name === 'notifications'`,
  it dynamically loads a separate webpack chunk (`NotificationLoader.<hash>.bundle.js`),
  which in turn injects the real engine bundle at
  `https://prod.adobeccstatic.com/unc/<version>/UNC-shared.js`, constructs it as
  `new window.UNC.default(config)`, and resolves `getComponent('notifications')` to
  `{ instance }`.
- An earlier investigation phase found that one live test of the resolved `instance` showed
  only a shallow copy of the engine's *own* properties (`appContext`, `initializeUNC`,
  `_uncContainer`, etc.), missing the named prototype methods the wiki documents as the
  primary web contract — and, reading the engine source directly, confirmed
  `UNC.UpsertReminderFeatureFlag(data)` is a one-line pass-through to
  `_uncContainer.handleMessageFromInterface('UpsertReminderFeatureFlag', data)`, so both
  shapes dispatch to byte-identical code. `unc-client.js` briefly carried a fallback to call
  `_uncContainer` directly when the named methods weren't present. That fallback has since
  been removed: now that official support for the wiki's documented direct-method contract is
  expected, this repo commits fully to it — `unc-client.js` calls
  `UpsertReminderFeatureFlag`/`DeleteReminderFeatureFlag` directly and nothing else. See
  `docs/swan-unc-investigation-summary.md` for the full investigation history.
- No dedicated "ready" event exists for this (checked milo's `global-navigation.js` for
  any `dispatchEvent` around gnav/unav decoration — found none for this specifically), and
  `getComponent()` itself resolves `undefined` (caught internally, not thrown) if called
  before the notifications component has actually been initialized. `unc-client.js`'s
  `whenUncReady()` therefore polls (`window.UniversalNav.getComponent('notifications')`
  every 250ms up to an 8s budget) rather than waiting on an event.

**The real remaining dependency this surfaces**: `getComponent('notifications')` only
ever resolves a real instance once the page's gnav has the notifications component
actually configured and initialized — i.e., `universal-nav` page metadata enabling it.
**da-events' pages need this configured** for SWAN to have anywhere to deliver to.

## Configuration

A page opts in with the `swan-notifications` metadata flag. SWAN lazy-loads only the
implementation selected by an exact value — importing `v1/libs.js` alone does not
initialize either implementation:

- `feds` — this repo's local widget (`notification-widget.js`), mounted into federal's
  `.feds-notifications-wrapper` placeholder. Also requires the page to carry
  `gnav-notifications` metadata set to `on`; federal only renders that placeholder when
  it's present, and `notification-widget.js`'s `mountNotificationWidget()` skips its mount
  attempt entirely (no timeout wait) when it isn't.
- `unc` — this doc's UNC-engine integration (`swan-notifications-unc.js`, `unc-client.js`),
  described above. Depends on `universal-nav` metadata enabling the notifications component
  (see "Verifying the chain end-to-end" below) — unrelated to `gnav-notifications`, which
  only gates feds mode's placeholder.
- `off`, missing, or any other value — neither implementation loads, and SWAN does
  not read the FEDS inbox or attach its `storage` listener.

Everything else is either derived from data already available (`eventName` from the
`tier-1-event-config` metadata already parsed elsewhere in this repo) or a hardcoded default
(5-minute reminder lead time; a 3-day `localNotificationPersistTillDays` re-show window,
sized for a multi-day conference; icon currently hardcoded to an empty string — no real
default asset URL has been set yet) in
[`swan-config.js`](../event-libs/v1/features/swan-notifications/swan-config.js).

### FEDS persistence and dismissal

FEDS keeps the site-wide inbox in one `swan-notification-state-v3` localStorage key,
using the existing rfCode-to-entry JSON map. Existing QA entries, including their
`read` and `dismissed` flags, are read directly without migration or reset. No event,
attendee, or API-URL scope is required to hydrate the map or display its entries.
The bell does not display cached rows or counts until a successful `myData` response
has been reconciled. A failed request or missing RF token is **not** an empty schedule
and must not erase dismissal state.

Writes apply pending changes to the latest map while holding an origin-wide Web Lock,
so cooperating tabs cannot overwrite another tab's dismissal with an old whole-map
snapshot. Browsers without Web Locks retain synchronous read-before-write persistence
and log that simultaneous cross-tab writes cannot be serialized. Storage events read
the latest persisted values, not their potentially stale `newValue`.
Notification activation waits for its read marker to be persisted before navigation.
Reconciliation publishes one final list per pass; queued storage-event bursts are
coalesced, and unchanged state does not rebuild the widget. Temporary storage-write
failures are logged and retried during reconciliation and subsequent actions. If browser
storage remains unavailable through a page reload, in-memory fallback actions cannot
survive that reload.
A session has a single notification entry that advances through reminder, live, and
on-demand. Read and dismissed state survive repeated ticks, reloads, and stage
advances, so an advance neither re-increments the badge nor un-dismisses the entry.

The current catalog timestamps and the shared `getNowMs()` clock are authoritative.
If a `serverTime` reset or catalog correction leaves a cached notification ahead of
its actual stage, FEDS repairs the stage, timing and action payload without resetting
read/dismiss flags or notification recency. Payload corrections are checked against
the observed entry again under the storage lock, so they cannot overwrite a newer
payload or recreate a concurrently removed entry. Normal stage advances retain
their existing unread/undismiss behavior.

Upcoming notifications still begin five minutes before the session starts, not
immediately when it is scheduled. A premature cached entry is removed until that
window arrives; it can then be created normally. Invalid or inverted start/end
timestamps are logged and skipped rather than classified as on-demand.

Only a fresh successful schedule response performs orphan cleanup. New entries include
an optional `eventId` identifying their owner, not a display filter: notifications
from all events remain in the same inbox. Cleanup removes only current-event entries,
or existing entries without ownership whose rfCode belongs to the current catalog.
Unowned entries absent from that catalog are retained rather than guessed to be orphans.
Ticker snapshots must not delete sessions added in another tab.

Unscheduling and expiry delete entries normally, without persisted tombstones. A
page-local removal guard prevents a stale scheduled set from recreating entries
removed during that page visit; fresh schedule data or an explicit successful re-add
clears the guard. On-demand eligibility ends three days after the session's end, rather than
three days after its latest local write, preventing expiry/recreation loops.

The v3 storage key and entry format remain compatible. UNC's v2 tracking, authentication
paths, and SessionCard/action behavior are unchanged.

### FEDS mobile inbox

Below 900px viewport width, the inbox uses a native modal dialog in the browser's
top layer, avoiding gnav ancestor clipping and stacking contexts. It is full-width
and slides up from below the screen. At 900px and wider, it remains the existing
400px, bell-anchored floating panel.

The fully opened mobile sheet has height `min(744px, viewport height - 100px)`,
using dynamic viewport units with a `vh` fallback. The 100px top clearance is an
intentional engineering-owned viewport offset; it is not authored block spacing.
At 440x956 the sheet is 744px tall with 212px clearance; at 375x667 it is 567px tall
with 100px clearance. The header's 16px handle allowance applies only below 900px,
keeps the drag affordance separate from the title, and is included in the cap.
Bottom safe-area padding is also included within the cap. The header stays in
place while the notification list scrolls independently.

There is no sheet close button. Drag down from the header/handle to dismiss: the
threshold is the smaller of 100px or one quarter of the sheet height. Short or
cancelled drags snap back; list swipes only scroll the list. Tapping outside the
sheet or pressing Escape also dismisses it, without dismissing individual
notifications. Native modal behavior keeps background controls inert and contains
keyboard focus. Dismissal restores bell focus and the page's previous scroll
styles. Opening, closing and snap-back motion respect reduced-motion preferences.
Page scrolling is locked on the document root only. Leaving body overflow unchanged
keeps sticky navigation pinned to the viewport and preserves the current scroll position.
Crossing the breakpoint while open switches modal behavior without clearing the inbox.
A gnav re-render closes the removed dialog and releases its scroll lock; the
reinserted bell can open it again normally.

### FEDS regression checks

Run `npx wtr "test/unit/features/swan-notifications/*.test.js" --node-resolve --port=2000`
for the focused feature suite, or `npm test` for the full suite with coverage.
Mobile native-input tests use the runner's `focus-test-page` command so browser
events reach the correct tab during concurrent execution. Animation tests explicitly
finish browser animations rather than waiting for background-tab rendering frames;
they also cover stale completion callbacks after reopening and the close-timeout fallback.

## Verifying the chain end-to-end

1. Confirm the page's gnav has `universal-nav` metadata with the notifications component
   enabled — without this, `getComponent('notifications')` never resolves a real instance
   and everything below silently no-ops.
2. Add `<meta name="swan-notifications" content="unc">` to a test page that already
   has `tier-1-event-config` metadata.
3. Schedule a session ~2 minutes out as a signed-in test user. Leave the tab open;
   confirm a bell entry appears once the reminder's `schedule_at` time arrives, without
   any further action from this code (validates UNC's own poller).
4. Let the session cross its live boundary with the tab open; confirm the reminder's bell
   entry is removed and a new one appears for "live" (not both at once, and not a
   duplicate of "live").
5. Let it cross the on-demand boundary; confirm the same for "live" → "on-demand".
6. Unschedule the session at any stage; confirm its currently-active bell entry is removed.
7. Reload mid-cycle; confirm no duplicate entry is created (the local
   `swan-notification-state-v2` `localStorage` key prevents re-registering a stage
   already reached).
