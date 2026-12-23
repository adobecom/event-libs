import { getEventConfig, LIBS } from '../../utils/utils.js';
import { logError } from '../../utils/lana-log.js';

const pending = new Map();

async function loadBlock(path, miloLibs, name) {
  const [{ default: init }, { loadStyle }] = await Promise.all([
    import(`${path}.js`),
    import(`${miloLibs}/utils/utils.js`),
  ]);
  await new Promise((resolve, reject) => {
    loadStyle(`${path}.css`, (status) => {
      if (status !== 'error') {
        resolve();
        return;
      }
      const error = new Error(`Could not load ${path}.css`);
      logError(name, error.message);
      reject(error);
    });
  });
  return init;
}

export default async function loadMiloC2Block(name) {
  const miloLibs = getEventConfig()?.miloConfig?.miloLibs || LIBS;
  const path = `${miloLibs}/c2/blocks/${name}/${name}`;
  if (!pending.has(path)) {
    pending.set(path, loadBlock(path, miloLibs, name));
  }
  try {
    return await pending.get(path);
  } catch (error) {
    pending.delete(path);
    throw error;
  }
}
