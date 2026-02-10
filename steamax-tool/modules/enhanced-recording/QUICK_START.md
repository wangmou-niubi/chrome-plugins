# Enhanced Recording - Quick Start Guide

## Installation

The enhanced recording modules are already included in the steamax-tool extension. No additional installation is required.

## Basic Usage

### 1. Initialize the Coordinator

```javascript
// In your content script or page context
const coordinator = new RecordingCoordinator();

// Load configuration from storage
await coordinator.loadConfig();
```

### 2. Register Modules

```javascript
// Register core modules (example)
coordinator.registerModule(new BrowserEnvironmentCapture());
coordinator.registerModule(new NavigationLifecycleMonitor());
coordinator.registerModule(new PerformanceMetricsMonitor());

// Modules will be automatically enabled based on configuration
```

### 3. Start Recording

```javascript
// Start in rolling mode (keeps last N minutes)
await coordinator.startRecording('rolling');

// Or start in full mode (keeps everything)
await coordinator.startRecording('full');
```

### 4. Stop Recording and Export Data

```javascript
// Stop recording
await coordinator.stopRecording();

// Get all captured data
const data = await coordinator.getRecordingData();
console.log('Captured data:', data);

// Export as JSON blob
const blob = await coordinator.exportRecording('json');

// Download the file
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = `recording-${Date.now()}.json`;
a.click();
```

## Configuration

### Update Configuration

```javascript
// Enable/disable specific modules
await coordinator.updateConfig({
  coreModules: {
    browserEnvironment: true,
    performanceMetrics: true,
    networkRequests: false  // Disable network capture
  },
  extendedModules: {
    asyncTask: true  // Enable async task tracking
  }
});
```

### Privacy Settings

```javascript
await coordinator.updateConfig({
  privacy: {
    sanitizeAuthHeaders: true,
    sanitizeCookies: true,
    sanitizePasswords: true,
    detectPII: true,  // Enable PII detection
    excludeStorageKeys: ['userToken', 'sessionId']
  }
});
```

### Performance Settings

```javascript
await coordinator.updateConfig({
  performance: {
    maxBufferSize: 50,  // Limit to 50MB
    compressionEnabled: true,
    throttleHighFrequency: true
  }
});
```

## Creating a Custom Module

### Step 1: Create Module Class

```javascript
class CustomDataCapture extends CaptureModule {
  constructor() {
    super();
    this.listeners = [];
  }

  // Required: Module metadata
  get id() { return 'customData'; }
  get name() { return 'Custom Data Capture'; }
  get description() { return 'Captures custom application data'; }
  get category() { return 'extended'; }
  get performanceImpact() { return 'low'; }

  // Lifecycle: Start capturing
  async _onStart() {
    // Set up event listeners
    const handler = (event) => {
      this._addData({
        type: 'custom-event',
        detail: event.detail
      });
    };
    
    window.addEventListener('custom-event', handler);
    this.listeners.push({ event: 'custom-event', handler });
  }

  // Lifecycle: Stop capturing
  async _onStop() {
    // Clean up listeners
    for (const { event, handler } of this.listeners) {
      window.removeEventListener(event, handler);
    }
    this.listeners = [];
  }

  // Data access: Return captured data
  async _onGetData() {
    return {
      events: this._data.slice()
    };
  }
}
```

### Step 2: Register and Use

```javascript
// Register the custom module
coordinator.registerModule(new CustomDataCapture());

// Add to configuration
await coordinator.updateConfig({
  extendedModules: {
    customData: true
  }
});

// Start recording (module will start automatically)
await coordinator.startRecording('rolling');
```

## Common Patterns

### Pattern 1: Conditional Module Loading

```javascript
// Only load heavy modules when needed
if (needsDetailedProfiling) {
  coordinator.registerModule(new PerformanceMetricsMonitor());
  await coordinator.enableModule('performanceMetrics');
}
```

### Pattern 2: Dynamic Configuration

```javascript
// Change configuration during recording
if (detectedIssue) {
  await coordinator.updateConfig({
    extendedModules: {
      asyncTask: true,  // Enable more detailed tracking
      userInteraction: true
    }
  });
  
  // Enable the modules
  await coordinator.enableModule('asyncTask');
  await coordinator.enableModule('userInteraction');
}
```

### Pattern 3: Periodic Data Export

```javascript
// Export data every 5 minutes
setInterval(async () => {
  if (coordinator.isRecording) {
    const data = await coordinator.getRecordingData();
    // Send to server or save locally
    await saveToServer(data);
  }
}, 5 * 60 * 1000);
```

### Pattern 4: Error Monitoring

```javascript
// Monitor module errors
const status = coordinator.getStatus();
for (const [moduleId, moduleStatus] of Object.entries(status.modules)) {
  if (moduleStatus.errors.length > 0) {
    console.error(`Module ${moduleId} has errors:`, moduleStatus.errors);
  }
}
```

## Integration with Existing Recording

The enhanced recording system works alongside the existing rrweb recording:

```javascript
// Start both recordings
await coordinator.startRecording('rolling');  // Enhanced recording
const stopRrweb = rrweb.record({ /* options */ });  // rrweb recording

// Stop both
await coordinator.stopRecording();
stopRrweb();

// Combine data
const enhancedData = await coordinator.getRecordingData();
const combinedData = {
  rrweb: rrwebEvents,
  enhanced: enhancedData
};
```

## Debugging

### Enable Debug Logging

```javascript
// All modules log to console with [ModuleId] prefix
// Check browser console for detailed logs

// Example output:
// [RecordingCoordinator] Configuration loaded
// [browserEnvironment] Module initialized
// [browserEnvironment] Module started
```

### Check Module Status

```javascript
const status = coordinator.getStatus();
console.log('Recording status:', status);

// Output:
// {
//   isRecording: true,
//   recordingMode: 'rolling',
//   startTime: 1234567890,
//   duration: 5000,
//   modules: {
//     browserEnvironment: {
//       enabled: true,
//       running: true,
//       dataCount: 10,
//       memoryUsage: 1024,
//       errors: []
//     }
//   }
// }
```

### Inspect Captured Data

```javascript
// Get data from specific module
const module = coordinator.modules.get('browserEnvironment');
const data = await module.getData();
console.log('Browser environment data:', data);
```

## Performance Tips

1. **Disable unused modules**: Only enable modules you need
2. **Use rolling mode**: For long-running recordings
3. **Enable compression**: Reduces memory usage
4. **Throttle high-frequency events**: Prevents performance degradation
5. **Set appropriate buffer size**: Balance between data retention and memory

## Troubleshooting

### Problem: Module not capturing data

**Solution:**
```javascript
// Check if module is enabled
const status = coordinator.getStatus();
console.log(status.modules.myModule);

// Manually enable if needed
await coordinator.enableModule('myModule');
```

### Problem: High memory usage

**Solution:**
```javascript
// Reduce buffer size
await coordinator.updateConfig({
  performance: {
    maxBufferSize: 25  // Reduce from default 100MB
  }
});

// Disable heavy modules
await coordinator.disableModule('userInteraction');
```

### Problem: Missing permissions

**Solution:**
- Ensure `manifest.json` includes required permissions:
  - `storage` - for configuration
  - `debugger` - for CDP features (optional)
  - `tabs` - for tab information

## Next Steps

- Read [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed design
- Check [README.md](./README.md) for module directory structure
- Review example modules in `core/` directory
- Implement custom modules for your specific needs

## Support

For issues or questions:
1. Check browser console for error messages
2. Review module status with `coordinator.getStatus()`
3. Verify configuration with `coordinator.config`
4. Check the ARCHITECTURE.md for detailed documentation
