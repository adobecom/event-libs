import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import init from '../../../../../event-libs/v1/c2/blocks/summit-faq/summit-faq.js';

const body = await readFile({ path: './mocks/faq.html' });

describe('C2 summit-faq', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = body;
    document.querySelectorAll('.summit-faq').forEach((el) => init(el));
  });

  it('keeps the group title', () => {
    expect(document.querySelector('#general .summit-faq-title').textContent).to.equal('General questions');
  });

  it('builds closed category rows with their questions and answers', () => {
    const rows = document.querySelectorAll('#general .summit-faq-rows > li > details');
    expect(rows).to.have.lengthOf(2);
    rows.forEach((d) => expect(d.open).to.equal(false));
    expect(rows[0].querySelector('summary .summit-faq-category').textContent).to.equal('Adobe Summit overview');
    const items = rows[0].querySelectorAll('.summit-faq-item');
    expect(items).to.have.lengthOf(2);
    expect(items[1].querySelector('.summit-faq-question').textContent).to.equal('Is space limited?');
    expect(items[1].querySelectorAll('.summit-faq-answer > p, .summit-faq-answer > ul')).to.have.lengthOf(2);
  });

  it('shows a single-cell row as an open card', () => {
    const top = document.querySelector('#top');
    expect(top.querySelector('details')).to.equal(null);
    const items = top.querySelectorAll('.summit-faq-card .summit-faq-item');
    expect(items).to.have.lengthOf(2);
    expect(items[1].querySelector('.summit-faq-answer a').getAttribute('href')).to.equal('/sponsor');
  });
});
