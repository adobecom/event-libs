import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';

const STATIC_IMPORT = /^(?:import|export)\s(?:[^'";]*\sfrom\s*)?'(\.[^']+)'/gm;

async function readImports(file) {
  const source = await readFile({ path: `../../event-libs/v1/${file}` });
  return [...source.matchAll(STATIC_IMPORT)]
    .map(([, path]) => new URL(path, `https://root/${file}`).pathname.slice(1));
}

async function readImportGraph(entry) {
  const listed = await readImports(entry);
  const loaded = new Set([entry, ...listed]);
  // Files added to the Set while looping are visited too, so this follows every level.
  for (const file of loaded) {
    (await readImports(file)).forEach((path) => loaded.add(path));
  }
  return { listed: [entry, ...listed], loaded: [...loaded] };
}

describe('files that load with libs.js and session-store.js', () => {
  let startup;
  let session;

  before(async () => {
    startup = await readImportGraph('libs.js');
    session = await readImportGraph('utils/session-store.js');
  });

  it('libs.js lists every file it leads to, so the browser requests them all at once', () => {
    const missing = startup.loaded.filter((file) => !startup.listed.includes(file));
    expect(missing, 'add these to the list in libs.js, or load them on demand').to.deep.equal([]);
  });

  it('libs.js loads no session code', () => {
    const sessionCode = startup.loaded.filter((file) => /session-store|services\/sessions\//.test(file));
    expect(sessionCode).to.deep.equal([]);
  });

  it('session-store.js lists every file it adds, so the browser requests them all at once', () => {
    const missing = session.loaded
      .filter((file) => !session.listed.includes(file) && !startup.loaded.includes(file));
    expect(missing, 'add these to the list in session-store.js').to.deep.equal([]);
  });
});
