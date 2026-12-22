import { html } from '../../../../deps/htm-preact.js';
import { useSessionGuide } from '../store/index.js';
import {
  sessions as sessionsSignal, liveStreamActiveIds as liveStreamActiveIdsSignal, sessionStateVersion,
  getEventApiConfig,
} from '../../../../utils/session-store.js';
import { TrackRow } from './TrackRow.js';
import { Carousel } from './Carousel.js';
import { NoResultsFound } from './NoResultsFound.js';
import {
  onDemandSessions, groupByTrack, filterSessions, getOnDemandViewRecommendedSessions, hasActiveSearchOrFilters,
} from '../utils/session-filters.js';
import { getNowMs } from '../utils/time.js';
import { useActiveScheduledIds } from '../utils/use-recommendation-schedule.js';

export const buildOnDemandView = () => OnDemandView;

export function OnDemandView() {
  const { state } = useSessionGuide();
  const sessions = sessionsSignal.value;
  const liveStreamActiveIds = liveStreamActiveIdsSignal.value;
  const activeFilters = state.activeFilters || {};
  const searchQuery = state.searchQuery || '';
  // Read only to trigger a re-render on session-state transitions; value itself is unused.
  // eslint-disable-next-line no-unused-expressions
  sessionStateVersion.value;
  const nowMs = getNowMs();

  const onDemandRaw = onDemandSessions(sessions, liveStreamActiveIds, nowMs);
  // Recommended is a curated highlight reel, not a filtered result set — ignores active filters/search.
  const scheduledIds = useActiveScheduledIds(state.guideConfig?.recommendationSchedule);
  const recommended = getOnDemandViewRecommendedSessions(onDemandRaw, {
    recommendedIds: state.guideConfig?.recommendedSessions, scheduledIds,
  });
  const available = filterSessions(onDemandRaw, activeFilters, searchQuery);
  const byTrack = groupByTrack(available, state.guideConfig?.swimlaneOrder, {
    nowMs, eventStartMs: getEventApiConfig()?.eventStartMs,
  });
  const noResults = byTrack.length === 0 && hasActiveSearchOrFilters(activeFilters, searchQuery);

  return html`
    <div class="sg-view sg-view--on-demand">
      ${recommended.length > 0 && !noResults && html`
        <div class="sg-carousel-section sg-carousel-section--recommended">
          <${Carousel}
            sessions=${recommended}
            title="Recommended"
            variant="recommended"
          />
        </div>
      `}
      <h3 class="sg-upcoming-title">On-demand</h3>
      ${byTrack.map(([track, trackSessions, label]) => html`<${TrackRow} key=${track} track=${label} sessions=${trackSessions} />`)}
      ${byTrack.length === 0 && (
        noResults
          ? html`<${NoResultsFound} />`
          : html`<div class="sg-empty" role="status" aria-live="polite">Sessions will be available on demand after the event.</div>`
      )}
    </div>
  `;
}
