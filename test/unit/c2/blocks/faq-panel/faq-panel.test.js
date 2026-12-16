import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import init, { slugify, layoutTop } from '../../../../../event-libs/v1/c2/blocks/faq-panel/faq-panel.js';

const body = await readFile({ path: './mocks/faq.html' });

describe('C2 faq-panel', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = body;
    document.querySelectorAll('.faq-panel').forEach((el) => init(el));
  });

  it('gives each visible row and card the Milo scroll entry (rise and fade in)', () => {
    const rows = [...document.querySelectorAll('.faq-panel-row, .faq-panel > .faq-panel-card')];
    expect(rows.length).to.be.above(0);
    rows.forEach((row) => {
      expect(row.classList.contains('parallax-move-up')).to.be.true;
      expect(row.classList.contains('parallax-opacity')).to.be.true;
    });
    // questions inside a closed category are not animated on their own
    expect(document.querySelectorAll('.faq-panel-body .parallax-move-up')).to.have.lengthOf(0);
  });

  it('keeps the group title', () => {
    expect(document.querySelector('#general .faq-panel-title').textContent).to.equal('General questions');
  });

  it('builds closed category rows with their questions and answers', () => {
    const rows = document.querySelectorAll('#general .faq-panel-rows > li > details');
    expect(rows).to.have.lengthOf(2);
    rows.forEach((d) => expect(d.open).to.equal(false));
    expect(rows[0].querySelector('summary .faq-panel-category').textContent).to.equal('Adobe Summit overview');
    const items = rows[0].querySelectorAll('.faq-panel-item');
    expect(items).to.have.lengthOf(2);
    expect(items[1].querySelector('.faq-panel-question').textContent).to.equal('Is space limited?');
    expect(items[1].querySelectorAll('.faq-panel-answer > p, .faq-panel-answer > ul')).to.have.lengthOf(2);
  });

  it('shows a single-cell row as an open card', () => {
    const top = document.querySelector('#top');
    expect(top.querySelector('details')).to.equal(null);
    const items = top.querySelectorAll('.faq-panel-card .faq-panel-item');
    expect(items).to.have.lengthOf(2);
    expect(items[1].querySelector('.faq-panel-answer a').getAttribute('href')).to.equal('/sponsor');
  });

  it('keeps the text before the first question as the category intro', () => {
    const first = document.querySelector('#exams .faq-panel-body');
    const intro = first.querySelector(':scope > .faq-panel-intro');
    expect(intro).to.not.equal(null);
    expect(intro.querySelectorAll('p')).to.have.lengthOf(2);
    expect(intro.querySelector('a').textContent).to.equal('view all the exams');
    expect(first.firstElementChild).to.equal(intro);
  });

  it('nested: each question is a closed row inside its open category', () => {
    const rows = document.querySelectorAll('#exams .faq-panel-rows > li > details.faq-panel-details');
    expect(rows).to.have.lengthOf(2);
    const subs = rows[0].querySelectorAll('.faq-panel-body > details.faq-panel-sub');
    expect(subs).to.have.lengthOf(2);
    subs.forEach((d) => expect(d.open).to.equal(false));
    expect(subs[0].querySelector('summary .faq-panel-question').textContent).to.equal('Adobe Workfront Core Developer Professional');
    expect(subs[0].querySelectorAll('.faq-panel-answer > p')).to.have.lengthOf(2);
    expect(subs[0].querySelector('.faq-panel-answer a').getAttribute('href')).to.equal('https://example.com/guide-1');
    expect(subs[1].querySelector('summary .faq-panel-icon')).to.not.equal(null);
  });

  it('without nested, questions stay open items', () => {
    expect(document.querySelectorAll('#general details.faq-panel-sub')).to.have.lengthOf(0);
  });

  it('heading-only rows start a group inside the panel', () => {
    const groups = document.querySelectorAll('#courses > .faq-panel-group');
    expect(groups).to.have.lengthOf(2);
    expect(groups[0].querySelector('.faq-panel-group-title').textContent).to.equal('Morning sessions');
    expect(groups[0].querySelectorAll('.faq-panel-rows > li')).to.have.lengthOf(2);
    expect(groups[1].querySelector('.faq-panel-group-title').textContent).to.equal('Afternoon sessions');
    expect(groups[1].querySelectorAll('.faq-panel-rows > li')).to.have.lengthOf(1);
    expect(document.querySelector('#courses .faq-panel-title')).to.equal(null);
  });

  it('courses: a course row keeps its whole text as content, closed by default', () => {
    const row = document.querySelector('#courses details.faq-panel-details');
    expect(row.open).to.equal(false);
    expect(row.querySelector('.faq-panel-category').textContent).to.equal('Accelerate Your Content Supply Chain');
    expect(row.querySelectorAll('.faq-panel-intro p')).to.have.lengthOf(3);
    expect(row.querySelector('.faq-panel-intro a').getAttribute('href')).to.equal('/pricing');
  });

  it('skips a blank row between categories and keeps both categories', () => {
    const el = document.querySelector('#blank-row');
    const rows = el.querySelectorAll('.faq-panel-rows > li > details');
    expect(rows).to.have.lengthOf(2);
    expect(rows[0].querySelector('.faq-panel-category').textContent).to.equal('First category');
    expect(rows[1].querySelector('.faq-panel-category').textContent).to.equal('Second category');
    expect(rows[1].querySelector('.faq-panel-question').textContent).to.equal('Question two?');
  });

  describe('deep links', () => {
    const panel = (cls = '', h3 = '<h3 id="authored-id">Adobe Summit overview</h3>') => `
      <div class="faq-panel ${cls}">
        <div><div>${h3}</div><div><h4>What is Adobe Summit?</h4><p>The premier conference.</p></div></div>
        <div><div><h3>Know what’s working: dive in</h3></div><div><h4>When?</h4><p>March.</p></div></div>
      </div>`;
    const setup = (html) => {
      document.body.innerHTML = html;
      const el = document.querySelector('.faq-panel');
      return init(el).then(() => el);
    };

    afterEach(() => {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    });

    it('slugifies text: lowercase, non-alphanumeric runs become one dash, trimmed', () => {
      expect(slugify(' Know what’s working — dive in! ')).to.equal('know-what-s-working-dive-in');
    });

    it('keeps authored heading ids and gives the other categories and questions slug ids', async () => {
      const el = await setup(panel());
      const cats = el.querySelectorAll('.faq-panel-category');
      expect(cats[0].id).to.equal('authored-id');
      expect(cats[1].id).to.equal('know-what-s-working-dive-in');
      expect(el.querySelector('.faq-panel-question').id).to.equal('what-is-adobe-summit');
    });

    it('ids-<prefix> puts the prefix in front of every row id', async () => {
      const el = await setup(panel('ids-full-day'));
      const cats = el.querySelectorAll('.faq-panel-category');
      expect(cats[0].id).to.equal('full-day-adobe-summit-overview');
      expect(cats[1].id).to.equal('full-day-know-what-s-working-dive-in');
    });

    it('opens the row named in the address on load, including its category for a question', async () => {
      window.history.replaceState(null, '', '#when');
      const el = await setup(panel());
      const rows = el.querySelectorAll('details');
      expect(rows[0].open).to.be.false;
      expect(rows[1].open).to.be.true;
    });

    it('opens the row when the address hash changes', async () => {
      const el = await setup(panel());
      window.history.replaceState(null, '', '#authored-id');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      expect(el.querySelector('details').open).to.be.true;
    });

    it('puts the id of an opened category in the address', async () => {
      const el = await setup(panel());
      const details = el.querySelectorAll('details')[1];
      details.open = true;
      await new Promise((resolve) => { details.addEventListener('toggle', resolve, { once: true }); });
      await new Promise((resolve) => { setTimeout(resolve, 0); });
      expect(window.location.hash).to.equal('#know-what-s-working-dive-in');
    });

    it('measures a row from the layout, ignoring the rise-in transform', () => {
      const box = document.createElement('div');
      box.style.cssText = 'position: absolute; top: 300px; transform: translateY(100px);';
      const row = document.createElement('h3');
      row.style.marginTop = '20px';
      box.append(row);
      document.body.append(box);
      expect(layoutTop(row)).to.equal(320);
      expect(Math.round(row.getBoundingClientRect().top + window.scrollY)).to.equal(420);
      box.remove();
    });
  });
});
