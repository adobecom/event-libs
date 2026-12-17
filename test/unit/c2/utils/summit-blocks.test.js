import { expect } from '@esm-bundle/chai';
import routeSummitBlocks from '../../../../event-libs/v1/c2/utils/summit-blocks.js';

describe('Summit C2 block routing', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="base-card photo-tile badge-light"><div>Agenda</div></div>
      <div class="base-card featured featured-stacked"><div>Featured</div></div>
      <div class="base-card media-portrait"><div>Speaker</div></div>
      <div class="base-card media-natural"><div>Banner</div></div>
      <div class="base-card featured"><div>Regular card</div></div>
      <div class="base-card media-natural" data-block-status="loaded">Already loaded</div>
      <div class="section-metadata"><div><div>Style</div><div>row-gap-xl, nav-offset</div></div></div>`;
  });

  afterEach(() => document.documentElement.classList.remove('summit-migration'));

  it('sends only opted-in cards through the Event-libs loader before Milo scans', () => {
    routeSummitBlocks(document, '/summit/agenda');
    routeSummitBlocks(document, '/summit/agenda');

    const classes = [...document.body.children].map((block) => block.className);
    expect(classes).to.deep.equal([
      'photo-tile badge-light',
      'photo-tile featured featured-stacked',
      'photo-tile media-portrait',
      'photo-tile media-natural',
      'base-card featured',
      'base-card media-natural',
      'section-metadata',
    ]);
    expect(document.querySelector('.photo-tile > div').textContent).to.equal('Agenda');
    expect(document.documentElement.classList.contains('summit-migration')).to.be.true;
    expect(document.querySelector('.section-metadata div div + div').textContent).to.equal('row-gap-xl, nav-offset');
  });

  it('routes imported fragment content for the Summit draft but not other sites', () => {
    const fragment = document.createDocumentFragment();
    fragment.append(document.body.firstElementChild);
    routeSummitBlocks(fragment, '/summit-about');
    expect(fragment.firstElementChild.className).to.equal('base-card photo-tile badge-light');
    routeSummitBlocks(fragment, '/drafts/summit');
    expect(fragment.firstElementChild.className).to.equal('photo-tile badge-light');
  });

  it('marks Summit cards with multiple links without changing the Base Card loader', () => {
    document.body.innerHTML = `
      <div class="base-card featured">
        <p>See <a href="/summit/pricing">pricing</a>.</p>
        <p><a href="/summit/pass">View pass</a></p>
      </div>
      <div class="base-card"><p><a href="/summit/pass">View pass</a> <a>Unlinked text</a></p></div>`;
    const [linkedCard, singleLinkCard] = document.body.children;

    routeSummitBlocks(document, '/summit-about');
    expect(linkedCard.className).to.equal('base-card featured');

    routeSummitBlocks(document, '/summit/');
    routeSummitBlocks(document, '/summit/');
    expect(linkedCard.className).to.equal('base-card featured card-inline-links');
    expect(singleLinkCard.className).to.equal('base-card');
  });
});
