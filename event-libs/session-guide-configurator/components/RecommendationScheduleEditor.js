import { useState, useCallback, useMemo, html } from '../../v1/deps/htm-preact.js';
import {
  EVENT_AUTHORING_TIMEZONE, epochMsToZonedDateTimeLocal, zonedDateTimeToEpochMs, zonedDateTimeExists,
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

// Epoch ms the same way the guide reads it (normalizeRecommendationSchedule), or null.
function toEpochOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const ms = Number(value);
  return Number.isFinite(ms) ? ms : null;
}

// A saved schedule can be hand-edited in the sheet or come from an old/crafted link. Coerce it into
// shapes the editor can render, so the author can still open the config and fix or remove windows.
export function normalizeEditorSchedule(schedule) {
  if (!Array.isArray(schedule)) return [];
  return schedule.map((w, index) => {
    const win = w && typeof w === 'object' ? w : {};
    return {
      ...win,
      id: typeof win.id === 'string' && win.id ? win.id : `window-${index + 1}`,
      label: typeof win.label === 'string' ? win.label : '',
      startDateTime: toEpochOrNull(win.startDateTime),
      endDateTime: toEpochOrNull(win.endDateTime),
      recommendedSessions: Array.isArray(win.recommendedSessions)
        ? win.recommendedSessions.filter((id) => typeof id === 'string' && id)
        : [],
    };
  });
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

const GAP_MESSAGE = `That time doesn't exist in ${EVENT_AUTHORING_TIMEZONE}: clocks skip ahead an hour for daylight saving. Pick a time outside the skipped hour.`;

// The epoch to store for a datetime-local value, or { error } for a time that never happens.
export function parseWindowDateTime(localValue) {
  if (!localValue) return { ms: null };
  if (!zonedDateTimeExists(localValue)) return { error: GAP_MESSAGE };
  return { ms: zonedDateTimeToEpochMs(localValue) };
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
  const windows = useMemo(() => normalizeEditorSchedule(schedule), [schedule]);
  const unreadable = schedule != null && !Array.isArray(schedule);
  // Only open windows build their fields and session picker: a closed <details> only hides its
  // content, and every picker lists the whole catalog. A freshly added window starts open.
  const [openIds, setOpenIds] = useState(() => new Set());
  // Per field (`${id}-start` / `${id}-end`): a typed time that couldn't be used.
  const [fieldErrors, setFieldErrors] = useState({});
  const nowMs = Date.now();

  const setOpen = useCallback((id, isOpen) => {
    setOpenIds((prev) => {
      if (prev.has(id) === isOpen) return prev;
      const next = new Set(prev);
      if (isOpen) next.add(id); else next.delete(id);
      return next;
    });
  }, []);

  const updateWindow = useCallback((id, patch) => {
    onChange(windows.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  }, [windows, onChange]);

  const handleDateInput = (id, field, value) => {
    const key = `${id}-${field}`;
    const { ms, error } = parseWindowDateTime(value);
    setFieldErrors((prev) => ({ ...prev, [key]: error || '' }));
    if (error) return;
    updateWindow(id, { [field === 'start' ? 'startDateTime' : 'endDateTime']: ms });
  };

  const handleAdd = () => {
    const next = createScheduleWindow();
    setOpen(next.id, true);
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

  const renderBody = (w, index, name, issue, prefix) => html`
    <div class="sgc-schedule-editor__body">
      <div class="sgc-schedule-editor__fields">
        <label class="sgc-schedule-editor__field" for="${prefix}-label">
          <span class="sgc-editor__field-label">Label (authoring only)</span>
          <input
            id="${prefix}-label"
            type="text"
            class="sgc-field"
            placeholder="e.g. Day 1 morning"
            value=${w.label}
            onInput=${(e) => updateWindow(w.id, { label: e.target.value })}
          />
        </label>
        ${['start', 'end'].map((field) => {
          const key = `${w.id}-${field}`;
          const error = fieldErrors[key];
          return html`
            <label class="sgc-schedule-editor__field" for="${prefix}-${field}" key=${field}>
              <span class="sgc-editor__field-label">${field === 'start' ? 'Start' : 'End'} (${EVENT_AUTHORING_TIMEZONE})</span>
              <input
                id="${prefix}-${field}"
                type="datetime-local"
                class="sgc-field"
                aria-invalid=${error ? 'true' : undefined}
                aria-describedby=${error ? `${prefix}-${field}-error` : undefined}
                value=${epochMsToZonedDateTimeLocal(field === 'start' ? w.startDateTime : w.endDateTime)}
                onChange=${(e) => handleDateInput(w.id, field, e.target.value)}
              />
              ${error && html`<span class="sgc-editor__error" id="${prefix}-${field}-error" role="alert">${error}</span>`}
            </label>
          `;
        })}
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
  `;

  return html`
    <div class="sgc-schedule-editor">
      ${unreadable && html`<p class="sgc-editor__error" role="status">The saved schedule couldn't be read, so it isn't shown. Adding a window replaces it.</p>`}
      ${windows.length === 0 && html`<p class="sgc-recommended-editor__empty">No time windows yet. The default list above is used at all times.</p>`}
      <ol class="sgc-schedule-editor__list">
        ${windows.map((w, index) => {
          const name = w.label.trim() || `Window ${index + 1}`;
          const issue = getScheduleWindowIssue(w);
          const status = getScheduleWindowStatus(w, nowMs);
          const prefix = `sgc-window-${w.id}`;
          const isOpen = openIds.has(w.id);
          return html`
            <li class="sgc-schedule-editor__window" key=${w.id}>
              <details open=${isOpen} onToggle=${(e) => setOpen(w.id, e.currentTarget.open)}>
                <summary class="sgc-schedule-editor__summary">
                  <span class="sgc-schedule-editor__name">${name}</span>
                  <span class="sgc-schedule-editor__range">${formatRange(w)} · ${w.recommendedSessions.length} session(s)</span>
                  <span class="sgc-schedule-editor__status sgc-schedule-editor__status--${status.toLowerCase().replace(/\s+/g, '-')}">${status}</span>
                </summary>
                ${isOpen && renderBody(w, index, name, issue, prefix)}
              </details>
            </li>
          `;
        })}
      </ol>
      <button type="button" class="sgc-btn sgc-btn--outline sgc-btn--s" onClick=${handleAdd}>Add time window</button>
    </div>
  `;
}
