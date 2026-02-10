# 代码重构说明

## 概述

本次重构将原有的单文件代码拆分为多个模块化文件，提高了代码的可读性、可维护性和可测试性。

## 新的目录结构

```
src/chrome-plugins/steamax-tool/
├── core/                           # 核心模块（Content Script 使用）
│   ├── ExtensionContext.js        # 扩展上下文管理器
│   ├── RecordingManager.js        # 录制管理器
│   ├── LogCapture.js              # 日志捕获管理器
│   ├── EnhancedLogging.js         # 增强日志系统管理器
│   └── PageFunctionCaller.js      # 页面函数调用器
│
├── background/                     # Background 模块
│   ├── BufferManager.js           # 缓冲区管理器（环形缓冲区 + 完整缓冲区）
│   ├── NetworkMonitor.js          # 网络请求监控器（Chrome WebRequest API）
│   ├── RecordingExporter.js       # 录制数据导出器
│   └── EnhancedLogManager.js      # 增强日志管理器（Background）
│
├── modules/                        # 数据收集模块（Injected Script 使用）
│   ├── NativePerformanceMonitor.js
│   ├── ErrorTracker.js
│   ├── BehaviorTracker.js
│   ├── DiagnosticEngine.js
│   └── ChromeStorageManager.js
│
├── ui/                             # UI 组件
│   ├── styles.css
│   ├── floating-panel.js
│   └── ui-updates.js
│
├── content-refactored.js          # 重构后的 Content Script
├── background-refactored.js       # 重构后的 Background Script
├── manifest-refactored.json       # 重构后的 Manifest
│
├── content.js                     # 原始 Content Script（保留）
├── background.js                  # 原始 Background Script（保留）
└── manifest.json                  # 原始 Manifest（保留）
```

## 模块说明

### Core 模块（Content Script）

#### 1. ExtensionContext.js
**职责**：管理扩展上下文的有效性
- 检查扩展上下文是否有效
- 提供安全的消息发送方法
- 提供安全的存储读写方法
- 显示上下文失效警告

**主要方法**：
- `check()` - 检查上下文有效性
- `sendMessage(message, callback)` - 安全发送消息
- `storageGet(keys, callback)` - 安全读取存储
- `storageSet(items, callback)` - 安全写入存储
- `showInvalidWarning()` - 显示警告

#### 2. RecordingManager.js
**职责**：管理 RRWeb 录制功能
- 管理录制状态（滚动录制 / 完整录制）
- 事件批量发送优化
- 录制启动和停止

**主要方法**：
- `startRecording(mode)` - 开始录制
- `stopRecording()` - 停止录制
- `updateRollingDuration(duration)` - 更新滚动时长
- `getStatus()` - 获取录制状态

#### 3. LogCapture.js
**职责**：捕获网络、控制台和存储日志
- 管理日志捕获状态
- 处理各类日志事件
- 请求存储快照

**主要方法**：
- `start(mode)` - 开始日志捕获
- `stop()` - 停止日志捕获
- `getAllLogs()` - 获取所有日志
- `requestStorageSnapshot()` - 请求存储快照

#### 4. EnhancedLogging.js
**职责**：聚合增强日志数据
- 收集性能指标
- 收集错误追踪
- 收集用户行为
- 收集诊断数据

**主要方法**：
- `start()` - 启动增强日志系统
- `stop()` - 停止增强日志系统
- `getAllLogs()` - 获取所有增强日志
- `clearLogs()` - 清除日志

#### 5. PageFunctionCaller.js
**职责**：调用页面中的函数
- 通过 injected.js 调用页面函数
- 处理超时和错误

**主要方法**：
- `call(functionName, args)` - 调用页面函数

### Background 模块

#### 1. BufferManager.js
**职责**：管理录制事件缓冲区
- 环形缓冲区（滚动录制）
- 完整缓冲区（完整录制）
- 录制状态管理

**主要类**：
- `RingBuffer` - 环形缓冲区
- `FullBuffer` - 完整缓冲区
- `BufferManager` - 缓冲区管理器

**主要方法**：
- `addEvent(event, mode)` - 添加事件
- `addEventsBatch(events, mode)` - 批量添加事件
- `updateRollingDuration(duration)` - 更新滚动时长
- `getRollingEvents()` - 获取滚动录制事件
- `getFullEvents()` - 获取完整录制事件

#### 2. NetworkMonitor.js
**职责**：使用 Chrome WebRequest API 监控网络请求
- 监听请求生命周期
- 构建网络日志
- 发送到 Content Script

**主要方法**：
- `setupListeners()` - 设置监听器
- `handleBeforeRequest(details)` - 处理请求开始
- `handleCompleted(details)` - 处理请求完成
- `handleError(details)` - 处理请求错误

#### 3. RecordingExporter.js
**职责**：导出录制数据
- 构建录制数据结构
- 下载录制文件

**主要方法**：
- `saveRolling(...)` - 保存滚动录制
- `saveFull(...)` - 保存完整录制
- `buildRecordingData(...)` - 构建录制数据
- `download(data, filename)` - 下载文件

#### 4. EnhancedLogManager.js
**职责**：在 Background 中管理增强日志
- 存储增强日志数据
- 限制日志数量

**主要方法**：
- `addError(error)` - 添加错误
- `addPerformanceMetric(metric)` - 添加性能指标
- `addUserBehavior(behavior)` - 添加用户行为
- `addDiagnosticData(data)` - 添加诊断数据

## 重构优势

### 1. 可读性提升
- **单一职责**：每个模块只负责一个功能领域
- **清晰命名**：类名和方法名直观表达功能
- **代码组织**：相关功能集中在一个文件中

### 2. 可维护性提升
- **模块化**：修改一个功能不影响其他功能
- **解耦**：模块之间通过明确的接口通信
- **易于定位**：问题可以快速定位到具体模块

### 3. 可测试性提升
- **独立测试**：每个模块可以独立测试
- **Mock 友好**：依赖可以轻松 Mock
- **单元测试**：可以为每个类编写单元测试

### 4. 可扩展性提升
- **新增功能**：只需添加新模块
- **功能替换**：可以替换单个模块而不影响其他部分
- **版本管理**：模块可以独立版本管理

## 使用方式

### 使用重构版本

1. 将 `manifest-refactored.json` 重命名为 `manifest.json`
2. 确保所有模块文件都在正确的目录中
3. 在 Chrome 中加载扩展

### 回退到原版本

1. 将原始的 `manifest.json` 恢复
2. 使用 `content.js` 和 `background.js`

## 迁移指南

### Content Script 迁移

**原代码**：
```javascript
// 直接调用全局函数
safeSendMessage({ type: 'SAVE_ROLLING' });
```

**新代码**：
```javascript
// 使用模块化对象
extensionContext.sendMessage({ type: 'SAVE_ROLLING' });
```

### Background Script 迁移

**原代码**：
```javascript
// 直接操作全局变量
rollingBuffer.add(event);
```

**新代码**：
```javascript
// 使用管理器
bufferManager.addEvent(event, mode);
```

## 性能影响

重构后的代码性能影响：
- **加载时间**：略微增加（需要加载更多文件）
- **运行时性能**：无影响（相同的逻辑）
- **内存占用**：略微增加（更多对象实例）

总体来说，性能影响可以忽略不计，而代码质量大幅提升。

## 后续优化建议

1. **TypeScript 迁移**：将 JavaScript 代码迁移到 TypeScript
2. **单元测试**：为每个模块编写单元测试
3. **文档生成**：使用 JSDoc 生成 API 文档
4. **构建工具**：使用 Webpack 或 Rollup 打包模块
5. **代码规范**：使用 ESLint 和 Prettier 统一代码风格

## 版本历史

- **v3.0.0** - 原始版本（单文件）
- **v3.1.0** - 模块化重构版本

## 贡献指南

添加新功能时：
1. 确定功能属于哪个模块
2. 如果需要新模块，在对应目录创建
3. 更新 manifest.json 引入新模块
4. 更新本文档说明新模块

## 问题反馈

如果在使用重构版本时遇到问题，请：
1. 检查浏览器控制台错误
2. 确认所有模块文件都已正确加载
3. 对比原版本和重构版本的行为差异
