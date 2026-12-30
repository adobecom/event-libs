import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { maxDefault } from '../../../event-libs/v1/utils/max-defaults.js';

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
