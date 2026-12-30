import {
  useState, useEffect, useMemo, useRef, html,
} from '../../v1/deps/htm-preact.js';
import { useNavigation } from '../context/NavigationContext.js';
import { useConfigs } from '../context/ConfigsContext.js';
import { useDA } from '../context/DAContext.js';
import {
  copyTextToClipboard, extractDistinctPrimaryTracks, extractDistinctAllTracks,
  extractDistinctOverrideTexts, extractDistinctProducts,
  isTrackIconEntryComplete, getDisplayTitle, getMissingSettings, stringifyConfig, copyHomepageConfigLink,
} from '../utils.js';
import {
  CONFIG_TYPES, HOMEPAGE_FIELD_BY_TYPE, isHomepageConfigType,
} from '../constants.js';
import TrackIconEditor from '../components/TrackIconEditor.js';
import OverrideTrackIconEditor from '../components/OverrideTrackIconEditor.js';
import ProductIconEditor from '../components/ProductIconEditor.js';
import FeaturedSessionsEditor from '../components/FeaturedSessionsEditor.js';
import EpochDateTimeField from '../components/EpochDateTimeField.js';
import LoadingInline from '../components/LoadingInline.js';

export default function ConfigEditor() {
  const { goToLibrary } = useNavigation();
  const {
    activeConfig, saveActiveConfig, clearActiveConfig, updateTrackIcon,
    updateOverrideTrackIcon, updateProduct, updateConfigField, syncActiveConfigWithCatalog,
    setToastSuccess, setToastError, getSessionCatalogForRow,
  } = useConfigs();
  const { org, repo } = useDA();

  const [sessions, setSessions] = useState([]);
  const [sessionTimes, setSessionTimes] = useState([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [sessionsError, setSessionsError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const eventId = activeConfig?.eventId;
  const eventServiceEnv = activeConfig?.eventServiceEnv;
  const configType = activeConfig?.configType || CONFIG_TYPES.GLOBAL;
  const isHomepage = isHomepageConfigType(configType);
  const homepageMeta = HOMEPAGE_FIELD_BY_TYPE[configType];

  // Caches by (eventId, env), so a Library.js prefetch is reused instead of re-hitting ESP.
  useEffect(() => {
    if (!eventId) return undefined;
    let cancelled = false;
    setIsLoadingSessions(true);
    setSessionsError(null);
    getSessionCatalogForRow({ eventId, eventServiceEnv }).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setSessionsError(result.error || 'Failed to load sessions for this event');
        return;
      }
      setSessions(result.data.sessions);
      setSessionTimes(result.data.sessionTimes);
    }).finally(() => {
      if (!cancelled) setIsLoadingSessions(false);
    });
    return () => { cancelled = true; };
  }, [eventId, eventServiceEnv, getSessionCatalogForRow]);

  const primaryTracks = useMemo(() => extractDistinctPrimaryTracks(sessions), [sessions]);
  // Includes Additional Event Site Tracks; primaryTracks above stays primary-only.
  const iconTracks = useMemo(() => extractDistinctAllTracks(sessions), [sessions]);
  const overrideTexts = useMemo(() => extractDistinctOverrideTexts(sessions), [sessions]);
  const products = useMemo(() => extractDistinctProducts(sessions), [sessions]);

  // Runs once per (eventId, env); skipped on an empty catalog (likely a transient fetch issue).
  const syncedCatalogKey = useRef(null);
  useEffect(() => {
    if (isHomepage || isLoadingSessions || sessionsError || sessions.length === 0) return;
    const catalogKey = `${eventId}:${eventServiceEnv}`;
    if (syncedCatalogKey.current === catalogKey) return;
    syncedCatalogKey.current = catalogKey;
    const result = syncActiveConfigWithCatalog({ tracks: iconTracks, overrideTexts, products });
    if (!result?.hasChanges) return;
    const removedParts = [
      result.removed.trackIcons.length && `${result.removed.trackIcons.length} track icon${result.removed.trackIcons.length === 1 ? '' : 's'}`,
      result.removed.overrideTrackIcons.length && `${result.removed.overrideTrackIcons.length} override icon${result.removed.overrideTrackIcons.length === 1 ? '' : 's'}`,
      result.removed.products.length && `${result.removed.products.length} product icon${result.removed.products.length === 1 ? '' : 's'}`,
    ].filter(Boolean);
    // Persistent — an author needs to notice this and either Save or investigate.
    setToastSuccess({
      message: `Removed ${removedParts.join(', ')} no longer found in this event's sessions — save to apply`,
      persistent: true,
    });
  }, [
    isHomepage, isLoadingSessions, sessionsError, sessions.length, eventId, eventServiceEnv,
    iconTracks, overrideTexts, products, syncActiveConfigWithCatalog, setToastSuccess,
  ]);

  const configPreview = useMemo(() => {
    if (!activeConfig) return '';
    return stringifyConfig(activeConfig.config);
  }, [activeConfig]);

  // A color authored with no icon can't render — flagged before Save. Global-only.
  const incompleteTracks = useMemo(() => {
    if (!activeConfig || isHomepage) return [];
    return iconTracks.filter((track) => !isTrackIconEntryComplete(activeConfig.config.trackIcons?.[track]));
  }, [iconTracks, activeConfig, isHomepage]);

  const handleCancel = () => {
    clearActiveConfig();
    goToLibrary();
  };

  const handleSave = async () => {
    if (incompleteTracks.length > 0) return;
    setIsSaving(true);
    try {
      const result = await saveActiveConfig();
      if (result.ok) goToLibrary();
    } finally {
      setIsSaving(false);
    }
  };

  const handleMetaChange = (sessionId, patch) => {
    const current = activeConfig.config[homepageMeta.metaField] || {};
    updateConfigField(homepageMeta.metaField, {
      ...current,
      [sessionId]: { ...current[sessionId], ...patch },
    });
  };

  const handleCopyHomepageLink = async () => {
    const ok = await copyHomepageConfigLink(org, repo, activeConfig, homepageMeta, sessions, sessionTimes);
    if (ok) setToastSuccess(`Link copied — paste it directly into ${homepageMeta.blockHint}'s doc body`);
    else setToastError('Could not copy the link — please retry');
  };

  const handleCopy = async () => {
    // Minified: DA joins a multi-line metadata cell with ", ", corrupting pretty-printed JSON.
    const ok = await copyTextToClipboard(JSON.stringify(activeConfig.config));
    if (ok) setToastSuccess('Config copied — paste it into the page\'s tier-1-event-config metadata');
    else setToastError('Could not copy config — select and copy the JSON block manually');
  };

  if (!activeConfig) return null;

  const missingSettings = isHomepage ? [] : getMissingSettings(activeConfig);

  return html`
    <div class="tec-page tec-editor">
      <div class="tec-editor__header">
        <button type="button" class="tec-btn tec-btn--icon" onClick=${handleCancel} aria-label="Back to library">←</button>
        <div class="tec-editor__header-text">
          <h1 class="tec-editor__title">${getDisplayTitle(activeConfig)}</h1>
          <p class="tec-editor__event-id">${activeConfig.eventId} · Backend title: ${activeConfig.backendEventTitle}</p>
        </div>
      </div>

      <section class="tec-editor__section">
        <h2>Config name</h2>
        <p class="tec-editor__section-hint">
          Name this config so it's easy to find in the library later${!isHomepage ? ' — especially useful now that an event can have more than one Global config' : ''}. Purely a label — never pasted anywhere.
        </p>
        <label class="tec-editor__field-label" for="tec-config-name">Config name</label>
        <input
          id="tec-config-name"
          type="text"
          class="tec-field tec-editor__title-input"
          placeholder=${`e.g. "${activeConfig.backendEventTitle}${isHomepage ? ' homepage' : ''} config"`}
          value=${activeConfig.config.configName || ''}
          onInput=${(e) => updateConfigField('configName', e.target.value)}
        />
      </section>

      ${!isHomepage && html`
        <section class="tec-editor__section">
          <h2>Event title</h2>
          <p class="tec-editor__section-hint">Optional alternative display name for this event. Leave blank to use the backend title ("${activeConfig.backendEventTitle}") everywhere this is shown.</p>
          <label class="tec-editor__field-label" for="tec-event-title">Event title</label>
          <input
            id="tec-event-title"
            type="text"
            class="tec-field tec-editor__title-input"
            placeholder=${activeConfig.backendEventTitle}
            value=${activeConfig.config.eventTitle || ''}
            onInput=${(e) => updateConfigField('eventTitle', e.target.value)}
          />
        </section>
      `}

      ${!isHomepage && html`
        <section class="tec-editor__section">
          <h2>Event dates</h2>
          <p class="tec-editor__section-hint">Can fall outside the first/last session's times. Picker shows LA time; saved as a UTC epoch — use the epoch field directly for non-LA events. Leave blank if unknown.</p>
          <${EpochDateTimeField}
            idPrefix="tec-event-start"
            label="Event start"
            valueMs=${activeConfig.config.eventStartDateTime}
            onChange=${(ms) => updateConfigField('eventStartDateTime', ms)}
          />
          <${EpochDateTimeField}
            idPrefix="tec-event-end"
            label="Event end"
            valueMs=${activeConfig.config.eventEndDateTime}
            onChange=${(ms) => updateConfigField('eventEndDateTime', ms)}
          />
        </section>
      `}

      <section class="tec-editor__section">
        <h2>Sessions</h2>
        ${isLoadingSessions && html`<${LoadingInline} label="Loading sessions…" />`}
        ${sessionsError && html`<p class="tec-editor__error">${sessionsError}</p>`}
        ${!isLoadingSessions && !sessionsError && html`
          <p class="tec-editor__section-hint">${sessions.length} session(s) found — ${iconTracks.length} distinct track(s) (primary + additional), ${products.length} distinct product(s).</p>
        `}
      </section>

      ${!isHomepage && html`
        <section class="tec-editor__section">
          <h2>Track icons & colors</h2>
          <p class="tec-editor__section-hint">Icons pre-fill from the built-in defaults where known. Color always starts black — pick a color per track, or leave both icon and color unset to use the page's own built-in default at render time.</p>
          ${isLoadingSessions && html`<${LoadingInline} label="Loading tracks…" />`}
          ${sessionsError && html`<p class="tec-editor__error">${sessionsError}</p>`}
          ${incompleteTracks.length > 0 && html`
            <p class="tec-editor__error">
              ${incompleteTracks.length} track${incompleteTracks.length === 1 ? '' : 's'} ${incompleteTracks.length === 1 ? 'has' : 'have'} a color set with no icon — pick one, or clear the color, before saving: ${incompleteTracks.join(', ')}
            </p>
          `}
          ${!isLoadingSessions && !sessionsError && html`
            <${TrackIconEditor}
              tracks=${iconTracks}
              trackIcons=${activeConfig.config.trackIcons}
              onChange=${updateTrackIcon}
            />
          `}
        </section>

        <section class="tec-editor__section">
          <h2>Override icons</h2>
          <p class="tec-editor__section-hint">Override Primary Event Site Track always wins swimlane placement and the badge — each distinct override text is its own lane. Map an icon per text below, or leave it on the default for texts you haven't configured yet.</p>
          ${isLoadingSessions && html`<${LoadingInline} label="Loading override text…" />`}
          ${!isLoadingSessions && !sessionsError && html`
            <${OverrideTrackIconEditor}
              overrideTexts=${overrideTexts}
              overrideTrackIcons=${activeConfig.config.overrideTrackIcons?.byText}
              onChangeMapped=${updateOverrideTrackIcon}
            />
          `}
        </section>

        <section class="tec-editor__section">
          <h2>Product icons & page URLs</h2>
          <p class="tec-editor__section-hint">Products already have their own colored icons — no color to set here, just an icon and a page URL per product.</p>
          ${isLoadingSessions && html`<${LoadingInline} label="Loading products…" />`}
          ${!isLoadingSessions && !sessionsError && html`
            <${ProductIconEditor}
              products=${products}
              productConfig=${activeConfig.config.products}
              onChange=${updateProduct}
            />
          `}
        </section>

        <section class="tec-editor__section">
          <h2>Allow double booking</h2>
          <p class="tec-editor__section-hint">Lets an attendee schedule sessions that overlap in time on this event's Tier 1 surfaces.</p>
          <label class="tec-editor__checkbox">
            <input
              type="checkbox"
              checked=${!!activeConfig.config.allowDoubleBooking}
              onChange=${(e) => updateConfigField('allowDoubleBooking', e.target.checked)}
            />
            Allow double booking
          </label>
        </section>

        <section class="tec-editor__section">
          <h2>RainFocus API</h2>
          <p class="tec-editor__section-hint">
            Lets this event's Tier 1 pages make live RainFocus schedule/favorites calls.
            Part of the Config JSON below — one payload, pasted once into the page's
            <code>tier-1-event-config</code> metadata. The profile id isn't a secret
            (RainFocus restricts access by IP allowlist on their side), but it and the widget
            id are specific to this event. MAX pages have built-in values; on any other event,
            scheduling and favorites don't work without them. Leave the API URL blank to use
            the default, which picks stage or production by itself.
          </p>
          <label class="tec-editor__field-label" for="tec-rf-api-url">RainFocus API URL</label>
          <input
            id="tec-rf-api-url"
            type="text"
            class="tec-field tec-editor__rf-input"
            placeholder="https://www.adobe.com/max-api/"
            value=${activeConfig.config.rfApiUrl || ''}
            onInput=${(e) => updateConfigField('rfApiUrl', e.target.value)}
          />
          <label class="tec-editor__field-label" for="tec-rf-profile-id">RainFocus profile ID</label>
          <input
            id="tec-rf-profile-id"
            type="text"
            class="tec-field tec-editor__rf-input"
            placeholder="this event's RainFocus profile id"
            value=${activeConfig.config.rfProfileId || ''}
            onInput=${(e) => updateConfigField('rfProfileId', e.target.value)}
          />
          <label class="tec-editor__field-label" for="tec-rf-widget-id">RainFocus widget ID</label>
          <input
            id="tec-rf-widget-id"
            type="text"
            class="tec-field tec-editor__rf-input"
            placeholder="this event's RainFocus widget id"
            value=${activeConfig.config.rfWidgetId || ''}
            onInput=${(e) => updateConfigField('rfWidgetId', e.target.value)}
          />
          <label class="tec-editor__checkbox">
            <input
              type="checkbox"
              checked=${!!activeConfig.config.autoCreateRfAttendee}
              onChange=${(e) => updateConfigField('autoCreateRfAttendee', e.target.checked)}
            />
            Create RainFocus records for post-event favorites
          </label>
          <p class="tec-editor__section-hint">
            After the event, lets signed-in users who never registered favorite sessions.
            VEAL must also have attendee creation enabled for this event.
          </p>
        </section>

        <section class="tec-editor__section">
          <h2>Registration</h2>
          <p class="tec-editor__section-hint">Where attendees are sent to register when a logged-in but unregistered user tries to schedule/favorite a session or view My Sessions/My Favorites. Leave blank and the page falls back to its own default.</p>
          <label class="tec-editor__field-label" for="tec-register-url">Registration URL</label>
          <input
            id="tec-register-url"
            type="text"
            class="tec-field tec-editor__rf-input"
            placeholder="/register"
            value=${activeConfig.config.registerUrl || ''}
            onInput=${(e) => updateConfigField('registerUrl', e.target.value)}
          />
        </section>

        <section class="tec-editor__section">
          <h2>Event pages</h2>
          <p class="tec-editor__section-hint">Where a session's "Watch now" CTA sends attendees while it's live: the event homepage for livestreamed sessions, the broadcast page for online-only ones. The broadcast page sends viewers to the session guide once the event is over. Root-relative paths on this event's own site. MAX pages have built-in values; on any other event, those links stay off until you add the paths.</p>
          <label class="tec-editor__field-label" for="tec-homepage-path">Homepage path</label>
          <input
            id="tec-homepage-path"
            type="text"
            class="tec-field tec-editor__rf-input"
            placeholder="/max.html"
            value=${activeConfig.config.homepagePath || ''}
            onInput=${(e) => updateConfigField('homepagePath', e.target.value)}
          />
          <label class="tec-editor__field-label" for="tec-broadcast-path">Broadcast page path</label>
          <input
            id="tec-broadcast-path"
            type="text"
            class="tec-field tec-editor__rf-input"
            placeholder="/max/2026/broadcast.html"
            value=${activeConfig.config.broadcastPath || ''}
            onInput=${(e) => updateConfigField('broadcastPath', e.target.value)}
          />
          <label class="tec-editor__field-label" for="tec-session-guide-path">Session guide path</label>
          <input
            id="tec-session-guide-path"
            type="text"
            class="tec-field tec-editor__rf-input"
            placeholder="/max/2026/sessions.html"
            value=${activeConfig.config.sessionGuidePath || ''}
            onInput=${(e) => updateConfigField('sessionGuidePath', e.target.value)}
          />
        </section>

        <section class="tec-editor__section">
          <h2>Config JSON</h2>
          <p class="tec-editor__section-hint">This is what gets saved to the row, and what you'll paste into the page's <strong><code>tier-1-event-config</code></strong> metadata after saving.</p>
          ${missingSettings.length > 0 && html`
            <p class="tec-editor__error">
              Not set yet: ${missingSettings.join(', ')}. The features that need them stay off on this event's pages.
            </p>
          `}
          <pre class="tec-editor__config-preview">${configPreview}</pre>
          <button type="button" class="tec-btn tec-btn--outline" onClick=${handleCopy}>Copy config</button>
        </section>
      `}

      ${isHomepage && html`
        <section class="tec-editor__section">
          <h2>${homepageMeta.label}</h2>
          <p class="tec-editor__section-hint">
            Pick which sessions appear, and set their order. Your picks are saved with this
            row so you can come back and edit them, but ${homepageMeta.blockHint} doesn't read
            this row directly — it reads the link generated by "Copy Link" below once that's
            pasted into the homepage page's doc body.${homepageMeta.metaHint && html` ${homepageMeta.metaHint} — none of
            them has a source in the session catalog, so fill them in only for sessions that
            actually need one.`}
          </p>
          ${homepageMeta.headingField && html`
            <label class="tec-editor__field-label" for="tec-homepage-heading">Section heading</label>
            <input
              id="tec-homepage-heading"
              type="text"
              class="tec-field tec-editor__heading-input"
              placeholder=${homepageMeta.label}
              value=${activeConfig.config[homepageMeta.headingField] || ''}
              onInput=${(e) => updateConfigField(homepageMeta.headingField, e.target.value)}
            />
          `}
          ${homepageMeta.ctaFields && html`
            <p class="tec-editor__section-hint">${homepageMeta.ctaHint}</p>
            <div class="tec-editor__cta-fields">
              ${Object.entries(homepageMeta.ctaFields).map(([state, field]) => html`
                <label class="tec-editor__field-label" for="tec-cta-${state}" key=${state}>
                  CTA text — ${state}
                </label>
                <input
                  id="tec-cta-${state}"
                  type="text"
                  class="tec-field tec-editor__heading-input"
                  placeholder=${homepageMeta.ctaDefaults?.[state] || ''}
                  value=${activeConfig.config[field] || ''}
                  onInput=${(e) => updateConfigField(field, e.target.value)}
                />
              `)}
            </div>
          `}
          ${isLoadingSessions && html`<${LoadingInline} label="Loading sessions…" />`}
          ${sessionsError && html`<p class="tec-editor__error">${sessionsError}</p>`}
          ${!isLoadingSessions && !sessionsError && html`
            <${FeaturedSessionsEditor} \
              sessions=${sessions} \
              sessionTimes=${sessionTimes} \
              tracks=${primaryTracks} \
              featuredSessions=${activeConfig.config[homepageMeta.field]} \
              onChange=${(next) => updateConfigField(homepageMeta.field, next)} \
              heading="${homepageMeta.label} (display order)" \
              emptyHint="No sessions added yet — add some from the list on the right." \
              meta=${activeConfig.config[homepageMeta.metaField]} \
              onMetaChange=${handleMetaChange} \
              metaFields=${homepageMeta.metaFields} \
            />
            <button type="button" class="tec-btn tec-btn--outline" onClick=${handleCopyHomepageLink}>Copy Link</button>
          `}
        </section>
      `}

      <div class="tec-editor__actions">
        <button type="button" class="tec-btn tec-btn--outline tec-btn--l" onClick=${handleCancel}>Cancel</button>
        <button type="button" class="tec-btn tec-btn--primary tec-btn--l" onClick=${handleSave} disabled=${isSaving || incompleteTracks.length > 0}>
          ${isSaving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  `;
}
