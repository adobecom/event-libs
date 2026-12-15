import { useState, useCallback, html } from '../../v1/deps/htm-preact.js';
import {
  EVENT_AUTHORING_TIMEZONE, epochMsToZonedDateTimeLocal, zonedDateTimeToEpochMs,
} from '../../tier-1-event-configurator/utils.js';
import RecommendedSessionsEditor from './RecommendedSessionsEditor.js';

function newWindowId() {
  return globalThis.crypto?.randomUUID?.() || `window-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createScheduleWindow() {
  return {
    id: newWindowId(), label: '', startDateTime: null, endDateTime: null, recommendedSessions: [],
  };
}

// Same rules the guide applies (normalizeRecommendationSchedule): an incomplete window is ignored.
export function getScheduleWindowIssue(window) {
  const { startDateTime: start, endDateTime: end } = window;
  if (start == null || end == null) return 'Set both a start and an end. Until then, this window is ignored.';
  if (end <= start) return 'The end must be after the start. Until then, this window is ignored.';
  if (!window.recommendedSessions?.length) return 'Add at least one session. Until then, this window is ignored.';
  return '';
}

export function getScheduleWindowStatus(window, nowMs) {
  if (getScheduleWindowIssue(window)) return 'Incomplete';
  if (nowMs < window.startDateTime) return 'Upcoming';
  if (nowMs < window.endDateTime) return 'Active now';
  return 'Ended';
}

const RANGE_FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: EVENT_AUTHORING_TIMEZONE,
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

function formatRange(window) {
  const { startDateTime: start, endDateTime: end } = window;
  if (start == null || end == null) return 'No dates set';
  return `${RANGE_FORMAT.format(new Date(start))} – ${RANGE_FORMAT.format(new Date(end))}`;
}

export default function RecommendationScheduleEditor({
  schedule, sessions, sessionTimes, tracks, onChange,
}) {
  const windows = schedule || [];
  // Only a freshly added window starts expanded; existing ones stay collapsed to keep the page short.
  const [lastAddedId, setLastAddedId] = useState(null);
  const nowMs = Date.now();

  const updateWindow = useCallback((id, patch) => {
    onChange(windows.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  }, [windows, onChange]);

  const handleAdd = () => {
    const next = createScheduleWindow();
    setLastAddedId(next.id);
    onChange([...windows, next]);
  };

  const handleRemove = (id) => onChange(windows.filter((w) => w.id !== id));

  const handleMove = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= windows.length) return;
    const next = [...windows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return html`
    <div class="sgc-schedule-editor">
      ${windows.length === 0 && html`<p class="sgc-recommended-editor__empty">No time windows yet. The default list above is used at all times.</p>`}
      <ol class="sgc-schedule-editor__list">
        ${windows.map((w, index) => {
          const name = w.label?.trim() || `Window ${index + 1}`;
          const issue = getScheduleWindowIssue(w);
          const status = getScheduleWindowStatus(w, nowMs);
          const prefix = `sgc-window-${w.id}`;
          return html`
            <li class="sgc-schedule-editor__window" key=${w.id}>
              <details open=${w.id === lastAddedId}>
                <summary class="sgc-schedule-editor__summary">
                  <span class="sgc-schedule-editor__name">${name}</span>
                  <span class="sgc-schedule-editor__range">${formatRange(w)} · ${w.recommendedSessions?.length || 0} session(s)</span>
                  <span class="sgc-schedule-editor__status sgc-schedule-editor__status--${status.toLowerCase().replace(/\s+/g, '-')}">${status}</span>
                </summary>
                <div class="sgc-schedule-editor__body">
                  <div class="sgc-schedule-editor__fields">
                    <label class="sgc-schedule-editor__field" for="${prefix}-label">
                      <span class="sgc-editor__field-label">Label (authoring only)</span>
                      <input
                        id="${prefix}-label"
                        type="text"
                        class="sgc-field"
                        placeholder="e.g. Day 1 morning"
                        value=${w.label || ''}
                        onInput=${(e) => updateWindow(w.id, { label: e.target.value })}
                      />
                    </label>
                    <label class="sgc-schedule-editor__field" for="${prefix}-start">
                      <span class="sgc-editor__field-label">Start (${EVENT_AUTHORING_TIMEZONE})</span>
                      <input
                        id="${prefix}-start"
                        type="datetime-local"
                        class="sgc-field"
                        value=${epochMsToZonedDateTimeLocal(w.startDateTime)}
                        onInput=${(e) => updateWindow(w.id, { startDateTime: zonedDateTimeToEpochMs(e.target.value) })}
                      />
                    </label>
                    <label class="sgc-schedule-editor__field" for="${prefix}-end">
                      <span class="sgc-editor__field-label">End (${EVENT_AUTHORING_TIMEZONE})</span>
                      <input
                        id="${prefix}-end"
                        type="datetime-local"
                        class="sgc-field"
                        value=${epochMsToZonedDateTimeLocal(w.endDateTime)}
                        onInput=${(e) => updateWindow(w.id, { endDateTime: zonedDateTimeToEpochMs(e.target.value) })}
                      />
                    </label>
                  </div>
                  ${issue && html`<p class="sgc-editor__error" role="status">${issue}</p>`}
                  <${RecommendedSessionsEditor}
                    idPrefix=${prefix}
                    heading="Sessions in this window (display order)"
                    sessions=${sessions}
                    sessionTimes=${sessionTimes}
                    tracks=${tracks}
                    recommendedSessions=${w.recommendedSessions}
                    onChange=${(next) => updateWindow(w.id, { recommendedSessions: next })}
                  />
                  <div class="sgc-schedule-editor__actions">
                    <button type="button" class="sgc-btn sgc-btn--outline sgc-btn--s" aria-label="Move ${name} up" disabled=${index === 0} onClick=${() => handleMove(index, -1)}>Move up</button>
                    <button type="button" class="sgc-btn sgc-btn--outline sgc-btn--s" aria-label="Move ${name} down" disabled=${index === windows.length - 1} onClick=${() => handleMove(index, 1)}>Move down</button>
                    <button type="button" class="sgc-btn sgc-btn--quiet sgc-btn--s sgc-btn--danger" aria-label="Remove ${name}" onClick=${() => handleRemove(w.id)}>Remove window</button>
                  </div>
                </div>
              </details>
            </li>
          `;
        })}
      </ol>
      <button type="button" class="sgc-btn sgc-btn--outline sgc-btn--s" onClick=${handleAdd}>Add time window</button>
    </div>
  `;
}
