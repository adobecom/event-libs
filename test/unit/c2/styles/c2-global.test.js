import { expect } from '@esm-bundle/chai';

describe('C2 Summit photo-tile badge colours', () => {
  let stylesheet;
  before(async () => {
    stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = '/event-libs/v1/c2/blocks/photo-tile/photo-tile.css';
    await new Promise((resolve, reject) => {
      stylesheet.onload = resolve;
      stylesheet.onerror = reject;
      document.head.append(stylesheet);
    });
  });
  after(() => stylesheet.remove());

  it('blue badge by default, white with badge-light', () => {
    document.body.innerHTML = `<main><div class="section"><div class="photo-tile base-card is-overlay"><div class="foreground"><p class="eyebrow">Day 1</p></div></div>
      <div class="photo-tile base-card is-overlay badge-light"><div class="foreground"><p class="eyebrow">Day 2</p></div></div></div></main>`;
    const [blue, light] = document.querySelectorAll('.eyebrow');
    expect(getComputedStyle(blue).backgroundColor).to.equal('rgba(20, 115, 230, 0.5)');
    expect(getComputedStyle(light).color).to.equal('rgb(0, 0, 0)');
    document.body.innerHTML = '';
  });
});
