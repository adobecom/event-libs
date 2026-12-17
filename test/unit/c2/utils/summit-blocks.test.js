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
      <div class="base-card"><div><div><p>Text <a href="/pricing">pricing</a></p><p><a href="/agenda">Agenda</a></p></div></div></div>
      <div class="base-card media-natural" data-block-status="loaded">Already loaded</div>
      <div class="tabs center fit"><div>Agenda tabs</div></div>
      <div class="logo-ticker pictures dark"><div>Sponsors</div></div>
      <div class="tabs center"><div>Regular tabs</div></div>
      <div class="logo-ticker"><div>Regular ticker</div></div>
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
      'base-card card-inline-links',
      'base-card media-natural',
      'fit-tab center',
      'picture-ticker dark',
      'tabs center',
      'logo-ticker',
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
});
