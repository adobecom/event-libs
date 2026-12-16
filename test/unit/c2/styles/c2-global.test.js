import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';

describe('C2 section style speaker-bio', () => {
  let stylesheet;
  let section;
  let modal;

  before(async () => {
    stylesheet = document.createElement('style');
    stylesheet.textContent = `
      .rich-content .content { display: flex; flex-direction: column; gap: 8px; }
      .section p, .section h2, .section h3, .section ul { margin: 0; }
      ${await readFile({ path: '../../../../event-libs/v1/c2/styles/c2-global.css' })}`;
    document.head.append(stylesheet);
  });

  after(() => stylesheet.remove());

  beforeEach(() => {
    // Milo's modal (libs/blocks/modal/modal.js) is appended to body, outside main
    modal = document.createElement('div');
    modal.className = 'dialog-modal';
    section = document.createElement('div');
    section.className = 'section speaker-bio';
    modal.append(section);
    section.innerHTML = `
      <div class="content"><p class="photo"><picture>
        <img alt="" style="display:block;width:100px;height:100px">
      </picture></p></div>
      <div class="rich-content heading-3"><div class="foreground"><div class="content">
        <h2>Name</h2><p class="role">Title, Company</p><p class="bio1">Bio one</p><p class="bio2">Bio two</p>
      </div></div></div>
      <div class="rich-content heading-5"><div class="foreground"><div class="content">
        <h3>Sessions</h3><ul><li>Session</li></ul>
      </div></div></div>`;
    document.body.append(modal);
  });

  afterEach(() => modal.remove());

  const gap = (a, b) => Math.round(
    b.getBoundingClientRect().top - a.getBoundingClientRect().bottom,
  );

  it('spaces the photo, name, title, bio and sessions like the speaker-modal design', () => {
    const q = (s) => section.querySelector(s);
    expect(gap(q('.photo'), q('h2'))).to.equal(24);
    expect(gap(q('h2'), q('.role'))).to.equal(8);
    expect(gap(q('.role'), q('.bio1'))).to.equal(16);
    expect(gap(q('.bio1'), q('.bio2'))).to.equal(16);
    expect(gap(q('.bio2'), q('h3'))).to.equal(32);
    expect(gap(q('h3'), q('ul'))).to.equal(16);
  });

  it('leaves sections without the style unchanged', () => {
    section.className = 'section';
    const q = (s) => section.querySelector(s);
    expect(gap(q('.photo'), q('h2'))).to.equal(0);
    expect(gap(q('.bio1'), q('.bio2'))).to.equal(8);
  });
});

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
