# Design Document: Enhanced Chrome Recording

## Overview

本设计文档描述了 steamax-tool Chrome 扩展的增强录制功能的技术实现方案。该功能在现有录制系统基础上，扩展捕获能力以包含更全面的浏览器环境信息、高级性能数据、安全信息等，从而更好地支持偶现问题的复现和调试。

### 设计目标

1. **全面性**：捕获所有可能影响页面行为的信息
2. **性能**：最小化对页面性能的影响
3. **隐私**：保护用户敏感信息
4. **可扩展性**：支持模块化的功能扩展
5. **兼容性**：与现有录制系统无缝集成

### 核心原则

- 使用 Chrome Extension Manifest V3 规范
- 优先使用标准 Web APIs，CDP 作为补充
- 采用模块化架构，每个监控功能独立封装
- 实现渐进式数据捕获，根据配置启用功能
- 使用内存限制和数据压缩防止资源耗尽

## Architecture

### 整体架构


```
┌─────────────────────────────────────────────────────────────────┐
│                         User Interface                          │
│                    (content.js - 悬浮面板)                      │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ├─ 配置管理
                         ├─ 录制控制
                         └─ 数据导出
                         │
┌────────────────────────┴────────────────────────────────────────┐
│                    Recording Coordinator                        │
│                  (content.js - 录制协调器)                      │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  - 管理所有捕获模块的生命周期                            │  │
│  │  - 协调数据收集和缓冲                                    │  │
│  │  - 处理配置和模块启用/禁用                               │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────┬────────────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
┌───────▼──────┐  ┌──────▼──────┐  ┌─────▼──────┐
│   Injected   │  │   Content   │  │ Background │
│   Context    │  │   Context   │  │  Service   │
│ (MAIN world) │  │  (ISOLATED) │  │   Worker   │
└───────┬──────┘  └──────┬──────┘  └─────┬──────┘
        │                │                │
        │                │                │
   ┌────▼────────────────▼────────────────▼────┐
   │         Capture Modules (模块化)          │
   ├───────────────────────────────────────────┤
   │ Core Modules (核心模块 - 默认启用):      │
   │  • BrowserEnvironmentCapture              │
   │  • NavigationLifecycleMonitor             │
   │  • ResourceTimingCapture                  │
   │  • PerformanceMetricsMonitor              │
   │  • NetworkRequestCapture                  │
   │  • ConsoleLogCapture                      │
   │  • SecurityEventMonitor                   │
   │  • PrivacyProtectionFilter                │
   │  • WindowSnapshotCapture                  │
   ├───────────────────────────────────────────┤
   │ Extended Modules (扩展模块 - 可选):      │
   │  • SystemResourceMonitor                  │
   │  • TabStateMonitor                        │
   │  • ExtensionStateMonitor                  │
   │  • AsyncTaskTracker                       │
   │  • UserInteractionSequencer               │
   │  • DOMChangeTracker                       │
   │  • ThirdPartyServiceMonitor               │
   │  • ExperimentalFeatureMonitor             │
   │  • NetworkConditionMonitor                │
   │  • MediaDeviceMonitor                     │
   │  • ServiceWorkerMonitor                   │
   └───────────────────────────────────────────┘
                         │
                         │
   ┌─────────────────────▼─────────────────────┐
   │         Data Management Layer             │
   ├───────────────────────────────────────────┤
   │  • DataBuffer (环形缓冲区)                │
   │  • DataCompressor (LZ-String 压缩)        │
   │  • DataExporter (JSON 导出)               │
   │  • DataValidator (完整性校验)             │
   └───────────────────────────────────────────┘
```

### 三层上下文架构



#### 1. Injected Context (MAIN world)
- **运行环境**：页面主上下文，可访问页面的 window 对象
- **职责**：
  - 拦截页面级 API（XMLHttpRequest、Fetch、WebSocket）
  - 捕获全局 window 对象快照
  - 监控页面定义的全局变量和函数
  - 追踪异步任务（setTimeout、Promise 等）
- **通信方式**：通过 CustomEvent 与 Content Context 通信

#### 2. Content Context (ISOLATED world)
- **运行环境**：隔离的内容脚本上下文
- **职责**：
  - 管理 UI（悬浮面板）
  - 协调所有捕获模块
  - 使用 Performance Observer API 监控性能
  - 使用 MutationObserver 监控 DOM 变化
  - 桥接 Injected Context 和 Background Service Worker
- **通信方式**：
  - 与 Injected Context：CustomEvent
  - 与 Background：chrome.runtime.sendMessage

#### 3. Background Service Worker
- **运行环境**：后台服务工作线程
- **职责**：
  - 使用 chrome.debugger API 连接 CDP
  - 管理数据缓冲区和压缩
  - 处理文件导出和下载
  - 监控网络请求（通过 CDP Network domain）
  - 捕获控制台日志（通过 CDP Runtime domain）
- **通信方式**：chrome.runtime.onMessage

### CDP 集成策略

由于 Chrome Extension Manifest V3 的限制，CDP 的使用需要特殊处理：

1. **权限要求**：需要在 manifest.json 中声明 `debugger` 权限
2. **用户提示**：使用 CDP 时会显示"正在调试此浏览器"的横幅
3. **使用场景**：
   - 当标准 API 无法满足需求时使用 CDP
   - 优先使用 Performance API、Resource Timing API 等标准 API
   - CDP 作为补充手段获取更详细的信息

## Components and Interfaces

### 1. Recording Coordinator (录制协调器)

**职责**：管理所有捕获模块的生命周期和数据收集



```typescript
interface RecordingCoordinator {
  // 配置管理
  loadConfig(): Promise<RecordingConfig>;
  updateConfig(config: Partial<RecordingConfig>): Promise<void>;
  
  // 录制控制
  startRecording(mode: 'rolling' | 'full'): Promise<void>;
  stopRecording(): Promise<void>;
  pauseRecording(): Promise<void>;
  resumeRecording(): Promise<void>;
  
  // 模块管理
  registerModule(module: CaptureModule): void;
  enableModule(moduleId: string): void;
  disableModule(moduleId: string): void;
  
  // 数据管理
  getRecordingData(): Promise<RecordingData>;
  exportRecording(format: 'json' | 'compressed'): Promise<Blob>;
}

interface RecordingConfig {
  // 核心模块配置
  coreModules: {
    browserEnvironment: boolean;
    navigationLifecycle: boolean;
    resourceTiming: boolean;
    performanceMetrics: boolean;
    networkRequests: boolean;
    consoleLogs: boolean;
    securityEvents: boolean;
    privacyProtection: boolean;
    windowSnapshot: boolean;
  };
  
  // 扩展模块配置
  extendedModules: {
    systemResource: boolean;
    tabState: boolean;
    extensionState: boolean;
    asyncTask: boolean;
    userInteraction: boolean;
    domChange: boolean;
    thirdPartyService: boolean;
    experimentalFeature: boolean;
    networkCondition: boolean;
    mediaDevice: boolean;
    serviceWorker: boolean;
  };
  
  // 性能配置
  performance: {
    maxBufferSize: number;        // 最大缓冲区大小（MB）
    compressionEnabled: boolean;   // 是否启用压缩
    throttleHighFrequency: boolean; // 是否节流高频事件
  };
  
  // 隐私配置
  privacy: {
    sanitizeAuthHeaders: boolean;
    sanitizeCookies: boolean;
    sanitizePasswords: boolean;
    sanitizeCreditCards: boolean;
    excludeStorageKeys: string[];
    detectPII: boolean;
  };
  
  // CDP 配置
  cdp: {
    enabled: boolean;
    networkDomain: boolean;
    runtimeDomain: boolean;
    performanceDomain: boolean;
  };
}
```

### 2. Capture Module Interface (捕获模块接口)

所有捕获模块实现统一接口：



```typescript
interface CaptureModule {
  // 模块元数据
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: 'core' | 'extended';
  readonly performanceImpact: 'low' | 'medium' | 'high';
  
  // 生命周期方法
  initialize(config: any): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;
  destroy(): Promise<void>;
  
  // 数据访问
  getData(): Promise<any>;
  clearData(): void;
  
  // 状态查询
  isRunning(): boolean;
  getStatus(): ModuleStatus;
}

interface ModuleStatus {
  enabled: boolean;
  running: boolean;
  dataCount: number;
  memoryUsage: number;
  errors: string[];
}
```

### 3. Core Modules (核心模块)

#### 3.1 BrowserEnvironmentCapture

捕获浏览器环境信息

```typescript
interface BrowserEnvironmentData {
  timestamp: number;
  userAgent: string;
  browserVersion: string;
  platform: string;
  viewport: {
    width: number;
    height: number;
    devicePixelRatio: number;
  };
  screen: {
    width: number;
    height: number;
    colorDepth: number;
  };
  network: {
    type: string;          // 'wifi', '4g', '5g', etc.
    effectiveType: string; // 'slow-2g', '2g', '3g', '4g'
    downlink: number;      // Mbps
    rtt: number;           // ms
    saveData: boolean;
  };
  locale: {
    language: string;
    languages: string[];
    timezone: string;
    timezoneOffset: number;
  };
  permissions: {
    geolocation: PermissionState;
    notifications: PermissionState;
    camera: PermissionState;
    microphone: PermissionState;
  };
}
```

**实现方式**：
- 使用 `navigator` 对象获取浏览器信息
- 使用 `navigator.connection` API 获取网络信息
- 使用 `Intl` API 获取语言和时区信息
- 使用 `navigator.permissions.query()` 获取权限状态



#### 3.2 NavigationLifecycleMonitor

监控页面导航和生命周期

```typescript
interface NavigationLifecycleData {
  navigations: NavigationEntry[];
  visibilityChanges: VisibilityChange[];
  focusChanges: FocusChange[];
  lifecycleStates: LifecycleState[];
}

interface NavigationEntry {
  timestamp: number;
  type: 'navigate' | 'reload' | 'back_forward' | 'prerender';
  url: string;
  timing: {
    navigationStart: number;
    unloadEventStart: number;
    unloadEventEnd: number;
    redirectStart: number;
    redirectEnd: number;
    fetchStart: number;
    domainLookupStart: number;
    domainLookupEnd: number;
    connectStart: number;
    connectEnd: number;
    secureConnectionStart: number;
    requestStart: number;
    responseStart: number;
    responseEnd: number;
    domInteractive: number;
    domContentLoadedEventStart: number;
    domContentLoadedEventEnd: number;
    domComplete: number;
    loadEventStart: number;
    loadEventEnd: number;
  };
}
```

**实现方式**：
- 使用 `PerformanceNavigationTiming` API 获取导航时序
- 监听 `visibilitychange` 事件
- 监听 `focus` 和 `blur` 事件
- 使用 Page Lifecycle API 监控生命周期状态

#### 3.3 ResourceTimingCapture

捕获资源加载详情

```typescript
interface ResourceTimingData {
  resources: ResourceEntry[];
}

interface ResourceEntry {
  timestamp: number;
  name: string;
  url: string;
  initiatorType: string; // 'script', 'css', 'img', 'xmlhttprequest', 'fetch', etc.
  transferSize: number;
  encodedBodySize: number;
  decodedBodySize: number;
  protocol: string;
  timing: {
    startTime: number;
    redirectStart: number;
    redirectEnd: number;
    fetchStart: number;
    domainLookupStart: number;
    domainLookupEnd: number;
    connectStart: number;
    connectEnd: number;
    secureConnectionStart: number;
    requestStart: number;
    responseStart: number;
    responseEnd: number;
    duration: number;
  };
  cacheStatus: 'from-cache' | 'from-network' | 'from-service-worker';
  priority: 'high' | 'medium' | 'low';
  serverTiming?: ServerTimingEntry[];
}
```

**实现方式**：
- 使用 `PerformanceObserver` 监听 'resource' 类型条目
- 使用 `PerformanceResourceTiming` API 获取详细时序
- 解析 `Server-Timing` 响应头



#### 3.4 PerformanceMetricsMonitor

监控高级性能指标

```typescript
interface PerformanceMetricsData {
  longTasks: LongTaskEntry[];
  layoutShifts: LayoutShiftEntry[];
  paintTimings: PaintTimingEntry[];
  elementTimings: ElementTimingEntry[];
  userTimings: UserTimingEntry[];
  webVitals: WebVitalsData;
  memory?: MemoryInfo;
}

interface LongTaskEntry {
  timestamp: number;
  startTime: number;
  duration: number;
  attribution: {
    name: string;
    entryType: string;
    startTime: number;
    duration: number;
    containerType: string;
    containerSrc: string;
    containerId: string;
    containerName: string;
  }[];
}

interface LayoutShiftEntry {
  timestamp: number;
  value: number;
  hadRecentInput: boolean;
  sources: {
    node: string; // CSS selector
    previousRect: DOMRect;
    currentRect: DOMRect;
  }[];
}

interface WebVitalsData {
  LCP: { value: number; timestamp: number; element?: string };
  FID: { value: number; timestamp: number };
  CLS: { value: number; timestamp: number };
  TTFB: { value: number; timestamp: number };
  INP: { value: number; timestamp: number };
}
```

**实现方式**：
- 使用 `PerformanceObserver` 监听 'longtask' 类型
- 使用 `PerformanceObserver` 监听 'layout-shift' 类型
- 使用 `PerformanceObserver` 监听 'paint' 和 'largest-contentful-paint' 类型
- 使用 `PerformanceObserver` 监听 'element' 类型
- 使用 `PerformanceObserver` 监听 'measure' 和 'mark' 类型
- 使用 `web-vitals` 库或自定义实现计算 Web Vitals
- 使用 `performance.memory` API（如果可用）

#### 3.5 NetworkRequestCapture

捕获所有类型的网络请求

```typescript
interface NetworkRequestData {
  xhr: XHRRequest[];
  fetch: FetchRequest[];
  websocket: WebSocketConnection[];
  resources: ResourceRequest[];
}

interface XHRRequest {
  id: string;
  timestamp: number;
  method: string;
  url: string;
  requestHeaders: Record<string, string>;
  requestBody?: string;
  responseStatus: number;
  responseStatusText: string;
  responseHeaders: Record<string, string>;
  responseBody?: string;
  timing: RequestTiming;
  error?: string;
}

interface WebSocketConnection {
  id: string;
  url: string;
  protocols?: string[];
  events: WebSocketEvent[];
}

interface WebSocketEvent {
  timestamp: number;
  type: 'connect' | 'open' | 'message' | 'close' | 'error';
  direction?: 'send' | 'receive';
  data?: string;
  dataSize?: number;
  code?: number;
  reason?: string;
  readyState: number;
}
```

**实现方式**：
- **Injected Context**：拦截 `XMLHttpRequest.prototype.open/send`
- **Injected Context**：拦截 `window.fetch`
- **Injected Context**：拦截 `WebSocket` 构造函数
- **Background (CDP)**：使用 `Network.enable()` 和监听网络事件
- **双重机制**：拦截 + CDP 确保不遗漏任何请求



#### 3.6 ConsoleLogCapture

全量捕获控制台日志

```typescript
interface ConsoleLogData {
  logs: ConsoleLogEntry[];
  errors: ErrorEntry[];
}

interface ConsoleLogEntry {
  id: string;
  timestamp: number;
  level: 'log' | 'info' | 'warn' | 'error' | 'debug' | 'trace' | 'table' | 'dir' | 'dirxml' | 'group' | 'groupCollapsed' | 'groupEnd' | 'assert' | 'count' | 'time' | 'timeEnd';
  args: SerializedValue[];
  stack?: StackTrace;
  url: string;
  lineNumber?: number;
  columnNumber?: number;
}

interface ErrorEntry {
  id: string;
  timestamp: number;
  type: 'error' | 'unhandledrejection';
  message: string;
  error?: {
    name: string;
    message: string;
    stack: string;
  };
  filename?: string;
  lineno?: number;
  colno?: number;
}

interface SerializedValue {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'function' | 'undefined' | 'null' | 'error' | 'dom';
  value: any;
  preview?: string;
}
```

**实现方式**：
- **Injected Context**：拦截 `console.*` 方法
- **Injected Context**：监听 `window.onerror` 事件
- **Injected Context**：监听 `unhandledrejection` 事件
- **Background (CDP)**：使用 `Runtime.enable()` 和监听 `Runtime.consoleAPICalled` 事件
- **双重机制**：拦截 + CDP 确保不丢失任何日志
- **深度序列化**：处理循环引用、DOM 元素、Error 对象

#### 3.7 SecurityEventMonitor

监控安全相关事件

```typescript
interface SecurityEventData {
  cspViolations: CSPViolation[];
  mixedContent: MixedContentWarning[];
  corsErrors: CORSError[];
  certificateErrors: CertificateError[];
  permissionRequests: PermissionRequest[];
}

interface CSPViolation {
  timestamp: number;
  documentURL: string;
  violatedDirective: string;
  effectiveDirective: string;
  originalPolicy: string;
  blockedURL: string;
  statusCode: number;
  sourceFile?: string;
  lineNumber?: number;
  columnNumber?: number;
}

interface CORSError {
  timestamp: number;
  url: string;
  origin: string;
  method: string;
  error: string;
}
```

**实现方式**：
- 监听 `securitypolicyviolation` 事件捕获 CSP 违规
- 通过 CDP `Network` domain 监听混合内容警告
- 通过网络请求失败分析 CORS 错误
- 通过 CDP `Security` domain 监听证书错误
- 监听 `navigator.permissions` 的权限请求



#### 3.8 PrivacyProtectionFilter

数据隐私保护过滤器

```typescript
interface PrivacyProtectionFilter {
  // 敏感数据检测
  detectSensitiveData(data: any): SensitiveDataReport;
  
  // 数据脱敏
  sanitizeAuthHeaders(headers: Record<string, string>): Record<string, string>;
  sanitizeCookies(cookies: string): string;
  sanitizeFormData(data: FormData): FormData;
  sanitizeStorageData(data: Record<string, any>, excludeKeys: string[]): Record<string, any>;
  
  // PII 检测和脱敏
  detectAndSanitizePII(text: string): string;
}

interface SensitiveDataReport {
  hasAuthHeaders: boolean;
  hasCookies: boolean;
  hasPasswords: boolean;
  hasCreditCards: boolean;
  hasPII: boolean;
  piiTypes: ('email' | 'phone' | 'ssn' | 'address')[];
}
```

**实现方式**：
- 使用正则表达式检测敏感模式
- 对 Authorization、Cookie 等头部进行脱敏
- 检测表单字段类型（type="password"、name="credit-card" 等）
- 使用模式匹配检测 PII（邮箱、电话号码等）
- 提供配置选项排除特定存储键

#### 3.9 WindowSnapshotCapture

捕获全局 window 对象快照

```typescript
interface WindowSnapshotData {
  timestamp: number;
  globalVariables: GlobalVariable[];
  globalFunctions: GlobalFunction[];
  eventListeners: EventListenerSummary[];
  loadedScripts: ScriptInfo[];
  loadedStylesheets: StylesheetInfo[];
  customElements: string[];
}

interface GlobalVariable {
  name: string;
  type: string;
  value?: any;
  isWritable: boolean;
  isEnumerable: boolean;
  isConfigurable: boolean;
}

interface EventListenerSummary {
  eventType: string;
  count: number;
  targets: string[]; // CSS selectors
}
```

**实现方式**：
- 遍历 `window` 对象的可枚举属性
- 使用 `Object.getOwnPropertyDescriptor()` 获取属性描述符
- 使用 `getEventListeners()` (CDP) 或自定义追踪获取事件监听器
- 查询 `document.scripts` 和 `document.styleSheets`
- 限制快照大小，提供排除列表

### 4. Extended Modules (扩展模块)

扩展模块默认禁用，用户可根据需要启用。每个模块的实现遵循相同的 `CaptureModule` 接口。

#### 4.1 AsyncTaskTracker

追踪异步任务的创建和执行

```typescript
interface AsyncTaskData {
  timers: TimerInfo[];
  promises: PromiseInfo[];
  animationFrames: AnimationFrameInfo[];
  observers: ObserverInfo[];
}

interface TimerInfo {
  id: number;
  type: 'setTimeout' | 'setInterval';
  createdAt: number;
  executedAt?: number;
  delay: number;
  callback: string; // function name or source
  stack: string;
}
```

**实现方式**：
- 拦截 `setTimeout`、`setInterval`、`clearTimeout`、`clearInterval`
- 拦截 `Promise` 构造函数和 `then`、`catch`、`finally` 方法
- 拦截 `requestAnimationFrame`、`cancelAnimationFrame`
- 追踪 `MutationObserver`、`IntersectionObserver`、`ResizeObserver` 的创建



## Data Models

### Recording Data Structure

录制数据的完整结构：

```typescript
interface RecordingData {
  // 元数据
  metadata: RecordingMetadata;
  
  // 核心数据
  browserEnvironment: BrowserEnvironmentData;
  navigation: NavigationLifecycleData;
  resources: ResourceTimingData;
  performance: PerformanceMetricsData;
  network: NetworkRequestData;
  console: ConsoleLogData;
  security: SecurityEventData;
  windowSnapshot: WindowSnapshotData;
  
  // rrweb 录制数据
  rrwebEvents: any[];
  
  // 扩展数据（可选）
  extended?: {
    systemResource?: SystemResourceData;
    tabState?: TabStateData;
    extensionState?: ExtensionStateData;
    asyncTask?: AsyncTaskData;
    userInteraction?: UserInteractionData;
    domChange?: DOMChangeData;
    thirdPartyService?: ThirdPartyServiceData;
    experimentalFeature?: ExperimentalFeatureData;
    networkCondition?: NetworkConditionData;
    mediaDevice?: MediaDeviceData;
    serviceWorker?: ServiceWorkerData;
  };
}

interface RecordingMetadata {
  version: string;
  timestamp: number;
  duration: number;
  mode: 'rolling' | 'full';
  config: RecordingConfig;
  enabledModules: string[];
  checksum: string;
}
```

### Data Buffer Management

使用环形缓冲区管理录制数据：

```typescript
class RingBuffer<T> {
  private buffer: T[];
  private maxSize: number;
  private head: number;
  private tail: number;
  private size: number;
  
  constructor(maxSize: number) {
    this.maxSize = maxSize;
    this.buffer = new Array(maxSize);
    this.head = 0;
    this.tail = 0;
    this.size = 0;
  }
  
  push(item: T): void {
    this.buffer[this.tail] = item;
    this.tail = (this.tail + 1) % this.maxSize;
    
    if (this.size < this.maxSize) {
      this.size++;
    } else {
      this.head = (this.head + 1) % this.maxSize;
    }
  }
  
  getAll(): T[] {
    const result: T[] = [];
    for (let i = 0; i < this.size; i++) {
      const index = (this.head + i) % this.maxSize;
      result.push(this.buffer[index]);
    }
    return result;
  }
  
  clear(): void {
    this.head = 0;
    this.tail = 0;
    this.size = 0;
  }
  
  getSize(): number {
    return this.size;
  }
  
  getMemoryUsage(): number {
    // 估算内存使用（字节）
    return JSON.stringify(this.getAll()).length;
  }
}
```

## Correctness Properties

*属性是一个特征或行为，应该在系统的所有有效执行中保持为真——本质上是关于系统应该做什么的形式化陈述。属性作为人类可读规范和机器可验证正确性保证之间的桥梁。*

### Property Reflection

在分析了所有接受标准后，我识别出以下需要合并或消除的冗余：

**合并的属性：**
1. 需求 1.1-1.5（录制开始时的环境捕获）可以合并为一个综合属性
2. 需求 3.1-3.4（资源加载完成时的数据捕获）可以合并为一个综合属性
3. 需求 5.2-5.3（XHR/Fetch 请求和响应）可以合并为一个综合属性
4. 需求 6.2-6.3（控制台日志的基本信息）可以合并为一个综合属性
5. 需求 8.1-8.2（网络请求头脱敏）可以合并为一个综合属性
6. 需求 12.1-12.3（window 快照的基本信息）可以合并为一个综合属性

**消除的冗余：**
- 需求 5.1 被 5.2-5.13 的具体实现所包含
- 需求 6.1 被 6.2-6.11 的具体实现所包含
- 需求 11.2-11.5 是 UI 功能，不适合属性测试

### Core Properties



#### Property 1: 录制开始时环境信息完整性
*For any* 录制会话，当录制开始时，捕获的浏览器环境数据应包含所有必需字段（浏览器版本、用户代理、视口尺寸、设备像素比、屏幕分辨率、网络连接类型、在线状态、时区、语言设置、地理位置权限状态）
**Validates: Requirements 1.1, 1.2, 1.3, 1.4**

#### Property 2: 环境变化事件记录
*For any* 视口尺寸变化或网络状态变化事件，系统应记录新状态和精确时间戳
**Validates: Requirements 1.6, 1.7**

#### Property 3: 导航时序数据完整性
*For any* 页面导航事件，捕获的 Navigation Timing 数据应包含所有标准时序字段（navigationStart、fetchStart、domainLookupStart/End、connectStart/End、requestStart、responseStart/End、domInteractive、domContentLoadedEventStart/End、domComplete、loadEventStart/End）
**Validates: Requirements 2.1, 2.2**

#### Property 4: 生命周期事件追踪
*For any* 页面可见性变化、焦点变化或生命周期状态变化，系统应记录状态和时间戳
**Validates: Requirements 2.3, 2.4, 2.5**

#### Property 5: 资源加载信息完整性
*For any* 完成加载的资源，捕获的数据应包含资源类型、大小信息（transferSize、encodedBodySize、decodedBodySize）、完整时序、缓存状态、协议类型和优先级
**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.6**

#### Property 6: 资源加载失败处理
*For any* 资源加载失败事件，系统应记录失败原因和错误信息
**Validates: Requirements 3.5**

#### Property 7: Server Timing 解析
*For any* 包含 Server-Timing 响应头的资源，系统应解析并记录服务器时序信息
**Validates: Requirements 3.7**

#### Property 8: Long Task 监控
*For any* Long Task 事件，系统应记录任务开始时间、持续时间和归因信息
**Validates: Requirements 4.1**

#### Property 9: Layout Shift 监控
*For any* Layout Shift 事件，系统应记录偏移值、影响的元素和时间戳
**Validates: Requirements 4.2**

#### Property 10: Paint Timing 监控
*For any* Paint 事件，系统应记录 First Paint、First Contentful Paint 和 Largest Contentful Paint 时间
**Validates: Requirements 4.3**

#### Property 11: Web Vitals 持续监控
*For any* 录制会话，系统应持续监控并记录所有 Web Vitals 指标（LCP、FID、CLS、TTFB、INP）
**Validates: Requirements 4.6**

#### Property 12: 网络请求全类型捕获
*For any* 网络请求（XMLHttpRequest、Fetch、WebSocket、Image、Script、CSS、Font、Media、Document），系统应捕获该请求
**Validates: Requirements 5.1, 5.7**

#### Property 13: XHR/Fetch 请求响应完整性
*For any* XMLHttpRequest 或 Fetch 请求，系统应记录请求方法、URL、请求头、请求体、响应状态码、响应头、响应体和完整时序信息
**Validates: Requirements 5.2, 5.3, 5.8**

#### Property 14: WebSocket 生命周期追踪
*For any* WebSocket 连接，系统应记录连接建立（URL、协议、握手信息）、消息发送/接收（内容、方向、时间戳、大小）和连接关闭（代码、原因、持续时间）
**Validates: Requirements 5.4, 5.5, 5.6**

#### Property 15: 网络请求失败处理
*For any* 网络请求失败，系统应记录失败类型（timeout、abort、network error、CORS error）
**Validates: Requirements 5.9**

#### Property 16: 网络请求重定向链
*For any* 包含重定向的网络请求，系统应记录完整的重定向链
**Validates: Requirements 5.11**

#### Property 17: 控制台日志全类型捕获
*For any* 控制台日志（log、info、warn、error、debug、trace、table、dir、dirxml、group、groupCollapsed、groupEnd、assert、count、time、timeEnd），系统应捕获该日志
**Validates: Requirements 6.1**

#### Property 18: 控制台日志信息完整性
*For any* 控制台日志，系统应捕获日志级别、完整消息内容、精确时间戳和完整堆栈跟踪（包括文件名、行号、列号）
**Validates: Requirements 6.2, 6.3**

#### Property 19: 控制台日志对象序列化
*For any* 包含对象的控制台日志，系统应深度序列化对象结构并正确处理循环引用
**Validates: Requirements 6.5**

#### Property 20: 控制台日志错误对象序列化
*For any* 包含错误对象的控制台日志，系统应记录错误名称、消息、堆栈和所有自定义属性
**Validates: Requirements 6.6**

#### Property 21: 控制台日志 DOM 元素序列化
*For any* 包含 DOM 元素的控制台日志，系统应记录元素的标签名、ID、类名和路径
**Validates: Requirements 6.7**

#### Property 22: 未捕获异常捕获
*For any* 未捕获的异常或 Promise rejection，系统应通过 window.onerror 和 unhandledrejection 事件捕获
**Validates: Requirements 6.9**

#### Property 23: 控制台日志多参数保留
*For any* 包含多个参数的控制台日志，系统应保留所有参数的类型和值
**Validates: Requirements 6.10**

#### Property 24: CSP 违规记录
*For any* CSP 违规事件，系统应记录违规类型、被阻止的资源和策略指令
**Validates: Requirements 7.1**

#### Property 25: CORS 错误记录
*For any* CORS 错误，系统应记录请求 URL、源和错误原因
**Validates: Requirements 7.3**

#### Property 26: 敏感请求头脱敏
*For any* 包含 Authorization 或 Cookie 头的网络请求，系统应检测并脱敏这些头部
**Validates: Requirements 8.1, 8.2**

#### Property 27: 表单敏感字段脱敏
*For any* 包含密码或信用卡号字段的表单数据，系统应检测并脱敏这些字段
**Validates: Requirements 8.3, 8.4**

#### Property 28: 存储数据排除配置
*For any* 配置为排除的存储键，系统在捕获 LocalStorage 数据时应排除这些键
**Validates: Requirements 8.5**

#### Property 29: PII 检测和脱敏
*For any* 启用 PII 检测时，系统应使用模式匹配检测并脱敏邮箱、电话号码等个人身份信息
**Validates: Requirements 8.6**

#### Property 30: 内存使用限制
*For any* 录制会话，系统的内存使用应不超过配置的最大限制（默认 100MB）
**Validates: Requirements 9.1**

#### Property 31: 数据缓冲区自动压缩
*For any* 数据缓冲区，当达到阈值时应自动压缩旧数据
**Validates: Requirements 9.2**

#### Property 32: 环形缓冲区行为
*For any* 数据缓冲区，当达到最大限制时应丢弃最旧的数据（FIFO）
**Validates: Requirements 9.3**

#### Property 33: 大型响应体截断
*For any* 超过 1MB 的响应体，系统应截断内容
**Validates: Requirements 9.4**

#### Property 34: 高频事件节流
*For any* 高频事件（如 mousemove），系统应使用节流限制捕获频率
**Validates: Requirements 9.5**

#### Property 35: 资源清理
*For any* 录制会话，当录制停止时系统应释放所有监听器和缓冲区
**Validates: Requirements 9.7**

#### Property 36: 数据压缩 Round-Trip
*For any* 录制数据，使用 LZ-String 压缩后应能够完全解压还原
**Validates: Requirements 10.1**

#### Property 37: 导出数据完整性
*For any* 导出的录制数据，应包含所有捕获信息的 JSON 表示和完整元数据（版本、时间戳、环境信息）
**Validates: Requirements 10.2, 10.4**

#### Property 38: 大文件分片导出
*For any* 超过 10MB 的录制数据，系统应分片导出多个文件
**Validates: Requirements 10.3**

#### Property 39: 数据完整性校验
*For any* 导出的录制数据，系统应生成校验和以验证数据完整性
**Validates: Requirements 10.6**

#### Property 40: 文件格式验证
*For any* 加载的录制文件，系统应验证文件格式和版本兼容性
**Validates: Requirements 11.1**

#### Property 41: 事件过滤逻辑
*For any* 事件类型过滤器，系统应只返回匹配该类型的事件
**Validates: Requirements 11.6**

#### Property 42: Window 快照完整性
*For any* window 快照，应包含所有可枚举属性、全局变量和函数名称、类型信息
**Validates: Requirements 12.1, 12.2, 12.3**

#### Property 43: Window 快照循环引用处理
*For any* window 快照，系统应正确处理循环引用和不可序列化的对象
**Validates: Requirements 12.4**

#### Property 44: Window 快照大小限制
*For any* window 快照，大小应不超过 10MB
**Validates: Requirements 12.8**

#### Property 45: 配置持久化 Round-Trip
*For any* 录制配置，保存到 Chrome Storage 后应能够完全加载还原
**Validates: Requirements 14.1**

#### Property 46: 配置驱动模块启用
*For any* 录制会话，系统应根据配置启用或禁用相应的捕获模块
**Validates: Requirements 14.2**

#### Property 47: 配置验证
*For any* 配置更新，系统应验证配置有效性并在无效时提供错误反馈
**Validates: Requirements 14.4**

## Error Handling

### Error Categories

1. **API 不可用错误**
   - Performance Observer API 不支持
   - CDP 连接失败
   - Chrome Storage API 不可用
   - 处理：降级到替代方案或禁用相关功能

2. **数据捕获错误**
   - 序列化失败（循环引用、不可序列化对象）
   - 网络请求拦截失败
   - 控制台日志捕获失败
   - 处理：记录错误，继续捕获其他数据

3. **资源限制错误**
   - 内存超限
   - 缓冲区溢出
   - 文件大小超限
   - 处理：触发自动清理，降低捕获详细程度

4. **权限错误**
   - CDP 权限被拒绝
   - 扩展列表访问被拒绝
   - 存储访问被拒绝
   - 处理：禁用相关功能，提示用户

5. **数据导出错误**
   - 压缩失败
   - 文件写入失败
   - 校验和验证失败
   - 处理：重试，提供错误信息

### Error Recovery Strategies

```typescript
class ErrorHandler {
  private errorLog: ErrorEntry[] = [];
  
  handleError(error: Error, context: string, severity: 'low' | 'medium' | 'high'): void {
    // 记录错误
    this.errorLog.push({
      timestamp: Date.now(),
      error: error.message,
      stack: error.stack,
      context,
      severity
    });
    
    // 根据严重程度采取行动
    switch (severity) {
      case 'low':
        // 仅记录，继续执行
        console.warn(`[Recording] ${context}:`, error);
        break;
        
      case 'medium':
        // 尝试降级或替代方案
        this.attemptFallback(context);
        break;
        
      case 'high':
        // 停止相关模块
        this.disableModule(context);
        break;
    }
  }
  
  private attemptFallback(context: string): void {
    // 实现降级逻辑
  }
  
  private disableModule(context: string): void {
    // 禁用出错的模块
  }
  
  getErrors(): ErrorEntry[] {
    return this.errorLog.slice();
  }
}
```

## Testing Strategy

### Dual Testing Approach

本项目采用单元测试和属性测试相结合的策略：

**单元测试**：
- 验证特定示例和边界情况
- 测试错误处理逻辑
- 测试模块集成点
- 测试 UI 交互

**属性测试**：
- 验证通用正确性属性
- 通过随机化实现全面的输入覆盖
- 每个属性测试至少运行 100 次迭代
- 每个测试必须引用设计文档中的属性

### Property-Based Testing Configuration

使用 **fast-check** 库（JavaScript/TypeScript 的属性测试库）：

```typescript
import fc from 'fast-check';

// 示例：Property 1 - 录制开始时环境信息完整性
describe('Feature: enhanced-chrome-recording, Property 1: 录制开始时环境信息完整性', () => {
  it('should capture all required environment fields when recording starts', () => {
    fc.assert(
      fc.property(
        fc.record({
          // 生成随机的录制配置
          mode: fc.constantFrom('rolling', 'full'),
          config: fc.record({
            coreModules: fc.record({
              browserEnvironment: fc.constant(true)
            })
          })
        }),
        async (recordingParams) => {
          // 启动录制
          const coordinator = new RecordingCoordinator();
          await coordinator.loadConfig();
          await coordinator.startRecording(recordingParams.mode);
          
          // 获取捕获的数据
          const data = await coordinator.getRecordingData();
          const env = data.browserEnvironment;
          
          // 验证所有必需字段都存在
          expect(env).toHaveProperty('userAgent');
          expect(env).toHaveProperty('browserVersion');
          expect(env).toHaveProperty('viewport.width');
          expect(env).toHaveProperty('viewport.height');
          expect(env).toHaveProperty('viewport.devicePixelRatio');
          expect(env).toHaveProperty('screen.width');
          expect(env).toHaveProperty('screen.height');
          expect(env).toHaveProperty('network.type');
          expect(env).toHaveProperty('locale.language');
          expect(env).toHaveProperty('locale.timezone');
          
          // 清理
          await coordinator.stopRecording();
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Test Organization

```
tests/
├── unit/
│   ├── modules/
│   │   ├── BrowserEnvironmentCapture.test.ts
│   │   ├── NetworkRequestCapture.test.ts
│   │   └── ...
│   ├── utils/
│   │   ├── DataCompressor.test.ts
│   │   ├── PrivacyFilter.test.ts
│   │   └── ...
│   └── RecordingCoordinator.test.ts
│
├── property/
│   ├── environment.property.test.ts
│   ├── network.property.test.ts
│   ├── console.property.test.ts
│   ├── privacy.property.test.ts
│   └── ...
│
└── integration/
    ├── full-recording.test.ts
    ├── cdp-integration.test.ts
    └── ...
```

### Testing Best Practices

1. **单元测试平衡**：
   - 避免过多单元测试
   - 专注于特定示例、边界情况和错误条件
   - 属性测试处理大量输入覆盖

2. **属性测试配置**：
   - 每个属性测试最少 100 次迭代
   - 使用有意义的生成器（generators）
   - 标记每个测试引用的设计属性

3. **测试隔离**：
   - 每个测试独立运行
   - 清理所有副作用
   - 使用 mock 隔离外部依赖

4. **性能测试**：
   - 验证内存使用限制
   - 验证节流和降级机制
   - 测试大数据量场景

