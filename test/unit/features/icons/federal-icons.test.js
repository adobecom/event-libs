import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import {
  setFederalRootOverride,
  federalRootForOrigin,
  fetchFederalIcon,
  fetchFederalIconList,
  fetchFederalProductIcon,
  fetchFederalTrackIcon,
} from '../../../../event-libs/v1/features/icons/federal-icons.js';

describe('federal-icons', () => {
  before(() => {
    setFederalRootOverride('/test/unit/features/icons/mocks/federal');
  });

  it('resolves an icon federal has', async () => {
    const svg = await fetchFederalIcon('thumbs-up');
    expect(svg).to.not.equal(null);
    expect(svg.classList.contains('icon-federal-thumbs-up')).to.equal(true);
  });

  it('returns null when federal does not have the icon', async () => {
    const svg = await fetchFederalIcon('does-not-exist-anywhere');
    expect(svg).to.equal(null);
  });

  it('returns null for an empty icon name', async () => {
    expect(await fetchFederalIcon('')).to.equal(null);
  });

  it('returns a fresh clone on every call, not the same node instance', async () => {
    const first = await fetchFederalIcon('thumbs-up');
    const second = await fetchFederalIcon('thumbs-up');
    expect(first).to.not.equal(second);
    expect(first.isEqualNode(second)).to.equal(true);
  });

  it('caches a miss too — repeat calls for a missing icon both stay null', async () => {
    const first = await fetchFederalIcon('another-missing-icon');
    const second = await fetchFederalIcon('another-missing-icon');
    expect(first).to.equal(null);
    expect(second).to.equal(null);
  });

  it('lists the icon names federal has available, for icon pickers', async () => {
    const names = await fetchFederalIconList();
    expect(names).to.include('checkmark');
    expect(names).to.include('chevron-right');
  });

  it('does not fall back to the product-logo namespace', async () => {
    // 'photoshop-64' exists under /assets/svgs/ (see fetchFederalProductIcon below), not
    // under the generic /assets/icons/svgs/ path — fetchFederalIcon must not find it there.
    const svg = await fetchFederalIcon('photoshop-64');
    expect(svg).to.equal(null);
  });
});

describe('federal-icons — federalRootForOrigin', () => {
  [
    ['https://business.adobe.com', 'https://business.adobe.com'],
    ['https://business.stage.adobe.com', 'https://business.stage.adobe.com'],
    ['https://www.adobe.com', 'https://www.adobe.com'],
    ['https://test.business-graybox.adobe.com', 'https://test.business-graybox.adobe.com'],
    ['https://test.graybox.adobe.com', 'https://test.graybox.adobe.com'],
    ['https://main--da-bacom-events--adobecom.aem.page', 'https://main--federal--adobecom.aem.page'],
    ['https://main--da-events--adobecom.aem.live', 'https://main--federal--adobecom.aem.live'],
    ['http://localhost:3868', 'https://main--federal--adobecom.aem.page'],
    ['https://milo-core-prod.adobe.io', 'https://www.adobe.com'],
  ].forEach(([origin, root]) => {
    it(`loads icons for ${origin} from ${root}`, () => {
      expect(federalRootForOrigin(origin)).to.equal(root);
    });
  });
});

describe('federal-icons — fetchFederalProductIcon (product-logo namespace only)', () => {
  before(() => {
    setFederalRootOverride('/test/unit/features/icons/mocks/federal');
  });

  it('resolves a product logo federal has', async () => {
    const svg = await fetchFederalProductIcon('photoshop-64');
    expect(svg).to.not.equal(null);
    expect(svg.classList.contains('icon-federal-photoshop-64')).to.equal(true);
  });

  it('does not fall back to the generic icon namespace', async () => {
    // 'thumbs-up' exists under the generic /assets/icons/svgs/ path (see above), not
    // under /assets/svgs/ — fetchFederalProductIcon must not find it there.
    const svg = await fetchFederalProductIcon('thumbs-up');
    expect(svg).to.equal(null);
  });

  it('returns null for an empty icon name', async () => {
    expect(await fetchFederalProductIcon('')).to.equal(null);
  });
});

describe('federal-icons — fetchFederalTrackIcon (track-icon namespace only)', () => {
  before(() => {
    setFederalRootOverride('/test/unit/features/icons/mocks/federal');
  });

  it('resolves a track icon federal has', async () => {
    const svg = await fetchFederalTrackIcon('branding');
    expect(svg).to.not.equal(null);
    expect(svg.classList.contains('icon-federal-branding')).to.equal(true);
  });

  it('does not fall back to the generic icon namespace', async () => {
    // 'thumbs-up' exists under the generic /assets/icons/svgs/ path (see above), not
    // under /assets/icons/track-icons/ — fetchFederalTrackIcon must not find it there.
    const svg = await fetchFederalTrackIcon('thumbs-up');
    expect(svg).to.equal(null);
  });

  it('does not fall back to the product-logo namespace either', async () => {
    // 'photoshop-64' exists under /assets/svgs/ (see fetchFederalProductIcon above),
    // not under /assets/icons/track-icons/.
    const svg = await fetchFederalTrackIcon('photoshop-64');
    expect(svg).to.equal(null);
  });

  it('returns null for an empty icon name', async () => {
    expect(await fetchFederalTrackIcon('')).to.equal(null);
  });

  it('rewrites a black fill/stroke set directly on the root <svg>, not just descendants', async () => {
    const svg = await fetchFederalTrackIcon('root-black-fill');
    expect(svg.getAttribute('fill')).to.equal('currentColor');
  });

  // Real track-icon artwork ships literal fill="black"/stroke="black" (Illustrator export),
  // not fill="currentcolor" like the generic /assets/icons/svgs/ namespace — so neither an
  // author's chosen track color nor a card's hover-to-white state had anything to actually
  // recolor. two-tone.svg reproduces that shape: a black fill, a stroke, a white cutout,
  // and the root's own fill="none".
  it('rewrites literal black fill/stroke to currentColor, so track color and hover-to-white keep working', async () => {
    const svg = await fetchFederalTrackIcon('two-tone');
    const [path, , strokedPath] = svg.querySelectorAll('*');
    expect(path.getAttribute('fill')).to.equal('currentColor');
    expect(strokedPath.getAttribute('stroke')).to.equal('currentColor');
  });

  it('leaves an intentional white cutout and the root\'s fill="none" untouched', async () => {
    const svg = await fetchFederalTrackIcon('two-tone');
    const circle = svg.querySelector('circle');
    expect(circle.getAttribute('fill')).to.equal('white');
    expect(svg.getAttribute('fill')).to.equal('none');
  });
});

// MWPW: creative-cloud-64/frame-io-64 rendered as a flat, mostly-monochrome smudge
// instead of their real multi-color art. Root cause: federal's SVGs are Illustrator
// exports that reuse generic ids (clip-path, linear-gradient, ...) across unrelated
// icons — cloneNode(true) preserves those ids verbatim, so a page rendering more than
// one such icon (or the same icon twice) gets url(#clip-path)/url(#linear-gradient)
// references that resolve to whichever element with that id comes first in the DOM,
// not necessarily the icon's own — silently breaking the clip/gradient with nothing to
// throw. Both fixtures below deliberately share the same generic ids, mirroring the
// real creative-cloud-64/frame-io-64 collision.
describe('federal-icons — id collisions across inlined SVGs', () => {
  before(() => {
    setFederalRootOverride('/test/unit/features/icons/mocks/federal');
  });

  it('gives every returned instance its own unique ids, not the ids as-authored', async () => {
    const svg = await fetchFederalProductIcon('frame-io-64');
    const clipPath = svg.querySelector('clipPath');
    expect(clipPath.id).to.not.equal('clip-path');
    expect(clipPath.id).to.match(/^clip-path-fedicon\d+$/);
  });

  it('rewrites every url(#id) reference within the tree to the new id', async () => {
    const svg = await fetchFederalProductIcon('frame-io-64');
    const clipPath = svg.querySelector('clipPath');
    const gradient = svg.querySelector('linearGradient');
    const group = svg.querySelector('g');
    const rect = svg.querySelector('rect[fill]');
    expect(group.getAttribute('clip-path')).to.equal(`url(#${clipPath.id})`);
    expect(rect.getAttribute('fill')).to.equal(`url(#${gradient.id})`);
  });

  it('rewrites bare #id references (xlink:href) too', async () => {
    const svg = await fetchFederalProductIcon('frame-io-64');
    const clipPath = svg.querySelector('clipPath');
    const use = svg.querySelector('use');
    expect(use.getAttribute('xlink:href')).to.equal(`#${clipPath.id}`);
  });

  it('gives two different icons that happen to share generic ids independent ids', async () => {
    const frameIo = await fetchFederalProductIcon('frame-io-64');
    const creativeCloud = await fetchFederalProductIcon('creative-cloud-64');
    const frameIoClipId = frameIo.querySelector('clipPath').id;
    const ccClipId = creativeCloud.querySelector('clipPath').id;
    expect(frameIoClipId).to.not.equal(ccClipId);
    // And each one's own reference still points at its own (rewritten) id, not the other's.
    expect(frameIo.querySelector('g').getAttribute('clip-path')).to.equal(`url(#${frameIoClipId})`);
    expect(creativeCloud.querySelector('g').getAttribute('clip-path')).to.equal(`url(#${ccClipId})`);
  });

  it('gives two clones of the same icon independent ids too, not just different icons', async () => {
    const first = await fetchFederalProductIcon('frame-io-64');
    const second = await fetchFederalProductIcon('frame-io-64');
    expect(first.querySelector('clipPath').id).to.not.equal(second.querySelector('clipPath').id);
  });

  it('leaves an id-free icon untouched', async () => {
    const svg = await fetchFederalProductIcon('photoshop-64');
    expect(svg.querySelectorAll('[id]')).to.have.lengthOf(0);
  });
});

// MWPW-209382: Adobe Aqua rendered without its clipped petal art. Its clip-path is declared
// in an inline <style> (.st2 { clip-path: url(#clippath-1) }), which the id rewrite missed,
// and its generic .stN classes leak page-wide once inlined.
describe('federal-icons — <style>-declared references and classes', () => {
  before(() => {
    setFederalRootOverride('/test/unit/features/icons/mocks/federal');
  });

  it('rewrites url(#id) references inside <style> to the new id', async () => {
    const svg = await fetchFederalProductIcon('projectaqua-appicon-64');
    const clipId = svg.querySelector('clipPath').id;
    expect(clipId).to.match(/^clippath-1-fedicon\d+$/);
    expect(svg.querySelector('style').textContent).to.include(`url(#${clipId})`);
    expect(svg.querySelector('style').textContent).to.not.include('url(#clippath-1)');
  });

  it('namespaces <style> classes and the elements using them, keeping unrelated classes', async () => {
    const svg = await fetchFederalProductIcon('projectaqua-appicon-64');
    const styleText = svg.querySelector('style').textContent;
    const path = svg.querySelector('path');
    const [st4, other] = path.getAttribute('class').split(' ');
    expect(st4).to.match(/^st4-fedicon\d+$/);
    expect(other).to.equal('keep-me');
    expect(styleText).to.include(`.${st4}`);
    expect(styleText).to.include('opacity: 0.5');
    expect(styleText).to.not.match(/\.st\d\s*\{/);
  });

  it('gives two clones of a <style> icon independent class names', async () => {
    const first = await fetchFederalProductIcon('projectaqua-appicon-64');
    const second = await fetchFederalProductIcon('projectaqua-appicon-64');
    expect(first.querySelector('g').getAttribute('class'))
      .to.not.equal(second.querySelector('g').getAttribute('class'));
  });
});

describe('federal-icons — concurrent callers share one in-flight fetch', () => {
  let fetchSpy;
  let fresh;

  beforeEach(async () => {
    // Fresh module instance so the per-namespace cache starts empty.
    fresh = await import(`../../../../event-libs/v1/features/icons/federal-icons.js?t=${Math.random()}`);
    fresh.setFederalRootOverride('/test/unit/features/icons/mocks/federal');
    fetchSpy = sinon.spy(window, 'fetch');
  });

  afterEach(() => {
    fetchSpy.restore();
  });

  it('fetches a track icon once when many cards request it in the same tick', async () => {
    const svgs = await Promise.all([1, 2, 3].map(() => fresh.fetchFederalTrackIcon('branding')));
    const brandingCalls = fetchSpy.getCalls().filter(({ args }) => String(args[0]).endsWith('/branding.svg'));
    expect(brandingCalls).to.have.lengthOf(1);
    expect(svgs.every((svg) => svg?.classList.contains('icon-federal-branding'))).to.equal(true);
    expect(new Set(svgs).size).to.equal(3);
  });

  it('still gives each concurrent caller its own namespaced ids', async () => {
    const [first, second] = await Promise.all([
      fresh.fetchFederalProductIcon('frame-io-64'),
      fresh.fetchFederalProductIcon('frame-io-64'),
    ]);
    expect(fetchSpy.callCount).to.equal(1);
    expect(first.querySelector('clipPath').id).to.not.equal(second.querySelector('clipPath').id);
  });

  it('shares a concurrent miss too, without re-fetching', async () => {
    const results = await Promise.all([1, 2].map(() => fresh.fetchFederalTrackIcon('not-a-track-icon')));
    expect(results).to.deep.equal([null, null]);
    expect(fetchSpy.callCount).to.equal(1);
  });
});

describe('federal-icons — non-ok HTTP responses are reported to lana', () => {
  let fetchStub;
  let lanaLogStub;

  beforeEach(() => {
    setFederalRootOverride('/test/unit/features/icons/mocks/federal');
    fetchStub = sinon.stub(window, 'fetch').resolves({ ok: false, status: 500 });
    lanaLogStub = sinon.stub(window.lana, 'log');
  });

  afterEach(() => {
    fetchStub.restore();
    lanaLogStub.restore();
  });

  it('logs a non-ok icon fetch instead of failing silently', async () => {
    const svg = await fetchFederalIcon('non-ok-icon');
    expect(svg).to.equal(null);
    expect(lanaLogStub.calledOnce).to.equal(true);
    expect(lanaLogStub.firstCall.args[0]).to.include('non-ok-icon.svg');
    expect(lanaLogStub.firstCall.args[0]).to.include('500');
  });

  it('logs a non-ok icons.json response instead of failing silently', async () => {
    const { fetchFederalIconList: freshFetchFederalIconList } = await import(`../../../../event-libs/v1/features/icons/federal-icons.js?t=${Math.random()}`);
    const names = await freshFetchFederalIconList();
    expect(names).to.deep.equal([]);
    expect(lanaLogStub.calledOnce).to.equal(true);
    expect(lanaLogStub.firstCall.args[0]).to.include('icons.json');
    expect(lanaLogStub.firstCall.args[0]).to.include('500');
  });
});

// MWPW-217284: fetches cancelled by navigation were logged for every icon on the page.
describe('federal-icons — rejected fetches', () => {
  const LOG_DELAY_MS = 3000;
  let clock;
  let fetchStub;
  let lanaLogStub;
  let fresh;

  beforeEach(async () => {
    // Fresh module instance so the logged URLs and namespace caches start empty.
    fresh = await import(`../../../../event-libs/v1/features/icons/federal-icons.js?t=${Math.random()}`);
    fresh.setFederalRootOverride('/test/unit/features/icons/mocks/federal');
    fetchStub = sinon.stub(window, 'fetch').rejects(new TypeError('Failed to fetch'));
    lanaLogStub = sinon.stub(window.lana, 'log');
    clock = sinon.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    clock.restore();
    fetchStub.restore();
    lanaLogStub.restore();
  });

  it('logs each failed URL once, after a short delay', async () => {
    await Promise.all([fresh.fetchFederalTrackIcon('first'), fresh.fetchFederalTrackIcon('second')]);
    await fresh.fetchFederalTrackIcon('first');
    expect(lanaLogStub.called).to.equal(false);

    clock.tick(LOG_DELAY_MS);
    const messages = lanaLogStub.getCalls().map(({ args }) => args[0]);
    expect(messages.length).to.equal(2);
    expect(messages.some((msg) => msg.includes('/first.svg'))).to.equal(true);
    expect(messages.some((msg) => msg.includes('/second.svg'))).to.equal(true);
  });

  // The order Safari and Firefox use: the fetch rejects first, then the page goes away.
  it('does not log fetches cancelled by leaving the page', async () => {
    expect(await fresh.fetchFederalTrackIcon('leaving')).to.equal(null);
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
    clock.tick(LOG_DELAY_MS);
    expect(lanaLogStub.called).to.equal(false);

    // Back from the back/forward cache: a new failure is real.
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    await fresh.fetchFederalTrackIcon('leaving');
    clock.tick(LOG_DELAY_MS);
    expect(lanaLogStub.calledOnce).to.equal(true);
  });

  it('does not log an aborted fetch', async () => {
    fetchStub.rejects(new DOMException('The user aborted a request.', 'AbortError'));
    expect(await fresh.fetchFederalTrackIcon('aborted-icon')).to.equal(null);
    clock.tick(LOG_DELAY_MS);
    expect(lanaLogStub.called).to.equal(false);
  });

  it('tries a failed icon again up to 3 times', async () => {
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      expect(await fresh.fetchFederalTrackIcon('same')).to.equal(null);
    }
    expect(fetchStub.callCount).to.equal(3);
  });

  it('shows an icon on a later render once the network is back', async () => {
    expect(await fresh.fetchFederalTrackIcon('back')).to.equal(null);
    fetchStub.resolves(new Response('<svg xmlns="http://www.w3.org/2000/svg"></svg>'));
    expect((await fresh.fetchFederalTrackIcon('back'))?.tagName).to.equal('svg');
    await fresh.fetchFederalTrackIcon('back');
    expect(fetchStub.callCount).to.equal(2);
  });

  it('does not request an icon federal does not have again', async () => {
    fetchStub.resolves(new Response('', { status: 404 }));
    await fresh.fetchFederalTrackIcon('missing');
    await fresh.fetchFederalTrackIcon('missing');
    expect(fetchStub.callCount).to.equal(1);
  });
});
