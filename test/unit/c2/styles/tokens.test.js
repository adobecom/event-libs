import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';

describe('C2 shared tokens (event-libs/v1/c2/styles/tokens.css)', () => {
  let style;

  before(async () => {
    style = document.createElement('style');
    style.textContent = await readFile({ path: '../../../../event-libs/v1/c2/styles/tokens.css' });
    document.head.append(style);
  });

  after(() => style.remove());

  it('keeps the large layout space at 128px, as in Milo s2a tokens', () => {
    const probe = document.createElement('div');
    probe.style.paddingTop = 'var(--s2a-layout-lg)';
    document.body.append(probe);
    expect(getComputedStyle(probe).paddingTop).to.equal('128px');
    probe.remove();
  });
});
