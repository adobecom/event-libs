import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';

describe('C2 Summit photo-tile badge colours', () => {
  let stylesheet;
  before(async () => {
    stylesheet = document.createElement('style');
    stylesheet.textContent = await readFile({ path: '../../../../event-libs/v1/c2/styles/c2-global.css' });
    document.head.append(stylesheet);
  });
  after(() => stylesheet.remove());

  it('blue badge by default, white with badge-light', () => {
    document.body.innerHTML = `<main><div class="section"><div class="base-card photo-tile"><div class="foreground"><p class="eyebrow">Day 1</p></div></div>
      <div class="base-card photo-tile badge-light"><div class="foreground"><p class="eyebrow">Day 2</p></div></div></div></main>`;
    const [blue, light] = document.querySelectorAll('.eyebrow');
    expect(getComputedStyle(blue).backgroundColor).to.equal('rgba(20, 115, 230, 0.5)');
    expect(getComputedStyle(light).color).to.equal('rgb(0, 0, 0)');
    document.body.innerHTML = '';
  });
});
