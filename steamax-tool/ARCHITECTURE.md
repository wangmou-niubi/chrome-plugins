# Streamax Tool - 架构说明

## 版本对比

### 原始版本（v3.0.0）- 单文件架构

**优点**：
- 简单直接，易于快速开发
- 文件少，部署简单
- 适合小型项目

**缺点**：
- 代码耦合度高
- 难以维护和测试
- 功能定位困难
- 不利于团队协作

**文件结构**：
```
├── content.js (1578 行)
├── background.js (712 行)
├── injected.js
└── manifest.json
```

### 重构版本（v3.1.0）- 模块化架构

**优点**：
- 单一职责，每个模块功能明确
- 易于维护和扩展
- 便于单元测试
- 支持团队协作
- 代码复用性高

**缺点**：
- 文件数量增加
- 需要理解模块间关系
- 初始学习成本略高

**文件结构**：
```
├── core/                    # Content Script 核心模块
│   ├── ExtensionContext.js (150 行)
│   ├── RecordingManager.js (180 行)
│   ├── LogCapture.js       (170 行)
│   ├── EnhancedLogging.js  (130 行)
│   └── PageFunctionCaller.js (50 行)
│
├── background/              # Background 核心模块
│   ├── BufferManager.js    (180 行)
│   ├── NetworkMonitor.js   (150 行)
│   ├── RecordingExporter.js (140 行)
│   └── EnhancedLogManager.js (100 行)
│
├── content-refactored.js   (600 行)
├── background-refactored.js (150 行)
└── manifest-refactored.json
```

## 架构设计原则

### 1. 单一职责原则（SRP）
每个模块只负责一个功能领域：
- `ExtensionContext` 只负责扩展上下文管理
- `RecordingManager` 只负责录制管理
- `LogCapture` 只负责日志捕获

### 2. 开闭原则（OCP）
对扩展开放，对修改关闭：
- 新增功能通过添加新模块实现
- 不需要修改现有模块代码

### 3. 依赖倒置原则（DIP）
高层模块不依赖低层模块：
- Content Script 依赖抽象的管理器接口
- 管理器可以独立替换实现

### 4. 接口隔离原则（ISP）
客户端不应依赖它不需要的接口：
- 每个管理器只暴露必要的方法
- 避免臃肿的接口

## 模块间通信

### Content Script 模块通信

```
content-refactored.js
    ↓
    ├─→ ExtensionContext (消息发送、存储)
    ├─→ RecordingManager (录制管理)
    ├─→ LogCapture (日志捕获)
    ├─→ EnhancedLogging (增强日志)
    └─→ PageFunctionCaller (页面函数调用)
```

### Background 模块通信

```
background-refactored.js
    ↓
    ├─→ BufferManager (缓冲区管理)
    ├─→ NetworkMonitor (网络监控)
    ├─→ RecordingExporter (数据导出)
    └─→ EnhancedLogManager (日志管理)
```

### 跨上下文通信

```
Content Script ←→ Background Script
    ↓                    ↓
chrome.runtime.sendMessage
    ↓                    ↓
消息类型路由          消息处理器
```

## 数据流

### 录制数据流

```
用户操作
    ↓
rrweb 捕获事件
    ↓
RecordingManager.addEventToBuffer()
    ↓
批量发送到 Background
    ↓
BufferManager.addEvent()
    ↓
存储到环形缓冲区/完整缓冲区
    ↓
用户保存
    ↓
RecordingExporter.save()
    ↓
下载 JSON 文件
```

### 日志数据流

```
页面活动
    ↓
LogCapture 监听事件
    ↓
分类存储（网络/控制台/存储）
    ↓
用户保存录制
    ↓
与录制数据一起导出
```

### 增强日志数据流

```
页面活动
    ↓
Injected Script 模块捕获
    ↓
CustomEvent 发送到 Content Script
    ↓
EnhancedLogging 聚合
    ↓
发送到 Background
    ↓
EnhancedLogManager 存储
    ↓
与录制数据一起导出
```

## 性能优化

### 1. 事件批量处理
```javascript
// RecordingManager.js
addEventToBuffer(event) {
    this.eventBuffer.push(event);
    
    if (this.eventBuffer.length >= this.EVENT_BATCH_SIZE) {
        this.flushEventBuffer(); // 批量发送
    }
}
```

### 2. 环形缓冲区
```javascript
// BufferManager.js
class RingBuffer {
    add(event) {
        // 自动清理超时事件
        // 保留必要的快照和元数据
    }
}
```

### 3. 日志数量限制
```javascript
// LogCapture.js
handleNetworkLog(event) {
    this.networkLogs.push(log);
    
    if (this.networkLogs.length > 10000) {
        this.networkLogs = this.networkLogs.slice(1000);
    }
}
```

## 错误处理

### 1. 扩展上下文失效
```javascript
// ExtensionContext.js
check() {
    try {
        if (!chrome.runtime?.id) {
            this.isValid = false;
            return false;
        }
        return true;
    } catch (e) {
        this.isValid = false;
        return false;
    }
}
```

### 2. 消息发送失败
```javascript
// ExtensionContext.js
sendMessage(message, callback) {
    if (!this.check()) {
        if (callback) callback({ 
            success: false, 
            error: 'Extension context invalidated' 
        });
        return;
    }
    // ... 发送消息
}
```

### 3. 录制启动失败
```javascript
// RecordingManager.js
startRecording(mode) {
    try {
        this.stopRecordFn = rrweb.record(recordOptions);
        this.isRecording = true;
    } catch (error) {
        console.error('[Recorder] 录制启动失败:', error);
    }
}
```

## 测试策略

### 1. 单元测试
每个模块可以独立测试：
```javascript
// ExtensionContext.test.js
describe('ExtensionContext', () => {
    it('should check context validity', () => {
        const context = new ExtensionContext();
        expect(context.check()).toBe(true);
    });
});
```

### 2. 集成测试
测试模块间协作：
```javascript
// RecordingFlow.test.js
describe('Recording Flow', () => {
    it('should save rolling recording', async () => {
        const manager = new RecordingManager(context);
        manager.startRecording('rolling');
        // ... 测试保存流程
    });
});
```

### 3. E2E 测试
测试完整用户流程：
```javascript
// E2E.test.js
describe('User Flow', () => {
    it('should record and save', async () => {
        // 打开页面
        // 点击录制按钮
        // 执行操作
        // 保存录制
        // 验证文件
    });
});
```

## 扩展指南

### 添加新的日志类型

1. 在 `LogCapture.js` 中添加新的日志数组：
```javascript
class LogCapture {
    constructor() {
        this.customLogs = []; // 新增
    }
}
```

2. 添加处理方法：
```javascript
handleCustomLog(event) {
    const log = event.detail;
    this.customLogs.push(log);
}
```

3. 在 `start()` 中注册监听器：
```javascript
start(mode) {
    window.addEventListener('custom-log', this.handleCustomLog);
}
```

4. 在 `getAllLogs()` 中返回：
```javascript
getAllLogs() {
    return {
        customLogs: this.customLogs.slice()
    };
}
```

### 添加新的录制模式

1. 在 `RecordingManager.js` 中添加新模式：
```javascript
startRecording(mode = 'rolling') {
    if (mode === 'custom') {
        // 自定义录制逻辑
    }
}
```

2. 在 `BufferManager.js` 中添加新缓冲区：
```javascript
class CustomBuffer {
    // 自定义缓冲区实现
}
```

3. 更新 UI 添加新按钮

## 最佳实践

### 1. 命名规范
- 类名：大驼峰（PascalCase）
- 方法名：小驼峰（camelCase）
- 常量：全大写下划线（UPPER_SNAKE_CASE）
- 私有方法：下划线前缀（_methodName）

### 2. 注释规范
```javascript
/**
 * 方法说明
 * @param {string} param1 - 参数说明
 * @returns {Promise<Object>} 返回值说明
 */
methodName(param1) {
    // 实现
}
```

### 3. 错误处理
- 总是捕获可能的异常
- 提供有意义的错误消息
- 记录错误日志

### 4. 性能考虑
- 避免频繁的 DOM 操作
- 使用批量处理减少消息传递
- 限制日志数量防止内存溢出

## 版本迁移

使用提供的切换脚本：
```bash
# 切换到重构版本
node switch-version.js --refactored

# 切换回原始版本
node switch-version.js --original

# 查看当前状态
node switch-version.js --status
```

## 总结

重构版本通过模块化设计，将原本 2000+ 行的单文件代码拆分为多个职责明确的模块，每个模块平均 100-200 行代码，大大提高了代码的可读性、可维护性和可测试性。虽然文件数量增加，但整体代码质量和开发效率得到显著提升。
