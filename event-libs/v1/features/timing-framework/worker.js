import TestingManager from './testing.js';

class TimingWorker {
  constructor() {
    this.tabId = null;
    this.plugins = new Map();
    this.channels = new Map();
    this.timerId = null;
    this.currentScheduleItem = null;
    this.nextScheduleItem = null;
    this.previouslySentItem = null;
    this.isValidatingPosition = false;
    this.isPolling = false;
    this.scheduleRoot = null;
    this.turnedOnIds = new Set();
    this.testingManager = new TestingManager();

    // Time management properties - optimized for scale
    this.cachedApiTime = null;
    this.lastApiCallPerformance = 0;
    this.apiCallInterval = 300000; // 5 minutes minimum between API calls
    this.cacheTtl = 600000; // 10 minutes cache TTL (longer for better scaling)
    this.consecutiveFailures = 0;
    this.maxFailures = 3;
    this.backoffMultiplier = 2;
    this.maxBackoffInterval = 1800000; // 30 minutes max backoff
    this.maxAllowedDrift = 60000; // 1 minute max drift before cache invalidation

    this.setupMessageHandler();
  }

  setupBroadcastChannels(plugins) {
    // Close any existing channels
    this.channels.forEach((channel) => {
      try {
        if (channel && typeof channel.close === 'function') {
          channel.close();
        }
      } catch {
        // Ignore cleanup errors - non-critical
      }
    });
    this.channels.clear();

    // Helper to create plugin channels with consistent pattern
    const createPluginChannel = (channelName, pluginName, messageHandler) => {
      try {
        const channel = new BroadcastChannel(channelName);
        channel.onmessage = (event) => {
          const { tabId } = event.data;
          // Only process messages from this tab
          if (tabId === this.tabId) {
            const store = this.plugins.get(pluginName);
            if (store) {
              messageHandler(event.data, store);
            }
          }
        };
        this.channels.set(pluginName, channel);
      } catch {
        // BroadcastChannel not supported or failed - cross-tab sync disabled
      }
    };

    // Set up plugin-specific channels
    if (plugins.has('metadata')) {
      createPluginChannel('metadata-store', 'metadata', (data, store) => {
        store.set(data.key, data.value);
      });
    }

    if (plugins.has('mobileRider')) {
      createPluginChannel('mobile-rider-store', 'mobileRider', (data, store) => {
        const wasActive = store.get(data.sessionId);
        store.set(data.sessionId, data.isActive);
        if (data.isActive && !wasActive) this.handleStreamTurnedOn(data.sessionId);
        if (!data.isActive) this.turnedOnIds.delete(data.sessionId);
      });
    }

    // Set up shared time cache channel
    try {
      const timeChannel = new BroadcastChannel('time-cache-store');
      timeChannel.onmessage = (event) => {
        const { type, data } = event.data;
        if (type === 'time-update' && data) {
          // Validate the shared time data before using it
          const now = Date.now();
          const age = now - data.timestamp;

          // Only accept recent time updates (within TTL)
          if (age < this.cacheTtl && age >= 0) {
            // Validate that performanceTimestamp exists (new format)
            if (data.performanceTimestamp !== undefined) {
              // Reconstruct the cache with our local performance timestamp
              // to ensure monotonic time calculations work correctly
              this.cachedApiTime = {
                time: data.time + age, // Adjust for age
                timestamp: now,
                performanceTimestamp: performance.now(),
              };
              this.consecutiveFailures = 0; // Reset failures when we get shared time
            }
            // Note: Legacy format without performanceTimestamp is silently ignored for safety
          }
        }
      };
      this.channels.set('timeCache', timeChannel);
    } catch {
      // BroadcastChannel not supported or failed - cross-tab time sync disabled
    }
  }

  /**
   * Helper to calculate elapsed time from cached API time using monotonic clock
   * @returns {number}
   */
  getCachedTimeWithElapsed() {
    const elapsedMs = performance.now() - this.cachedApiTime.performanceTimestamp;
    return this.cachedApiTime.time + elapsedMs;
  }

  /**
   * Helper to convert toggleTime to number
   * @param {string|number} toggleTime
   * @returns {number}
   */
  static parseToggleTime(toggleTime) {
    return typeof toggleTime === 'string' ? parseInt(toggleTime, 10) : toggleTime;
  }

  /**
   * @returns {number}
   * @description Returns the current time from the API with caching and rate limiting
   */
  static async getCurrentTimeFromAPI() {
    try {
      const response = await fetch('https://time.akamai.com/');
      const data = await response.text();
      return Number.parseInt(data, 10) * 1000;
    } catch {
      // Network errors are expected (offline, ad blockers, etc.) - return null to use fallback
      return null;
    }
  }

  /**
   * @returns {Promise<number>}
   * @description Returns the authoritative current time, using API with fallback to local
   */
  async getAuthoritativeTime() {
    const now = Date.now();
    const perfNow = performance.now();

    // If in testing mode, skip API calls and use local time
    if (this.testingManager.isTesting()) {
      return now;
    }

    // Detect clock drift if we have cached time
    if (this.cachedApiTime) {
      const wallClockElapsed = now - this.cachedApiTime.timestamp;
      const monotonicElapsed = perfNow - this.cachedApiTime.performanceTimestamp;
      const drift = Math.abs(wallClockElapsed - monotonicElapsed);

      // If drift exceeds threshold, invalidate cache to force fresh API call
      // This is normal operational behavior (NTP sync, timezone changes, etc.)
      if (drift > this.maxAllowedDrift) {
        this.cachedApiTime = null;
      }
    }

    // If we have a valid cached API time, use it with monotonic clock
    if (this.cachedApiTime && (now - this.cachedApiTime.timestamp) < this.cacheTtl) {
      return this.getCachedTimeWithElapsed();
    }

    // Calculate backoff interval based on consecutive failures
    const backoffInterval = Math.min(
      this.apiCallInterval * (this.backoffMultiplier ** this.consecutiveFailures),
      this.maxBackoffInterval,
    );

    // Add jitter to prevent thundering herd (random offset between 0-30% of interval)
    const jitter = Math.random() * 0.3 * backoffInterval;
    const effectiveInterval = backoffInterval + jitter;

    // Check if enough time has passed since last API call (with backoff) using monotonic clock
    const timeSinceLastCall = this.lastApiCallPerformance > 0
      ? perfNow - this.lastApiCallPerformance
      : Infinity; // Force API call if never called

    if (timeSinceLastCall < effectiveInterval) {
      // Use cached time if available, otherwise fall back to local
      return this.cachedApiTime ? this.getCachedTimeWithElapsed() : now;
    }

    // Try to get fresh time from API
    try {
      const apiTime = await TimingWorker.getCurrentTimeFromAPI();
      this.lastApiCallPerformance = perfNow;

      if (apiTime !== null) {
        this.cachedApiTime = {
          time: apiTime,
          timestamp: now,
          performanceTimestamp: perfNow,
        };
        // Reset failure count on success
        this.consecutiveFailures = 0;

        // Broadcast the new time to other tabs to reduce API calls
        try {
          const timeChannel = this.channels.get('timeCache');
          if (timeChannel) {
            timeChannel.postMessage({
              type: 'time-update',
              data: this.cachedApiTime,
            });
          }
        } catch {
          // Broadcasting failed - not critical, this tab still has the time
        }

        return apiTime;
      }
      // Increment failure count if API returns null
      this.consecutiveFailures = Math.min(this.consecutiveFailures + 1, this.maxFailures);
    } catch {
      // API call failed - increment failure count for backoff
      this.consecutiveFailures = Math.min(this.consecutiveFailures + 1, this.maxFailures);
    }

    // Fall back to cached time if available, otherwise use local time
    if (this.cachedApiTime) {
      return this.getCachedTimeWithElapsed();
    }
    return now;
  }

  /**
   * @param {Object} scheduleRoot - The root of the schedule tree
   * @param {number} currentTime - The current time to use for comparison
   * @returns {Object}
   * @description Returns the first schedule item that should be shown based on toggleTime
   */
  getStartScheduleItemByToggleTime(scheduleRoot, currentTime) {
    const adjustedTime = this.testingManager.isTesting()
      ? this.testingManager.adjustTime(currentTime)
      : currentTime;

    let pointer = scheduleRoot;
    let start = null;
    let lastTimedStart = null;
    let brokeOnFuture = false;

    while (pointer) {
      const { toggleTime } = pointer;
      if (!toggleTime) {
        start = pointer;
        pointer = pointer.next;
        continue;
      }
      const numericToggleTime = TimingWorker.parseToggleTime(toggleTime);
      const toggleTimePassed = typeof numericToggleTime !== 'number' || adjustedTime > numericToggleTime;

      if (!toggleTimePassed) {
        brokeOnFuture = true;
        break;
      }

      start = pointer;
      lastTimedStart = pointer;
      pointer = pointer.next;
    }

    // When a future-timed item stopped traversal, a null-toggleTime item that appeared
    // between the last active timed item and the stopping point must not override the
    // timed item's position (e.g. a transition/catch-all slot interleaved mid-schedule).
    // When traversal reaches the end naturally, the final item (timed or null) is correct.
    return brokeOnFuture ? (lastTimedStart || start) : start;
  }

  /**
   * Gets the best available time for initial schedule positioning
   * Prioritizes cached authoritative time, falls back to wall clock
   * @returns {number}
   */
  getFastInitialTime() {
    // Check if we have recent cached authoritative time (from other tabs or previous calls)
    const hasRecentCache = this.cachedApiTime
      && (Date.now() - this.cachedApiTime.timestamp) < this.cacheTtl;

    if (hasRecentCache) {
      // Use cached authoritative time - still fast, more accurate
      return this.getCachedTimeWithElapsed();
    }

    // Fall back to wall clock for maximum speed
    return Date.now();
  }

  /**
   * @returns {number}
   * @description Returns a random interval between 1 and 1.5 seconds
   */
  static getRandomInterval() {
    const min = 500;
    const max = 1500;
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * @returns {number}
   * @description Returns the current time adjusted by the time offset if in test mode
   */
  async getCurrentTime() {
    const currentTime = await this.getAuthoritativeTime();
    const adjustedTime = this.testingManager.isTesting()
      ? this.testingManager.adjustTime(currentTime)
      : currentTime;

    return adjustedTime;
  }

  /**
   * Check if toggleTime has passed for a schedule item
   * @param {Object} scheduleItem
   * @returns {Promise<boolean>}
   */
  async hasToggleTimePassed(scheduleItem) {
    const { toggleTime } = scheduleItem;
    if (!toggleTime) return true; // No toggleTime means no time restriction

    const currentTime = await this.getCurrentTime();
    const numericToggleTime = TimingWorker.parseToggleTime(toggleTime);
    return currentTime > numericToggleTime;
  }

  async shouldSkipInactiveMrSlot(scheduleItem) {
    if (!scheduleItem?.mobileRider) return false;

    const timePassed = await this.hasToggleTimePassed(scheduleItem);
    if (!timePassed) return false;

    const mobileRiderStore = this.plugins.get('mobileRider');
    if (!mobileRiderStore) return false;

    const { sessionId } = scheduleItem.mobileRider;
    const isActive = mobileRiderStore.get(sessionId);
    const avoidingStreamEnd = this.testingManager.shouldAvoidStreamEnd();
    return !avoidingStreamEnd && !isActive;
  }

  // True while the current item's MR stream is still running (overrun), which holds the schedule.
  isCurrentStreamLive() {
    const sessionId = this.currentScheduleItem?.mobileRider?.sessionId;
    if (!sessionId || this.testingManager.shouldAvoidStreamEnd()) return false;
    return Boolean(this.plugins.get('mobileRider')?.get(sessionId));
  }

  async advancePastInactiveMrSlots() {
    if (this.isCurrentStreamLive()) return;
    while (this.nextScheduleItem && await this.shouldSkipInactiveMrSlot(this.nextScheduleItem)) {
      this.currentScheduleItem = { ...this.nextScheduleItem };
      this.nextScheduleItem = this.nextScheduleItem.next;
    }
  }

  /**
   * @param {Object} scheduleItem
   * @returns {boolean}
   * @description Returns true if the next schedule item should be triggered based on plugins
   */
  async shouldTriggerNextSchedule(scheduleItem) {
    if (!scheduleItem) return false;
    let liveStreamEnd = false;

    // Check if previous item has mobileRider that's still active (overrun)
    if (this.currentScheduleItem?.mobileRider) {
      const mobileRiderStore = this.plugins.get('mobileRider');
      if (mobileRiderStore) {
        const { sessionId } = this.currentScheduleItem.mobileRider;
        const isActive = mobileRiderStore.get(sessionId);
        const avoidingStreamEnd = this.testingManager.shouldAvoidStreamEnd();
        const shouldTreatAsActive = avoidingStreamEnd ? false : isActive;
        if (shouldTreatAsActive) {
          return false; // Wait for session to end
        }
        if (!avoidingStreamEnd && !isActive) {
          liveStreamEnd = true;
        }
      }
    }

    if (scheduleItem.mobileRider) {
      const timePassed = await this.hasToggleTimePassed(scheduleItem);
      if (!timePassed && !liveStreamEnd) return false;
    }

    // Check metadata conditions if present
    if (scheduleItem.metadata && Array.isArray(scheduleItem.metadata)) {
      const metadataStore = this.plugins.get('metadata');
      if (metadataStore) {
        // Require all metadata conditions to be met
        const allConditionMet = scheduleItem.metadata.every(({ key, expectedValue }) => {
          const value = metadataStore.get(key);
          const isEmpty = !value
            || (Array.isArray(value) && value.length === 0)
            || (typeof value === 'object' && Object.keys(value).length === 0);
          const isAnyVal = !expectedValue && !isEmpty;
          const matchesExpectedValue = expectedValue && value === expectedValue;

          return isAnyVal || matchesExpectedValue;
        });
        return allConditionMet;
      }
    }

    if (liveStreamEnd) return true;

    // If no plugins are blocking, check toggleTime
    return this.hasToggleTimePassed(scheduleItem);
  }

  /**
   * Advances through every schedule item that is already due, so a worker that fell
   * behind (sleep, background tab) lands on the latest due item in one tick. Each step
   * applies the same rules as a single tick: a live MR stream in the current item holds
   * it, inactive MR slots fall through and metadata conditions gate the next item.
   */
  async advanceToLatestDueItem() {
    await this.advancePastInactiveMrSlots();
    while (await this.shouldTriggerNextSchedule(this.nextScheduleItem)) {
      this.currentScheduleItem = { ...this.nextScheduleItem };
      this.nextScheduleItem = this.nextScheduleItem.next;
      await this.advancePastInactiveMrSlots();
    }
  }

  handleStreamTurnedOn(sessionId) {
    if (this.testingManager.shouldAvoidStreamEnd() || this.testingManager.isFrozen()) return;
    this.turnedOnIds.add(sessionId);
    // Polling stops on the last item, which may be where skipping this stream led.
    if (this.scheduleRoot && !this.isPolling) this.runTimer();
  }

  static isInSchedule(item, sessionId) {
    for (let pointer = item; pointer; pointer = pointer.next) {
      if (pointer.mobileRider?.sessionId === sessionId) return true;
    }
    return false;
  }

  /**
   * Goes back to a stream that was skipped as not live and turned on later, while its slot is
   * running: the tab was hidden or asleep when the slot started, the stream started late, or an
   * earlier stream ended and the ones after it were still off. A stream turned on before its slot
   * waits in turnedOnIds until the slot starts.
   */
  async returnToTurnedOnSlot() {
    if (!this.turnedOnIds.size) return;

    const currentTime = await this.getAuthoritativeTime();
    let slot = this.getStartScheduleItemByToggleTime(this.scheduleRoot, currentTime);
    // Untimed items have no slot of their own; the timed item before them is the running one.
    while (slot && !slot.toggleTime) slot = slot.prev;

    const isTurnedOn = this.turnedOnIds.has(slot?.mobileRider?.sessionId);
    const upcoming = slot ? slot.next : this.scheduleRoot;
    this.turnedOnIds.forEach((id) => {
      if (!TimingWorker.isInSchedule(upcoming, id)) this.turnedOnIds.delete(id);
    });
    if (!isTurnedOn || slot.metadata?.length) return;

    // Not reached yet (e.g. the previous stream is overrunning): the normal rules apply.
    for (let item = this.nextScheduleItem; item; item = item.next) {
      if (item === slot) return;
    }

    this.currentScheduleItem = { ...slot };
    this.nextScheduleItem = slot.next;
  }

  async runTimer() {
    this.isPolling = true;
    await this.returnToTurnedOnSlot();
    await this.advanceToLatestDueItem();

    // Only the item the schedule settled on is sent, not every item passed on the way
    const itemToSend = this.currentScheduleItem;

    // Send the item if it's different from what we previously sent
    const isSameItem = (itemToSend && this.previouslySentItem)
      && itemToSend.pathToFragment === this.previouslySentItem.pathToFragment;
    if (itemToSend && !isSameItem) {
      postMessage(itemToSend);
      this.previouslySentItem = itemToSend;
    }

    // Keep polling past the last item until the start position is validated: a wrong local clock
    // can run the first tick to the end, and the correction needs another tick to apply.
    if (!this.nextScheduleItem && !this.isValidatingPosition && !this.turnedOnIds.size) {
      this.isPolling = false;
      return;
    }

    // Stop polling only if time is frozen (timing param) - serverTime and avoidStreamEndFlag should continue polling
    if (this.testingManager.isFrozen()) {
      this.isPolling = false;
      return;
    }

    this.timerId = setTimeout(() => this.runTimer(), TimingWorker.getRandomInterval());
  }

  handleMessage(event) {
    const { schedule, plugins, testing, tabId } = event.data;

    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }

    // Initialize testing manager with testing data
    this.testingManager.init(testing);

    // Set the tabId from the message (required for plugin communication)
    if (!tabId) {
      throw new Error('tabId is required for worker initialization');
    }
    this.tabId = tabId;

    if (plugins) {
      // Recreate store interfaces from the data
      const pluginStores = new Map();
      Object.entries(plugins).forEach(([name, pluginInfo]) => {
        const store = new Map(Object.entries(pluginInfo.data));
        pluginStores.set(name, {
          get: (key) => store.get(key),
          set: (key, value) => store.set(key, value),
          getAll: () => Object.fromEntries(store),
        });
      });
      this.plugins = pluginStores;
      this.setupBroadcastChannels(this.plugins);
    }

    if (schedule) {
      // Initialize schedule with fast path for immediate first render
      this.initializeSchedule(schedule);
    }
  }

  /**
   * @param {Object} schedule - The schedule to initialize
   * @description Initializes the schedule synchronously for fast first render,
   * then validates position in background
   */
  async initializeSchedule(schedule) {
    this.scheduleRoot = schedule;
    // Fast path: Get best available time without blocking on API call
    const initialTime = this.getFastInitialTime();
    
    // Synchronously determine first schedule item
    const startItem = this.getStartScheduleItemByToggleTime(schedule, initialTime);
    this.nextScheduleItem = startItem || schedule;
    this.currentScheduleItem = startItem?.prev || null;
    this.previouslySentItem = null;

    if (!this.nextScheduleItem) return;

    // Start timer immediately - first tick will validate with authoritative time
    this.isValidatingPosition = true;
    this.runTimer();

    // Background validation: Ensure we're on the correct schedule item
    // This will self-correct within 0.5-1.5 seconds if wall clock was inaccurate
    this.validateSchedulePosition(schedule).catch(() => {
      // Validation failed - timer will still run and self-correct on next tick
    }).finally(() => {
      this.isValidatingPosition = false;
    });
  }

  /**
   * Validates schedule position against authoritative time
   * Corrects position if wall clock was significantly off
   * @param {Object} schedule - The schedule root
   */
  async validateSchedulePosition(schedule) {
    // Get authoritative time (may trigger API call)
    const authoritativeTime = await this.getAuthoritativeTime();
    
    // Find the correct schedule item based on authoritative time
    const correctItem = this.getStartScheduleItemByToggleTime(schedule, authoritativeTime);

    // If we're on the wrong item, correct it on next timer tick (compare by path, not reference,
    // because currentScheduleItem is always a spread copy and reference equality is always false)
    const isSamePosition = correctItem?.pathToFragment === this.currentScheduleItem?.pathToFragment;
    if (correctItem && !isSamePosition) {
      this.nextScheduleItem = correctItem;
    } else if (!correctItem && this.currentScheduleItem) {
      // Authoritative time says nothing qualifies yet — reset
      this.nextScheduleItem = schedule;
      this.currentScheduleItem = null;
      this.previouslySentItem = null;
    }
  }

  setupMessageHandler() {
    onmessage = (event) => this.handleMessage(event);
  }
}

// Initialize the worker
(() => new TimingWorker())();

export default TimingWorker;
