import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';

describe('C2 shared tokens (event-libs/v1/c2/styles/tokens.css)', () => {
  let milo;
  let style;

  before(async () => {
    milo = document.createElement('style');
    milo.textContent = `:root {
      --s2a-layout-lg: 128px;
      --s2a-border-radius-sm: 12px;
      --s2a-border-radius-lg: 22px;
    }`;
    style = document.createElement('style');
    style.textContent = await readFile({ path: '../../../../event-libs/v1/c2/styles/tokens.css' });
    document.head.append(milo, style);
  });

  after(() => {
    style.remove();
    milo.remove();
  });

  afterEach(() => document.documentElement.classList.remove('summit-migration'));

  [false, true].forEach((summit) => {
    it(`keeps Event spacing and radii after Milo loads on ${summit ? 'Summit' : 'existing C2 pages'}`, () => {
      document.documentElement.classList.toggle('summit-migration', summit);
      const root = getComputedStyle(document.documentElement);
      expect(root.getPropertyValue('--s2a-layout-lg').trim()).to.equal('124px');
      expect(root.getPropertyValue('--s2a-border-radius-sm').trim()).to.equal('8px');
      expect(root.getPropertyValue('--s2a-border-radius-lg').trim()).to.equal('32px');
    });
  });
});
