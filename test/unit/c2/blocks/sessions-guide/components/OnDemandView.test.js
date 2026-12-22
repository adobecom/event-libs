import { expect } from '@esm-bundle/chai';
import * as preact from '../../../../mocks/deps/htm-preact.js';
import { buildStore } from '../../../../../../event-libs/v1/c2/blocks/sessions-guide/store/index.js';
import { buildOnDemandView } from '../../../../../../event-libs/v1/c2/blocks/sessions-guide/components/OnDemandView.js';
import { sessions, liveStreamActiveIds } from '../../../../../../event-libs/v1/utils/session-store.js';

function h(offsetHours) {
  return new Date(Date.now() + offsetHours * 3_600_000).toISOString();
}

const PAST_DESIGN = {
  id: 'd-1', title: 'Design Talk', description: '', primaryTrack: 'Design',
  startTimeUtc: h(-4), endTimeUtc: h(-3),
  inPerson: false, sessionPageUrl: '/d-1',
  mrStreamId: null, thumbnailUrl: null,
};
const PAST_VIDEO = {
  id: 'v-1', title: 'Video Talk', description: '', primaryTrack: 'Video',
  startTimeUtc: h(-6), endTimeUtc: h(-5),
  inPerson: false, sessionPageUrl: '/v-1',
  mrStreamId: null, thumbnailUrl: null,
};
const UPCOMING = {
  id: 'u-1', title: 'Upcoming', description: '', primaryTrack: 'Dev',
  startTimeUtc: h(2), endTimeUtc: h(3),
  inPerson: false, sessionPageUrl: '/u-1',
  mrStreamId: null, thumbnailUrl: null,
};

const BASE_CONFIG = {
  userTz: 'America/Los_Angeles', surface: 'page',
  title: '', filterCategories: [], theme: 'dark',
};

function makeStore(sessionList, extraState = {}) {
  sessions.value = sessionList;
  liveStreamActiveIds.value = new Set();
  const store = buildStore(preact);
  store.SessionGuideContext._current = {
    state: {
      activeView: 'on-demand', activeFilters: {}, searchQuery: '',
      guideConfig: { ...BASE_CONFIG }, ...extraState,
    },
    dispatch: () => {},
  };
  return store;
}

describe('OnDemandView', () => {
  it('renders the on-demand view container', () => {
    const store = makeStore([]);
    const View = buildOnDemandView(preact, store);
    expect(View({})).to.include('sg-view--on-demand');
  });

  it('shows an "On-demand" header, styled like the other views\' section headers', () => {
    const store = makeStore([]);
    const View = buildOnDemandView(preact, store);
    const html = View({});
    expect(html).to.include('sg-upcoming-title');
    expect(html).to.include('On-demand');
  });

  it('shows empty state when no on-demand sessions', () => {
    const store = makeStore([UPCOMING]);
    const View = buildOnDemandView(preact, store);
    const html = View({});
    expect(html).to.include('sg-empty');
    expect(html.indexOf('sg-upcoming-title')).to.be.lessThan(html.indexOf('sg-empty'));
  });

  it('renders track rows for on-demand sessions', () => {
    const store = makeStore([PAST_DESIGN, PAST_VIDEO]);
    const View = buildOnDemandView(preact, store);
    const html = View({});
    expect(html).to.include('sg-time-row');
    expect(html).to.include('Design');
    expect(html).to.include('Video');
  });

  it('excludes upcoming sessions', () => {
    const store = makeStore([PAST_DESIGN, UPCOMING]);
    const View = buildOnDemandView(preact, store);
    const html = View({});
    expect(html).to.include('Design'); // on-demand session track label appears
    expect(html).to.not.include('Dev'); // upcoming session track does not appear
  });

  it('groups cards in a carousel strip per track', () => {
    const store = makeStore([PAST_DESIGN, PAST_VIDEO]);
    const View = buildOnDemandView(preact, store);
    const html = View({});
    expect(html).to.include('sg-time-row__cards');
  });

  it('does not show a recommended carousel when no recommendedSessions are authored', () => {
    const store = makeStore([PAST_DESIGN, PAST_VIDEO]);
    const View = buildOnDemandView(preact, store);
    const html = View({});
    expect(html).to.not.include('sg-carousel-section--recommended');
    expect(html.indexOf('sg-upcoming-title')).to.be.lessThan(html.indexOf('sg-time-row'));
  });

  it('shows "No results found" instead of the default empty state when search matches nothing', () => {
    const store = makeStore([PAST_DESIGN], { searchQuery: 'nonexistent term' });
    const View = buildOnDemandView(preact, store);
    const html = View({});
    expect(html).to.include('No results match your current selection.');
    expect(html).to.not.include('Sessions will be available on demand after the event.');
  });

  it('shows "No results found" instead of the default empty state when a filter excludes everything', () => {
    const store = makeStore([PAST_DESIGN], { activeFilters: { primaryTrack: new Set(['Video']) } });
    const View = buildOnDemandView(preact, store);
    const html = View({});
    expect(html).to.include('No results match your current selection.');
    expect(html).to.not.include('Sessions will be available on demand after the event.');
  });

  // MWPW-214345: an active window drives the on-demand Recommended row too.
  describe('scheduled recommendations', () => {
    const windowFrom = (startHours, endHours) => [{
      id: 'w', label: '', startMs: Date.now() + startHours * 3_600_000, endMs: Date.now() + endHours * 3_600_000, sessionIds: ['d-1'],
    }];

    function render(schedule) {
      const store = makeStore([PAST_DESIGN]);
      store.SessionGuideContext._current.state.guideConfig = { ...BASE_CONFIG, recommendationSchedule: schedule };
      return buildOnDemandView(preact, store)({});
    }

    it('shows Recommended while a window with on-demand sessions is active', () => {
      expect(render(windowFrom(-1, 1))).to.include('sg-carousel-section--recommended');
    });

    it('shows nothing extra once the window has ended and no default list is authored', () => {
      expect(render(windowFrom(-2, -1))).to.not.include('sg-carousel-section--recommended');
    });
  });
});
