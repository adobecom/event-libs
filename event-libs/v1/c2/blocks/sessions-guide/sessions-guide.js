import { h, render } from '../../../deps/htm-preact.js';
import { SessionGuideProvider } from './store/index.js';
import { App } from './components/App.js';
import { getEventApiConfig, initSessionState } from '../../../utils/session-store.js';
import { parseSessionsGuideConfig } from './utils/parse-config.js';

export default async function init(el) {
  initSessionState();
  const guideConfig = parseSessionsGuideConfig(el, { logPrefix: 'sessions-guide' });
  guideConfig.registerUrl = getEventApiConfig()?.registerUrl || '/register';

  el.innerHTML = '';

  if (guideConfig.surface === 'widget') {
    const portal = document.createElement('div');
    portal.classList.add('sg-portal');
    portal.dataset.theme = guideConfig.theme;
    document.body.appendChild(portal);
    render(
      h(SessionGuideProvider, { guideConfig }, h(App, null)),
      portal,
    );
  } else {
    el.dataset.theme = guideConfig.theme;
    render(
      h(SessionGuideProvider, { guideConfig }, h(App, null)),
      el,
    );
  }
}
