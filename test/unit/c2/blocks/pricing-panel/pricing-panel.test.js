import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import init from '../../../../../event-libs/v1/c2/blocks/pricing-panel/pricing-panel.js';

const body = await readFile({ path: './mocks/table.html' });

describe('C2 pricing-panel', () => {
  let el;

  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = body;
    el = document.querySelector('.pricing-panel');
    init(el);
  });

  it('keeps the title heading and note', () => {
    const title = el.querySelector('.pricing-panel-title');
    expect(title.querySelector('h2.pricing-panel-heading').textContent).to.equal('Full conference passes');
    expect(title.querySelector('p').textContent).to.equal('All prices are in US dollars, per pass.');
  });

  it('builds one list row per pass with name and note', () => {
    const rows = el.querySelectorAll('ul.pricing-panel-rows > li.pricing-panel-row');
    expect(rows).to.have.lengthOf(3);
    expect(rows[0].querySelector('.pricing-panel-name').textContent).to.equal('Full conference passes');
    expect(rows[0].querySelector('.pricing-panel-note').textContent).to.equal('Tuesday, March 23–Thursday, March 25');
  });

  it('builds price items with amount and label, skipping empty cells', () => {
    const [full, group, gov] = el.querySelectorAll('.pricing-panel-row');
    expect(full.querySelector('.pricing-panel-prices').classList.contains('prices-4')).to.equal(true);
    expect(group.querySelector('.pricing-panel-prices').classList.contains('prices-3')).to.equal(true);
    const first = full.querySelector('.pricing-panel-price');
    expect(first.querySelector('.pricing-panel-amount').textContent).to.equal('$1,895');
    expect(first.querySelector('.pricing-panel-label strong').textContent).to.equal('Early Bird');
    expect(gov.classList.contains('single')).to.equal(true);
    expect(gov.querySelectorAll('.pricing-panel-price')).to.have.lengthOf(1);
    expect(gov.querySelector('.pricing-panel-label')).to.equal(null);
  });
});
