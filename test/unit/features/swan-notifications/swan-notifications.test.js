import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import {
  notifySessionScheduled, notifySessionUnscheduled, reconcileSwanNotifications,
} from '../../../../event-libs/v1/features/swan-notifications/swan-notifications.js';
import { getEntry, getEntries, removeEntry } from '../../../../event-libs/v1/features/swan-notifications/notification-store.js';
import { resetNotifications } from './mocks/notification-store.js';

const STATE_KEY = 'swan-notification-state-v2';

function setMeta(name, content) {
  document.head.querySelector(`meta[name="${name}"]`)?.remove();
  if (content === undefined) return;
  const meta = document.createElement('meta');
  meta.name = name;
  meta.content = content;
  document.head.appendChild(meta);
}

function makeSession(rfCode) {
  return {
    id: `session-${rfCode}`,
    rfCode,
    title: `Session ${rfCode}`,
    sessionPageUrl: `/sessions/${rfCode}`,
    startTimeUtc: new Date(Date.now() - 60 * 1000).toISOString(),
    endTimeUtc: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
  };
}

function clearStore() {
  getEntries().forEach((entry) => removeEntry(entry.rfCode));
}

// Mode selection itself (getSwanMode()'s feds/unc/off value) lives in swan-config.js — see
// swan-config.test.js. These tests only prove the router hands off to the right underlying
// module; each module's own stage-machine behavior is covered in its own test file
// (swan-notifications-feds.test.js, swan-notifications-unc.test.js).
describe('swan-notifications (mode router)', () => {
  beforeEach(resetNotifications);
  afterEach(() => {
    setMeta('swan-notifications');
    delete window.UniversalNav;
    window.localStorage.removeItem(STATE_KEY);
    clearStore();
  });

  it('routes to swan-notifications-feds.js when swan-notifications=feds', async () => {
    setMeta('swan-notifications', 'feds');
    const session = makeSession('RF-router-feds');
    await notifySessionScheduled(session);
    expect(getEntry('RF-router-feds')).to.not.equal(undefined);
  });

  describe('SWAN loading through the public event-libs entry', () => {
    const fedsKey = 'swan-notification-state-v3';
    let frame;

    afterEach(() => {
      frame?.remove();
      window.localStorage.removeItem(STATE_KEY);
    });

    async function importInFrame(mode) {
      // A fresh module graph ensures an earlier test cannot hide import-time effects.
      frame = document.createElement('iframe');
      frame.hidden = true;
      document.body.append(frame);
      const { contentWindow: win, contentDocument: doc } = frame;
      const readStorage = sinon.spy(win.Storage.prototype, 'getItem');
      const addListener = sinon.spy(win, 'addEventListener');
      if (mode !== undefined) {
        const meta = doc.createElement('meta');
        meta.name = 'swan-notifications';
        meta.content = mode;
        doc.head.append(meta);
      }

      const router = await new Promise((resolve, reject) => {
        win.onSwanTestLoaded = resolve;
        win.onSwanTestError = reject;
        const script = doc.createElement('script');
        script.type = 'module';
        script.textContent = `
          import('/event-libs/v1/libs.js')
            .then(() => import('/event-libs/v1/features/swan-notifications/swan-notifications.js'))
            .then(window.onSwanTestLoaded, window.onSwanTestError);
        `;
        doc.head.append(script);
      });

      const loaded = (name) => win.performance.getEntriesByType('resource')
        .some(({ name: url }) => new URL(url).pathname.endsWith(`/${name}.js`));
      return {
        win,
        router,
        loaded,
        assertFedsNotLoaded: () => {
          expect(readStorage.calledWith(fedsKey), 'FEDS reads its persistent inbox').to.equal(false);
          expect(addListener.calledWith('storage'), 'FEDS installs its storage listener').to.equal(false);
          expect(loaded('swan-notifications-feds'), 'FEDS implementation loaded').to.equal(false);
          expect(loaded('notification-widget'), 'FEDS widget loaded').to.equal(false);
        },
      };
    }

    [undefined, 'off', 'FEDS'].forEach((mode) => {
      it(`does not load either implementation when the mode is ${mode ?? 'missing'}`, async () => {
        const { router, loaded, assertFedsNotLoaded } = await importInFrame(mode);
        await router.notifySessionScheduled(makeSession('RF-disabled'));
        assertFedsNotLoaded();
        expect(loaded('swan-notifications-unc')).to.equal(false);
      });
    });

    it('loads UNC on use without reading or listening to FEDS storage', async () => {
      const {
        win, router, loaded, assertFedsNotLoaded,
      } = await importInFrame('unc');
      const upsert = sinon.spy();
      win.UniversalNav = {
        getComponent: async () => ({
          instance: { UpsertReminderFeatureFlag: upsert, DeleteReminderFeatureFlag: () => {} },
        }),
      };
      expect(loaded('swan-notifications-unc')).to.equal(false);
      await router.notifySessionScheduled(makeSession('RF-unc-only'));
      expect(upsert.calledOnce).to.equal(true);
      expect(loaded('swan-notifications-unc')).to.equal(true);
      assertFedsNotLoaded();
    });

    it('loads only FEDS and runs schedule then unschedule in order on first use', async () => {
      const {
        win, router, loaded, assertFedsNotLoaded,
      } = await importInFrame('feds');
      assertFedsNotLoaded();
      const session = makeSession('RF-feds-order');
      const add = router.notifySessionScheduled(session);
      const remove = router.notifySessionUnscheduled(session);
      await Promise.all([add, remove]);
      expect(loaded('swan-notifications-feds')).to.equal(true);
      expect(loaded('swan-notifications-unc')).to.equal(false);
      expect(loaded('notification-widget')).to.equal(false);
      expect(JSON.parse(win.localStorage.getItem(fedsKey) ?? '{}')).not.to.have.property(session.rfCode);
    });
  });

  it('routes to swan-notifications-unc.js when swan-notifications=unc', async () => {
    setMeta('swan-notifications', 'unc');
    const calls = [];
    window.UniversalNav = {
      getComponent: async () => ({
        instance: {
          UpsertReminderFeatureFlag: (payload) => calls.push(payload),
          DeleteReminderFeatureFlag: () => {},
        },
      }),
    };

    const session = makeSession('RF-router-unc');
    await notifySessionScheduled(session);

    expect(calls).to.have.lengthOf(1);
    // unc mode never touches the local widget's notification store.
    expect(getEntry('RF-router-unc')).to.equal(undefined);
  });

  it('no-ops for off, missing, and unrecognized values', async () => {
    const session = makeSession('RF-router-off');

    setMeta('swan-notifications'); // missing
    await notifySessionScheduled(session);
    setMeta('swan-notifications', 'off');
    await notifySessionUnscheduled(session);
    setMeta('swan-notifications', 'not-a-real-mode');
    await reconcileSwanNotifications(() => [session], () => new Set([session.id]));

    expect(getEntry('RF-router-off')).to.equal(undefined);
  });
});
