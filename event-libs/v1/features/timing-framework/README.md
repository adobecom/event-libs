# Timing Framework

The Timing Framework is a robust system for managing dynamic content scheduling and transitions in event pages. It works in conjunction with the Chronobox block and various plugins to provide precise control over content display timing.

## Architecture Overview

### Core Components

1. **Chronobox Block**
   - Entry point for the timing system
   - Loads schedule from metadata or static configuration
   - Generates and manages global tabId via sessionStorage
   - Dynamically imports and initializes required plugins
   - Creates and manages the Timing Worker
   - Handles fragment loading with loading states

2. **Timing Worker**
   - Web Worker that manages schedule processing
   - Maintains current and next schedule items
   - Handles time-based transitions with server-synchronized time
   - Manages plugin state via BroadcastChannel
   - Uses random intervals (500-1500ms) for polling to prevent thundering herd
   - Supports both ES6 module (`worker.js`) and traditional JavaScript (`worker-traditional.js`) versions
   - CSP-compatible with Blob URL fallback for cross-origin scenarios

3. **Plugin System**
   - Extensible architecture for custom timing conditions
   - Currently supports:
     - Mobile Rider Plugin: Manages mobile rider web player content
     - Metadata Plugin: Handles metadata-based conditions
   - Plugins communicate via BroadcastChannel
   - Each plugin maintains its own state store
   - Plugins use `getCurrentTabId()` API for unified state management

### Data Flow

1. **Schedule Definition**
   ```json
   {
     "schedule-id": "unique-id",
     "schedule": [
       {
         "pathToFragment": "/path/to/fragment",
         "toggleTime": 1234567890,
         "mobileRider": { "sessionId": "session1" },
         "metadata": { "key": "value", "expectedValue": "expected" }
       }
     ]
   }
   ```

2. **Schedule Processing**
   - Schedules are converted to a double-linked list for efficient traversal
   - Each schedule item can have multiple conditions (time, plugins, metadata)
   - Worker maintains current and next schedule items
   - Initial position determined by `getStartScheduleItemByToggleTime`

## Initialization Flow

The framework uses a Promise-based initialization pattern to enable CLS prevention while maintaining the original timing framework behavior:

### Chronobox Block Initialization
1. **Schedule Loading**: Loads schedule from metadata or static configuration
2. **Plugin Initialization**: Dynamically imports and initializes required plugins
3. **Worker Creation**: Creates the Timing Worker and sends initial configuration
4. **Message Handler Setup**: Sets up the worker message handler
5. **Promise Return**: Returns a Promise that resolves when the first message is received
6. **Normal Operation**: Worker continues normal operation for subsequent messages

### Worker Initialization
1. **Message Reception**: Receives initial configuration (schedule, plugins, testing, tabId)
2. **Schedule Positioning**: Determines initial position using `getStartScheduleItemByToggleTime`
3. **First Message**: Immediately sends the first schedule item back to the main thread
4. **Timer Setup**: Begins polling for schedule transitions (if not in testing mode)

### Promise-Based CLS Prevention
- **Promise Return**: The `init()` function returns a Promise that resolves when the first message is received
- **Timeout Protection**: 3-second timeout balances CLS prevention with LCP/FCP performance
- **CLS Prevention**: Calling code can `await` the initialization to prevent layout shifts
- **Unchanged Framework**: The timing framework continues to work exactly as before
- **Safe Integration**: Never rejects, safe for Promise.all() usage

**Example Flow:**
```javascript
// Before (async, non-blocking)
init(chronoBoxElement); // Returns immediately
// First message arrives later (async) - potential CLS

// After (Promise-based with timeout)
await init(chronoBoxElement); // Blocks until first message or timeout
// First message received, content loaded - no CLS
// Note: Promise always resolves, never rejects
```

## Schedule Position Determination

The framework uses a two-phase approach to determine the current schedule position:

### Phase 1: Initial Time-based Position
The framework first determines the likely position based on `toggleTime` only, using `getStartScheduleItemByToggleTime`:

```javascript
static getStartScheduleItemByToggleTime(scheduleRoot) {
  const currentTime = new Date().getTime();
  let pointer = scheduleRoot;
  let start = null;

  while (pointer) {
    const { toggleTime: t } = pointer;
    const toggleTimePassed = typeof t !== 'number' || currentTime > t;

    if (!toggleTimePassed) break;

    start = pointer;
    pointer = pointer.next;
  }

  return start || scheduleRoot;
}
```

This method:
- Traverses the schedule from the beginning
- Finds the last item whose `toggleTime` has passed
- Returns that item as the initial position
- Falls back to the first item if no time has passed

### Phase 2: Context Validation
After finding the initial position, the framework then validates this position against other conditions:

1. **Mobile Rider Status**
   - On each timer tick, `advancePastInactiveMrSlots()` may skip dead MR slots whose `toggleTime` has passed (landing / late visitor)
   - Background `validateSchedulePosition()` may adjust position once authoritative time is available

2. **Metadata Conditions**
   - Validates metadata conditions for the initial position
   - May need to adjust position if conditions aren't met

This two-phase approach ensures:
- Quick initial positioning based on time
- Accurate final position based on all conditions
- Efficient handling of schedule navigation
- Proper handling of edge cases (MR overrun, underrun, landing on dead MR slots)

### Example

```json
{
  "schedule": [
    {
      "pathToFragment": "/pre-event",
      "toggleTime": 1234567890
    },
    {
      "pathToFragment": "/session1",
      "toggleTime": 1234567899,
      "mobileRider": { "sessionId": "session1" }
    },
    {
      "pathToFragment": "/post-event",
      "toggleTime": 1234567908
    }
  ]
}
```

If current time is 1234567900:
1. Phase 1: Finds "/session1" as initial position (last passed toggleTime)
2. Phase 2:
   - If session1 is still active, stays on "/session1" (overrun)
   - If session1 has ended and "/post-event" toggleTime has passed, proceeds to "/post-event"
   - If session1 has ended but "/post-event" toggleTime is still future, advances early via natural stream-end underrun (see below)

## Schedule Trigger Mechanism

The framework uses a sophisticated trigger system that considers multiple factors when determining when to transition between schedule items. The trigger evaluation happens in a specific order of precedence:

### Trigger Evaluation Order

Each `runTimer()` tick calls `advancePastInactiveMrSlots()` first, then `shouldTriggerNextSchedule()`,
and repeats both while the next item is already due (`advanceToLatestDueItem()`). Only the item the
schedule settles on is posted, so a tab that fell behind by several items sends a single message.
Each step evaluates:

1. **Mobile Rider (MR) status** — see [Mobile Rider edge cases](#mobile-rider-edge-cases) below
2. **Metadata conditions** — all conditions on the next item must pass
3. **Time-based trigger (`toggleTime`)** — server-synchronized via Akamai time API

MR stream status uses BroadcastChannel (`mobile-rider-store`) for real-time updates within the same tab.

On load, the mobile-rider plugin checks every unique MR `sessionId` in the schedule with **one**
`media-status` request (split into chunks of 50 ids only for very large schedules), instead of one
request per entry (MWPW-211386). MobileRider fails the whole request with a 404 when any id is
unknown, so the plugin drops the id named in that 404 and retries (up to 3 times), then falls back
to one request per id. Any other failure marks its ids inactive (`store: false`), as before. After
load, a stream ends through the player's `streamend` event, and streams that were off are rechecked
(see [Stream turned on after page load](#stream-turned-on-after-page-load)).

### Mobile Rider edge cases

#### Overrun

**Current slot is MR and the stream is still live** (`store: true`), even if the next slot's `toggleTime` has passed.

- Worker **stays** on the current MR fragment until the stream ends.
- Schedule clock alone does not force the transition.
- This also holds when the next slot is an MR slot that is due but not live: it is not skipped while the current stream runs.

#### Natural stream-end underrun (`liveStreamEnd`)

**Current slot is MR and the stream has ended** (`store: false`) while the user is on that slot.

- Worker advances to the **next** schedule item **before** that item's `toggleTime`, if needed.
- Applies to **MR → plain fragment** and **MR → MR** (next session can be shown early if its stream is already live).
- Does **not** apply when only the *next* slot's stream is dead but the *current* slot is still live.

#### Landing on a dead MR slot

**User loads the page** after an MR session ended, and schedule positioning lands on that MR slot (`toggleTime` already passed, `store: false`).

- `advancePastInactiveMrSlots()` walks past the dead slot **before** the first `postMessage`, so chrono-box never loads the MR fragment (no player flash).
- Requires the dead slot's `toggleTime` to have passed; future MR windows are not entered early by this path alone.

#### Stream turned on after page load

**The page loaded before the stream was on, or its status check failed** (`store: false`), and the stream is on later.

- The plugin rechecks streams that are off through the shared status poller (every 30s; paused in hidden tabs) until their slot ends, or 4 hours after the start of the last timed slot. It can turn a stream on, or off again before its slot starts.
- Turned on before its slot: shown at its `toggleTime`, even if the worker had already passed it (when a stream ends early, the worker walks through every following stream that is off).
- Turned on during its slot, after the worker skipped it (hidden or sleeping tab, late start): the worker goes back to it (`returnToTurnedOnSlot()`), once a previous live stream has ended.
- A stream that ended on the page (`streamend`) is not turned back on; reload to see it again.

#### Future MR window

**Next slot is MR and its `toggleTime` is still in the future.**

- Worker does **not** advance into that slot early, even if that session's stream is already live or already dead in the store.
- Exception: **natural stream-end underrun** — if the *current* MR stream just ended, advance into the next MR slot even when its `toggleTime` is still future.

#### `avoidStreamEndFlag` (QA / preview only)

When `?avoidStreamEndFlag=true`:

- **Disables overrun hold** — active streams do not block `toggleTime`-based transitions.
- **Disables `liveStreamEnd`** — stream ending does not trigger early advance.
- **Disables landing skip** — `advancePastInactiveMrSlots()` does not skip dead MR slots.

Schedule positioning follows **`toggleTime` only** (plus metadata). Use with `?servertime=` to preview a specific moment without live MR streams affecting the timeline.

### Example Scenarios

#### Scenario 1: Basic Time-based Transition
```json
{
  "schedule": [
    {
      "pathToFragment": "/pre-event",
      "toggleTime": 1234567890
    },
    {
      "pathToFragment": "/during-event",
      "toggleTime": 1234567899
    }
  ]
}
```
- At 1234567890: Transitions to "during-event"
- Simple time-based transition with no conditions
- Uses random polling interval (500-1500ms)

#### Scenario 2: Mobile Rider Overrun
```json
{
  "schedule": [
    {
      "pathToFragment": "/session1",
      "toggleTime": 1234567890,
      "mobileRider": { "sessionId": "session1" }
    },
    {
      "pathToFragment": "/session2",
      "toggleTime": 1234567899
    }
  ]
}
```
- At 1234567890: Checks MR status via BroadcastChannel
- If session1 is still active: Stays on current content
- If session1 has ended: Proceeds to session2
- Time trigger is ignored if MR session is active

#### Scenario 2b: Mobile Rider natural underrun (MR → MR)

```json
{
  "schedule": [
    {
      "pathToFragment": "/session1",
      "toggleTime": 1234567890,
      "mobileRider": { "sessionId": "session1" }
    },
    {
      "pathToFragment": "/session2",
      "toggleTime": 1234567899,
      "mobileRider": { "sessionId": "session2" }
    }
  ]
}
```

- Session1 ends at 1234567895 (before session2's `toggleTime`)
- Worker advances to "/session2" immediately when session1 ends — even if session2's stream is already live
- Does not wait until 1234567899 unless `avoidStreamEndFlag=true`

#### Scenario 2c: Landing on a dead MR slot

- User opens the page at 1234567900; schedule positions at "/session1" but session1 already ended
- `advancePastInactiveMrSlots()` skips "/session1" before the first fragment load
- User sees the next non-dead slot directly (no MR player flash)

#### Scenario 3: Metadata-based Control
```json
{
  "schedule": [
    {
      "pathToFragment": "/default",
      "toggleTime": 1234567890,
      "metadata": { "key": "eventStatus", "expectedValue": "active" }
    },
    {
      "pathToFragment": "/fallback",
      "toggleTime": 1234567890
    }
  ]
}
```
- At 1234567890: Checks metadata condition via BroadcastChannel
- If eventStatus = "active": Shows default content
- If condition not met: Shows fallback content
- Time trigger is same for both, decision based on metadata

#### Scenario 4: Combined Conditions
```json
{
  "schedule": [
    {
      "pathToFragment": "/session1",
      "toggleTime": 1234567890,
      "mobileRider": { "sessionId": "session1" },
      "metadata": { "key": "streamStatus", "expectedValue": "live" }
    },
    {
      "pathToFragment": "/next",
      "toggleTime": 1234567899
    }
  ]
}
```
- At 1234567890: Evaluates in order:
  1. Checks if session1 is still active (MR)
  2. If MR ended, checks if streamStatus = "live"
  3. If both conditions met, proceeds to next item
  4. If either condition fails, stays on current content

### Testing

The framework includes a testing system that allows:
- Time manipulation via URL parameters (`?timing=1234567890`, `?servertime=1234567890`)
- Mobile Rider stream simulation via URL parameters (`?avoidStreamEndFlag=true`)
- Simulation of plugin conditions via BroadcastChannel
- Testing of schedule transitions
- Server time synchronization testing

#### Testing Parameters

The timing framework supports three testing URL parameters:

##### 1. `timing` - Frozen Time Testing

When testing mode is enabled via the `timing` URL parameter:

1. **Time Simulation**: The framework simulates being at the specified EPOCH timestamp
2. **Polling Optimization**: Worker polling is disabled to show the exact state at that timestamp
3. **Schedule Positioning**: The schedule immediately jumps to the appropriate position based on the simulated time
4. **Plugin Testing**: Plugin conditions still work normally via BroadcastChannel

**Example Usage:**
```
https://your-site.com/event-page?timing=1640995200000
```

This would simulate the page as if it were running at December 31, 2021 (timestamp 1640995200000), allowing you to:
- Test how content appears at specific moments
- Verify schedule positioning without waiting
- Debug timing-sensitive content transitions
- Test edge cases around schedule boundaries

**Note**: In testing mode with `timing`, the worker stops continuous polling since you're viewing a fixed point in time. This provides a more accurate representation of what users would see at that exact timestamp.

##### 2. `servertime` - Running Time Testing

The `servertime` parameter is similar to `timing`, but instead of freezing time at a specific point, it starts the clock at that timestamp and allows time to progress normally. Use the all-lowercase spelling: external players such as MPC only read `servertime`. The legacy `serverTime` is still accepted when `servertime` is absent.

**Example Usage:**
```
https://your-site.com/event-page?servertime=1745510395000
```

This would simulate the page as if "now" is the specified timestamp, but time continues to advance from that point. Use this when you want to:
- Test dynamic transitions without waiting for real time
- Simulate future events while maintaining normal time flow
- Test schedule progression from a specific starting point
- Debug transitions that depend on continuous time

**Note**: Unlike `timing`, the worker continues polling with `servertime`, so you'll see content transitions happen as they would in production, just starting from your specified time.

##### 3. `avoidStreamEndFlag` - Mobile Rider Stream Testing

The `avoidStreamEndFlag` parameter **disables MR stream status for schedule decisions** so authors can preview time-based positioning:

- No **overrun hold** (active streams do not block transitions)
- No **`liveStreamEnd` underrun** (stream ending does not advance early)
- No **landing skip** of dead MR slots (`advancePastInactiveMrSlots` is off)

With the flag set, the worker follows **`toggleTime` only** (plus metadata). Combine with `servertime` to preview a specific schedule window without waiting for live streams.

**Example Usage:**
```
https://your-site.com/event-page?avoidStreamEndFlag=true
```

This is useful for:
- Previewing which fragment `toggleTime` selects at a given `servertime`
- Verifying schedule authoring without live MR streams blocking or skipping slots
- Debugging transitions blocked by active streams in production (compare with and without the flag)

You can combine this with `timing` or `servertime`:
```
https://your-site.com/event-page?servertime=1745510395000&avoidStreamEndFlag=true
```

**Note**: This flag only affects Mobile Rider stream checks. Other timing and metadata conditions are still evaluated normally.

## Error Handling

The framework includes comprehensive error handling:
- Schedule parsing errors
- Plugin initialization failures
- Time synchronization issues
- Network errors during fragment loading

All errors are logged via the Splunk LANA logging system for monitoring and debugging.

## Technical Implementation Details

### Web Worker Usage
The framework uses a Web Worker for schedule processing to:
- Keep the main thread responsive during schedule processing
- Prevent UI blocking during time checks and condition evaluations
- Handle schedule processing in parallel with UI updates
- Maintain consistent timing even under heavy main thread load

[Web Worker Documentation](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)

Benefits:
- **Performance**: Schedule processing doesn't block the main thread
- **Reliability**: Time checks remain accurate even during UI updates
- **Scalability**: Can handle complex schedules without impacting page performance
- **Isolation**: Schedule logic is isolated from the main application

#### Worker Implementation Options

The framework provides two worker implementations to handle different deployment scenarios:

**1. ES6 Module Worker (`worker.js`)**
- Uses modern ES6 import/export syntax
- Requires `{ type: 'module' }` option
- Works well for same-origin deployments
- Supports dynamic imports and modern JavaScript features

**2. Traditional JavaScript Worker (`worker-traditional.js`)**
- Uses classic JavaScript syntax (no ES6 imports)
- Compatible with CSP restrictions
- Supports cross-origin deployments via Blob URLs
- Inlines all dependencies (TestingManager class)
- Fallback option for strict security environments

#### Cross-Origin and CSP Compatibility

The framework automatically handles cross-origin and CSP scenarios:

```javascript
// Automatic fallback strategy
try {
  // Try Blob-based worker first (for cross-origin/CSP scenarios)
  const blobUrl = await createBlobWorker();
  worker = new Worker(blobUrl);
} catch (blobError) {
  // Fallback to direct import (for same-origin scenarios)
  const currentScriptUrl = new URL(import.meta.url);
  const pluginUrl = new URL('../../features/timing-framework/worker-traditional.js', currentScriptUrl);
  return import(pluginUrl.href);
}
```

**Blob Worker Creation Process:**
1. Fetches the traditional worker file via `fetch()`
2. Creates a Blob URL with the worker code
3. Creates worker from Blob URL
4. Automatically cleans up Blob URL to prevent memory leaks

**Benefits:**
- **CSP Compatible**: Works with strict Content Security Policies
- **Cross-Origin Support**: Blob URLs bypass CORS restrictions
- **Automatic Fallback**: Gracefully handles different deployment scenarios
- **Memory Safe**: Proper cleanup of Blob URLs
- **Testing Preserved**: All testing functionality works in both modes

### BroadcastChannel Communication
The framework uses BroadcastChannel for plugin communication to:
- Enable real-time updates across different parts of the application
- Allow plugins to communicate without tight coupling
- Support multiple instances of the timing framework
- Maintain state consistency across the application

[BroadcastChannel Documentation](https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel)

Benefits:
- **Decoupling**: Plugins can communicate without direct dependencies
- **Real-time**: Immediate updates across all framework instances
- **Cross-context**: Works across different windows, tabs, and iframes
- **State Management**: Centralized state management for plugins

#### Tab Isolation and Unification
The framework implements a sophisticated tab management system that provides both isolation and unification:

**Tab Isolation (Cross-Tab)**
- Each browser tab generates a unique UUID stored in sessionStorage
- All BroadcastChannel messages include the sender's tab ID
- Messages are only processed if they originate from the same tab
- This prevents schedule transitions in one tab from affecting others

**Tab Unification (Within Tab)**
- Multiple chrono-boxes on the same page share the same tabId via sessionStorage
- All plugin stores within a tab are unified and communicate via BroadcastChannel
- This ensures consistent state across all chrono-boxes on the same page

**Implementation Details**
- TabId is generated once per page session by `getCurrentTabId()` and stored in `sessionStorage` under `chrono-box-tab-id`
- Chrono-box and plugins both call `getCurrentTabId()`; it never throws — a removed key is restored with the same page ID, and an in-memory ID is used when sessionStorage is unavailable
- Worker receives the tabId from the chrono-box and stores it in `this.tabId` for message filtering
- The self-supplied approach eliminates the need for manual tabId parameter passing
- Both worker and plugins use the same tabId source (sessionStorage for plugins, this.tabId for worker)

Example message format:
```javascript
{
  tabId: "550e8400-e29b-41d4-a716-446655440000",
  key: "eventStatus",
  value: "active"
}
```

This system ensures:
- **Cross-tab isolation**: Independent testing in different tabs
- **Within-tab unification**: Multiple chrono-boxes share plugin state
- **No interference**: Clean separation between different browser tabs
- **Predictable behavior**: Consistent state management within each tab

### Implementation Example

```javascript
// Chrono-box initialization: one helper for chrono-box and plugin stores
const tabId = getCurrentTabId();

// Worker setup
const worker = new Worker('/events/features/timing-framework/worker.js');

// Plugin communication via BroadcastChannel
const channel = new BroadcastChannel('metadata-store');
channel.onmessage = (event) => {
  const { tabId: messageTabId, key, value } = event.data;
  // Only process messages from the same tab
  if (messageTabId === tabId) {
    // Handle plugin state updates
  }
};

// Worker communication
worker.postMessage({
  schedule: scheduleLinkedList,
  plugins: pluginStates,
  testing,
  tabId, // Pass the unified tabId to the worker
});
```

### Plugin Development

When creating new plugins, the tabId is automatically handled internally:

```javascript
import { getCurrentTabId } from '../../../../scripts/utils.js';

export const yourPluginStore = {
  get(key) {
    return store.get(key);
  },

  set(key, value) {
    const tabId = getCurrentTabId(); // Same ID chrono-box gave the worker
    store.set(key, value);
    channel.postMessage({ key, value, tabId });
  },

  getAll() {
    return Object.fromEntries(store);
  },
};

export default function init(schedule) {
  // Your plugin logic here
  // No need to manually handle tabId - it's self-supplied
  
  return yourPluginStore;
}
```

**Architecture Notes:**
- **Plugins**: Run in main thread, use `getCurrentTabId()` (sessionStorage, with an in-memory fallback)
- **Worker**: Runs in separate thread, uses `this.tabId` (received from chrono-box)
- **Consistency**: Both use the same tabId value, just accessed differently based on context

**Benefits of the self-supplied approach:**
- **Simplified API**: Plugins don't need to pass tabId parameters
- **Automatic Management**: tabId is retrieved when needed
- **Encapsulation**: Hides implementation details from plugins
- **Error Handling**: A missing tabId is recreated (or restored) instead of throwing
- **Testing**: Easy to mock in unit tests
- **Flexibility**: Can change implementation without updating plugins

### Why This Architecture?

1. **Separation of Concerns**
   - Schedule processing is isolated in the worker
   - UI updates happen on the main thread
   - Plugin state is managed via BroadcastChannel
   - TabId management is centralized via sessionStorage

2. **Performance Optimization**
   - Main thread stays responsive
   - Schedule processing is non-blocking
   - Real-time updates are efficient
   - Single tabId generation per page session

3. **Scalability**
   - Can handle complex schedules
   - Supports multiple plugin types
   - Maintains performance under load
   - Supports multiple chrono-boxes on the same page

4. **Reliability**
   - Consistent timing checks
   - Reliable state management
   - Robust error handling
   - Unified plugin state across chrono-boxes

5. **Tab Management**
   - **Cross-tab isolation**: Each browser tab operates independently
   - **Within-tab unification**: Multiple chrono-boxes share plugin state
   - **Session persistence**: TabId persists across page refreshes
   - **Clean separation**: No interference between different tabs

## Deployment Considerations

### Content Security Policy (CSP) Compatibility

The framework is designed to work with strict CSP environments:

**CSP Restrictions Handled:**
- `script-src` restrictions on cross-origin workers
- `worker-src` limitations
- `connect-src` for API calls (time synchronization)

**Automatic CSP Handling:**
- Uses Blob URLs to bypass CSP worker restrictions
- Fetches worker code via `fetch()` (respects `connect-src`)
- Falls back gracefully when CSP blocks certain operations

### Cross-Origin Deployment

The framework supports cross-origin deployments through:

**Blob URL Strategy:**
```javascript
// Fetches worker from cross-origin CDN
const response = await fetch('https://cdn.example.com/worker-traditional.js');
const workerCode = await response.text();
const blob = new Blob([workerCode], { type: 'application/javascript' });
const blobUrl = URL.createObjectURL(blob);
const worker = new Worker(blobUrl);
```

**Benefits:**
- Works with CDN deployments
- Bypasses CORS restrictions for worker files
- Maintains all functionality including testing
- Automatic cleanup prevents memory leaks

### File Structure

```
timing-framework/
├── worker.js                 # ES6 module version (same-origin)
├── worker-traditional.js     # Traditional JS version (cross-origin/CSP)
├── testing.js               # TestingManager class (ES6 module)
└── plugins/                 # Plugin implementations
    ├── mobile-rider/
    └── metadata/
```

**Usage Guidelines:**
- Use `worker.js` for same-origin deployments with modern browsers
- Use `worker-traditional.js` for cross-origin or CSP-restricted environments (chrono-box production path)
- **Keep both workers behaviorally aligned** — schedule trigger, time cache, and init paths must match; unit tests in `worker.test.js` exercise the module worker as the reference implementation
- Testing capabilities work in both modes

### Browser Compatibility

**ES6 Module Worker (`worker.js`):**
- Chrome 80+
- Firefox 82+
- Safari 15+
- Edge 80+

**Traditional Worker (`worker-traditional.js`):**
- All modern browsers
- Internet Explorer 11+ (with polyfills)
- Works in CSP-restricted environments
- Compatible with older browser versions
