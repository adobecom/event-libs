import { expect } from '@esm-bundle/chai';
import { setViewport } from '@web/test-runner-commands';

function loadStylesheet(href) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  return new Promise((resolve, reject) => {
    link.onload = () => resolve(link);
    link.onerror = reject;
    document.head.append(link);
  });
}

describe('C2 page styles', () => {
  const foundation = document.createElement('meta');
  let globalStyles;
  let eventStyles;

  before(async () => {
    foundation.name = 'foundation';
    foundation.content = 'c2';
    document.head.append(foundation);
    globalStyles = await loadStylesheet('/event-libs/v1/c2/styles/c2-global.css');
  });

  afterEach(() => {
    document.documentElement.classList.remove('summit-migration');
    eventStyles?.remove();
    document.body.replaceChildren();
  });

  after(async () => {
    foundation.remove();
    globalStyles.remove();
    await setViewport({ width: 800, height: 600 });
  });

  it('keeps rounded videos and the Event HD breakpoint on both sites', async () => {
    document.body.innerHTML = '<main><div class="section"><div class="milo-video"></div></div></main>';
    const video = getComputedStyle(document.querySelector('.milo-video'));
    await setViewport({ width: 1440, height: 900 });
    expect(video.borderRadius).to.equal('24px');
    expect(video.maxWidth).to.equal('1192px');
    document.documentElement.classList.add('summit-migration');
    expect(video.borderRadius).to.equal('24px');
    expect(video.maxWidth).to.equal('1192px');
    await setViewport({ width: 1441, height: 900 });
    expect(video.maxWidth).to.equal('1480px');
  });

  it('wraps headlines evenly and body copy without a lone last word, on any block', () => {
    document.body.innerHTML = `<main>
      <h2>Headline</h2>
      <p class="heading-3">Headline in a paragraph</p>
      <button class="new-card__title"><span class="new-card__title-text">Card title</span></button>
      <div class="rich-content heading-1"><h1>Headline</h1><p>Body copy</p><ul><li>Item</li></ul></div>
    </main>`;
    const wrapOf = (selector) => getComputedStyle(document.querySelector(selector)).textWrapStyle;
    ['h2', 'p.heading-3', '.new-card__title-text', 'h1'].forEach((selector) => expect(wrapOf(selector), selector).to.equal('balance'));
    ['.rich-content p', 'li'].forEach((selector) => expect(wrapOf(selector), selector).to.equal('pretty'));
  });

  it('keeps one-line titles on one line', () => {
    const style = document.createElement('style');
    style.textContent = '.one-line-title { width: 80px; font: 16px/20px sans-serif; white-space: nowrap; }';
    document.body.append(style);
    document.body.insertAdjacentHTML('beforeend', '<h2 class="one-line-title"><span class="one-line-title-text">A title much wider than its box</span></h2>');
    expect(document.querySelector('.one-line-title').getBoundingClientRect().height).to.equal(20);
  });

  it('preserves the MAX session offset and grid gap with both stylesheets', async () => {
    await setViewport({ width: 1024, height: 768 });
    eventStyles = await loadStylesheet('/event-libs/v1/libs-styles.css');
    document.body.innerHTML = `<main>
      <div class="section nav-offset session-video-container"><div class="session-video-player"></div></div>
      <div class="section grid base-card-section row-gap-xl"></div>
    </main>`;
    const section = document.querySelector('.session-video-container');
    expect(section.firstElementChild.getBoundingClientRect().top - section.getBoundingClientRect().top).to.equal(80);
    expect(getComputedStyle(document.querySelector('.grid')).rowGap).to.equal('32px');
  });

  it('keeps the Summit offset additive to authored spacing and spaces stacked cards', async () => {
    await setViewport({ width: 390, height: 800 });
    document.documentElement.classList.add('summit-migration');
    document.body.innerHTML = `<main>
      <div class="section nav-offset" style="padding-top: 40px"><div class="section-background"></div></div>
      <div class="section two-up grid-width-6 base-card-section row-gap-xl"></div>
    </main>`;
    const section = getComputedStyle(document.querySelector('.nav-offset'));
    expect(section.paddingTop).to.equal('40px');
    expect(section.borderTopWidth).to.equal('80px');
    const cards = getComputedStyle(document.querySelector('.base-card-section'));
    expect(cards.display).to.equal('grid');
    expect(cards.rowGap).to.equal('40px');
  });
});

describe('C2 Summit photo-tile badge colours', () => {
  let stylesheet;
  before(async () => {
    stylesheet = await loadStylesheet('/event-libs/v1/c2/blocks/photo-tile/photo-tile.css');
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
