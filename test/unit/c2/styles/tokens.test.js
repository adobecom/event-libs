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

  it('starts the HD tier at 1440px, like Milo C2 (not 1441px)', () => {
    const media = [...style.sheet.cssRules].filter((r) => r instanceof CSSMediaRule).map((r) => r.conditionText);
    expect(media.some((m) => m.includes('1440px'))).to.equal(true);
    expect(media.some((m) => m.includes('1441px'))).to.equal(false);
  });

  it('yields to Milo C2 tokens: a :root value loaded before this file still wins', () => {
    const milo = document.createElement('style');
    milo.textContent = ':root { --s2a-layout-lg: 1px; }';
    document.head.prepend(milo);
    const probe = document.createElement('div');
    probe.style.paddingTop = 'var(--s2a-layout-lg)';
    document.body.append(probe);
    expect(getComputedStyle(probe).paddingTop).to.equal('1px');
    probe.remove();
    milo.remove();
  });
});
