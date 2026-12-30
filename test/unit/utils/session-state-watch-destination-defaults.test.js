import '../helpers/max-page.js';
import { expect } from '@esm-bundle/chai';
import { getWatchDestination } from '../../../event-libs/v1/utils/session-state.js';

// No tier-1-event-config metadata at all, so nothing authored the event's pages. On MAX pages MAX's
// paths stand in, keeping "Watch now" working on configs that leave them out.
function session(overrides = {}) {
  return {
    id: 's1',
    startTimeUtc: '2026-01-01T10:00:00.000Z',
    endTimeUtc: '2026-01-01T11:00:00.000Z',
    ...overrides,
  };
}

describe('getWatchDestination — unauthored event pages', () => {
  it('falls back to MAX\'s homepage for a live livestreamed session', () => {
    expect(getWatchDestination(session({ isLivestreamed: true }), 'live')).to.equal('/max');
  });

  it('falls back to MAX\'s broadcast page for a live online-only session, carrying ?watch=<id>', () => {
    expect(getWatchDestination(session({ isOnline: true }), 'live')).to.equal('/max/2026/broadcast?watch=s1');
  });

  // event-session-details builds its "session" from page metadata alone — no catalog id
  // exists to send, so it keeps landing on the bare broadcast path.
  it('omits ?watch= for a session with no id (e.g. a metadata-scraped pseudo-session)', () => {
    expect(getWatchDestination(session({ isOnline: true, id: undefined }), 'live')).to.equal('/max/2026/broadcast');
  });

  it('still returns empty for a live session that is neither livestreamed nor online', () => {
    expect(getWatchDestination(session(), 'live')).to.equal('');
  });
});

describe('getWatchDestination — unauthored event pages on another event', () => {
  const original = `${window.location.pathname}${window.location.search}`;
  afterEach(() => window.history.replaceState(null, '', original));

  ['/summit/2027/sessions/some-session.html', '/de/summit/', '/events/a-meetup', '/summit/max-your-roi', '/uk/max-london.html'].forEach((path) => {
    it(`has nowhere to go on ${path}, instead of a MAX page`, () => {
      window.history.replaceState(null, '', path);
      expect(getWatchDestination(session({ isLivestreamed: true }), 'live')).to.equal('');
      expect(getWatchDestination(session({ isOnline: true }), 'live')).to.equal('');
    });
  });

  it('still uses MAX\'s pages on a localized MAX page', () => {
    window.history.replaceState(null, '', '/de/max/2026/sessions/some-session');
    expect(getWatchDestination(session({ isLivestreamed: true }), 'live')).to.equal('/max');
  });
});

// adobe.com serves pages at `.html`; aem.page/aem.live 404 on it. The fallbacks follow
// whichever form the current page was served with.
describe('getWatchDestination — .html follows the current page', () => {
  const original = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  afterEach(() => window.history.replaceState(null, '', original));

  it('appends .html when the current page is served with it (adobe.com)', () => {
    window.history.replaceState(null, '', '/max/2026/sessions/some-session.html');
    expect(getWatchDestination(session({ isLivestreamed: true }), 'live')).to.equal('/max.html');
    expect(getWatchDestination(session({ isOnline: true }), 'live')).to.equal('/max/2026/broadcast.html?watch=s1');
  });

  it('stays extensionless when the current page is (aem.page / aem.live)', () => {
    window.history.replaceState(null, '', '/max/2026/sessions/some-session');
    expect(getWatchDestination(session({ isLivestreamed: true }), 'live')).to.equal('/max');
    expect(getWatchDestination(session({ isOnline: true }), 'live')).to.equal('/max/2026/broadcast?watch=s1');
  });

  it('forwards legacy serverTime as servertime on .html fallback destinations', () => {
    window.history.replaceState(null, '', '/max-new.html?serverTime=1794339000000&sessions=');
    expect(getWatchDestination(session({ isLivestreamed: true }), 'live', 1_794_339_070_000))
      .to.equal('/max.html?servertime=1794339070000');
    expect(getWatchDestination(session({ isOnline: true }), 'live', 1_794_339_070_000))
      .to.equal('/max/2026/broadcast.html?watch=s1&servertime=1794339070000');
  });

  it('forwards legacy serverTime as servertime without a watch param for metadata-only sessions', () => {
    window.history.replaceState(null, '', '/max/2026/sessions/some-session?serverTime=1794339000000');
    expect(getWatchDestination(session({ isOnline: true, id: undefined }), 'live', 1_794_339_070_000))
      .to.equal('/max/2026/broadcast?servertime=1794339070000');
  });
});
