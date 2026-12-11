import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import init from '../../../../../event-libs/v1/c2/blocks/faq-panel/faq-panel.js';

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
});
