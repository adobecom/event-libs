import { html } from '../../../../deps/htm-preact.js';
import { useSessionGuide, getDefaultDay } from '../store/index.js';
import {
  sessions as sessionsSignal, liveStreamActiveIds as liveStreamActiveIdsSignal, sessionStateVersion,
} from '../../../../utils/session-store.js';
import { Carousel } from './Carousel.js';
import { TimeSlotRow } from './TimeSlotRow.js';
import { NoResultsFound } from './NoResultsFound.js';
import {
  liveSessions, upcomingSessions, groupByStartTime, filterSessions, getLiveRecommendedSessions,
  sessionsForDay, excludeOnDemandFormat, hasActiveSearchOrFilters,
} from '../utils/session-filters.js';
import { getNowMs, formatShortTime, formatTimezoneAbbr } from '../utils/time.js';
import { useActiveScheduledIds } from '../utils/use-recommendation-schedule.js';

export const buildLiveUpcomingView = () => LiveUpcomingView;

export function LiveUpcomingView() {
  const { state } = useSessionGuide();
  const { activeDay, eventDays, guideConfig } = state;
  const sessions = sessionsSignal.value;
  const liveStreamActiveIds = liveStreamActiveIdsSignal.value;
  const activeFilters = state.activeFilters || {};
  const searchQuery = state.searchQuery || '';
  const { userTz } = guideConfig;
  // Read only to trigger a re-render on session-state transitions; value itself is unused.
  // eslint-disable-next-line no-unused-expressions
  sessionStateVersion.value;
  const nowMs = getNowMs();

  // Live section shows regardless of active filters
  const live = liveSessions(sessions, liveStreamActiveIds, activeDay, userTz, nowMs)
    .sort((a, b) => (a.startTimeUtc < b.startTimeUtc ? -1 : 1));

  // Recommended sessions fill the live carousel when nothing is currently live.
  const scheduledIds = useActiveScheduledIds(guideConfig.recommendationSchedule, userTz);
  const recommended = live.length === 0
    ? getLiveRecommendedSessions(sessions, {
      recommendedIds: guideConfig.recommendedSessions,
      scheduledIds,
      isCurrentDay: activeDay === getDefaultDay(eventDays, userTz),
      activeDay,
      userTz,
    })
    : [];

  // Upcoming sessions have filters + search applied
  const upcomingRaw = upcomingSessions(sessions, liveStreamActiveIds, activeDay, userTz, nowMs);
  const upcoming = filterSessions(upcomingRaw, activeFilters, searchQuery);
  const timeSlots = groupByStartTime(upcoming);

  // Once nothing is upcoming; live sessions (MR streams stay on until ops stops them) stay in the Live carousel.
  const previouslyAiredSlots = timeSlots.length === 0
    ? (() => {
      const liveIds = new Set(live.map((s) => s.id));
      const previouslyAiredRaw = excludeOnDemandFormat(sessionsForDay(sessions, activeDay, userTz))
        .filter((s) => !liveIds.has(s.id));
      return groupByStartTime(filterSessions(previouslyAiredRaw, activeFilters, searchQuery));
    })()
    : [];

  // Live/Recommended ignore search + filters, but hide along with everything else on zero results.
  const noResults = timeSlots.length === 0 && previouslyAiredSlots.length === 0
    && hasActiveSearchOrFilters(activeFilters, searchQuery);

  return html`
    <div class="sg-view sg-view--live-upcoming">
      ${live.length > 0 && !noResults && html`
        <div class="sg-carousel-section sg-carousel-section--live">
          <${Carousel}
            sessions=${live}
            title="Live sessions"
            formatTime=${(s) => formatShortTime(s.startTimeUtc, userTz)}
            formatTimezone=${(s) => formatTimezoneAbbr(s.startTimeUtc, userTz)}
            variant="live"
            resetKey=${activeDay}
            arrowDaaLl="Live-Sessions"
            cardDaaLlSuffix="Live-Sessions"
          />
        </div>
      `}
      ${recommended.length > 0 && !noResults && html`
        <div class="sg-carousel-section sg-carousel-section--recommended">
          <${Carousel}
            sessions=${recommended}
            title="Recommended"
            variant="recommended"
            resetKey=${activeDay}
            arrowDaaLl="Recommended"
            cardDaaLlSuffix="Recommended"
          />
        </div>
      `}
      <div class="sg-upcoming-section">
        ${timeSlots.length > 0 && html`<h3 class="sg-upcoming-title">Upcoming</h3>`}
        ${timeSlots.map((slot) => html`<${TimeSlotRow} key=${slot[0].startTimeUtc} sessions=${slot} />`)}
        ${previouslyAiredSlots.length > 0 && html`
          <h3 class="sg-upcoming-title">Previously aired</h3>
          ${previouslyAiredSlots.map((slot) => html`<${TimeSlotRow} key=${slot[0].startTimeUtc} sessions=${slot} forceOnDemand=${true} />`)}
        `}
        ${timeSlots.length === 0 && previouslyAiredSlots.length === 0 && (() => {
          if (noResults) return html`<${NoResultsFound} />`;
          if (!live.length && !recommended.length) {
            return html`<div class="sg-empty" role="status" aria-live="polite">No sessions scheduled for this day.</div>`;
          }
          return null;
        })()}
      </div>
    </div>
  `;
}
