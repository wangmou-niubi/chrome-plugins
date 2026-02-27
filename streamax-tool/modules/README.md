# 增强日志和诊断系统 - 核心模块

本目录包含增强日志记录和问题诊断系统的核心模块。所有模块使用原生浏览器 API 和 Chrome Extension API 实现。

## 已实现的模块

### 1. ChromeStorageManager.js
**功能**: 数据存储管理器
- 使用 `chrome.storage.local` 进行数据持久化（替代 IndexedDB）
- 使用 LZ-String 进行数据压缩
- 支持数据分片存储（每片 1MB）
- 支持配置管理（使用 `chrome.storage.sync` 跨设备同步）
- 提供存储使用情况查询

**主要方法**:
- `saveLogs(logs)` - 保存日志数据（自动压缩和分片）
- `loadLogs()` - 加载日志数据（自动解压缩）
- `clearLogs()` - 清除日志数据
- `saveConfig(config)` - 保存配置
- `loadConfig(defaultConfig)` - 加载配置
- `getStorageUsage()` - 获取存储使用情况

### 2. NativePerformanceMonitor.js
**功能**: 原生性能监控器
- 使用 `PerformanceObserver` API 监控性能指标
- 监控 Web Vitals: LCP, FID, CLS, FCP, TTFB
- 监控长任务（>50ms）
- 监控资源加载时序
- 监控内存使用（`performance.memory`）
- 监控 FPS（帧率）

**主要方法**:
- `initialize()` - 初始化所有性能监控
- `getAllMetrics()` - 获取所有性能指标
- `destroy()` - 销毁监控器

**事件**:
- `performance-metric` - 性能指标更新事件

### 3. ErrorTracker.js
**功能**: 错误追踪器
- 捕获运行时错误（`window.onerror`）
- 捕获未处理的 Promise rejection
- 捕获资源加载错误（图片、脚本、样式等）
- 收集错误上下文信息（URL、用户代理、网络状态、视口大小等）
- 监控网络状态变化

**主要方法**:
- `initialize()` - 初始化错误追踪
- `getAllErrors()` - 获取所有错误
- `clearErrors()` - 清除所有错误
- `updateContext(key, value)` - 更新上下文信息

**事件**:
- `error-tracked` - 错误捕获事件

### 4. BehaviorTracker.js
**功能**: 用户行为追踪器
- 追踪点击事件（带节流）
- 追踪滚动事件（带节流）
- 追踪表单交互（隐私保护，不记录敏感字段）
- 追踪路由变化（History API）
- 追踪页面可见性变化

**主要方法**:
- `initialize()` - 初始化行为追踪
- `getAllBehaviors()` - 获取所有行为
- `clearBehaviors()` - 清除所有行为

**隐私保护**:
- 自动跳过密码字段
- 自动跳过信用卡字段
- 只记录输入长度，不记录实际内容

**事件**:
- `user-behavior` - 用户行为事件

### 5. DiagnosticEngine.js
**功能**: 高级诊断引擎
- 监控 DOM 变化（`MutationObserver`）
- 追踪事件监听器数量
- 追踪定时器（setTimeout/setInterval）
- 监控 WebSocket 连接
- 监控 Service Worker 状态

**主要方法**:
- `initialize()` - 初始化诊断引擎
- `getStats()` - 获取诊断统计
- `destroy()` - 销毁诊断引擎

**事件**:
- `diagnostic-data` - 诊断数据事件

## 使用方式

### 在 injected.js 中使用

```javascript
// 初始化所有模块
const performanceMonitor = new NativePerformanceMonitor();
const errorTracker = new ErrorTracker();
const behaviorTracker = new BehaviorTracker();
const diagnosticEngine = new DiagnosticEngine();

// 启动监控
performanceMonitor.initialize();
errorTracker.initialize();
behaviorTracker.initialize();
diagnosticEngine.initialize();

// 监听事件
window.addEventListener('performance-metric', (event) => {
  console.log('性能指标:', event.detail);
});

window.addEventListener('error-tracked', (event) => {
  console.log('错误:', event.detail);
});

window.addEventListener('user-behavior', (event) => {
  console.log('用户行为:', event.detail);
});

window.addEventListener('diagnostic-data', (event) => {
  console.log('诊断数据:', event.detail);
});
```

### 在 background.js 中使用

```javascript
// 初始化存储管理器
const storageManager = new ChromeStorageManager();

// 保存日志
const logs = [/* 日志数组 */];
await storageManager.saveLogs(logs);

// 加载日志
const loadedLogs = await storageManager.loadLogs();

// 保存配置
await storageManager.saveConfig({
  enablePerformanceMonitoring: true,
  enableErrorTracking: true,
  samplingRate: 100
});

// 加载配置
const config = await storageManager.loadConfig({
  enablePerformanceMonitoring: true,
  enableErrorTracking: true,
  samplingRate: 100
});

// 查看存储使用情况
const usage = await storageManager.getStorageUsage();
console.log('存储使用:', usage);
```

## 技术特点

1. **原生 API 优先**: 所有模块优先使用浏览器原生 API 和 Chrome Extension API
2. **低侵入性**: 最小化对页面性能的影响
3. **模块化设计**: 每个模块独立工作，可单独启用/禁用
4. **隐私保护**: 自动过滤敏感信息，不记录密码等敏感字段
5. **性能优化**: 使用节流、防抖等技术减少性能开销
6. **数据压缩**: 使用 LZ-String 压缩数据，节省存储空间

## 下一步

- [ ] 集成到 injected.js
- [ ] 集成到 content.js
- [ ] 集成到 background.js
- [ ] 优化悬浮窗 UI
- [ ] 实现数据导出功能
- [ ] 实现回放器扩展

## 依赖

- LZ-String: 数据压缩库（已添加到 libs/lz-string.min.js）
- Chrome Extension APIs: storage, runtime, tabs
- 浏览器原生 APIs: PerformanceObserver, MutationObserver
