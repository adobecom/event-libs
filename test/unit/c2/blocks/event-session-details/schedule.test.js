import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setMetadata } from '../../../../../event-libs/v1/utils/utils.js';
import { renderSchedule } from '../../../../../event-libs/v1/c2/blocks/event-session-details/schedule.js';
import { scheduled, sessions, auth } from '../../../../../event-libs/v1/utils/session-store.js';
import { toasts } from '../../../../../event-libs/v1/features/toast/toast.js';

describe('session-details schedule', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    scheduled.value = new Set();
    sessions.value = [];
    auth.value = { isLoggedIn: null, isRegistered: undefined, userFirstName: null };
    toasts.value = [];
  });

  afterEach(() => sinon.restore());

  it('returns null without a session id', () => {
    expect(renderSchedule()).to.be.null;
  });

  it('renders an Add to schedule button', () => {
    setMetadata('session-id', 'sid');
    const btn = renderSchedule();
    expect(btn.classList.contains('session-schedule')).to.be.true;
    expect(btn.textContent).to.contain('Add to schedule');
    // The visible label states a state, not an action, so aria-pressed carries the toggle
    // affordance. No aria-label, so the visible text stays the accessible name (2.5.3).
    expect(btn.getAttribute('aria-pressed')).to.equal('false');
    expect(btn.hasAttribute('aria-label')).to.be.false;
  });

  it('reflects the scheduled signal', () => {
    setMetadata('session-id', 'sid');
    const btn = renderSchedule();
    scheduled.value = new Set(['sid']);
    expect(btn.classList.contains('is-scheduled')).to.be.true;
    expect(btn.textContent).to.contain('Added to schedule');
  });

  // The visible label is a state ("Added to schedule"), so aria-pressed is what tells a
  // screen-reader user the button toggles back off. Matches sessions-guide.
  it('exposes toggle state via aria-pressed', () => {
    setMetadata('session-id', 'sid');
    const btn = renderSchedule();
    expect(btn.getAttribute('aria-pressed')).to.equal('false');
    scheduled.value = new Set(['sid']);
    expect(btn.getAttribute('aria-pressed')).to.equal('true');
    scheduled.value = new Set();
    expect(btn.getAttribute('aria-pressed')).to.equal('false');
  });

  // The visible label flips to "Added to schedule", and Milo only auto-tags once at
  // decoration, so daa-ll is repainted alongside it. Labels match sessions-guide's LiveCard.
  it('tracks add vs remove in daa-ll and updates it on toggle', () => {
    setMetadata('session-id', 'sid');
    const btn = renderSchedule();
    expect(btn.getAttribute('daa-ll')).to.equal('Add-to-Schedule');
    scheduled.value = new Set(['sid']);
    expect(btn.getAttribute('daa-ll')).to.equal('Remove-from-Schedule');
    scheduled.value = new Set();
    expect(btn.getAttribute('daa-ll')).to.equal('Add-to-Schedule');
  });

  it('shows a register/sign-in toast when scheduling while signed out', async () => {
    setMetadata('session-id', 'sid');
    renderSchedule().click();
    await new Promise((r) => { setTimeout(r); });
    expect(toasts.value[0]?.message).to.match(/register or sign in/i);
  });

  it('renders when the catalog lists the session without its RainFocus ID, and uses the ID once it arrives', async () => {
    const requests = [];
    sinon.stub(window, 'fetch').callsFake(async (url) => {
      requests.push(String(url));
      // Pending catalog, so only the sessions set below apply.
      if (String(url).includes('session-catalog')) await new Promise(() => {});
      return new Response('{"responseCode":"0"}');
    });
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'test-event', rfProfileId: 'test-profile' }));
    setMetadata('session-id', 'sid');
    sessions.value = [{ id: 'sid' }];
    const btn = renderSchedule();

    auth.value = { isLoggedIn: true, isRegistered: true, userFirstName: null };
    sessions.value = [{ id: 'sid', rfCode: 'RF-TIME-1' }];
    btn.click();
    await new Promise((r) => { setTimeout(r); });
    expect(requests.find((url) => url.includes('addSession'))).to.include('RF-TIME-1');
  });
});
