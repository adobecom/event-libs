import { expect } from '@esm-bundle/chai';
import { buildWatchUrl, deriveSessionState, isInLiveNow } from '../../../event-libs/v1/utils/session-state.js';
import {
  liveSessions, onDemandSessions, upcomingSessions,
} from '../../../event-libs/v1/c2/blocks/sessions-guide/utils/session-filters.js';
import { isSessionLiveNow } from '../../../event-libs/v1/c2/blocks/session-broadcast/utils/broadcast-schedule.js';

const session = {
  id: 's-1', mrStreamId: 'stream-1', startTimeUtc: '2026-11-10T17:00:00.000Z', endTimeUtc: '2026-11-10T18:00:00.000Z',
};
const BEFORE = Date.parse('2026-11-10T16:59:00.000Z');
const DURING = Date.parse('2026-11-10T17:30:00.000Z');
const AFTER = Date.parse('2026-11-10T18:01:00.000Z');
const ON = new Set(['stream-1']);
const OFF = new Set();

describe('MobileRider sessions with the QA stream flag', () => {
  const originalUrl = window.location.href;

  afterEach(() => window.history.replaceState(null, '', originalUrl));

  it('follow the stream switch without the flag', () => {
    window.history.replaceState(null, '', '/sessions?avoidStreamEndFlag=false');
    expect(deriveSessionState(session, OFF, DURING)).to.equal('on-demand');
    expect(deriveSessionState(session, ON, AFTER)).to.equal('live');
    expect(isInLiveNow(session, OFF, DURING)).to.be.false;
    expect(isInLiveNow(session, ON, AFTER)).to.be.true;
  });

  it('keeps the flag in Watch links, so the next page shows the same state', () => {
    expect(buildWatchUrl('/broadcast', 's-1')).to.equal('/broadcast?watch=s-1');
    window.history.replaceState(null, '', '/sessions?avoidStreamEndFlag=true');
    expect(buildWatchUrl('/broadcast', 's-1')).to.equal('/broadcast?watch=s-1&avoidStreamEndFlag=true');
    expect(buildWatchUrl('/home#video')).to.equal('/home?avoidStreamEndFlag=true#video');
  });

  [['on', ON], ['off', OFF]].forEach(([label, streams]) => {
    it(`follow the schedule on the guide and Broadcast with the flag, with the stream ${label}`, () => {
      window.history.replaceState(null, '', '/sessions?avoidStreamEndFlag=true');
      [[BEFORE, 'upcoming'], [DURING, 'live'], [AFTER, 'on-demand']].forEach(([now, state]) => {
        const listed = (sessions) => sessions.length === 1;
        expect(deriveSessionState(session, streams, now), state).to.equal(state);
        expect(isInLiveNow(session, streams, now), state).to.equal(state === 'live');
        expect(isSessionLiveNow(session, streams, now), state).to.equal(state === 'live');
        expect(listed(liveSessions([session], streams, '2026-11-10', 'UTC', now)), state).to.equal(state === 'live');
        expect(listed(upcomingSessions([session], streams, '2026-11-10', 'UTC', now)), state).to.equal(state === 'upcoming');
        expect(listed(onDemandSessions([session], streams, now)), state).to.equal(state === 'on-demand');
      });
    });
  });
});
