# Enhanced Recording Modules

This directory contains the modular capture modules for the enhanced Chrome recording feature.

## Directory Structure

```
enhanced-recording/
├── core/                    # Core capture modules (default enabled)
│   ├── CaptureModule.js    # Base class for all capture modules
│   ├── RecordingCoordinator.js  # Main coordinator
│   ├── BrowserEnvironmentCapture.js
│   ├── NavigationLifecycleMonitor.js
│   ├── ResourceTimingCapture.js
│   ├── PerformanceMetricsMonitor.js
│   ├── NetworkRequestCapture.js
│   ├── ConsoleLogCapture.js
│   ├── SecurityEventMonitor.js
│   ├── PrivacyProtectionFilter.js
│   └── WindowSnapshotCapture.js
│
├── extended/               # Extended capture modules (optional)
│   ├── AsyncTaskTracker.js
│   ├── UserInteractionSequencer.js
│   ├── DOMChangeTracker.js
│   ├── SystemResourceMonitor.js
│   └── ServiceWorkerMonitor.js
│
├── data/                   # Data management layer
│   ├── RingBuffer.js
│   ├── DataCompressor.js
│   ├── DataExporter.js
│   └── DataValidator.js
│
└── utils/                  # Utility functions
    ├── ErrorHandler.js
    └── Serializer.js
```

## Module Architecture

All capture modules implement the `CaptureModule` interface:

```javascript
class CaptureModule {
  // Module metadata
  get id() { return 'module-id'; }
  get name() { return 'Module Name'; }
  get description() { return 'Module description'; }
  get category() { return 'core' | 'extended'; }
  get performanceImpact() { return 'low' | 'medium' | 'high'; }
  
  // Lifecycle methods
  async initialize(config) {}
  async start() {}
  async stop() {}
  async destroy() {}
  
  // Data access
  async getData() {}
  clearData() {}
  
  // Status query
  isRunning() {}
  getStatus() {}
}
```

## Usage

The `RecordingCoordinator` manages all capture modules:

```javascript
const coordinator = new RecordingCoordinator();
await coordinator.loadConfig();
await coordinator.startRecording('rolling');
const data = await coordinator.getRecordingData();
await coordinator.stopRecording();
```
