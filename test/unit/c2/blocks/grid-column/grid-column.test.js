import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';
import sinon from 'sinon';
import init from '../../../../../event-libs/v1/c2/blocks/grid-column/grid-column.js';

const defaultBody = await readFile({ path: './mocks/default.html' });
const emptyBody = await readFile({ path: './mocks/empty.html' });
const plainLinkBody = await readFile({ path: './mocks/plain-link.html' });

const SCOPE = 'grid-column-c2';

describe('C2 Grid Column Block', () => {
  let fetchStub;
  let lanaStub;

  const fragmentFetches = () => fetchStub.getCalls()
    .filter(({ args }) => String(args[0]?.url ?? args[0]).includes('.plain.html'));
  const blockLogs = () => lanaStub.getCalls().filter(({ args }) => args[1]?.tags === SCOPE);

  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    fetchStub = sinon.stub(window, 'fetch').resolves(new Response('', { status: 404 }));
    lanaStub = sinon.stub(window.lana, 'log');
  });

  afterEach(() => {
    sinon.restore();
  });

  it('does nothing when there is no link', async () => {
    document.body.innerHTML = emptyBody;
    await init(document.querySelector('.grid-column'));
    expect(fragmentFetches()).to.have.length(0);
    expect(blockLogs()).to.have.length(0);
  });

  it('leaves a plain link rendered as authored and warns about it', async () => {
    document.body.innerHTML = plainLinkBody;
    const el = document.querySelector('.grid-column');
    await init(el);

    const link = el.querySelector('a');
    expect(link).to.exist;
    expect(link.href).to.equal('https://www.adobe.com/creativecloud.html');
    expect(link.textContent).to.equal('Creative Cloud');
    expect(fragmentFetches()).to.have.length(0);

    const logs = blockLogs();
    expect(logs).to.have.length(1);
    expect(logs[0].args[1].severity).to.equal('warning');
    expect(logs[0].args[0]).to.include('https://www.adobe.com/creativecloud.html');
  });

  it('ignores links inside a fragment that Milo already loaded', async () => {
    document.body.innerHTML = plainLinkBody;
    const el = document.querySelector('.grid-column');
    const fragment = document.createElement('div');
    fragment.className = 'fragment';
    fragment.append(el.querySelector('a'));
    el.querySelector('div > div').append(fragment);
    await init(el);

    expect(el.querySelector('.fragment a')).to.exist;
    expect(fragmentFetches()).to.have.length(0);
    expect(blockLogs()).to.have.length(0);
  });

  it('tries again when Milo could not load the fragment and left its link', async () => {
    document.body.innerHTML = defaultBody;
    const el = document.querySelector('.grid-column');
    el.querySelector('a').className = 'fragment link-block';
    await init(el);

    expect(fragmentFetches()).to.have.length(1);
  });

  it('does not load a link whose /fragments/ segment is only in the query or hash', async () => {
    document.body.innerHTML = plainLinkBody;
    const el = document.querySelector('.grid-column');
    el.querySelector('a').href = 'https://www.adobe.com/max.html?path=/fragments/x#/fragments/y';
    await init(el);

    expect(el.querySelector('a')).to.exist;
    expect(fragmentFetches()).to.have.length(0);
  });

  it('loads a /fragments/ link as a fragment without logging', async () => {
    document.body.innerHTML = defaultBody;
    await init(document.querySelector('.grid-column'));

    const fetches = fragmentFetches();
    expect(fetches).to.have.length(1);
    expect(String(fetches[0].args[0]?.url ?? fetches[0].args[0])).to.include('/fragments/example-column.plain.html');
    expect(blockLogs()).to.have.length(0);
  });
});
