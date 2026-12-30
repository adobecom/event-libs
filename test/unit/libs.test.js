import { expect } from '@esm-bundle/chai';
import { readFile } from '@web/test-runner-commands';

const STATIC_IMPORT = /^(?:import|export)\s(?:[^'";]*\sfrom\s*)?['"](\.[^'"]+)['"]/gm;

async function readImports(file) {
  const source = await readFile({ path: `../../event-libs/v1/${file}` });
  return [...source.matchAll(STATIC_IMPORT)]
    .map(([, path]) => new URL(path, `https://root/${file}`).pathname.slice(1));
}

describe('libs.js startup files', () => {
  let listed;
  let loaded;

  before(async () => {
    listed = await readImports('libs.js');
    loaded = new Set(listed);
    // Files added to the Set while looping are visited too, so this follows every level.
    for (const file of loaded) {
      (await readImports(file)).forEach((path) => loaded.add(path));
    }
  });

  it('lists every file that loads at startup, so the browser requests them all at once', () => {
    const missing = [...loaded].filter((file) => !listed.includes(file));
    expect(missing, 'add these to the list in libs.js, or load them on demand').to.deep.equal([]);
  });

  it('loads no session code at startup', () => {
    const sessionCode = [...loaded].filter((file) => /session-store|services\/sessions\//.test(file));
    expect(sessionCode).to.deep.equal([]);
  });
});
