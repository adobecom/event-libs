# EventCircle: throwaway UI prototype

Question: should persistent attendee discussions live in an event home, a
community workspace, or an event-discovery surface? No layout has been selected.
These are three structural studies of the same mock community, embedded in a
local reconstruction of the supplied [Test circle event page](https://main--da-events--adobecom.aem.live/drafts/strata/dme-create-now-dev-space/test-circle/bucuresti/ro/2026-12-10).
The host event title, December 10-11 dates, ParkLake venue/address, and venue map
come from that draft. The page currently renders the venue but not its scheduled
hero; the local summary uses authored metadata rather than unresolved hero
placeholders. No production integration or retention policy has been decided.

From the Git root:

```sh
npm run da-apps
```

Open:

- A, event home: http://localhost:3000/tools/da-apps/eventcircle-prototype?variant=A
- B, community workspace: http://localhost:3000/tools/da-apps/eventcircle-prototype?variant=B
- C, discovery journal: http://localhost:3000/tools/da-apps/eventcircle-prototype?variant=C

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
The concept is embedded in an isolated iframe, with a shared fixed switcher in
the parent page and origin/source-checked resize/variant messages. If a scheduled
hero later renders a real RSVP, a prototype invitation is added beside it without
intercepting registration. The demo RSVP inside the iframe remains simulated.

Use the extensionless URLs above: the existing static server redirects `.html`
URLs and drops their query parameters.

The existing task serves `event-libs/`. Like the other local DA tool entry
points, this route needs neither AEM content nor Milo/CDN access. It reuses the
repository's C2 tokens, base stylesheet, and `createTag` helper. It does not
bootstrap the production event page, analytics, or services.

Use the bottom-center arrows or left/right arrow keys to switch. Editable
fields, selects, and the report dialog retain their own arrow-key behavior.
State and conversation/reply drafts survive variant switches; the selected
variant is stored only in the URL. Expand **Under the hood** to inspect the full
relevant mock state. Reload or **Reset demo** clears all mutations.

## Try it

1. Beside **RSVP now**, explore the invitation to meet fellow creatives, swap
   ideas, get peer help, and keep learning after the event. **Explore the event
   circle** takes you to the optional community, without joining automatically.
2. Try **RSVP now**: it opens a clearly labeled simulation. As a visitor,
   **Simulate RSVP** changes only the in-memory demo role, then offers the
   separate choice to join the circle. No real registration is submitted.
3. As **Test circle attendee (demo)**, select Test circle and any event,
   session, or workshop circle. Join, start a conversation, and reply.
4. Change display identity to the semi-anonymous alias. Your contributions use
   that display; this is not real Adobe ID or privacy enforcement.
5. Switch to **Non-attendee visitor**, or select another event. Try joining:
   the preview remains readable, but joining/posting/replying is restricted.
   The mock attendee is registered for Test circle only, including its demo scopes.
6. Search events by name, product, or topic, or select a product and press
   **Find events**. Select a result to inspect its circles.
7. Report a conversation, select a reason, then switch to
   **Moderator (simulated)**. In **Community care**, keep or remove the
   conversation. Reports alone never hide content. Decisions remain inspectable
   in the live state.
8. Change the example window between three and six months. This is a label for
   design discussion, not an expiry mechanism or settled product requirement.

The host event metadata is a read-only snapshot, not live page hydration.
The source lists `America/Los_Angeles` as its timezone despite its Bucharest
venue; the prototype shows the authored dates and flags that mismatch rather
than silently changing the event. The venue-map PNG is downloaded from the
original event's Adobe-hosted image URL, with its embedded attribution preserved.

All people, member counts, registrations, posts, roles, report decisions, and
other discovery events are illustrative. Session/workshop circles are examples,
not actual Test circle agenda items. No backend, authentication, persistence, invitations,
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
