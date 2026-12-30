import '../../../../helpers/max-page.js';
import { expect } from '@esm-bundle/chai';
import {
  resolveDrawerTitle, interpolateHeading, filterButtonLabel, searchPlaceholder, DrawerHeader,
} from '../../../../../../event-libs/v1/c2/blocks/sessions-guide/components/DrawerHeader.js';
import { SessionGuideContext } from '../../../../../../event-libs/v1/c2/blocks/sessions-guide/store/index.js';
import {
  auth, sessions, liveStreamActiveIds, sessionStateVersion,
} from '../../../../../../event-libs/v1/utils/session-store.js';

describe('DrawerHeader resolveDrawerTitle', () => {
  const headings = {
    loggedOut: 'See what\'s on at MAX',
    loggedIn: 'Welcome back',
    loggedOutPostEvent: 'Catch up on MAX',
    loggedInPostEvent: 'Watch what you missed',
  };

  it('uses the authored loggedOut heading when logged out, during the event', () => {
    expect(resolveDrawerTitle(headings, { isLoggedIn: false, userFirstName: null, isPost: false }))
      .to.equal('See what\'s on at MAX');
  });

  it('uses the authored loggedIn heading when logged in, during the event', () => {
    expect(resolveDrawerTitle(headings, { isLoggedIn: true, userFirstName: 'Dana', isPost: false }))
      .to.equal('Welcome back');
  });

  it('uses the authored loggedOutPostEvent heading when logged out, post-event', () => {
    expect(resolveDrawerTitle(headings, { isLoggedIn: false, userFirstName: null, isPost: true }))
      .to.equal('Catch up on MAX');
  });

  it('uses the authored loggedInPostEvent heading when logged in, post-event', () => {
    expect(resolveDrawerTitle(headings, { isLoggedIn: true, userFirstName: 'Dana', isPost: true }))
      .to.equal('Watch what you missed');
  });

  it('falls back to the hardcoded default when nothing is authored', () => {
    expect(resolveDrawerTitle({}, { isLoggedIn: false, userFirstName: null, isPost: false }))
      .to.equal("See what's happening at MAX");
    expect(resolveDrawerTitle(undefined, { isLoggedIn: false, userFirstName: null, isPost: false }))
      .to.equal("See what's happening at MAX");
  });

  it('leaves MAX out of the default on another event', () => {
    const maxUrl = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, '', '/summit/2027/');
    const title = resolveDrawerTitle({}, { isLoggedIn: false, userFirstName: null, isPost: false });
    window.history.replaceState(null, '', maxUrl);
    expect(title).to.equal("See what's happening");
  });

  it('falls back to the first-name greeting when logged in and nothing is authored', () => {
    expect(resolveDrawerTitle({}, { isLoggedIn: true, userFirstName: 'Dana', isPost: false }))
      .to.equal('Dana, see what\'s happening');
  });

  it('falls back to the default when a heading is blank rather than missing', () => {
    expect(resolveDrawerTitle({ loggedOut: '' }, { isLoggedIn: false, userFirstName: null, isPost: false }))
      .to.equal("See what's happening at MAX");
  });

  it('treats isLoggedIn without a userFirstName as logged out', () => {
    expect(resolveDrawerTitle(headings, { isLoggedIn: true, userFirstName: null, isPost: false }))
      .to.equal('See what\'s on at MAX');
  });

  it('interpolates the {firstName} placeholder in an authored logged-in heading', () => {
    expect(resolveDrawerTitle(
      { loggedIn: '{firstName}, see what\'s happening' },
      { isLoggedIn: true, userFirstName: 'Dana', isPost: false },
    )).to.equal('Dana, see what\'s happening');
    expect(resolveDrawerTitle(
      { loggedInPostEvent: 'Welcome back, {firstName}!' },
      { isLoggedIn: true, userFirstName: 'Dana', isPost: true },
    )).to.equal('Welcome back, Dana!');
  });
});

// Below 768px the visible count badge is hidden and a solid fill marks the active state, so
// this label is the only thing carrying the number to assistive tech.
describe('DrawerHeader filterButtonLabel', () => {
  it('announces the active filter count', () => {
    expect(filterButtonLabel(1)).to.equal('Filter sessions, 1 active');
    expect(filterButtonLabel(12)).to.equal('Filter sessions, 12 active');
  });

  it('omits the count when no filters are applied', () => {
    expect(filterButtonLabel(0)).to.equal('Filter sessions');
    expect(filterButtonLabel(undefined)).to.equal('Filter sessions');
  });
});

describe('DrawerHeader searchPlaceholder', () => {
  it('names the list being searched for each view', () => {
    expect(searchPlaceholder('live-upcoming')).to.equal('Search upcoming');
    expect(searchPlaceholder('on-demand')).to.equal('Search on-demand');
    expect(searchPlaceholder('my-sessions')).to.equal('Search my sessions');
    expect(searchPlaceholder('my-favorites')).to.equal('Search my favorites');
  });

  it('falls back to a generic placeholder for an unknown view', () => {
    expect(searchPlaceholder(undefined)).to.equal('Search sessions');
  });
});

describe('DrawerHeader interpolateHeading', () => {
  it('replaces every occurrence of the canonical single-brace token', () => {
    expect(interpolateHeading('{firstName}, hi {firstName}', 'Dana')).to.equal('Dana, hi Dana');
  });

  it('accepts double braces, alternate spellings, and inner whitespace', () => {
    ['{{firstName}}', '{first_name}', '{first-name}', '{ first name }', '{userName}', '{name}']
      .forEach((token) => {
        expect(interpolateHeading(`${token}, welcome`, 'Dana')).to.equal('Dana, welcome');
      });
  });

  it('is case-insensitive on the token name', () => {
    expect(interpolateHeading('{FIRSTNAME}, welcome', 'Dana')).to.equal('Dana, welcome');
  });

  it('leaves headings without a token untouched', () => {
    expect(interpolateHeading('See what\'s on at MAX', 'Dana')).to.equal('See what\'s on at MAX');
  });

  it('drops the token and a trailing comma when there is no name', () => {
    expect(interpolateHeading('{firstName}, see what\'s happening', null))
      .to.equal('See what\'s happening');
    expect(interpolateHeading('{firstName} see what\'s happening', ''))
      .to.equal('See what\'s happening');
  });

  it('passes blank and missing headings straight through', () => {
    expect(interpolateHeading('', 'Dana')).to.equal('');
    expect(interpolateHeading(undefined, 'Dana')).to.equal(undefined);
  });
});

// The header controls now always stay mounted (CSS collapses them away when a session
// detail opens — see sg-header-controls-collapse in sessions-guide.css), so `inert` is
// what keeps a keyboard/screen-reader user from reaching them while they're invisible.
// Losing this would silently regress what the old conditional-unmount used to guarantee
// for free.
describe('DrawerHeader controlsInert', () => {
  beforeEach(() => {
    auth.value = { isLoggedIn: null, isRegistered: undefined, userFirstName: null };
    sessions.value = [];
    liveStreamActiveIds.value = new Set();
    sessionStateVersion.value = 0;
    SessionGuideContext._current = {
      state: {
        activeFilters: {}, activeView: 'live-upcoming', searchQuery: '', guideConfig: {},
      },
      dispatch: () => {},
    };
  });

  it('marks the controls collapse wrapper inert while a session detail is open', () => {
    const out = DrawerHeader({ controlsInert: true });
    expect(out).to.include('sg-header-controls-collapse');
    expect(out).to.include('inert="true"');
  });

  it('leaves the controls collapse wrapper interactive otherwise', () => {
    const out = DrawerHeader({ controlsInert: false });
    expect(out).to.not.include('inert');
  });

  it('renders the active view\'s placeholder on both search inputs', () => {
    SessionGuideContext._current.state.activeView = 'my-favorites';
    const out = DrawerHeader({});
    expect(out.match(/placeholder="Search my favorites"/g)).to.have.lengthOf(2);
  });

  it('defaults to interactive when controlsInert is not passed at all', () => {
    const out = DrawerHeader({});
    expect(out).to.not.include('inert');
  });

  it('flags the header as having no date tabs post-event', () => {
    sessions.value = [{
      id: 'ended',
      mrStreamId: null,
      startTimeUtc: new Date(Date.now() - 4 * 3_600_000).toISOString(),
      endTimeUtc: new Date(Date.now() - 3 * 3_600_000).toISOString(),
    }];
    expect(DrawerHeader({})).to.include('sg-header--no-dates');
  });

  it('does not flag the header during the event', () => {
    expect(DrawerHeader({})).to.not.include('sg-header--no-dates');
  });
});
