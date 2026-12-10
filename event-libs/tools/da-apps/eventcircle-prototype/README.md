# EventCircle: throwaway UI prototype

Question: should persistent attendee discussions live in an event home, a
community workspace, or a circle-spotlight surface? No layout has been selected.
These are three structural studies of the same mock community, embedded in a
local reconstruction of the supplied [Test circle event page](https://main--da-events--adobecom.aem.live/drafts/strata/dme-create-now-dev-space/test-circle/bucuresti/ro/2026-12-10).
The host event title, December 10-11 dates, ParkLake venue/address, and venue map
come from that draft. The embedded community leaves event details and RSVP to
the original page instead of duplicating them. No production integration or
retention policy has been decided.

From the Git root:

```sh
npm run da-apps
```

Open:

- A, event home: http://localhost:3000/tools/da-apps/eventcircle-prototype?variant=A
- B, community workspace: http://localhost:3000/tools/da-apps/eventcircle-prototype?variant=B
- C, circle spotlight: http://localhost:3000/tools/da-apps/eventcircle-prototype?variant=C

## Feature-branch preview on the actual event page

The `eventcircle-poc` branch also supports the event site's existing library
override, without changing its authored/published content:

https://main--da-events--adobecom.aem.live/drafts/strata/dme-create-now-dev-space/test-circle/bucuresti/ro/2026-12-10?eventlibs=eventcircle-poc&variant=A

Use `variant=B` or `variant=C` for the other layouts. No local server is needed
for this link. The tiny preview gate in `v1/features/eventcircle-prototype/preview.js`
only activates on this exact draft host/path and this named feature branch.
It is off on `www.adobe.com`, other events, and normal main/dev library loads.
The branch name is intentionally short enough for AEM's DNS preview hostname.

The actual page retains its header, authored blocks, venue, footer, and real RSVP.
One invitation is shown inside the event marquee, alongside the event details
and real RSVP. There is no smaller RSVP-area duplicate or separate invitation
block below the marquee. **Explore the event circle** opens
from a compact invitation (360px maximum width, 20px internal padding, and a
24px heading). The short introduction replaces the larger promotional list;
the card shrinks to fit smaller screens without a fixed height. It opens
a right-side rail containing the community in an isolated iframe. There is no
full-popup view. The iframe loads on the first click and stays mounted when the rail
closes, preserving mock memberships and conversation drafts until reload. The rail
hides and reveals with a one-second slide and backdrop fade. The shared
`community-shell.js` owns this motion, native-dialog dismissal, and invitation
animation for both the event host and standalone preview. The rail
hides the layout switcher and uses origin/source-checked readiness, membership, profile,
surface, and variant messages. Only the display name from the host's existing
`imsProfile` store and a normalized profession label are sent to the iframe,
never tokens, email, or the full profile. The host reads the saved RSVP
`jobTitle` using the existing authenticated attendee-profile API (`getAttendee`),
with an IMS job-title fallback when available. It refreshes on frame load,
profile changes, and RSVP updates; stale responses after account changes or
teardown are ignored. Both subscriptions are removed with the preview. If the
scheduled marquee arrives later or is replaced, the same invitation moves into
its foreground without replacing or intercepting registration. There is no
duplicate RSVP, invitation, or black prototype banner inside the rail.
Embedded views always render community content only, including older links
that have `embedded=1` without the additional `popup=1` parameter.

Use the extensionless URLs above: the existing static server redirects `.html`
URLs and drops their query parameters.

The existing task serves `event-libs/`. Like the other local DA tool entry
points, this route needs neither AEM content nor Milo/CDN access. It reuses the
repository's C2 tokens, base stylesheet, and `createTag` helper. It does not
bootstrap the production event page, analytics, or services.

Use the `variant` URL parameter or left/right arrow keys to switch. Editable
fields, selects, and the report dialog retain their own arrow-key behavior.
Conversation/reply drafts and memberships survive variant switches; the selected
variant is stored only in the URL. Reload clears all mutations.

The attendee-facing preview uses Adobe red, white, and neutral grays. Per design
feedback, discovery, moderator tools, demo-role/retention settings, the state
inspector, and the duplicate event summary/demo RSVP are not rendered.
Attendee-facing copy intentionally omits demo/simulation labels and profile
disclaimers for presentation fidelity. This does not change the prototype's
in-memory behavior, illustrative recommendations, or lack of backend services;
those limitations remain documented here.

## Try it

For the seeded experienced/beginner designer scenario on **Create Now: Portland
Design Month** (San Jose, January 1, 2027), see [the demo script](DEMO.md).
The host selects it by event ID; standalone previews opt in with `?demo=san-jose`.
The original Test circle data remains the default. Demo people and conversations
are recreated in memory on reload, never written to event services.

1. **Explore the event circle** opens the optional community in a right-side rail, without
   joining automatically. Close with the close button or Escape; focus returns
   to Explore and the homepage remains unchanged. Background scrolling is locked
   until the one-second closing slide finishes. Repeated close requests do not
   restart the animation. The standalone local page uses the same rail flow.
2. The preview opens directly to the main event-circle discussion. On the real
   event page, sign in with Adobe ID before joining or posting. Event registration
   remains simulated, not checked against RSVP. The standalone local preview uses
   the fixed demo profile Morgan Lee. The **Pick up where you left off** selection
   section is not rendered. Use **Join circle**, start a conversation, and reply.
3. Joining immediately starts dismissing the marquee invitation card behind the
   open rail in six staggered, alternating sliding strips, followed by a smooth
   layout collapse (one second total). Closing the rail does not restart this
   animation. After the joined user closes the rail and its slide finishes, a
   floating button labeled **Event Circle** appears at the lower right.
   The button reopens the same conversation in the rail, without
   the promotional content or layout switcher. Posts, replies, and drafts are
   preserved; the iframe is never moved or reloaded. Leave the
   circle to remove the floating button and restore the invitation card. Closing
   the rail restores focus to whichever entry point is visible. Reload resets this
   simulated membership. Reduced-motion preferences skip the rail and card
   animations. Leaving or signing out during the card animation cancels it and
   restores the invitation; host teardown cancels outstanding animations.
4. Conversations and replies always use your profile name; there is no **Post as**
   selector or alias option. The composer shows the name as read-only text.
   Missing/guest profiles cannot join or post. Profile changes clear the simulated
   membership and drafts; existing contributions retain their original author name.
5. Report a conversation and select a reason. The report is recorded in memory
   only, not sent to a service. Reports never automatically hide content.
6. The rail's **You May Like to Follow** heading uses the saved RSVP job title:
   for example, **Animators**, **Graphic Designers**, **Photographers**, or
   **Sales Professionals**. `profession.js` maps the test event's authored
   `rsvp-config` job-title choices, plus photography and sales titles, to group
   labels. Missing/unrecognized roles and signed-out users see **People You May
   Like to Follow**; products of interest are not used to guess a profession.
   The standalone preview has no real attendee profile and uses this neutral
   heading. Role-only updates do not clear circle membership or drafts.
   The four initial-based peer identities remain illustrative. Their specialties,
   bios, and interests use the same profession as the heading: graphic designers
   see design profiles, for example. The button reads **Follow** for every role
   and **Following** when selected. Unknown roles use neutral attendee profiles. These are role-matched
   demo personas, not recommendations fetched from a people service. Join to turn the
   avatars into profile buttons. A profile popup shows a specialty, location, bio,
   and interests, plus a simulated follow toggle. Close or Escape returns to the
   selected avatar without closing the rail or losing conversation drafts.
   Signing out/profile changes closes open profiles; a role-only update also
   closes stale details without clearing membership or drafts. Leaving clears demo follows.
   Follow state is in memory only, resets on reload, and never notifies anyone.

The host event metadata is a read-only snapshot, not live page hydration.
The source lists `America/Los_Angeles` as its timezone despite its Bucharest
venue; no event schedule or metadata is changed by the prototype.
The venue-map PNG is downloaded from the
original event's Adobe-hosted image URL, with its embedded attribution preserved.

Seeded people, member counts, registrations, posts, and reports are illustrative;
your author name on the embedded event comes from the signed-in host profile.
Session and workshop circles are not included. No backend, new authentication service, persistence, invitations,
real connections, metrics collection, expiry, or server enforcement is included.
Text is local to this tab; do not enter sensitive data.

The standalone prototype and its switcher run only on loopback or the explicit
`eventcircle-poc` code-preview host with `eventcircle=prototype`. It is not
registered as a production block. The standalone app makes no runtime external
image, font, or API requests; the real host page still loads its own existing
services. The deck has not been uploaded. Prototype code is published only on
the requested feature branch.
The original published draft, real RSVP, authentication, and event services are
unchanged. Removing `eventlibs=eventcircle-poc` removes the preview. No PR or
merge is required to try it, and no mock community actions write to Adobe services.
