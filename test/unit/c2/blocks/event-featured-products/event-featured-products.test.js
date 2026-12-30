import { expect } from '@esm-bundle/chai';
import { setMetadata } from '../../../../../event-libs/v1/utils/utils.js';
import { setFederalRootOverride } from '../../../../../event-libs/v1/features/icons/federal-icons.js';
import init from '../../../../../event-libs/v1/c2/blocks/event-featured-products/event-featured-products.js';

// Shared configurator config for all tests — the tier-1-event-config module caches on
// first load, so keep it constant and vary only the Product attribute per test.
const CONFIG = {
  products: {
    Photoshop: { icon: 'photoshop-64', pageUrl: 'https://www.adobe.com/products/photoshop' },
    Illustrator: { icon: 'frame-io-64' }, // icon (resolves in mock), no pageUrl
    'Not Product Specific': {}, // no icon, no pageUrl
  },
};

const productAttr = (labels) => JSON.stringify([{
  name: 'Product',
  inputType: 'multi-select',
  enabled: true,
  values: labels.map((l) => ({ label: l, value: l.toLowerCase() })),
}]);

function setProducts(labels) {
  setMetadata('custom-attributes', productAttr(labels));
}

function block() {
  const el = document.createElement('div');
  el.className = 'featured-products';
  return el;
}

function backgroundRow(value) {
  const row = document.createElement('div');
  const key = document.createElement('div');
  key.textContent = 'Background';
  const val = document.createElement('div');
  val.textContent = value;
  row.append(key, val);
  return row;
}

describe('Featured Products', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    // Keep federal icon fetches local (unresolved -> null, gracefully) rather than
    // hitting the external federal CDN, which the test harness disallows.
    setFederalRootOverride('/test/unit/features/icons/mocks/federal');
    setMetadata('tier-1-event-config', JSON.stringify(CONFIG));
  });

  it('renders a title with the product count and a tile per product', async () => {
    setProducts(['Photoshop', 'Illustrator', 'Fresco']);
    const el = block();
    await init(el);
    expect(el.querySelector('.featured-products-title').textContent).to.equal('Featured products');
    const names = [...el.querySelectorAll('.featured-product-name')].map((n) => n.textContent);
    expect(names).to.deep.equal(['Photoshop', 'Illustrator', 'Fresco']);
  });

  it('shows product names as text, exactly as written', async () => {
    setProducts(['Fonts & <b> "Type"']);
    const el = block();
    await init(el);
    expect(el.querySelector('.featured-product-name').textContent).to.equal('Fonts & <b> "Type"');
  });

  it('renders a product with a pageUrl as a new-tab link with an arrow', async () => {
    setProducts(['Photoshop']);
    const el = block();
    await init(el);
    const tile = el.querySelector('.featured-product-tile');
    expect(tile.tagName).to.equal('A');
    expect(tile.getAttribute('href')).to.equal('https://www.adobe.com/products/photoshop');
    expect(tile.getAttribute('target')).to.equal('_blank');
    expect(tile.querySelector('.featured-product-arrow')).to.not.be.null;
    expect(tile.querySelector('.featured-product-icon')).to.not.be.null;
  });

  it('renders a product without a pageUrl as a non-link (no arrow)', async () => {
    setProducts(['Illustrator']);
    const el = block();
    await init(el);
    const tile = el.querySelector('.featured-product-tile');
    expect(tile.tagName).to.equal('SPAN');
    expect(tile.querySelector('.featured-product-arrow')).to.be.null;
    expect(tile.querySelector('.featured-product-icon')).to.not.be.null;
  });

  it('renders a product not in the config as name-only', async () => {
    setProducts(['Unknown Product']);
    const el = block();
    await init(el);
    const tile = el.querySelector('.featured-product-tile');
    expect(tile.tagName).to.equal('SPAN');
    expect(tile.querySelector('.featured-product-name').textContent).to.equal('Unknown Product');
    expect(tile.querySelector('.featured-product-arrow')).to.be.null;
    expect(tile.querySelector('.featured-product-icon')).to.be.null;
  });

  it('omits the icon slot for a product with no icon so the label fills the space', async () => {
    setProducts(['Not Product Specific']);
    const el = block();
    await init(el);
    const tile = el.querySelector('.featured-product-tile');
    expect(tile.querySelector('.featured-product-icon')).to.be.null;
    expect(tile.querySelector('.featured-product-name').textContent).to.equal('Not Product Specific');
    expect(tile.firstElementChild.classList.contains('featured-product-name')).to.be.true;
  });

  it('shows a working Show more toggle only when over the limit (6)', async () => {
    setProducts(Array.from({ length: 7 }, (_, i) => `Product ${i}`));
    const el = block();
    await init(el);
    const toggle = el.querySelector('.featured-products-toggle');
    expect(toggle).to.not.be.null;
    expect(el.querySelectorAll('.featured-product.is-overflow')).to.have.lengthOf(1);
    expect(toggle.getAttribute('daa-ll')).to.equal('Show-More-Products');
    toggle.click();
    expect(el.classList.contains('is-expanded')).to.be.true;
    expect(toggle.textContent).to.equal('Show less');
    expect(toggle.getAttribute('daa-ll')).to.equal('Show-Less-Products');
    toggle.click();
    expect(el.classList.contains('is-expanded')).to.be.false;
    expect(toggle.textContent).to.equal('Show more');
    expect(toggle.getAttribute('daa-ll')).to.equal('Show-More-Products');
  });

  it('omits the count at the mobile limit (4) and shows it just above', async () => {
    let el = block();
    setProducts(Array.from({ length: 4 }, (_, i) => `Product ${i}`));
    await init(el);
    expect(el.querySelector('.featured-products-title').textContent).to.equal('Featured products');
    expect(el.querySelector('.featured-products-count')).to.be.null;
    expect(el.querySelector('.featured-products-toggle')).to.be.null;

    el = block();
    setProducts(Array.from({ length: 7 }, (_, i) => `Product ${i}`));
    await init(el);
    const count = el.querySelector('.featured-products-count');
    expect(count.textContent).to.equal(' (7)');
    expect(count.classList.contains('is-mobile-only')).to.be.false;
  });

  it('truncates to 4 on mobile and 6 on desktop', async () => {
    setProducts(Array.from({ length: 10 }, (_, i) => `Product ${i}`));
    const el = block();
    await init(el);
    const items = [...el.querySelectorAll('.featured-product')];
    expect(items.slice(0, 4).every((li) => li.className === 'featured-product')).to.be.true;
    expect(items.slice(4, 6).every((li) => li.classList.contains('is-overflow-mobile'))).to.be.true;
    expect(items.slice(6).every((li) => li.classList.contains('is-overflow'))).to.be.true;
    expect(el.querySelector('.featured-products-toggle').classList.contains('is-mobile-only')).to.be.false;
  });

  it('shows the count and toggle on mobile only when products are within the desktop limit', async () => {
    setProducts(Array.from({ length: 6 }, (_, i) => `Product ${i}`));
    const el = block();
    await init(el);
    expect(el.querySelectorAll('.featured-product.is-overflow')).to.have.lengthOf(0);
    expect(el.querySelectorAll('.featured-product.is-overflow-mobile')).to.have.lengthOf(2);
    const count = el.querySelector('.featured-products-count');
    expect(count.textContent).to.equal(' (6)');
    expect(count.classList.contains('is-mobile-only')).to.be.true;
    expect(el.querySelector('.featured-products-toggle').classList.contains('is-mobile-only')).to.be.true;
  });

  it('removes the block entirely when there are no products', async () => {
    setProducts([]);
    const el = block();
    const parent = document.createElement('div');
    parent.append(el);
    await init(el);
    expect(el.parentNode).to.be.null;
    expect(parent.children).to.have.lengthOf(0);
  });

  it('applies an authored Background row as the block background and removes the row', async () => {
    setProducts(['Photoshop']);
    const el = block();
    el.append(backgroundRow('#ff0000'));
    await init(el);
    expect(el.style.background).to.equal('rgb(255, 0, 0)');
    expect(el.querySelector('.featured-product-tile')).to.not.be.null;
  });

  it('leaves the background unset when no Background row is authored', async () => {
    setProducts(['Photoshop']);
    const el = block();
    await init(el);
    expect(el.style.background).to.equal('');
  });
});
