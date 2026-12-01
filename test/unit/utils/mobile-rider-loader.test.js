import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import {
  retryOnce,
  createLoadFallback,
  LOAD_FALLBACK_COPY,
} from '../../../event-libs/v1/utils/mobile-rider-loader.js';

async function waitFor(conditionFn, timeoutMs = 2000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (conditionFn()) return;
    await new Promise((r) => { setTimeout(r, 20); });
  }
  throw new Error('waitFor: condition not met within timeout');
}

describe('mobile-rider-loader', () => {
  afterEach(() => {
    sinon.restore();
    document.body.innerHTML = '';
  });

  describe('retryOnce', () => {
    it('does not retry when the first attempt succeeds', async () => {
      const attempt = sinon.stub().resolves('ok');
      expect(await retryOnce(attempt, 0)).to.equal('ok');
      expect(attempt.callCount).to.equal(1);
    });

    it('retries once and resolves with the second attempt', async () => {
      const attempt = sinon.stub();
      attempt.onFirstCall().rejects(new Error('first'));
      attempt.onSecondCall().resolves('second');
      expect(await retryOnce(attempt, 0)).to.equal('second');
      expect(attempt.args.map(([i]) => i)).to.deep.equal([0, 1]);
    });

    it('waits the given delay before retrying', async () => {
      const clock = sinon.useFakeTimers();
      const attempt = sinon.stub();
      attempt.onFirstCall().rejects(new Error('first'));
      attempt.onSecondCall().resolves('second');
      const result = retryOnce(attempt, 1500);
      await clock.tickAsync(1499);
      expect(attempt.callCount).to.equal(1);
      await clock.tickAsync(1);
      expect(await result).to.equal('second');
    });

    it('rejects with the second error when both attempts fail', async () => {
      const attempt = sinon.stub();
      attempt.onFirstCall().rejects(new Error('first'));
      attempt.onSecondCall().rejects(new Error('second'));
      let error;
      try { await retryOnce(attempt, 0); } catch (e) { error = e; }
      expect(error?.message).to.equal('second');
      expect(attempt.callCount).to.equal(2);
    });
  });

  describe('createLoadFallback', () => {
    it('renders a native Try again button and politely announces the message', async () => {
      const fallback = createLoadFallback(sinon.stub().resolves());
      document.body.append(fallback);
      const status = fallback.querySelector('.mobile-rider-load-fallback-message');
      const button = fallback.querySelector('button.mobile-rider-load-fallback-retry');

      expect(status.getAttribute('role')).to.equal('status');
      expect(status.getAttribute('aria-live')).to.equal('polite');
      expect(button.type).to.equal('button');
      expect(button.textContent).to.equal(LOAD_FALLBACK_COPY.retry);
      // Filled after insertion so assistive tech announces it.
      expect(status.textContent).to.equal('');
      await waitFor(() => status.textContent === LOAD_FALLBACK_COPY.message);
    });

    it('keeps the fallback and re-announces the message when the retry fails', async () => {
      let rejectRetry;
      const onRetry = sinon.stub().callsFake(() => new Promise((_, rej) => { rejectRetry = rej; }));
      const fallback = createLoadFallback(onRetry);
      document.body.append(fallback);
      const status = fallback.querySelector('.mobile-rider-load-fallback-message');
      const button = fallback.querySelector('button');
      button.focus();

      button.click();
      button.click();
      expect(onRetry.callCount, 'ignores clicks while retrying').to.equal(1);
      expect(status.textContent).to.equal(LOAD_FALLBACK_COPY.retrying);

      rejectRetry(new Error('still down'));
      await waitFor(() => status.textContent === LOAD_FALLBACK_COPY.message);
      expect(fallback.isConnected).to.be.true;
      expect(document.activeElement).to.equal(button);
    });

    it('removes itself and moves focus to the loaded player when the retry succeeds', async () => {
      const player = document.createElement('div');
      document.body.append(player);
      const fallback = createLoadFallback(sinon.stub().resolves(player));
      player.append(fallback);
      fallback.querySelector('button').focus();

      fallback.querySelector('button').click();
      await waitFor(() => !fallback.isConnected);
      expect(document.activeElement).to.equal(player);
      expect(player.getAttribute('tabindex')).to.equal('-1');
    });
  });
});
