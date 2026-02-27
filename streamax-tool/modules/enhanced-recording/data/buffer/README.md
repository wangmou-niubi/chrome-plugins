# Buffer Module

数据缓冲模块，提供环形缓冲区实现，用于滚动模式录制。

## 文件列表

- `RingBuffer.js` - 环形缓冲区核心实现
- `RingBuffer.test.js` - 单元测试
- `RingBuffer.example.js` - 使用示例
- `test-ringbuffer.js` - 测试运行器

## RingBuffer

环形缓冲区，实现FIFO（先进先出）行为，当缓冲区满时自动丢弃最旧的数据。

### 核心特性

- ✅ 固定容量，可配置最大大小
- ✅ FIFO行为（Requirement 9.3）
- ✅ 内存使用追踪
- ✅ 支持任意JavaScript数据类型
- ✅ O(1)时间复杂度的push操作

### API

```javascript
const RingBuffer = require('./RingBuffer.js');

// 创建缓冲区
const buffer = new RingBuffer(maxSize);

// 添加数据
buffer.push(item);

// 获取所有数据（按插入顺序）
const allItems = buffer.getAll();

// 清空缓冲区
buffer.clear();

// 查询状态
buffer.getSize();        // 当前元素数量
buffer.getMaxSize();     // 最大容量
buffer.getMemoryUsage(); // 内存使用（字节）
buffer.isEmpty();        // 是否为空
buffer.isFull();         // 是否已满
```

### 使用场景

1. **滚动模式录制**: 只保留最近N条事件
2. **内存限制**: 防止无限增长导致内存溢出
3. **实时监控**: 维护最近数据的滑动窗口

### Requirements

- **Requirement 9.3**: 数据缓冲区达到最大限制时丢弃最旧的数据

### 测试

```bash
node test-ringbuffer.js
```

28个测试用例，覆盖：
- 构造函数验证
- Push和getAll操作
- FIFO行为
- Clear功能
- 大小和内存追踪
- 边界情况
