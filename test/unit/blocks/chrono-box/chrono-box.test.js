import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { getEventConfig, setMetadata, updateEventConfig } from '../../../../event-libs/v1/utils/utils.js';

describe('Chrono Box', () => {
  [
    ['v1', '../../../../event-libs/v1/blocks/chrono-box/chrono-box.js'],
    ['c2', '../../../../event-libs/v1/c2/blocks/chrono-box/chrono-box.js'],
  ].forEach(([label, modulePath]) => {
    describe(`server time worker payload (${label})`, () => {
      let originalConfig;
      let originalUrl;
      let worker;
      let deliveryTimer;

      beforeEach(() => {
        originalConfig = getEventConfig();
        originalUrl = window.location.href;
        updateEventConfig(originalConfig, {
          ...originalConfig.miloConfig,
          miloLibs: '/test/unit/blocks/promotional-content/mocks/libs',
        });
        document.head.innerHTML = '';
        document.body.innerHTML = '<div class="chrono-box"><div><div>schedule</div><div>[]</div></div></div>';
        worker = new EventTarget();
        worker.postMessage = sinon.stub().callsFake(() => {
          deliveryTimer = setTimeout(() => worker.onmessage({ data: { pathToFragment: '' } }), 0);
        });
        sinon.stub(window, 'Worker').returns(worker);
      });

      afterEach(() => {
        clearTimeout(deliveryTimer);
        sinon.restore();
        updateEventConfig(originalConfig, originalConfig.miloConfig);
        history.replaceState(null, '', originalUrl);
        document.body.innerHTML = '';
        document.head.innerHTML = '';
      });

      [
        ['lowercase', 'servertime=1794339000000'],
        ['legacy', 'serverTime=1794339000000'],
        ['both spellings', 'serverTime=1000&servertime=1794339000000'],
      ].forEach(([source, query]) => {
        it(`reads ${source} input into the existing testing.serverTime worker field`, async () => {
          history.replaceState(null, '', `?${query}`);
          const { default: init } = await import(modulePath);

          await init(document.querySelector('.chrono-box'));

          expect(worker.postMessage.calledOnce).to.be.true;
          expect(worker.postMessage.firstCall.args[0].testing).to.deep.equal({
            toggleTime: null,
            serverTime: '1794339000000',
            avoidStreamEndFlag: null,
          });
        });
      });
    });
  });

  describe('exports', () => {
    it('exports init and fragment outbound helpers', async () => {
      const mod = await import('../../../../event-libs/v1/blocks/chrono-box/chrono-box.js');
      expect(mod.default).to.be.a('function');
      expect(mod.registerChronoBoxOutboundCleanup).to.be.a('function');
      expect(mod.cleanupChronoBoxOutboundNodes).to.be.a('function');
      expect(mod.ensureChronoBoxReparentObserver).to.be.a('function');
      expect(mod.revalidatePageTheme).to.be.a('function');
    });
  });

  describe('revalidatePageTheme', () => {
    beforeEach(() => {
      document.body.innerHTML = '';
      document.head.innerHTML = '';
    });

    it('re-applies a page-wide positional theme rule against the current, live DOM', async () => {
      const { revalidatePageTheme } = await import('../../../../event-libs/v1/blocks/chrono-box/chrono-box.js');

      setMetadata('custom-attributes', JSON.stringify([
        { name: 'theme', values: [{ value: 'dark(blocks:text[first])' }] },
      ]));
      document.body.innerHTML = `
        <main><div>
          <div class="text" id="t1"></div>
        </div></main>
      `;

      revalidatePageTheme();
      expect(document.getElementById('t1').classList.contains('dark')).to.be.true;

      // Simulate a chrono-box fragment that resolves later and lands earlier in the DOM
      // than a block already themed by a previous call.
      const t0 = document.createElement('div');
      t0.className = 'text';
      t0.id = 't0';
      document.querySelector('main > div').prepend(t0);

      revalidatePageTheme();

      expect(document.getElementById('t0').classList.contains('dark')).to.be.true;
      expect(document.getElementById('t1').classList.contains('dark')).to.be.false;
    });
  });

  describe('Outbound fragment cleanup', () => {
    beforeEach(() => {
      document.body.innerHTML = '';
      document.head.innerHTML = '';
    });

    it('runs registerChronoBoxOutboundCleanup teardowns once per cleanup call', async () => {
      const {
        registerChronoBoxOutboundCleanup,
        cleanupChronoBoxOutboundNodes,
      } = await import('../../../../event-libs/v1/blocks/chrono-box/chrono-box.js');

      const el = document.createElement('div');
      el.dataset.chronoBoxInstance = 'instance-a';
      let calls = 0;
      registerChronoBoxOutboundCleanup(el, () => { calls += 1; });
      cleanupChronoBoxOutboundNodes(el);
      expect(calls).to.equal(1);
      cleanupChronoBoxOutboundNodes(el);
      expect(calls).to.equal(1);
    });

    it('removes nodes tagged with data-chrono-box-teleport for this instance', async () => {
      const { cleanupChronoBoxOutboundNodes } = await import('../../../../event-libs/v1/blocks/chrono-box/chrono-box.js');

      const host = document.createElement('div');
      host.dataset.chronoBoxInstance = 'teleport-target-id';
      document.body.append(host);

      const stray = document.createElement('aside');
      stray.setAttribute('data-chrono-box-teleport', 'teleport-target-id');
      document.body.append(stray);

      cleanupChronoBoxOutboundNodes(host);
      expect(document.body.contains(stray)).to.equal(false);
    });

    it('dispatches bubbling chrono-box:before-swap with instanceId', async () => {
      const { cleanupChronoBoxOutboundNodes } = await import('../../../../event-libs/v1/blocks/chrono-box/chrono-box.js');

      const host = document.createElement('div');
      host.dataset.chronoBoxInstance = 'swap-test-id';
      document.body.append(host);

      let seen = null;
      const onSwap = (e) => {
        seen = e.detail;
      };
      document.addEventListener('chrono-box:before-swap', onSwap);

      cleanupChronoBoxOutboundNodes(host);
      document.removeEventListener('chrono-box:before-swap', onSwap);

      expect(seen).to.include({ instanceId: 'swap-test-id' });
      expect(seen.root).to.equal(host);
    });

    it('removes elements reparented out of chrono-box (Milo-style hoist)', async () => {
      const {
        cleanupChronoBoxOutboundNodes,
        ensureChronoBoxReparentObserver,
      } = await import('../../../../event-libs/v1/blocks/chrono-box/chrono-box.js');

      const host = document.createElement('div');
      host.dataset.chronoBoxInstance = 'reparent-test';
      document.body.append(host);

      const main = document.createElement('main');
      document.body.append(main);

      const section = document.createElement('section');
      host.append(section);
      expect(host.contains(section)).to.equal(true);

      ensureChronoBoxReparentObserver(host);
      main.append(section);

      expect(host.contains(section)).to.equal(false);
      expect(main.contains(section)).to.equal(true);

      cleanupChronoBoxOutboundNodes(host);
      expect(main.contains(section)).to.equal(false);
    });

    it('does not remove nodes that were only moved within chrono-box (reorder)', async () => {
      const {
        cleanupChronoBoxOutboundNodes,
        ensureChronoBoxReparentObserver,
      } = await import('../../../../event-libs/v1/blocks/chrono-box/chrono-box.js');

      const host = document.createElement('div');
      host.dataset.chronoBoxInstance = 'reorder-test';
      document.body.append(host);

      const inner = document.createElement('div');
      const section = document.createElement('section');
      host.append(inner);
      inner.append(section);
      expect(inner.contains(section)).to.equal(true);

      ensureChronoBoxReparentObserver(host);
      host.append(section);

      expect(host.contains(section)).to.equal(true);
      expect(inner.contains(section)).to.equal(false);

      cleanupChronoBoxOutboundNodes(host);
      expect(host.contains(section)).to.equal(true);
    });
  });

  [
    ['v1', '../../../../event-libs/v1/blocks/chrono-box/chrono-box.js', 'chrono-box'],
    ['c2', '../../../../event-libs/v1/c2/blocks/chrono-box/chrono-box.js', 'chrono-box-c2'],
  ].forEach(([label, modulePath, scope]) => {
    describe(`listenForWorkerErrors (${label})`, () => {
      let logs;
      let originalLana;
      let worker;

      beforeEach(async () => {
        logs = [];
        originalLana = window.lana;
        window.lana = { log: (msg, options) => logs.push({ msg, options }) };
        worker = new EventTarget();
        const { listenForWorkerErrors } = await import(modulePath);
        listenForWorkerErrors(worker, {
          workerType: 'blob',
          scheduleId: 'sched-123',
          scheduleTitle: 'MAX keynote',
        });
      });

      afterEach(() => {
        window.lana = originalLana;
      });

      it('logs message, file, line, column, stack, worker type and schedule for errors', () => {
        const error = new Error('boom');
        error.stack = 'Error: boom\n    at tick (worker-traditional.js:42:7)';
        worker.dispatchEvent(new ErrorEvent('error', {
          message: 'Uncaught Error: boom',
          filename: 'https://example.com/worker-traditional.js',
          lineno: 42,
          colno: 7,
          error,
        }));

        expect(logs).to.have.length(1);
        const { msg, options } = logs[0];
        expect(options.tags).to.equal(`${scope},worker-error`);
        expect(msg).to.include('worker error: message=Uncaught Error: boom');
        expect(msg).to.include('file=https://example.com/worker-traditional.js');
        expect(msg).to.include('line=42, column=7');
        expect(msg).to.include('workerType=blob');
        expect(msg).to.include('scheduleId=sched-123, scheduleTitle=MAX keynote');
        expect(msg).to.include('stack=Error: boom\n    at tick (worker-traditional.js:42:7)');
      });

      it('logs messageerror events with the same scope', () => {
        worker.dispatchEvent(new MessageEvent('messageerror'));

        expect(logs).to.have.length(1);
        const { msg, options } = logs[0];
        expect(options.tags).to.equal(`${scope},worker-error`);
        expect(msg).to.include('worker messageerror: message=unknown, workerType=blob, scheduleId=sched-123');
      });
    });
  });

  [
    ['v1', '../../../../event-libs/v1/blocks/chrono-box/chrono-box.js'],
    ['c2', '../../../../event-libs/v1/c2/blocks/chrono-box/chrono-box.js'],
  ].forEach(([label, modulePath]) => {
    describe(`openModalFromPageHashAfterFragment (${label})`, () => {
      let dispatched;
      let originalRaf;
      const onModalOpen = (e) => dispatched.push(e.detail.hash);
      const { pathname, search } = window.location;

      beforeEach(() => {
        // Headless/background tabs may throttle rAF indefinitely; use a timer instead.
        originalRaf = window.requestAnimationFrame;
        window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 0);
        dispatched = [];
        document.body.innerHTML = '';
        document.head.innerHTML = '';
        window.addEventListener('modal:open', onModalOpen);
      });

      afterEach(() => {
        window.requestAnimationFrame = originalRaf;
        window.removeEventListener('modal:open', onModalOpen);
        window.history.replaceState(null, '', `${pathname}${search}`);
      });

      it('does not dispatch modal:open when Milo already decorated the link as a modal', async () => {
        const { openModalFromPageHashAfterFragment } = await import(modulePath);
        const hash = `#rsvp-form-${label}-milo`;
        window.history.replaceState(null, '', hash);
        document.body.innerHTML = `<a class="modal link-block" data-modal-hash="${hash}" href="${hash}">RSVP</a>`;

        await openModalFromPageHashAfterFragment();
        expect(dispatched).to.deep.equal([]);
      });

      it('dispatches modal:open when the matching link is not a Milo modal link', async () => {
        const { openModalFromPageHashAfterFragment } = await import(modulePath);
        const hash = `#rsvp-form-${label}-plain`;
        window.history.replaceState(null, '', hash);
        document.body.innerHTML = `<a data-modal-hash="${hash}" href="${hash}">RSVP</a>`;

        await openModalFromPageHashAfterFragment();
        expect(dispatched).to.deep.equal([hash]);
      });

      it('does not dispatch modal:open when the dialog is already open', async () => {
        const { openModalFromPageHashAfterFragment } = await import(modulePath);
        const hash = `#rsvp-form-${label}-open`;
        window.history.replaceState(null, '', hash);
        document.body.innerHTML = `
          <a data-modal-hash="${hash}" href="${hash}">RSVP</a>
          <div class="dialog-modal" id="${hash.slice(1)}"></div>
        `;

        await openModalFromPageHashAfterFragment();
        expect(dispatched).to.deep.equal([]);
      });

      it('does nothing without a URL hash', async () => {
        const { openModalFromPageHashAfterFragment } = await import(modulePath);
        await openModalFromPageHashAfterFragment();
        expect(dispatched).to.deep.equal([]);
      });
    });

    describe(`createScheduleRenderer (${label})`, () => {
      let el;
      let lanaLogs;
      let originalLana;
      let pending;
      let settled;
      let render;

      // Mirrors Milo's fragment.js: waits for the "fetch", then swaps the anchor in place.
      // Throws on a removed anchor, exactly like Milo's unguarded replaceChild.
      const loadFragment = (a) => new Promise((resolve, reject) => {
        pending.push({ resolve, reject });
      }).then(() => {
        const fragment = document.createElement('div');
        fragment.className = 'fragment';
        fragment.dataset.path = a.getAttribute('href');
        a.parentElement.replaceChild(fragment, a);
      });

      const createTag = (tag, attrs, html, { parent } = {}) => {
        const node = document.createElement(tag);
        Object.entries(attrs || {}).forEach(([name, value]) => node.setAttribute(name, value));
        parent?.append(node);
        return node;
      };

      const flush = () => new Promise((r) => { setTimeout(r, 0); });
      const fragmentLoadLogs = () => lanaLogs.filter((msg) => msg.includes('error loading fragment'));
      const shownPath = () => el.querySelector('.fragment')?.dataset.path;

      beforeEach(async () => {
        document.body.innerHTML = '<div class="chrono-box"></div>';
        document.head.innerHTML = '';
        el = document.querySelector('.chrono-box');
        pending = [];
        settled = 0;
        lanaLogs = [];
        originalLana = window.lana;
        window.lana = { log: (msg) => lanaLogs.push(msg) };
        const { createScheduleRenderer } = await import(modulePath);
        render = createScheduleRenderer(el, {
          loadFragment,
          createTag,
          getPrefix: () => '',
          onSettled: () => { settled += 1; },
        });
      });

      afterEach(() => {
        window.lana = originalLana;
      });

      it('shows the newer fragment when an older load finishes after a newer message', async () => {
        render('/marquees/first');
        render('/marquees/second');

        pending[0].resolve();
        await flush();
        // The superseded load still settles init, as before, so the page isn't held up by the newer load.
        expect(settled).to.equal(1);
        expect(el.querySelector('a').getAttribute('href')).to.equal('/marquees/second');

        pending[1].resolve();
        await flush();

        expect(shownPath()).to.equal('/marquees/second');
        expect(el.querySelector('.error-message')).to.equal(null);
        expect(el.classList.contains('error')).to.be.false;
        expect(fragmentLoadLogs()).to.deep.equal([]);
      });

      it('keeps the newer content when an older load fails after the newer one rendered', async () => {
        render('/marquees/first');
        render('/marquees/second');

        pending[1].resolve();
        await flush();
        pending[0].reject(new Error('network'));
        await flush();

        expect(shownPath()).to.equal('/marquees/second');
        expect(el.querySelector('.error-message')).to.equal(null);
        expect(fragmentLoadLogs()).to.deep.equal([]);
      });

      it('renders a single load and clears the reserved min-height', async () => {
        render('/marquees/first');
        expect(el.style.minHeight).to.not.equal('');

        pending[0].resolve();
        await flush();

        expect(shownPath()).to.equal('/marquees/first');
        expect(el.hasAttribute('style')).to.be.false;
        expect(settled).to.equal(1);
      });

      it('leaves the box empty when an empty schedule item supersedes a pending load', async () => {
        render('/marquees/first');
        render('');
        expect(el.children.length).to.equal(0);
        expect(el.hasAttribute('style')).to.be.false;

        pending[0].reject(new Error('network'));
        await flush();

        expect(el.children.length).to.equal(0);
        expect(el.classList.contains('error')).to.be.false;
        expect(fragmentLoadLogs()).to.deep.equal([]);
        expect(pending).to.have.length(1);
      });

      it('shows the error only for the current load and clears it on a later success', async () => {
        render('/marquees/first');
        pending[0].reject(new Error('network'));
        await flush();

        expect(el.querySelector('.error-message')).to.not.equal(null);
        expect(el.classList.contains('error')).to.be.true;
        expect(fragmentLoadLogs()).to.have.length(1);

        render('/marquees/second');
        pending[1].resolve();
        await flush();

        expect(shownPath()).to.equal('/marquees/second');
        expect(el.querySelector('.error-message')).to.equal(null);
        expect(el.classList.contains('error')).to.be.false;
      });
    });
  });
});
