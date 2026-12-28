import { expect } from '@esm-bundle/chai';
import sinon from 'sinon';
import TimingWorker from '../../../../event-libs/v1/features/timing-framework/worker.js';

// Mock BroadcastChannel
class MockBroadcastChannel {
  constructor(name) {
    this.name = name;
    this.onmessage = null;
  }

  postMessage(data) {
    if (this.onmessage) {
      this.onmessage({ data });
    }
  }
}

MockBroadcastChannel.prototype.close = () => {};

// Mock fetch
const mockFetch = sinon.stub();
window.fetch = mockFetch;

// Mock BroadcastChannel
window.BroadcastChannel = MockBroadcastChannel;

describe('TimingWorker', () => {
  let worker;
  let mockPostMessage;

  beforeEach(() => {
    // Reset mocks
    sinon.reset();
    mockPostMessage = sinon.stub();
    window.postMessage = mockPostMessage;

    // Create a new worker instance
    worker = new TimingWorker();
  });

  describe('getStartScheduleItemByToggleTime', () => {
    it('should return null if no toggleTime has passed', () => {
      const now = Date.now();
      const schedule = {
        toggleTime: now + 1000,
        next: null,
      };

      const result = worker.getStartScheduleItemByToggleTime(schedule, now);
      expect(result).to.be.null;
    });

    it('should return the last passed item if toggleTime has passed', () => {
      const now = Date.now();
      const schedule = {
        toggleTime: now - 2000,
        next: {
          toggleTime: now - 1000,
          next: {
            toggleTime: now + 1000,
            next: null,
          },
        },
      };

      const result = worker.getStartScheduleItemByToggleTime(schedule, now);
      expect(result).to.equal(schedule.next);
    });

    it('should use testing time when in testing mode', () => {
      const now = Date.now();
      const schedule = {
        toggleTime: now + 1000, // Future time
        next: null,
      };

      // Set up testing mode with a time offset that makes the current time
      // appear to be in the future
      worker.testingManager.init({ toggleTime: now + 2000 });

      const result = worker.getStartScheduleItemByToggleTime(schedule, now);
      // Should return the schedule item because the testing time is in the future
      expect(result).to.equal(schedule);
    });

    it('should return null when testing time is before all toggleTimes', () => {
      const now = Date.now();
      const schedule = {
        toggleTime: now - 1000, // Past time relative to wall clock
        next: {
          toggleTime: now + 1000, // Future time
          next: null,
        },
      };

      // Set up testing mode with a time offset that makes the adjusted time
      // earlier than all toggleTimes
      worker.testingManager.init({ toggleTime: now - 2000 });

      const result = worker.getStartScheduleItemByToggleTime(schedule, now);
      // Adjusted time (now - 2000) is before first toggleTime (now - 1000),
      // so nothing qualifies
      expect(result).to.be.null;
    });

    it('should skip items with no toggleTime and return the last item with a passed toggleTime', () => {
      const now = Date.now();
      const item2 = { toggleTime: now + 1000, next: null };
      const item1 = { toggleTime: now - 1000, next: item2 };
      const item0 = { next: item1 }; // no toggleTime — represents pre-event state

      const result = worker.getStartScheduleItemByToggleTime(item0, now);
      expect(result).to.equal(item1);
    });

    it('should return the no-toggleTime item when no subsequent toggleTime has passed', () => {
      const now = Date.now();
      const item1 = { toggleTime: now + 1000, next: null };
      const item0 = { next: item1 }; // no toggleTime

      const result = worker.getStartScheduleItemByToggleTime(item0, now);
      expect(result).to.equal(item0);
    });
  });

  describe('shouldTriggerNextSchedule', () => {
    it('should return false if scheduleItem is null', async () => {
      const result = await worker.shouldTriggerNextSchedule(null);
      expect(result).to.be.false;
    });

    it('should handle mobileRider overrun scenario', async () => {
      const currentItem = { mobileRider: { sessionId: 'session1' } };
      const nextItem = { pathToFragment: '/next' };

      worker.currentScheduleItem = currentItem;
      worker.plugins.set('mobileRider', new Map([['session1', true]]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.false;
    });

    it('should trigger next item after prior mobileRider stream ended even when toggleTime is in the future', async () => {
      const currentItem = { mobileRider: { sessionId: 'session1' } };
      const nextItem = {
        toggleTime: Date.now() + 600000,
        pathToFragment: '/next',
      };

      worker.currentScheduleItem = currentItem;
      worker.plugins.set('mobileRider', new Map([['session1', false]]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.true;
    });

    it('should advance to next MR slot when prior stream ended even if next toggleTime is in the future', async () => {
      const nextItem = {
        toggleTime: Date.now() + 600000,
        pathToFragment: '/session2',
        mobileRider: { sessionId: 'session2' },
      };

      worker.currentScheduleItem = {
        mobileRider: { sessionId: 'session1' },
        pathToFragment: '/session1',
      };
      worker.plugins.set('mobileRider', new Map([
        ['session1', false],
        ['session2', true],
      ]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.true;
    });

    it('should skip inactive MR slots on load and post the next fragment', async () => {
      worker.currentScheduleItem = { pathToFragment: '/prev' };
      worker.nextScheduleItem = {
        mobileRider: { sessionId: 'session1' },
        pathToFragment: '/mr-ended',
        next: {
          pathToFragment: '/next',
          next: null,
        },
      };
      worker.plugins.set('mobileRider', new Map([['session1', false]]));

      await worker.runTimer();

      expect(mockPostMessage.calledOnce).to.be.true;
      expect(mockPostMessage.firstCall.args[0].pathToFragment).to.equal('/next');
    });

    it('should handle mobileRider underrun scenario', async () => {
      const nextItem = {
        mobileRider: { sessionId: 'session1' },
        pathToFragment: '/next',
      };

      worker.plugins.set('mobileRider', new Map([['session1', false]]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.true;
    });

    it('should handle metadata conditions', async () => {
      const nextItem = {
        metadata: [{ key: 'testKey', expectedValue: 'expected' }],
        pathToFragment: '/next',
      };

      worker.plugins.set('metadata', new Map([['testKey', 'expected']]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.true;
    });

    it('should handle multiple metadata conditions', async () => {
      const nextItem = {
        metadata: [
          { key: 'testKey1', expectedValue: 'expected1' },
          { key: 'testKey2', expectedValue: 'expected2' },
        ],
        pathToFragment: '/next',
      };

      worker.plugins.set('metadata', new Map([
        ['testKey1', 'wrong'],
        ['testKey2', 'expected2'],
      ]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.false;
    });

    it('should trigger when all metadata conditions are met', async () => {
      const nextItem = {
        metadata: [
          { key: 'testKey1', expectedValue: 'expected1' },
          { key: 'testKey2', expectedValue: 'expected2' },
        ],
        pathToFragment: '/next',
      };

      worker.plugins.set('metadata', new Map([
        ['testKey1', 'expected1'],
        ['testKey2', 'expected2'],
      ]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.true;
    });

    it('should not trigger when no metadata conditions are met', async () => {
      const nextItem = {
        metadata: [
          { key: 'testKey1', expectedValue: 'expected1' },
          { key: 'testKey2', expectedValue: 'expected2' },
        ],
        pathToFragment: '/next',
      };

      worker.plugins.set('metadata', new Map([
        ['testKey1', 'wrong1'],
        ['testKey2', 'wrong2'],
      ]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.false;
    });

    it('should fall back to toggleTime if no plugins are blocking', async () => {
      const now = Date.now();
      const nextItem = {
        toggleTime: now - 1000,
        pathToFragment: '/next',
      };

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.true;
    });

    it('should not underrun future MR slot before toggleTime even when next stream ended', async () => {
      const nextItem = {
        toggleTime: Date.now() + 600000,
        pathToFragment: '/future-session',
        mobileRider: { sessionId: 'session2' },
      };

      worker.testingManager.init(null);
      worker.currentScheduleItem = {
        mobileRider: { sessionId: 'session1' },
        pathToFragment: '/current-session',
      };
      worker.plugins.set('mobileRider', new Map([
        ['session1', true],
        ['session2', false],
      ]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.false;
    });

    it('should not trigger future MR slot when avoidStreamEndFlag is set', async () => {
      const now = Date.now();
      const nextItem = {
        toggleTime: now + 600000,
        pathToFragment: '/future-session',
        mobileRider: { sessionId: 'session2' },
      };

      worker.testingManager.init({ avoidStreamEndFlag: true });
      worker.currentScheduleItem = {
        mobileRider: { sessionId: 'session1' },
        pathToFragment: '/current-session',
      };
      worker.plugins.set('mobileRider', new Map([
        ['session1', true],
        ['session2', true],
      ]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.false;
    });

    it('should trigger next item when prior MR stream ended naturally and toggleTime is in future', async () => {
      const nextItem = {
        toggleTime: Date.now() + 600000,
        pathToFragment: '/next',
      };

      worker.testingManager.init(null);
      worker.currentScheduleItem = {
        mobileRider: { sessionId: 'session1' },
        pathToFragment: '/current-session',
      };
      worker.plugins.set('mobileRider', new Map([['session1', false]]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.true;
    });

    it('should not set liveStreamEnd when avoidStreamEndFlag is set on current MR item', async () => {
      const now = Date.now();
      const nextItem = {
        toggleTime: now + 600000,
        pathToFragment: '/future',
      };

      worker.testingManager.init({ avoidStreamEndFlag: true });
      worker.currentScheduleItem = {
        mobileRider: { sessionId: 'session1' },
        pathToFragment: '/current',
      };
      worker.plugins.set('mobileRider', new Map([['session1', true]]));

      const result = await worker.shouldTriggerNextSchedule(nextItem);
      expect(result).to.be.false;
    });
  });

  describe('handleMessage', () => {
    it('should set up plugins and channels', async () => {
      const plugins = {
        metadata: {
          type: 'metadata',
          data: { key1: 'value1' },
        },
        mobileRider: {
          type: 'mobileRider',
          data: { session1: true },
        },
      };

      await worker.handleMessage({
        data: {
          tabId: 'test-tab-id',
          plugins,
          schedule: { toggleTime: Date.now() },
        },
      });

      expect(worker.plugins.size).to.equal(2);
      expect(worker.channels.size).to.equal(3); // metadata, mobileRider, timeCache
    });
  });

  describe('getAuthoritativeTime', () => {
    let perfStub;

    beforeEach(() => {
      // Reset the worker's time management properties
      worker.cachedApiTime = null;
      worker.lastApiCall = 0;
      worker.lastApiCallPerformance = 0;
      perfStub = sinon.stub(performance, 'now');
    });

    afterEach(() => {
      if (perfStub) perfStub.restore();
    });

    it('should return cached API time if valid', async () => {
      const now = Date.now();
      const apiTime = now - 1000; // API time is 1 second behind
      perfStub.returns(30000); // 30 seconds elapsed
      worker.cachedApiTime = { time: apiTime, timestamp: now - 30000, performanceTimestamp: 0 };

      const result = await worker.getAuthoritativeTime();
      expect(result).to.be.closeTo(apiTime + 30000, 100); // Allow 100ms tolerance
    });

    it('should call API if cache is expired', async () => {
      const now = Date.now();
      const apiTime = now - 1000;
      perfStub.returns(1000);
      // 700 seconds ago (expired)
      worker.cachedApiTime = { time: apiTime, timestamp: now - 700000, performanceTimestamp: 0 };
      worker.lastApiCall = now - 400000; // 400 seconds ago
      worker.lastApiCallPerformance = 0;

      // Mock successful API response
      mockFetch.resolves({ text: () => Promise.resolve(Math.floor(apiTime / 1000).toString()) });

      const result = await worker.getAuthoritativeTime();
      expect(mockFetch.called).to.be.true;
      // The result should be close to the API time
      // but we need to account for the time elapsed during the test
      expect(result).to.be.closeTo(apiTime, 1000);
    });

    it('should not call API if rate limit not reached', async () => {
      const now = Date.now();
      perfStub.returns(100000); // 100 seconds
      // 100 seconds ago (rate limit not reached for 5 min interval)
      worker.lastApiCall = now - 100000;
      worker.lastApiCallPerformance = 1000; // Set to non-zero so rate limit is enforced

      const result = await worker.getAuthoritativeTime();
      expect(mockFetch.called).to.be.false;
      expect(result).to.be.closeTo(now, 100);
    });

    it('should fall back to local time if API fails', async () => {
      const now = Date.now();
      perfStub.returns(40000);
      worker.lastApiCall = now - 400000; // 400 seconds ago to trigger API call
      worker.lastApiCallPerformance = 0;

      // Mock failed API response
      mockFetch.rejects(new Error('Network error'));

      const result = await worker.getAuthoritativeTime();
      expect(result).to.be.closeTo(now, 100);
    });

    it('should use cached time if API returns null', async () => {
      const now = Date.now();
      const apiTime = now - 1000;
      perfStub.returns(30000);
      worker.cachedApiTime = { time: apiTime, timestamp: now - 30000, performanceTimestamp: 0 };
      worker.lastApiCall = now - 400000; // Force API call
      worker.lastApiCallPerformance = 0;

      // Mock API returning null
      mockFetch.resolves({ text: () => Promise.resolve('invalid') });

      const result = await worker.getAuthoritativeTime();
      expect(result).to.be.closeTo(apiTime + 30000, 100);
    });

    it('should implement progressive backoff on failures', async () => {
      const now = Date.now();
      perfStub.returns(400000);
      worker.lastApiCall = now - 400000; // 400 seconds ago
      worker.lastApiCallPerformance = 0;
      worker.consecutiveFailures = 0; // Start with no failures

      // Mock failed API response
      mockFetch.rejects(new Error('Network error'));

      await worker.getAuthoritativeTime();
      expect(worker.consecutiveFailures).to.equal(1);
    });

    it('should reset failure count on successful API call', async () => {
      const now = Date.now();
      const apiTime = now - 1000;
      perfStub.returns(400000);
      worker.lastApiCall = now - 400000; // 400 seconds ago
      worker.lastApiCallPerformance = 0;
      worker.consecutiveFailures = 0; // Start with no failures to ensure API call happens

      // Mock successful API response
      mockFetch.resolves({ text: () => Promise.resolve(Math.floor(apiTime / 1000).toString()) });

      await worker.getAuthoritativeTime();
      expect(worker.consecutiveFailures).to.equal(0);
    });

    it('should broadcast time updates to other tabs', async () => {
      const now = Date.now();
      const apiTime = now - 1000;
      perfStub.returns(400000);
      worker.lastApiCall = now - 400000; // 400 seconds ago
      worker.lastApiCallPerformance = 0;

      // Mock successful API response
      mockFetch.resolves({ text: () => Promise.resolve(Math.floor(apiTime / 1000).toString()) });

      // Mock the time cache channel
      const mockChannel = { postMessage: sinon.stub() };
      worker.channels.set('timeCache', mockChannel);

      await worker.getAuthoritativeTime();
      expect(mockChannel.postMessage.called).to.be.true;
      expect(mockChannel.postMessage.firstCall.args[0]).to.deep.equal({
        type: 'time-update',
        data: worker.cachedApiTime,
      });
    });
  });

  describe('runTimer with testing', () => {
    it('should stop polling when in testing mode', async () => {
      const clock = sinon.useFakeTimers();

      // Set up testing mode
      worker.testingManager.init({ toggleTime: Date.now() + 1000 });

      // Set up a schedule item that should trigger
      worker.nextScheduleItem = {
        toggleTime: Date.now() - 1000,
        pathToFragment: '/test',
      };
      worker.currentScheduleItem = { pathToFragment: '/current' };

      // Run timer
      await worker.runTimer();

      // Verify no setTimeout was called (polling stopped)
      expect(worker.timerId).to.be.null;

      clock.restore();
    });

    it('should continue polling when not in testing mode', async () => {
      const clock = sinon.useFakeTimers();

      // Set up non-testing mode
      worker.testingManager.init(null);

      // Set up a schedule item
      worker.nextScheduleItem = {
        toggleTime: Date.now() + 1000,
        pathToFragment: '/test',
        next: { toggleTime: Date.now() + 2000, pathToFragment: '/next' },
      };
      worker.currentScheduleItem = { pathToFragment: '/current' };

      // Run timer
      await worker.runTimer();

      // Verify setTimeout was called (polling continues)
      expect(worker.timerId).to.not.be.null;

      clock.restore();
    });
  });

  describe('BroadcastChannel handling', () => {
    it('should only process messages from the same tab', () => {
      const metadataWorker = new TimingWorker();

      // Initialize the worker with a tabId and plugins
      metadataWorker.handleMessage({
        data: {
          tabId: 'test-tab-id',
          plugins: {
            metadata: {
              type: 'metadata',
              data: {},
            },
          },
          schedule: { toggleTime: Date.now() },
        },
      });

      // Get the store from the worker's plugins
      const metadataStore = metadataWorker.plugins.get('metadata');
      const channel = metadataWorker.channels.get('metadata');

      // Send message from different tab
      channel.postMessage({
        tabId: 'different-tab-id',
        key: 'testKey',
        value: 'testValue',
      });

      // Value should not be set
      expect(metadataStore.get('testKey')).to.be.undefined;

      // Send message from same tab
      channel.postMessage({
        tabId: metadataWorker.tabId,
        key: 'testKey',
        value: 'testValue',
      });

      // Value should be set
      expect(metadataStore.get('testKey')).to.equal('testValue');
    });

    it('should handle mobile rider messages with tab isolation', () => {
      const riderWorker = new TimingWorker();

      // Initialize the worker with a tabId and plugins
      riderWorker.handleMessage({
        data: {
          tabId: 'test-tab-id',
          plugins: {
            mobileRider: {
              type: 'mobileRider',
              data: {},
            },
          },
          schedule: { toggleTime: Date.now() },
        },
      });

      // Get the store from the worker's plugins
      const mobileRiderStore = riderWorker.plugins.get('mobileRider');
      const channel = riderWorker.channels.get('mobileRider');

      // Send message from different tab
      channel.postMessage({
        tabId: 'different-tab-id',
        sessionId: 'session1',
        isActive: true,
      });

      // Session should not be set
      expect(mobileRiderStore.get('session1')).to.be.undefined;

      // Send message from same tab
      channel.postMessage({
        tabId: riderWorker.tabId,
        sessionId: 'session1',
        isActive: true,
      });

      // Session should be set
      expect(mobileRiderStore.get('session1')).to.be.true;
    });
  });

  describe('Clock drift detection', () => {
    let perfStub;

    beforeEach(() => {
      perfStub = sinon.stub(performance, 'now');
      worker.cachedApiTime = null;
      worker.lastApiCall = 0;
      worker.lastApiCallPerformance = 0;
    });

    afterEach(() => {
      perfStub.restore();
    });

    it('should detect clock jump forward and invalidate cache', async () => {
      const now = Date.now();
      const apiTime = now - 1000;

      // Set up initial cache
      perfStub.returns(1000); // performance.now() = 1s
      worker.cachedApiTime = {
        time: apiTime,
        timestamp: now,
        performanceTimestamp: 1000,
      };

      // Simulate clock jump forward by 10 minutes
      const futureTime = now + 600000; // 10 minutes later
      sinon.stub(Date, 'now').returns(futureTime);
      perfStub.returns(2000); // performance.now() only advanced 1s

      // Drift: wallClock = 600s, monotonic = 1s, drift = 599s > 60s threshold
      await worker.getAuthoritativeTime();

      // Cache should be invalidated due to drift
      expect(worker.cachedApiTime).to.be.null;

      Date.now.restore();
    });

    it('should detect clock jump backward and invalidate cache', async () => {
      const now = Date.now();
      const apiTime = now - 1000;

      // Set up initial cache
      perfStub.returns(1000);
      worker.cachedApiTime = {
        time: apiTime,
        timestamp: now,
        performanceTimestamp: 1000,
      };

      // Simulate clock jump backward by 10 minutes
      const pastTime = now - 600000;
      sinon.stub(Date, 'now').returns(pastTime);
      perfStub.returns(2000); // performance.now() moved forward normally

      // Drift: wallClock = -600s, monotonic = 1s, drift = 601s > 60s threshold
      await worker.getAuthoritativeTime();

      // Cache should be invalidated due to drift
      expect(worker.cachedApiTime).to.be.null;

      Date.now.restore();
    });

    it('should use monotonic time for elapsed calculations when no drift', async () => {
      const now = Date.now();
      const apiTime = now - 1000;

      // Set up cache with known values
      perfStub.returns(1000);
      worker.cachedApiTime = {
        time: apiTime,
        timestamp: now,
        performanceTimestamp: 1000,
      };

      // Advance performance.now() by 5 seconds
      perfStub.returns(6000);

      const result = await worker.getAuthoritativeTime();

      // Result should be apiTime + 5000ms (monotonic elapsed time)
      expect(result).to.equal(apiTime + 5000);
    });

    it('should handle small acceptable clock drift', async () => {
      const now = Date.now();
      const apiTime = now - 1000;

      // Set up cache
      perfStub.returns(1000);
      worker.cachedApiTime = {
        time: apiTime,
        timestamp: now,
        performanceTimestamp: 1000,
      };

      // Simulate small drift (30 seconds - below 60s threshold)
      const slightlyOffTime = now + 30000;
      sinon.stub(Date, 'now').returns(slightlyOffTime);
      perfStub.returns(31000); // performance.now() advanced 30s

      // Drift: wallClock = 30s, monotonic = 30s, drift = 0s (acceptable)
      const result = await worker.getAuthoritativeTime();

      // Cache should still be valid
      expect(worker.cachedApiTime).to.not.be.null;
      expect(result).to.equal(apiTime + 30000);

      Date.now.restore();
    });

    it('should use performance.now() for rate limiting checks', async () => {
      const now = Date.now();

      // Set last API call timestamp
      perfStub.returns(1000);
      worker.lastApiCallPerformance = 1000;
      worker.lastApiCall = now;

      // Advance performance.now() by 2 minutes (120 seconds)
      perfStub.returns(121000);

      // Mock API to ensure it's not called (rate limit not reached - need 5 min)
      mockFetch.resolves({ text: () => Promise.resolve('1234567890') });

      await worker.getAuthoritativeTime();

      // API should not be called because rate limit not reached
      expect(mockFetch.called).to.be.false;
    });

    it('should handle cache invalidation and force fresh API call', async () => {
      const now = Date.now();
      const apiTime = now - 1000;

      // Set up cache with drift
      perfStub.returns(1000);
      worker.cachedApiTime = {
        time: apiTime,
        timestamp: now,
        performanceTimestamp: 1000,
      };
      worker.lastApiCallPerformance = 0; // Allow API call

      // Simulate extreme drift
      const driftedTime = now + 1000000; // Way in future
      sinon.stub(Date, 'now').returns(driftedTime);
      perfStub.returns(2000);

      // Mock successful API response
      const newApiTime = driftedTime;
      mockFetch.resolves({ text: () => Promise.resolve(Math.floor(newApiTime / 1000).toString()) });

      await worker.getAuthoritativeTime();

      // API should have been called due to cache invalidation
      expect(mockFetch.called).to.be.true;

      Date.now.restore();
    });
  });

  describe('Shared cache validation', () => {
    let perfStub;
    let sharedWorker;

    beforeEach(() => {
      perfStub = sinon.stub(performance, 'now');
      // Create a new worker for these tests
      sharedWorker = new TimingWorker();
    });

    afterEach(() => {
      perfStub.restore();
    });

    it('should accept valid time updates from other tabs', async () => {
      const now = Date.now();
      const apiTime = now - 1000;

      perfStub.returns(5000);

      // Initialize worker - setupBroadcastChannels requires plugins to be provided
      sharedWorker.handleMessage({
        data: {
          tabId: 'test-tab-id',
          plugins: {}, // Empty plugins to trigger setupBroadcastChannels
          schedule: { toggleTime: Date.now() },
        },
      });

      // Wait for async initialization
      await new Promise((resolve) => { setTimeout(resolve, 0); });

      const timeChannel = sharedWorker.channels.get('timeCache');
      expect(timeChannel).to.exist;

      // Simulate receiving a time update from another tab
      if (timeChannel && timeChannel.onmessage) {
        timeChannel.onmessage({
          data: {
            type: 'time-update',
            data: {
              time: apiTime,
              timestamp: now - 5000, // 5 seconds old
              performanceTimestamp: 1000,
            },
          },
        });
      }

      // Cache should be updated with adjusted time
      expect(sharedWorker.cachedApiTime).to.not.be.null;
      expect(sharedWorker.cachedApiTime.performanceTimestamp).to.equal(5000);
    });

    it('should reject expired time updates', async () => {
      const now = Date.now();
      const apiTime = now - 1000000;

      perfStub.returns(5000);

      sharedWorker.handleMessage({
        data: {
          tabId: 'test-tab-id',
          plugins: {},
          schedule: { toggleTime: Date.now() },
        },
      });

      await new Promise((resolve) => { setTimeout(resolve, 0); });

      const timeChannel = sharedWorker.channels.get('timeCache');

      // Simulate receiving an expired time update (15 minutes old, TTL is 10 min)
      if (timeChannel && timeChannel.onmessage) {
        timeChannel.onmessage({
          data: {
            type: 'time-update',
            data: {
              time: apiTime,
              timestamp: now - 900000, // 15 minutes old
              performanceTimestamp: 1000,
            },
          },
        });
      }

      // Cache should not be updated
      expect(sharedWorker.cachedApiTime).to.be.null;
    });

    it('should reject time updates with negative age', async () => {
      const now = Date.now();
      const apiTime = now + 1000;

      perfStub.returns(5000);

      sharedWorker.handleMessage({
        data: {
          tabId: 'test-tab-id',
          plugins: {},
          schedule: { toggleTime: Date.now() },
        },
      });

      await new Promise((resolve) => { setTimeout(resolve, 0); });

      const timeChannel = sharedWorker.channels.get('timeCache');

      // Simulate receiving a time update from the future
      if (timeChannel && timeChannel.onmessage) {
        timeChannel.onmessage({
          data: {
            type: 'time-update',
            data: {
              time: apiTime,
              timestamp: now + 60000, // 1 minute in future
              performanceTimestamp: 1000,
            },
          },
        });
      }

      // Cache should not be updated
      expect(sharedWorker.cachedApiTime).to.be.null;
    });

    it('should reject legacy format time updates without performanceTimestamp', async () => {
      const now = Date.now();
      const apiTime = now - 1000;

      perfStub.returns(5000);

      sharedWorker.handleMessage({
        data: {
          tabId: 'test-tab-id',
          plugins: {},
          schedule: { toggleTime: Date.now() },
        },
      });

      await new Promise((resolve) => { setTimeout(resolve, 0); });

      const timeChannel = sharedWorker.channels.get('timeCache');

      // Simulate receiving a legacy format time update
      if (timeChannel && timeChannel.onmessage) {
        timeChannel.onmessage({
          data: {
            type: 'time-update',
            data: {
              time: apiTime,
              timestamp: now - 5000,
              // No performanceTimestamp
            },
          },
        });
      }

      // Cache should not be updated for safety
      expect(sharedWorker.cachedApiTime).to.be.null;
    });
  });

  describe('No conditions met behavior', () => {
    it('should not send any message when currentScheduleItem is null', async () => {
      const clock = sinon.useFakeTimers();
      const perfStub = sinon.stub(performance, 'now');
      perfStub.returns(1000);

      worker.testingManager.init(null);
      worker.nextScheduleItem = {
        toggleTime: Date.now() + 10000,
        pathToFragment: '/future-item',
        next: { toggleTime: Date.now() + 20000, pathToFragment: '/later', next: null },
      };
      worker.currentScheduleItem = null;
      worker.previouslySentItem = null;

      await worker.runTimer();

      expect(mockPostMessage.called).to.be.false;
      expect(worker.timerId).to.not.be.null;

      clock.restore();
      perfStub.restore();
    });

    it('should set currentScheduleItem to null when no toggleTime has passed', () => {
      const now = Date.now();
      const schedule = {
        toggleTime: now + 10000,
        pathToFragment: '/future',
        next: null,
        prev: null,
      };

      const runTimerStub = sinon.stub(worker, 'runTimer');

      worker.initializeSchedule(schedule);

      expect(worker.nextScheduleItem).to.equal(schedule);
      expect(worker.currentScheduleItem).to.be.null;

      runTimerStub.restore();
    });
  });

  describe('Last schedule item handling', () => {
    it('should stop polling when last schedule item is reached', async () => {
      const clock = sinon.useFakeTimers();
      const perfStub = sinon.stub(performance, 'now');
      perfStub.returns(1000);

      // Set up schedule with last item having no next
      worker.nextScheduleItem = { toggleTime: Date.now() - 1000, pathToFragment: '/last-item', next: null };
      worker.currentScheduleItem = { pathToFragment: '/previous-item' };

      // Run timer
      await worker.runTimer();

      // nextScheduleItem should now be null (moved to next which is null)
      expect(worker.nextScheduleItem).to.be.null;

      // Timer should not be set (polling stopped)
      expect(worker.timerId).to.be.null;

      clock.restore();
      perfStub.restore();
    });

    it('should send the last schedule item before stopping', async () => {
      const clock = sinon.useFakeTimers();
      const perfStub = sinon.stub(performance, 'now');
      perfStub.returns(1000);

      // Set up schedule with last item
      worker.nextScheduleItem = { toggleTime: Date.now() - 1000, pathToFragment: '/final-content', next: null };
      worker.currentScheduleItem = { pathToFragment: '/previous' };
      worker.previouslySentItem = null;

      // Run timer
      await worker.runTimer();

      // Should have posted the final item
      expect(mockPostMessage.called).to.be.true;
      expect(mockPostMessage.firstCall.args[0].pathToFragment).to.equal('/final-content');

      clock.restore();
      perfStub.restore();
    });

    it('should not send duplicate messages when staying on last item', async () => {
      const clock = sinon.useFakeTimers();
      const perfStub = sinon.stub(performance, 'now');
      perfStub.returns(1000);

      const lastItem = { pathToFragment: '/final-content', next: null };

      // Set up as if we're already on the last item
      worker.nextScheduleItem = null;
      worker.currentScheduleItem = lastItem;
      worker.previouslySentItem = lastItem;

      // Run timer
      await worker.runTimer();

      // Should not post message again (same item)
      expect(mockPostMessage.called).to.be.false;

      // Polling should have stopped
      expect(worker.timerId).to.be.null;

      clock.restore();
      perfStub.restore();
    });

    it('should continue polling when not on last item', async () => {
      const clock = sinon.useFakeTimers();
      const perfStub = sinon.stub(performance, 'now');
      perfStub.returns(1000);

      // Set up schedule with items remaining
      const futureTime1 = Date.now() + 1000;
      const futureTime2 = Date.now() + 2000;
      worker.nextScheduleItem = {
        toggleTime: futureTime1,
        pathToFragment: '/next-item',
        next: { toggleTime: futureTime2, pathToFragment: '/after-next', next: null },
      };
      worker.currentScheduleItem = { pathToFragment: '/current' };

      // Run timer
      await worker.runTimer();

      // Timer should be set (polling continues)
      expect(worker.timerId).to.not.be.null;

      clock.restore();
      perfStub.restore();
    });
  });

  describe('runTimer catch-up to the latest due item', () => {
    let clock;
    let perfStub;

    const link = (items) => {
      items.forEach((item, i) => {
        item.prev = items[i - 1] || null;
        item.next = items[i + 1] || null;
      });
      return items;
    };

    beforeEach(() => {
      clock = sinon.useFakeTimers();
      perfStub = sinon.stub(performance, 'now').returns(1000);
      worker.testingManager.init(null);
      worker.currentScheduleItem = null;
      worker.previouslySentItem = null;
    });

    afterEach(() => {
      clock.restore();
      perfStub.restore();
    });

    it('should send only the third item when the clock is past three timed items', async () => {
      const now = Date.now();
      const [first] = link([
        { toggleTime: now - 3000, pathToFragment: '/first' },
        { toggleTime: now - 2000, pathToFragment: '/second' },
        { toggleTime: now - 1000, pathToFragment: '/third' },
        { toggleTime: now + 60000, pathToFragment: '/future' },
      ]);
      worker.nextScheduleItem = first;

      await worker.runTimer();

      expect(mockPostMessage.callCount).to.equal(1);
      expect(mockPostMessage.firstCall.args[0].pathToFragment).to.equal('/third');
      expect(worker.currentScheduleItem.pathToFragment).to.equal('/third');
      expect(worker.nextScheduleItem.pathToFragment).to.equal('/future');
    });

    it('should hold a due MR item while its stream is live', async () => {
      const now = Date.now();
      const [first] = link([
        { toggleTime: now - 3000, pathToFragment: '/pre' },
        { toggleTime: now - 2000, pathToFragment: '/live', mobileRider: { sessionId: 'live1' } },
        { toggleTime: now - 1000, pathToFragment: '/post' },
      ]);
      worker.nextScheduleItem = first;
      worker.plugins.set('mobileRider', new Map([['live1', true]]));

      await worker.runTimer();

      expect(mockPostMessage.callCount).to.equal(1);
      expect(mockPostMessage.firstCall.args[0].pathToFragment).to.equal('/live');
      expect(worker.nextScheduleItem.pathToFragment).to.equal('/post');
    });

    // /live overruns into the slot of /next, whose stream isn't live; /later is hours away.
    const overrunIntoDeadSlot = () => {
      const now = Date.now();
      return link([
        { toggleTime: now - 3000, pathToFragment: '/pre' },
        { toggleTime: now - 2000, pathToFragment: '/live', mobileRider: { sessionId: 'live1' } },
        { toggleTime: now - 1000, pathToFragment: '/next', mobileRider: { sessionId: 'next1' } },
        { toggleTime: now + 6 * 3600000, pathToFragment: '/later' },
      ]);
    };

    it('should hold a live MR item when the next due MR item is not live, until its stream ends', async () => {
      const [first] = overrunIntoDeadSlot();
      const store = new Map([['live1', true], ['next1', false]]);
      worker.nextScheduleItem = first;
      worker.plugins.set('mobileRider', store);

      await worker.runTimer();
      await worker.runTimer();

      expect(mockPostMessage.args.map(([item]) => item.pathToFragment)).to.deep.equal(['/live']);
      expect(worker.nextScheduleItem.pathToFragment).to.equal('/next');

      store.set('live1', false);
      await worker.runTimer();

      expect(mockPostMessage.args.map(([item]) => item.pathToFragment)).to.deep.equal(['/live', '/later']);
    });

    it('should hold the live MR item on page load when positioned on a due MR item that is not live', async () => {
      const [first] = overrunIntoDeadSlot();
      worker.plugins.set('mobileRider', new Map([['live1', true], ['next1', false]]));
      worker.testingManager.init({ serverTime: String(Date.now()) });

      await worker.initializeSchedule(first);
      await clock.tickAsync(3000);

      expect(mockPostMessage.args.map(([item]) => item.pathToFragment)).to.deep.equal(['/live']);
    });

    it('should recover the position when a fast local clock ran the first tick to the end of the schedule', async () => {
      const MIN = 60000;
      const realTime = Date.parse('2026-11-10T12:00:00Z');
      const [first] = link([
        { toggleTime: realTime - 60 * MIN, pathToFragment: '/pre' },
        { toggleTime: realTime + 15 * MIN, pathToFragment: '/s1', mobileRider: { sessionId: 's1' } },
        { toggleTime: realTime + 45 * MIN, pathToFragment: '/s2', mobileRider: { sessionId: 's2' } },
        { toggleTime: realTime + 75 * MIN, pathToFragment: '/s3', mobileRider: { sessionId: 's3' } },
        { toggleTime: realTime + 105 * MIN, pathToFragment: '/post' },
      ]);
      worker.plugins.set('mobileRider', new Map([['s1', false], ['s2', false], ['s3', false]]));
      // The first tick's time request returns before the one that validates the start position.
      const timeResponse = { text: async () => String(realTime / 1000) };
      mockFetch.onFirstCall().resolves(timeResponse);
      mockFetch.callsFake(() => new Promise((resolve) => { setTimeout(() => resolve(timeResponse), 200); }));
      clock.setSystemTime(realTime + 50 * MIN);

      worker.initializeSchedule(first);
      await clock.tickAsync(5000);

      expect(mockPostMessage.lastCall.args[0].pathToFragment).to.equal('/pre');
      expect(worker.nextScheduleItem.pathToFragment).to.equal('/s1');
    });

    it('should stop polling on the last item once the start position is validated', async () => {
      const [first] = link([{ toggleTime: 0, pathToFragment: '/only' }]);
      worker.testingManager.init({ serverTime: String(Date.now()) });

      worker.initializeSchedule(first);
      await clock.tickAsync(5000);

      expect(mockPostMessage.callCount).to.equal(1);
      expect(clock.countTimers()).to.equal(0);
    });

    it('should ignore a live stream and follow toggleTime with avoidStreamEndFlag', async () => {
      const [first] = overrunIntoDeadSlot();
      worker.nextScheduleItem = first;
      worker.plugins.set('mobileRider', new Map([['live1', true], ['next1', false]]));
      worker.testingManager.init({ avoidStreamEndFlag: 'true' });

      await worker.runTimer();

      expect(mockPostMessage.args.map(([item]) => item.pathToFragment)).to.deep.equal(['/next']);
    });

    it('should fall through a due MR item whose stream is not live', async () => {
      const now = Date.now();
      const [first] = link([
        { toggleTime: now - 3000, pathToFragment: '/pre' },
        { toggleTime: now - 2000, pathToFragment: '/ended', mobileRider: { sessionId: 'ended1' } },
        { toggleTime: now - 1000, pathToFragment: '/post' },
        { toggleTime: now + 60000, pathToFragment: '/future' },
      ]);
      worker.nextScheduleItem = first;
      worker.plugins.set('mobileRider', new Map([['ended1', false]]));

      await worker.runTimer();

      expect(mockPostMessage.callCount).to.equal(1);
      expect(mockPostMessage.firstCall.args[0].pathToFragment).to.equal('/post');
      expect(worker.nextScheduleItem.pathToFragment).to.equal('/future');
    });

    it('should stop catching up at an item whose metadata conditions are not met', async () => {
      const now = Date.now();
      const [first] = link([
        { toggleTime: now - 3000, pathToFragment: '/first' },
        { toggleTime: now - 2000, pathToFragment: '/gated', metadata: [{ key: 'flag', expectedValue: 'on' }] },
        { toggleTime: now - 1000, pathToFragment: '/third' },
      ]);
      worker.nextScheduleItem = first;
      worker.plugins.set('metadata', new Map([['flag', 'off']]));

      await worker.runTimer();

      expect(mockPostMessage.callCount).to.equal(1);
      expect(mockPostMessage.firstCall.args[0].pathToFragment).to.equal('/first');
      expect(worker.nextScheduleItem.pathToFragment).to.equal('/gated');
    });
  });

  describe('returning to a stream that turns on during its own slot (MWPW-221448)', () => {
    // Slots are seconds long so the fake clock doesn't step through thousands of ticks.
    const SEC = 1000;
    let clock;
    let store;

    const sent = () => mockPostMessage.args.map(([item]) => item.pathToFragment);
    const setStream = (sessionId, isActive) => worker.channels.get('mobileRider')
      .onmessage({ data: { sessionId, isActive, tabId: 'return-tab' } });

    // /keynote starts in 10s and /replay in 40s; statuses are the ones saved at page load.
    const start = async (streams, { testing, items } = {}) => {
      const now = Date.now();
      const schedule = items || [
        { toggleTime: now - 10 * SEC, pathToFragment: '/pre' },
        { toggleTime: now + 10 * SEC, pathToFragment: '/keynote', mobileRider: { sessionId: 'key' } },
        { toggleTime: now + 40 * SEC, pathToFragment: '/replay' },
        { toggleTime: now + 600 * SEC, pathToFragment: '/later' },
      ];
      schedule.forEach((item, i) => {
        item.prev = schedule[i - 1] || null;
        item.next = schedule[i + 1] || null;
      });
      worker.handleMessage({
        data: {
          schedule: schedule[0],
          plugins: { mobileRider: { data: streams } },
          testing: testing || { serverTime: String(now) },
          tabId: 'return-tab',
        },
      });
      store = worker.plugins.get('mobileRider');
      await clock.tickAsync(2000);
    };

    beforeEach(() => {
      clock = sinon.useFakeTimers({ now: Date.parse('2026-11-10T12:00:00Z'), toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    });

    afterEach(() => {
      clearTimeout(worker.timerId);
      clock.restore();
    });

    it('shows a stream on time when it is turned on before its slot', async () => {
      await start({ key: false });
      setStream('key', true);
      await clock.tickAsync(12 * SEC);

      expect(sent()).to.deep.equal(['/pre', '/keynote']);
    });

    it('returns to a skipped stream that turns on mid-slot, then follows the schedule again', async () => {
      await start({ key: false });
      await clock.tickAsync(12 * SEC);
      expect(sent()).to.deep.equal(['/pre', '/replay']);

      setStream('key', true);
      await clock.tickAsync(2000);
      expect(sent()).to.deep.equal(['/pre', '/replay', '/keynote']);

      setStream('key', false);
      await clock.tickAsync(2000);
      expect(sent()).to.deep.equal(['/pre', '/replay', '/keynote', '/replay']);
      expect(worker.nextScheduleItem.pathToFragment).to.equal('/later');
    });

    it('does not return once the slot of the stream has ended', async () => {
      await start({ key: false });
      await clock.tickAsync(42 * SEC);
      setStream('key', true);
      await clock.tickAsync(5000);

      expect(sent()).to.deep.equal(['/pre', '/replay']);
    });

    it('returns after polling stopped on the last item, even an untimed one', async () => {
      const now = Date.now();
      await start({ key: false }, {
        items: [
          { toggleTime: now - 10 * SEC, pathToFragment: '/keynote', mobileRider: { sessionId: 'key' } },
          { pathToFragment: '/post-event' },
        ],
      });
      expect(sent()).to.deep.equal(['/post-event']);
      expect(worker.isPolling).to.equal(false);

      setStream('key', true);
      await clock.tickAsync(2000);
      expect(sent()).to.deep.equal(['/post-event', '/keynote']);
    });

    it('returns from the next stream when that one was shown early', async () => {
      const now = Date.now();
      await start({ key: false, s2: true }, {
        items: [
          { toggleTime: now - 10 * SEC, pathToFragment: '/keynote', mobileRider: { sessionId: 'key' } },
          { toggleTime: now + 40 * SEC, pathToFragment: '/session-2', mobileRider: { sessionId: 's2' } },
        ],
      });
      expect(sent()).to.deep.equal(['/session-2']);

      setStream('key', true);
      await clock.tickAsync(2000);
      expect(sent()).to.deep.equal(['/session-2', '/keynote']);
    });

    // The worker walks through every stream that is off when the current one ends.
    const backToBack = () => {
      const now = Date.now();
      return [
        { toggleTime: now - 10 * SEC, pathToFragment: '/session-1', mobileRider: { sessionId: 's1' } },
        { toggleTime: now + 20 * SEC, pathToFragment: '/session-2', mobileRider: { sessionId: 's2' } },
        { toggleTime: now + 40 * SEC, pathToFragment: '/session-3', mobileRider: { sessionId: 's3' } },
        { toggleTime: now + 60 * SEC, pathToFragment: '/post' },
      ];
    };

    it('shows back-to-back streams at their own times when they turn on after the worker passed them', async () => {
      await start({ s1: true, s2: false, s3: false }, { items: backToBack() });
      setStream('s1', false);
      await clock.tickAsync(3000);
      expect(sent()).to.deep.equal(['/session-1', '/post']);

      setStream('s2', true);
      setStream('s3', true);
      await clock.tickAsync(10 * SEC);
      expect(sent()).to.deep.equal(['/session-1', '/post']);

      await clock.tickAsync(8 * SEC);
      expect(sent()).to.deep.equal(['/session-1', '/post', '/session-2']);
      setStream('s2', false);
      await clock.tickAsync(3000);
      expect(sent()).to.deep.equal(['/session-1', '/post', '/session-2', '/session-3']);
    });

    it('forgets a passed stream that turns off again before its slot, and stops polling', async () => {
      await start({ s1: true, s2: false, s3: false }, { items: backToBack() });
      setStream('s1', false);
      await clock.tickAsync(3000);
      setStream('s2', true);
      await clock.tickAsync(3000);
      setStream('s2', false);
      await clock.tickAsync(30 * SEC);

      expect(sent()).to.deep.equal(['/session-1', '/post']);
      expect(worker.isPolling).to.equal(false);
    });

    it('lets a live stream that runs over finish before the next one that turned on', async () => {
      const now = Date.now();
      await start({ s1: true, key: false }, {
        items: [
          { toggleTime: now - 60 * SEC, pathToFragment: '/session-1', mobileRider: { sessionId: 's1' } },
          { toggleTime: now - 10 * SEC, pathToFragment: '/keynote', mobileRider: { sessionId: 'key' } },
          { toggleTime: now + 40 * SEC, pathToFragment: '/replay' },
        ],
      });
      setStream('key', true);
      await clock.tickAsync(5000);
      expect(sent()).to.deep.equal(['/session-1']);

      setStream('s1', false);
      await clock.tickAsync(2000);
      expect(sent()).to.deep.equal(['/session-1', '/keynote']);
    });

    it('ignores turned-on streams with avoidStreamEndFlag and frozen time', async () => {
      const now = Date.now();
      await start({ key: false }, { testing: { toggleTime: String(now + 20 * SEC) } });
      setStream('key', true);
      await clock.tickAsync(5000);
      expect(sent()).to.deep.equal(['/replay']);

      mockPostMessage.resetHistory();
      await start({ key: false }, { testing: { serverTime: String(now + 60 * SEC), avoidStreamEndFlag: 'true' } });
      setStream('key', true);
      await clock.tickAsync(5000);
      expect(sent()).to.deep.equal(['/replay']);
      expect(store.get('key')).to.equal(true);
    });
  });

  describe('getStartScheduleItemByToggleTime — null-toggleTime ordering', () => {
    it('should not let a null-toggleTime item override the last activated timed item when a future timed item stops traversal', () => {
      const now = Date.now();
      // [null_pre → T1_past → null_trans → T2_future]
      // With adjustedTime between T1 and T2, result must be T1_past, not null_trans.
      const t2Future = { toggleTime: now + 3600000, pathToFragment: '/second-xf', next: null };
      const nullTrans = { pathToFragment: '/transition', next: t2Future };
      const t1Past = { toggleTime: now - 3600000, pathToFragment: '/first-xf', next: nullTrans };
      const nullPre = { pathToFragment: '/pre-event', next: t1Past };

      const result = worker.getStartScheduleItemByToggleTime(nullPre, now);
      expect(result).to.equal(t1Past);
    });

    it('should return a post-event null-toggleTime item when it is the last item and all timed items have passed', () => {
      const now = Date.now();
      // [null_pre → T1_past → T2_past → null_post] — natural end of list, null_post is correct
      const nullPost = { pathToFragment: '/post-event', next: null };
      const t2Past = { toggleTime: now - 1000, pathToFragment: '/second-xf', next: nullPost };
      const t1Past = { toggleTime: now - 7200000, pathToFragment: '/first-xf', next: t2Past };
      const nullPre = { pathToFragment: '/pre-event', next: t1Past };

      const result = worker.getStartScheduleItemByToggleTime(nullPre, now);
      expect(result).to.equal(nullPost);
    });

    it('should return the pre-event null item when no timed item has activated yet and a null-trans follows', () => {
      const now = Date.now();
      // [null_pre → T1_future → null_trans → T2_future]
      // Nothing has activated — should return null_pre (the only item before the future break)
      const t2Future = { toggleTime: now + 7200000, pathToFragment: '/second-xf', next: null };
      const nullTrans = { pathToFragment: '/transition', next: t2Future };
      const t1Future = { toggleTime: now + 3600000, pathToFragment: '/first-xf', next: nullTrans };
      const nullPre = { pathToFragment: '/pre-event', next: t1Future };

      const result = worker.getStartScheduleItemByToggleTime(nullPre, now);
      expect(result).to.equal(nullPre);
    });
  });

  describe('validateSchedulePosition — semantic comparison', () => {
    it('should not reset nextScheduleItem when correctItem has the same path as currentScheduleItem', async () => {
      const now = Date.now();
      const item2 = { toggleTime: now + 3600000, pathToFragment: '/second-xf', next: null };
      const item1 = { toggleTime: now - 3600000, pathToFragment: '/first-xf', next: item2 };
      const item0 = { pathToFragment: '/pre-event', next: item1 };

      // Simulate: timer already advanced past item1, nextScheduleItem is item2
      worker.currentScheduleItem = { ...item1 }; // spread copy (as runTimer sets it)
      worker.nextScheduleItem = item2;

      await worker.validateSchedulePosition(item0);

      // correctItem = item1 (same path as currentScheduleItem) → should NOT reset
      expect(worker.nextScheduleItem).to.equal(item2);
    });

    it('should reset nextScheduleItem when correctItem has a different path than currentScheduleItem', async () => {
      const now = Date.now();
      const item2 = { toggleTime: now + 3600000, pathToFragment: '/second-xf', next: null };
      const item1 = { toggleTime: now - 3600000, pathToFragment: '/first-xf', next: item2 };

      // Simulate: timer is incorrectly on item2 but correctItem is item1
      worker.currentScheduleItem = { ...item2 }; // wrong position
      worker.nextScheduleItem = item2.next; // null

      await worker.validateSchedulePosition(item1);

      // correctItem = item1, which differs from currentScheduleItem (/second-xf) → reset
      expect(worker.nextScheduleItem).to.equal(item1);
    });
  });

  describe('avoidStreamEndFlag with interleaved null-toggleTime items', () => {
    it('should show the first timed XF, not an interleaved null item, when avoidStreamEndFlag and serverTime position inside first XF period', async () => {
      const clock = sinon.useFakeTimers();
      const perfStub = sinon.stub(performance, 'now').returns(1000);

      // serverTime is 1 hour after T1, 1 hour before T2
      const t1 = Date.now() - 3600000;
      const t2 = Date.now() + 3600000;
      const serverTime = Date.now(); // exactly between T1 and T2

      // Schedule: [null_pre → T1_MR → null_trans → T2_MR]
      const t2Item = {
        toggleTime: t2,
        pathToFragment: '/second-xf',
        mobileRider: { sessionId: 'session2' },
        next: null,
        prev: null,
      };
      const nullTrans = {
        pathToFragment: '/transition',
        next: t2Item,
        prev: null,
      };
      const t1Item = {
        toggleTime: t1,
        pathToFragment: '/first-xf',
        mobileRider: { sessionId: 'session1' },
        next: nullTrans,
        prev: null,
      };
      const nullPre = {
        pathToFragment: '/pre-event',
        next: t1Item,
        prev: null,
      };
      nullPre.next = t1Item; t1Item.prev = nullPre;
      t1Item.next = nullTrans; nullTrans.prev = t1Item;
      nullTrans.next = t2Item; t2Item.prev = nullTrans;

      worker.testingManager.init({ serverTime: String(serverTime), avoidStreamEndFlag: 'true' });
      worker.plugins.set('mobileRider', {
        get: (id) => (id === 'session1' ? false : false),
        set: () => {},
        getAll: () => ({}),
      });

      const startItem = worker.getStartScheduleItemByToggleTime(nullPre, Date.now());
      expect(startItem).to.equal(t1Item, 'getStartScheduleItemByToggleTime must return first timed XF, not the transition null item');

      // Also verify shouldTriggerNextSchedule correctly allows t1Item to trigger
      worker.currentScheduleItem = { ...nullPre };
      worker.nextScheduleItem = t1Item;
      const shouldTrigger = await worker.shouldTriggerNextSchedule(t1Item);
      expect(shouldTrigger).to.be.true;

      // And that t2Item is correctly blocked because its time has not passed
      worker.currentScheduleItem = { ...t1Item };
      const shouldTriggerT2 = await worker.shouldTriggerNextSchedule(t2Item);
      expect(shouldTriggerT2).to.be.false;

      clock.restore();
      perfStub.restore();
    });
  });
});
