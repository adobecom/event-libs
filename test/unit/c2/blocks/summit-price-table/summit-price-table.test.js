import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import init from '../../../../../event-libs/v1/c2/blocks/summit-price-table/summit-price-table.js';

const body = await readFile({ path: './mocks/table.html' });

describe('C2 summit-price-table', () => {
  let el;

  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = body;
    el = document.querySelector('.summit-price-table');
    init(el);
  });

  it('keeps the title heading and note', () => {
    const title = el.querySelector('.summit-price-table-title');
    expect(title.querySelector('h2.summit-price-table-heading').textContent).to.equal('Full conference passes');
    expect(title.querySelector('p').textContent).to.equal('All prices are in US dollars, per pass.');
  });

  it('builds one list row per pass with name and note', () => {
    const rows = el.querySelectorAll('ul.summit-price-table-rows > li.summit-price-table-row');
    expect(rows).to.have.lengthOf(3);
    expect(rows[0].querySelector('.summit-price-table-name').textContent).to.equal('Full conference passes');
    expect(rows[0].querySelector('.summit-price-table-note').textContent).to.equal('Tuesday, March 23–Thursday, March 25');
  });

  it('builds price items with amount and label, skipping empty cells', () => {
    const [full, group, gov] = el.querySelectorAll('.summit-price-table-row');
    expect(full.querySelector('.summit-price-table-prices').classList.contains('prices-4')).to.equal(true);
    expect(group.querySelector('.summit-price-table-prices').classList.contains('prices-3')).to.equal(true);
    const first = full.querySelector('.summit-price-table-price');
    expect(first.querySelector('.summit-price-table-amount').textContent).to.equal('$1,895');
    expect(first.querySelector('.summit-price-table-label strong').textContent).to.equal('Early Bird');
    expect(gov.classList.contains('single')).to.equal(true);
    expect(gov.querySelectorAll('.summit-price-table-price')).to.have.lengthOf(1);
    expect(gov.querySelector('.summit-price-table-label')).to.equal(null);
  });
});
