import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import {
  initTierOneEventConfig,
  getTrackIcon,
  getOverrideTrackIcon,
  getAllowDoubleBooking,
  getHomepagePath,
  getBroadcastPath,
  getSessionGuidePath,
  maxDefault,
} from '../../../event-libs/v1/utils/tier-1-event-config.js';

const CONFIG = {
  trackIcons: {
    'Social Media': { icon: 'social-media', color: '#FF6B35' },
    'video-audio-and-motion': { icon: 'video-audio-and-motion', color: '#000000' },
  },
  overrideTrackIcons: {
    default: { icon: 'business', color: '#111111' },
    byText: {
      'custom label': { icon: 'video', color: '#123456' },
    },
  },
  allowDoubleBooking: true,
  homepagePath: '/summit.html',
};

describe('maxDefault', () => {
  const original = `${window.location.pathname}${window.location.search}`;
  let lanaStub;

  beforeEach(() => { lanaStub = sinon.stub(window.lana, 'log'); });
  afterEach(() => {
    lanaStub.restore();
    window.history.replaceState(null, '', original);
  });

  [
    '/max', '/max.html', '/max-new', '/max-new.html', '/max/2026/broadcast.html', '/jp/max/2026/sessions',
    '/events/drafts/max/2026/sessions/test-session.html', '/drafts/esp-stage/max/2026/sessions',
  ].forEach((path) => {
    it(`gives MAX's value on ${path}`, () => {
      window.history.replaceState(null, '', path);
      expect(maxDefault('broadcastPath', '/max/broadcast')).to.equal('/max/broadcast');
      expect(lanaStub.called).to.equal(false);
    });
  });

  it('gives nothing on another event, and logs the missing setting once', () => {
    window.history.replaceState(null, '', '/summit/2027/broadcast.html');
    expect(maxDefault('broadcastPath', '/max/broadcast')).to.equal(null);
    expect(maxDefault('broadcastPath', '/max/broadcast')).to.equal(null);
    expect(lanaStub.callCount).to.equal(1);
    expect(lanaStub.firstCall.args[0]).to.include('broadcastPath is missing');
  });
});

describe('tier-1-event-config', () => {
  before(() => {
    const meta = document.createElement('meta');
    meta.name = 'tier-1-event-config';
    meta.content = JSON.stringify(CONFIG);
    document.head.appendChild(meta);
    initTierOneEventConfig();
  });

  it('resolves an exact Track-name key', () => {
    expect(getTrackIcon('Social Media')).to.deep.equal({ icon: 'social-media', color: '#FF6B35' });
  });

  it('falls back to a slugified key when the raw name has no exact match', () => {
    expect(getTrackIcon('Video, Audio, and Motion')).to.deep.equal({
      icon: 'video-audio-and-motion',
      color: '#000000',
    });
  });

  it('returns null for a Track with no authored config entry — no built-in default', () => {
    expect(getTrackIcon('Photography')).to.equal(null);
    expect(getTrackIcon('Nonexistent Track')).to.equal(null);
  });

  it('returns null for an empty/undefined track name', () => {
    expect(getTrackIcon('')).to.equal(null);
    expect(getTrackIcon(undefined)).to.equal(null);
  });

  it('resolves an override icon from the per-override-text map', () => {
    expect(getOverrideTrackIcon('custom label')).to.deep.equal({ icon: 'video', color: '#123456' });
  });

  // The event-wide default was dropped 2026-08-24 — every override text is authored
  // explicitly, so an unmapped one resolves to nothing at all.
  it('returns null for an unmapped override text, with no event-wide default', () => {
    expect(getOverrideTrackIcon('some other text')).to.equal(null);
  });

  it('returns null for an empty/undefined override text', () => {
    expect(getOverrideTrackIcon('')).to.equal(null);
    expect(getOverrideTrackIcon(undefined)).to.equal(null);
  });

  it('reads allowDoubleBooking off the same parsed config', () => {
    expect(getAllowDoubleBooking()).to.equal(true);
  });

  // Authored as /summit.html; the test page is extensionless (like aem.page), so toPagePath drops it.
  it('reads the authored homepage path off the same parsed config', () => {
    expect(getHomepagePath()).to.equal('/summit');
  });

  it('returns empty for an event page the config does not declare — the caller decides the fallback', () => {
    expect(getBroadcastPath()).to.equal('');
    expect(getSessionGuidePath()).to.equal('');
  });

  it('is idempotent — a second init() call does not re-parse or clear the config', () => {
    initTierOneEventConfig();
    expect(getTrackIcon('Social Media')).to.deep.equal({ icon: 'social-media', color: '#FF6B35' });
    expect(getAllowDoubleBooking()).to.equal(true);
  });
});
