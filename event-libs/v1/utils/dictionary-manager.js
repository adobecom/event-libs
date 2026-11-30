import { LIBS, getEventConfig, getMetadata } from './utils.js';
import { FALLBACK_LOCALES } from './constances.js';
import { logError } from './lana-log.js';

export class DictionaryManager {
  #dictionaries = {};
  static #dictionaryCache = null;
  static #dictionaryPromise = null;

  /**
   * Get the dictionary URL using import.meta.url for domain and getLocale for prefix
   * @returns {Promise<string>} The dictionary URL
   */
  static async getDictionaryPath() {
    const customDictionaryLocation = getMetadata('dictionary-location');
    if (customDictionaryLocation) {
      return customDictionaryLocation;
    }

    const eventConfig = getEventConfig();
    const { miloConfig } = eventConfig;
    const miloLibs = miloConfig?.miloLibs ? miloConfig.miloLibs : LIBS;
    const { getLocale } = await import(`${miloLibs}/utils/utils.js`);
    
    const { prefix } = getLocale(miloConfig?.locales || FALLBACK_LOCALES);
    
    // Get the domain from import.meta.url
    const moduleUrl = new URL(import.meta.url);
    const domain = `${moduleUrl.protocol}//${moduleUrl.host}`;
    
    return `${domain}${prefix}/event-libs/assets/configs/dictionary.json`;
  }

  /**
   * Fetch the dictionary JSON once and cache it
   * @returns {Promise<Object>} The dictionary JSON
   */
  static async fetchDictionary() {
    // Return cached dictionary if available
    if (DictionaryManager.#dictionaryCache) {
      return DictionaryManager.#dictionaryCache;
    }

    // Return existing promise if fetch is in progress
    if (DictionaryManager.#dictionaryPromise) {
      return DictionaryManager.#dictionaryPromise;
    }

    // Start new fetch
    DictionaryManager.#dictionaryPromise = (async () => {
      try {
        const path = await DictionaryManager.getDictionaryPath();
        const response = await fetch(path);
        if (!response.ok) {
          throw new Error(`Failed to fetch dictionary: ${response.status}`);
        }
        const json = await response.json();
        DictionaryManager.#dictionaryCache = json;
        return json;
      } catch (error) {
        logError('dictionary-manager,fetch-dictionary', 'Error fetching dictionary', error);
        // Clear the promise so retry is possible
        DictionaryManager.#dictionaryPromise = null;
        throw error;
      }
    })();

    return DictionaryManager.#dictionaryPromise;
  }

  /**
   * Load all sheets from the dictionary JSON
   * Since we fetch all sheets in one JSON, we load them all at once
   */
  async loadAllSheets() {
    // Skip if already loaded
    if (Object.keys(this.#dictionaries).length > 0) {
      return;
    }

    try {
      const json = await DictionaryManager.fetchDictionary();
      
      // Get all sheet names from the JSON
      const sheetNames = json[':names'] || [];
      
      // Load each sheet
      sheetNames.forEach((sheetName) => {
        const sheetData = json[sheetName];
        if (sheetData && sheetData.data) {
          const data = sheetData.data;
          const dictionary = data.reduce((acc, item) => {
            acc[item.key] = item.value;
            return acc;
          }, {});
          
          this.#dictionaries[sheetName] = Object.freeze(dictionary);
        }
      });
    } catch (error) {
      logError('dictionary-manager,load-sheets', 'Error loading dictionary sheets', error);
      throw error;
    }
  }

  /**
   * Get value for a key from a specific sheet's dictionary
   * @param {string} key - The key to look up
   * @param {string} sheet - The sheet name to look in (defaults to 'data')
   * @returns {string} The value for the key or the key itself if not found
   */
  getValue(key, sheet = 'data') {
    const dictionary = this.#dictionaries[sheet];
    return dictionary?.[key] || key;
  }

  /**
   * Get all available sheet names
   * @returns {string[]} Array of sheet names that have been loaded
   */
  getAvailableSheets() {
    return Object.keys(this.#dictionaries);
  }

  /**
   * Check if a sheet has been loaded
   * @param {string} sheet - The sheet name to check
   * @returns {boolean} True if the sheet has been loaded
   */
  hasSheet(sheet) {
    return sheet in this.#dictionaries;
  }

  /**
   * Get all keys for a specific sheet
   * @param {string} sheet - The sheet name (defaults to 'data')
   * @returns {string[]} Array of keys in the sheet
   */
  getKeys(sheet = 'data') {
    const dictionary = this.#dictionaries[sheet];
    return dictionary ? Object.keys(dictionary) : [];
  }

  /**
   * Clears loaded sheets so the next `initialize()` refetches (unit tests only).
   */
  resetLoadedSheetsForTests() {
    this.#dictionaries = {};
  }

  /**
   * Initialize the dictionary manager by loading all sheets
   */
  async initialize() {
    await this.loadAllSheets();
  }

  /**
   * Clear the dictionary cache (for testing purposes)
   * @private
   */
  static _clearCache() {
    DictionaryManager.#dictionaryCache = null;
    DictionaryManager.#dictionaryPromise = null;
  }
}

export const dictionaryManager = new DictionaryManager();

/** Dictionary key shared with decorate/events-form RSVP gate (fallback matches legacy hardcoded copy). */
export const INVITE_ONLY_NO_CAMPAIGN_MESSAGE_KEY = 'rsvp-invite-only-no-campaign-cta-text';

/**
 * Localized message when invite-only events are opened without a valid campaign URL param.
 * @param {DictionaryManager} manager - Initialized dictionary manager instance
 * @returns {string}
 */
export function getInviteOnlyNoCampaignMessage(manager) {
  const text = manager.getValue(INVITE_ONLY_NO_CAMPAIGN_MESSAGE_KEY);
  return text === INVITE_ONLY_NO_CAMPAIGN_MESSAGE_KEY
    ? 'Registration is only available through a valid invitation link.'
    : text;
}

export const RSVP_TOKEN_INVALID_MESSAGE_KEY = 'rsvp-token-invalid-cta-text';

/**
 * Localized message when an RSVP token has already been used, expired, or revoked.
 * @param {DictionaryManager} manager - Initialized dictionary manager instance
 * @returns {string}
 */
export function getRsvpTokenInvalidMessage(manager) {
  const text = manager.getValue(RSVP_TOKEN_INVALID_MESSAGE_KEY);
  return text === RSVP_TOKEN_INVALID_MESSAGE_KEY
    ? 'This registration link is no longer valid. It may have already been used or expired.'
    : text;
}

export const RSVP_INVALID_SUBMISSION_MESSAGE_KEY = 'rsvp-invalid-submission-error-msg';

export function getRsvpInvalidSubmissionMessage(manager) {
  const text = manager.getValue(RSVP_INVALID_SUBMISSION_MESSAGE_KEY);
  return text === RSVP_INVALID_SUBMISSION_MESSAGE_KEY
    ? 'There was a problem with the information you submitted. Please check your entries and try again.'
    : text;
}

const RSVP_FIELD_ERROR_DEFAULTS = {
  FieldRequired: 'This field is required.',
  FieldInvalidOption: 'Please choose a valid option.',
  FieldInvalidFormat: 'Please enter a valid value.',
  FieldInvalidType: 'Please enter a valid value.',
  FieldTooLong: 'This entry is too long.',
  FieldUnsafe: 'This entry contains characters that are not allowed.',
};

/**
 * Localized field-level message for a structured RSVP validation error code
 * (e.g. FieldRequired -> dictionary key `rsvp-field-error-field-required`).
 * Server messages are never shown, so submitted values can't leak into the UI.
 * @param {DictionaryManager} manager - Initialized dictionary manager instance
 * @param {string} code - `fieldErrors[].code` from the RsvpValidationError body
 * @returns {string}
 */
export function getRsvpFieldErrorMessage(manager, code) {
  const key = `rsvp-field-error-${String(code).replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
  const text = manager.getValue(key);
  if (text !== key) return text;
  return RSVP_FIELD_ERROR_DEFAULTS[code] || getRsvpInvalidSubmissionMessage(manager);
}

export const RSVP_DECLINED_MESSAGE_KEY = 'rsvp-declined-cta-text';

/**
 * Localized message shown when an attendee's registration was declined by the
 * event marketer. Prevents a direct #rsvp-form-* anchor from silently letting
 * a declined attendee re-register and override the marketer's decision.
 * @param {DictionaryManager} manager - Initialized dictionary manager instance
 * @returns {string}
 */
export function getRsvpDeclinedMessage(manager) {
  const text = manager.getValue(RSVP_DECLINED_MESSAGE_KEY);
  return text === RSVP_DECLINED_MESSAGE_KEY
    ? 'Your registration for this event was declined. Please contact the event organizer for more information.'
    : text;
}

export const RSVP_TOKEN_ALREADY_REGISTERED_MESSAGE_KEY = 'rsvp-token-already-registered-cta-text';

/**
 * Localized message when an RSVP token registration fails because the email is
 * already registered for the event. Unlike an invalid/used token, the token itself
 * is NOT consumed by this error and stays usable for a different guest.
 * @param {DictionaryManager} manager - Initialized dictionary manager instance
 * @returns {string}
 */
export function getRsvpTokenAlreadyRegisteredMessage(manager) {
  const text = manager.getValue(RSVP_TOKEN_ALREADY_REGISTERED_MESSAGE_KEY);
  return text === RSVP_TOKEN_ALREADY_REGISTERED_MESSAGE_KEY
    ? 'This email is already registered for this event.'
    : text;
}

export const REGISTRATION_CLOSED_MESSAGE_KEY = 'registration-closed-cta-text';

/**
 * Localized text shown on the RSVP CTA, and as the form error, when the event marketer has
 * manually closed registration (registrationDetails.settings.access.closeRegistration).
 * @param {DictionaryManager} manager - Initialized dictionary manager instance
 * @returns {string}
 */
export function getRegistrationClosedMessage(manager) {
  const text = manager.getValue(REGISTRATION_CLOSED_MESSAGE_KEY);
  return text === REGISTRATION_CLOSED_MESSAGE_KEY
    ? 'Registration is closed'
    : text;
}

export const EVENT_WAITLIST_BANNER_MESSAGE_KEY = 'event-waitlist-banner-msg';

/**
 * Localized banner message shown when the user is on the event-level waitlist.
 * Supports optional `{eventTitle}` token substitution to mirror the events-form
 * waitlist success modal copy ("You've been added to the waitlist for {eventTitle}").
 * @param {DictionaryManager} manager - Initialized dictionary manager instance
 * @param {Object} [tokens] - Tokens to interpolate into the dictionary value
 * @param {string} [tokens.eventTitle] - Event title to substitute for `{eventTitle}`
 * @returns {string}
 */
export function getEventWaitlistBannerMessage(manager, { eventTitle = '' } = {}) {
  const raw = manager.getValue(EVENT_WAITLIST_BANNER_MESSAGE_KEY);
  const text = raw === EVENT_WAITLIST_BANNER_MESSAGE_KEY
    ? "You're on the event waitlist. Session registration will be available if a spot opens up."
    : raw;
  return text.replace(/\{eventTitle\}/g, eventTitle);
}

export const MULTI_SELECT_MORE_SUFFIX_KEY = 'multi-select-more-suffix';

/**
 * "+N more" suffix appended to a multi-select combobox's condensed summary
 * (events-form's `createSelect`) once more options are selected than fit inline.
 * Looked up from the `rsvp-fields` sheet, same as every other string rendered by
 * that widget. Supports `{count}` token substitution.
 * @param {DictionaryManager} manager - Initialized dictionary manager instance
 * @param {Object} [tokens] - Tokens to interpolate into the dictionary value
 * @param {number} [tokens.count] - Number of additional selected options to substitute for `{count}`
 * @returns {string}
 */
export function getMultiSelectMoreSuffixMessage(manager, { count = 0 } = {}) {
  const raw = manager.getValue(MULTI_SELECT_MORE_SUFFIX_KEY, 'rsvp-fields');
  const text = raw === MULTI_SELECT_MORE_SUFFIX_KEY ? '+{count} more' : raw;
  return text.replace(/\{count\}/g, count);
}
