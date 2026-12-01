import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import init, { splitCells } from '../../../../../event-libs/v1/c2/blocks/summit-split-hero/summit-split-hero.js';

const body = await readFile({ path: './mocks/hero.html' });

describe('C2 summit-split-hero', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = body;
  });

  it('finds the media and text cells in either order', () => {
    const { media, text } = splitCells(document.querySelector('.summit-split-hero'));
    expect(media.querySelector('a[href*=".mp4"]')).to.exist;
    expect(text.querySelector('h1').textContent).to.equal('Global leaders share insights.');
  });

  it('keeps the media and text as the two panels, media first', async () => {
    const el = document.querySelector('.summit-split-hero');
    await init(el);
    const kids = [...el.children];
    expect(kids).to.have.lengthOf(2);
    expect(kids[0].classList.contains('summit-split-hero-media')).to.equal(true);
    expect(kids[1].classList.contains('summit-split-hero-text')).to.equal(true);
    expect(el.classList.contains('media-end')).to.equal(true);
  });
});
