// Keep in sync with testing.js (classic worker cannot import ES modules)
class TestingManager {
  constructor() {
    this.timeOffset = 0;
    this.isTestMode = false;
    this.isFrozenTime = false;
    this.avoidStreamEndFlag = false;
  }

  init(testingData) {
    // Reset state
    this.isTestMode = false;
    this.isFrozenTime = false;
    this.timeOffset = 0;
    this.avoidStreamEndFlag = false;

    if (!testingData) return;

    // Handle avoidStreamEndFlag parameter
    if (testingData.avoidStreamEndFlag === 'true' || testingData.avoidStreamEndFlag === true) {
      this.avoidStreamEndFlag = true;
      this.isTestMode = true;
    }

    // Handle serverTime parameter (non-frozen time starting at specific timestamp)
    if (testingData.serverTime) {
      const serverTime = parseInt(testingData.serverTime, 10);

      if (!Number.isNaN(serverTime) && Number.isFinite(serverTime)) {
        this.isTestMode = true;
        this.isFrozenTime = false;
        const currentTime = new Date().getTime();
        this.timeOffset = serverTime - currentTime;
      } else {
        // Use console.log instead of window.lana in worker context
        console.log(`Invalid serverTime provided for testing: ${testingData.serverTime}`);
      }
    }

    // Handle toggleTime parameter (frozen time at specific timestamp)
    // This takes precedence over serverTime if both are provided
    if (testingData.toggleTime) {
      const toggleTime = parseInt(testingData.toggleTime, 10);

      if (!Number.isNaN(toggleTime) && Number.isFinite(toggleTime)) {
        this.isTestMode = true;
        this.isFrozenTime = true;
        const currentTime = new Date().getTime();
        this.timeOffset = toggleTime - currentTime;
      } else {
        // Use console.log instead of window.lana in worker context
        console.log(`Invalid toggleTime provided for testing: ${testingData.toggleTime}`);
      }
    }
  }

  adjustTime(currentTime) {
    return currentTime + this.timeOffset;
  }

  isTesting() {
    return this.isTestMode;
  }

  isFrozen() {
    return this.isFrozenTime;
  }

  shouldAvoidStreamEnd() {
    return this.avoidStreamEndFlag;
  }
}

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

    // Time management — keep aligned with worker.js
    this.cachedApiTime = null;
    this.lastApiCallPerformance = 0;
    this.apiCallInterval = 300000; // 5 minutes minimum between API calls
    this.cacheTtl = 600000; // 10 minutes cache TTL
    this.consecutiveFailures = 0;
    this.maxFailures = 3;
    this.backoffMultiplier = 2;
    this.maxBackoffInterval = 1800000; // 30 minutes max backoff
    this.maxAllowedDrift = 60000; // 1 minute max drift before cache invalidation

    this.setupMessageHandler();
  }

  setupBroadcastChannels(plugins) {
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

    const createPluginChannel = (channelName, pluginName, messageHandler) => {
      try {
        const channel = new BroadcastChannel(channelName);
        channel.onmessage = (event) => {
          const { tabId } = event.data;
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

    try {
      const timeChannel = new BroadcastChannel('time-cache-store');
      timeChannel.onmessage = (event) => {
        const { type, data } = event.data;
        if (type === 'time-update' && data) {
          const now = Date.now();
          const age = now - data.timestamp;

          if (age < this.cacheTtl && age >= 0) {
            if (data.performanceTimestamp !== undefined) {
              this.cachedApiTime = {
                time: data.time + age,
                timestamp: now,
                performanceTimestamp: performance.now(),
              };
              this.consecutiveFailures = 0;
            }
          }
        }
      };
      this.channels.set('timeCache', timeChannel);
    } catch {
      // BroadcastChannel not supported or failed - cross-tab time sync disabled
    }
  }

  getCachedTimeWithElapsed() {
    const elapsedMs = performance.now() - this.cachedApiTime.performanceTimestamp;
    return this.cachedApiTime.time + elapsedMs;
  }

  static parseToggleTime(toggleTime) {
    return typeof toggleTime === 'string' ? parseInt(toggleTime, 10) : toggleTime;
  }

  static async getCurrentTimeFromAPI() {
    try {
      const response = await fetch('https://time.akamai.com/');
      const data = await response.text();
      return Number.parseInt(data, 10) * 1000;
    } catch {
      return null;
    }
  }

  async getAuthoritativeTime() {
    const now = Date.now();
    const perfNow = performance.now();

    if (this.testingManager.isTesting()) {
      return now;
    }

    if (this.cachedApiTime) {
      const wallClockElapsed = now - this.cachedApiTime.timestamp;
      const monotonicElapsed = perfNow - this.cachedApiTime.performanceTimestamp;
      const drift = Math.abs(wallClockElapsed - monotonicElapsed);

      if (drift > this.maxAllowedDrift) {
        this.cachedApiTime = null;
      }
    }

    if (this.cachedApiTime && (now - this.cachedApiTime.timestamp) < this.cacheTtl) {
      return this.getCachedTimeWithElapsed();
    }

    const backoffInterval = Math.min(
      this.apiCallInterval * (this.backoffMultiplier ** this.consecutiveFailures),
      this.maxBackoffInterval,
    );

    const jitter = Math.random() * 0.3 * backoffInterval;
    const effectiveInterval = backoffInterval + jitter;

    const timeSinceLastCall = this.lastApiCallPerformance > 0
      ? perfNow - this.lastApiCallPerformance
      : Infinity;

    if (timeSinceLastCall < effectiveInterval) {
      return this.cachedApiTime ? this.getCachedTimeWithElapsed() : now;
    }

    try {
      const apiTime = await TimingWorker.getCurrentTimeFromAPI();
      this.lastApiCallPerformance = perfNow;

      if (apiTime !== null) {
        this.cachedApiTime = {
          time: apiTime,
          timestamp: now,
          performanceTimestamp: perfNow,
        };
        this.consecutiveFailures = 0;

        try {
          const timeChannel = this.channels.get('timeCache');
          if (timeChannel) {
            timeChannel.postMessage({
              type: 'time-update',
              data: this.cachedApiTime,
            });
          }
        } catch {
          // Broadcasting failed - not critical
        }

        return apiTime;
      }
      this.consecutiveFailures = Math.min(this.consecutiveFailures + 1, this.maxFailures);
    } catch {
      this.consecutiveFailures = Math.min(this.consecutiveFailures + 1, this.maxFailures);
    }

    if (this.cachedApiTime) {
      return this.getCachedTimeWithElapsed();
    }
    return now;
  }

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

  getFastInitialTime() {
    const hasRecentCache = this.cachedApiTime
      && (Date.now() - this.cachedApiTime.timestamp) < this.cacheTtl;

    if (hasRecentCache) {
      return this.getCachedTimeWithElapsed();
    }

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

  async hasToggleTimePassed(scheduleItem) {
    const { toggleTime } = scheduleItem;
    if (!toggleTime) return true;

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
          return false;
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
      this.initializeSchedule(schedule);
    }
  }

  async initializeSchedule(schedule) {
    this.scheduleRoot = schedule;
    const initialTime = this.getFastInitialTime();
    const startItem = this.getStartScheduleItemByToggleTime(schedule, initialTime);
    this.nextScheduleItem = startItem || schedule;
    this.currentScheduleItem = startItem?.prev || null;
    this.previouslySentItem = null;

    if (!this.nextScheduleItem) return;

    this.isValidatingPosition = true;
    this.runTimer();

    this.validateSchedulePosition(schedule).catch(() => {
      // Validation failed - timer will still run and self-correct on next tick
    }).finally(() => {
      this.isValidatingPosition = false;
    });
  }

  async validateSchedulePosition(schedule) {
    const authoritativeTime = await this.getAuthoritativeTime();
    const correctItem = this.getStartScheduleItemByToggleTime(schedule, authoritativeTime);

    const isSamePosition = correctItem?.pathToFragment === this.currentScheduleItem?.pathToFragment;
    if (correctItem && !isSamePosition) {
      this.nextScheduleItem = correctItem;
    } else if (!correctItem && this.currentScheduleItem) {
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
