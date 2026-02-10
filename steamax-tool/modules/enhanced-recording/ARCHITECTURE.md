# Enhanced Recording Architecture

## Overview

The Enhanced Recording system is a modular architecture for capturing comprehensive browser diagnostic information. It extends the existing steamax-tool recording capabilities with advanced performance metrics, network monitoring, security events, and more.

## Design Principles

1. **Modularity**: Each capture feature is encapsulated in an independent module
2. **Extensibility**: Easy to add new capture modules without modifying existing code
3. **Performance**: Minimal impact on page performance through efficient data collection
4. **Privacy**: Built-in data sanitization and PII protection
5. **Configurability**: Users can enable/disable modules based on their needs

## Architecture Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    User Interface Layer                     │
│                  (Configuration & Control)                  │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│                  RecordingCoordinator                       │
│  • Manages module lifecycle                                 │
│  • Coordinates data collection                              │
│  • Handles configuration                                    │
└────────────────────────┬────────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
┌───────▼──────┐  ┌──────▼──────┐  ┌─────▼──────┐
│ Core Modules │  │   Extended  │  │    Data    │
│  (Default)   │  │   Modules   │  │ Management │
│              │  │  (Optional) │  │            │
└──────────────┘  └─────────────┘  └────────────┘
```

## Core Components

### 1. CaptureModule (Base Class)

All capture modules extend this base class, which provides:

- **Lifecycle Management**: initialize(), start(), stop(), destroy()
- **Data Access**: getData(), clearData()
- **Status Tracking**: isRunning(), getStatus()
- **Error Handling**: Consistent error logging and recovery

**Example Usage:**

```javascript
class MyModule extends CaptureModule {
  get id() { return 'myModule'; }
  get name() { return 'My Module'; }
  get category() { return 'core'; }
  get performanceImpact() { return 'low'; }
  
  async _onStart() {
    // Start capturing data
  }
  
  async _onStop() {
    // Stop capturing data
  }
}
```

### 2. RecordingCoordinator

The central coordinator that manages all capture modules:

**Key Responsibilities:**
- Load and save configuration from Chrome Storage
- Register and manage capture modules
- Control recording lifecycle (start/stop/pause/resume)
- Aggregate data from all modules
- Export recording data

**API:**

```javascript
const coordinator = new RecordingCoordinator();

// Configuration
await coordinator.loadConfig();
await coordinator.updateConfig({ coreModules: { browserEnvironment: true } });

// Module management
coordinator.registerModule(new MyModule());
await coordinator.enableModule('myModule');
await coordinator.disableModule('myModule');

// Recording control
await coordinator.startRecording('rolling'); // or 'full'
await coordinator.stopRecording();
await coordinator.pauseRecording();
await coordinator.resumeRecording();

// Data access
const data = await coordinator.getRecordingData();
const blob = await coordinator.exportRecording('json');
```

### 3. Configuration Structure

```javascript
{
  // Core modules (default enabled)
  coreModules: {
    browserEnvironment: true,
    navigationLifecycle: true,
    resourceTiming: true,
    performanceMetrics: true,
    networkRequests: true,
    consoleLogs: true,
    securityEvents: true,
    privacyProtection: true,
    windowSnapshot: true
  },
  
  // Extended modules (default disabled)
  extendedModules: {
    systemResource: false,
    asyncTask: false,
    userInteraction: false,
    // ... more modules
  },
  
  // Performance settings
  performance: {
    maxBufferSize: 100,        // MB
    compressionEnabled: true,
    throttleHighFrequency: true
  },
  
  // Privacy settings
  privacy: {
    sanitizeAuthHeaders: true,
    sanitizeCookies: true,
    sanitizePasswords: true,
    detectPII: false
  },
  
  // CDP settings
  cdp: {
    enabled: false,
    networkDomain: false,
    runtimeDomain: false
  }
}
```

## Module Categories

### Core Modules (Default Enabled)

1. **BrowserEnvironmentCapture**: Browser info, viewport, network status
2. **NavigationLifecycleMonitor**: Page navigation and lifecycle events
3. **ResourceTimingCapture**: Resource loading timing and metadata
4. **PerformanceMetricsMonitor**: Long tasks, layout shifts, Web Vitals
5. **NetworkRequestCapture**: XHR, Fetch, WebSocket monitoring
6. **ConsoleLogCapture**: Console logs with stack traces
7. **SecurityEventMonitor**: CSP violations, CORS errors
8. **PrivacyProtectionFilter**: Data sanitization and PII protection
9. **WindowSnapshotCapture**: Global window object snapshot

### Extended Modules (Optional)

1. **AsyncTaskTracker**: setTimeout, Promise, requestAnimationFrame tracking
2. **UserInteractionSequencer**: Mouse, keyboard, touch event sequences
3. **DOMChangeTracker**: MutationObserver-based DOM change tracking
4. **SystemResourceMonitor**: CPU, memory, battery status
5. **ServiceWorkerMonitor**: Service Worker lifecycle and cache operations

## Data Flow

```
User Action
    ↓
Capture Module detects event
    ↓
Module._addData(event)
    ↓
RecordingCoordinator.getRecordingData()
    ↓
Aggregate all module data
    ↓
Export as JSON/compressed
    ↓
Download file
```

## Error Handling

The system uses a centralized ErrorHandler utility:

```javascript
const errorHandler = new ErrorHandler();

try {
  // Some operation
} catch (error) {
  errorHandler.handleError(error, 'ModuleName.methodName', 'medium');
}
```

**Severity Levels:**
- **low**: Log warning, continue execution
- **medium**: Log error, attempt fallback
- **high**: Log critical error, disable module

## Serialization

The Serializer utility handles complex object serialization:

```javascript
// Serialize with circular reference handling
const serialized = Serializer.serialize(complexObject);

// Deserialize back
const original = Serializer.deserialize(serialized);

// Deep clone
const clone = Serializer.deepClone(object);

// Estimate size
const bytes = Serializer.estimateSize(object);
```

**Handles:**
- Circular references
- DOM elements (converts to CSS selector path)
- Error objects (preserves stack trace)
- Functions (stores name and preview)
- Dates, RegExp, Arrays, Objects

## Integration with Existing System

The enhanced recording system integrates with the existing steamax-tool:

1. **Content Script**: RecordingCoordinator runs in content script context
2. **Injected Script**: Some modules (NetworkRequestCapture, ConsoleLogCapture) run in MAIN world
3. **Background Script**: CDP-based modules communicate with background service worker
4. **Communication**: Uses CustomEvent for injected↔content, chrome.runtime.sendMessage for content↔background

## Performance Considerations

1. **Memory Management**:
   - Ring buffers for rolling mode
   - Automatic data compression when threshold reached
   - Maximum buffer size limits

2. **Event Throttling**:
   - High-frequency events (mousemove, scroll) are throttled
   - Configurable throttle rates

3. **Lazy Initialization**:
   - Modules only initialize when enabled
   - Resources allocated on-demand

4. **Efficient Serialization**:
   - Depth limits to prevent deep traversal
   - Size estimation before serialization
   - Truncation of large payloads

## Security and Privacy

1. **Data Sanitization**:
   - Authorization headers masked
   - Cookies sanitized
   - Password fields detected and masked
   - Credit card numbers detected and masked

2. **PII Detection** (optional):
   - Email addresses
   - Phone numbers
   - Social security numbers
   - Configurable patterns

3. **User Control**:
   - Granular module enable/disable
   - Configurable exclusion lists
   - Export-time filtering

## Testing Strategy

1. **Unit Tests**: Test individual modules in isolation
2. **Integration Tests**: Test module coordination
3. **Property-Based Tests**: Test correctness properties across random inputs
4. **Performance Tests**: Verify memory and CPU impact

## Future Enhancements

1. **Real-time Streaming**: Stream data to remote server
2. **Advanced Compression**: Better compression algorithms
3. **Replay Engine**: Built-in replay with timeline
4. **AI Analysis**: Automatic issue detection
5. **Cloud Storage**: Save recordings to cloud

## Development Guide

### Adding a New Module

1. Create a new file in `core/` or `extended/`:

```javascript
class MyNewModule extends CaptureModule {
  get id() { return 'myNewModule'; }
  get name() { return 'My New Module'; }
  get description() { return 'Captures something interesting'; }
  get category() { return 'extended'; }
  get performanceImpact() { return 'low'; }
  
  async _onInitialize(config) {
    // Setup
  }
  
  async _onStart() {
    // Start capturing
    this._addData({ /* data */ });
  }
  
  async _onStop() {
    // Stop capturing
  }
}
```

2. Register the module:

```javascript
coordinator.registerModule(new MyNewModule());
```

3. Add to configuration:

```javascript
extendedModules: {
  myNewModule: false  // disabled by default
}
```

### Best Practices

1. **Keep modules focused**: One module = one responsibility
2. **Handle errors gracefully**: Use try-catch and ErrorHandler
3. **Minimize performance impact**: Throttle, debounce, limit data
4. **Respect privacy**: Sanitize sensitive data
5. **Document thoroughly**: Add JSDoc comments
6. **Test extensively**: Unit tests + integration tests

## Troubleshooting

### Module not capturing data
- Check if module is enabled in config
- Verify module is registered with coordinator
- Check browser console for errors
- Verify module.isRunning() returns true

### High memory usage
- Reduce maxBufferSize in config
- Enable compression
- Disable unused modules
- Check for memory leaks in custom modules

### CDP not working
- Verify "debugger" permission in manifest.json
- Check if CDP is enabled in config
- Note: CDP shows "debugging" banner to user

## References

- [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/)
- [Performance APIs](https://developer.mozilla.org/en-US/docs/Web/API/Performance_API)
- [Web Vitals](https://web.dev/vitals/)
- [Chrome Extension Manifest V3](https://developer.chrome.com/docs/extensions/mv3/)
