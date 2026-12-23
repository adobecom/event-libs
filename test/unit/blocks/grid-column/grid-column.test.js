import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import sinon from 'sinon';
import init from '../../../../event-libs/v1/blocks/grid-column/grid-column.js';

const defaultBody = await readFile({ path: './mocks/default.html' });
const emptyBody = await readFile({ path: './mocks/empty.html' });
const plainLinkBody = await readFile({ path: './mocks/plain-link.html' });

describe('Grid Column Block', () => {
  let lanaStub;

  const blockLogs = () => lanaStub.getCalls().filter(({ args }) => args[1]?.tags === 'grid-column');

  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    sinon.stub(window, 'fetch').resolves(new Response('', { status: 404 }));
    lanaStub = sinon.stub(window.lana, 'log');
  });

  afterEach(() => {
    sinon.restore();
  });

  it('does nothing when there is no link', async () => {
    document.body.innerHTML = emptyBody;
    const el = document.querySelector('.grid-column');
    await init(el);
  });

  it('delegates to the authored link without throwing', async () => {
    document.body.innerHTML = defaultBody;
    const el = document.querySelector('.grid-column');
    await init(el);
    expect(blockLogs()).to.have.length(0);
  });

  it('ignores links inside a fragment that Milo already loaded', async () => {
    document.body.innerHTML = plainLinkBody;
    const el = document.querySelector('.grid-column');
    const fragment = document.createElement('div');
    fragment.className = 'fragment';
    fragment.append(el.querySelector('a'));
    el.querySelector('div > div').append(fragment);
    await init(el);

    expect(window.fetch.called).to.be.false;
    expect(blockLogs()).to.have.length(0);
  });

  it('warns about a plain (non-/fragments/) link', async () => {
    document.body.innerHTML = plainLinkBody;
    await init(document.querySelector('.grid-column'));

    const logs = blockLogs();
    expect(logs).to.have.length(1);
    expect(logs[0].args[1].severity).to.equal('warning');
    expect(logs[0].args[0]).to.include('https://www.adobe.com/creativecloud.html');
  });
});
