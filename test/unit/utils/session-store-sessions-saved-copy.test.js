import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import { setMetadata } from '../../../event-libs/v1/utils/utils.js';
import { fetchSessions } from '../../../event-libs/v1/services/sessions/sessions-api.js';
import { readSavedCatalog, SAVED_CATALOG_TIMEOUT_MS } from '../../../event-libs/v1/services/sessions/session-catalog-request.js';

// Fresh module instance per file: session-store.js keeps module-level state.
const {
  initSessionState, sessions, sessionsStatus, SESSIONS_RETRY_DELAYS_MS,
} = await import(`../../../event-libs/v1/utils/session-store.js?t=${Math.random()}`);

const URL_PART = '/event-saved/session-catalog';
const catalog = (title) => ({
  sessions: [{
    sessionId: 's-1',
    sessionCode: 'OS1',
    localizations: { 'en-US': { title } },
    customAttributes: [{ name: 'Format', values: [{ value: 'Online' }] }],
  }],
  sessionTimes: [],
  speakers: [],
});

// Real time, because the storage calls don't advance with fake timers.
async function waitFor(predicate, tries = 60) {
  for (let i = 0; i < tries && !(await predicate()); i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => { const id = setInterval(() => { clearInterval(id); resolve(); }, 50); });
  }
}

describe('session-store: saved session catalog', () => {
  let originalFetch;
  let answer;
  let catalogUrl;
  let calls = 0;

  const respond = (title, modified) => new Response(JSON.stringify(catalog(title)), { headers: { 'last-modified': modified } });
  const savedTitle = async () => (await readSavedCatalog(catalogUrl))?.sessions[0].localizations['en-US'].title;

  before(async () => {
    await caches.delete('event-libs-session-catalog');
    sinon.stub(window.lana, 'log');
    originalFetch = window.fetch;
    window.fetch = async (url) => {
      if (!String(url).includes(URL_PART)) return new Response('{}');
      catalogUrl = url;
      calls += 1;
      return answer();
    };
  });

  after(async () => {
    window.fetch = originalFetch;
    window.lana.log.restore();
    document.head.querySelector('meta[name="tier-1-event-config"]')?.remove();
    await caches.delete('event-libs-session-catalog');
  });

  it('keeps the latest catalog', async () => {
    answer = () => respond('First', 'Mon, 07 Dec 2026 10:00:00 GMT');
    await fetchSessions('event-saved');
    await waitFor(async () => (await savedTitle()) === 'First');
    expect(await savedTitle()).to.equal('First');

    answer = () => respond('Second', 'Tue, 08 Dec 2026 10:00:00 GMT');
    await fetchSessions('event-saved');
    await waitFor(async () => (await savedTitle()) === 'Second');
    expect(await savedTitle()).to.equal('Second');
  });

  it('never replaces it with a broken answer', async () => {
    const headers = { 'last-modified': 'Wed, 09 Dec 2026 10:00:00 GMT' };
    const cutOff = JSON.stringify(catalog('Third')).slice(0, -20);
    const noFormat = '{"sessions":[{"sessionId":"s-1"}]}';
    for (const body of ['<html></html>', 'null', '{}', '{"sessions":[]}', '{"sessions":[null]}', noFormat, cutOff]) {
      answer = () => new Response(body, { headers });
      // eslint-disable-next-line no-await-in-loop
      await fetchSessions('event-saved').catch(() => {});
      // eslint-disable-next-line no-await-in-loop
      await waitFor(async () => (await savedTitle()) !== 'Second', 4);
      // eslint-disable-next-line no-await-in-loop
      expect(await savedTitle(), body).to.equal('Second');
    }
  });

  it('gives up on storage that never answers', async () => {
    const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const open = sinon.stub(caches, 'open').returns(new Promise(() => {}));
    try {
      const saved = readSavedCatalog(catalogUrl);
      clock.tick(SAVED_CATALOG_TIMEOUT_MS);
      expect(await saved).to.equal(null);
    } finally {
      open.restore();
      clock.restore();
    }
  });

  it('shows it when the service keeps answering with an error', async () => {
    const clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    calls = 0;
    answer = () => new Response('', { status: 503 });
    setMetadata('tier-1-event-config', JSON.stringify({ eventId: 'event-saved' }));
    initSessionState();
    for (let attempt = 0; attempt < SESSIONS_RETRY_DELAYS_MS.length; attempt += 1) {
      // eslint-disable-next-line no-await-in-loop
      await waitFor(() => calls === attempt + 1);
      // eslint-disable-next-line no-await-in-loop
      await waitFor(() => clock.countTimers() > 0);
      expect(sessionsStatus.value).to.equal('loading');
      clock.tick(SESSIONS_RETRY_DELAYS_MS[attempt]);
    }
    await waitFor(() => sessionsStatus.value !== 'loading');
    clock.restore();

    expect(sessionsStatus.value).to.equal('ready');
    expect(sessions.value.map((s) => s.title)).to.deep.equal(['Second']);
    expect(calls).to.equal(SESSIONS_RETRY_DELAYS_MS.length);
  });
});
