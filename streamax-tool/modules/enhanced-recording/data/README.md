# Data Management Layer

数据管理层，负责录制数据的缓冲、压缩、导出和验证。

## 模块结构

```
data/
├── buffer/              # 数据缓冲模块
│   ├── RingBuffer.js           # 环形缓冲区实现
│   ├── RingBuffer.test.js      # 单元测试
│   └── RingBuffer.example.js   # 使用示例
│
├── compression/         # 数据压缩模块
│   ├── DataCompressor.js       # 数据压缩器
│   ├── DataCompressor.test.js  # 单元测试
│   └── DataCompressor.example.js # 使用示例
│
├── export/             # 数据导出模块
│   ├── DataExporter.js         # 数据导出器
│   ├── DataExporter.test.js    # 单元测试
│   ├── DataExporter.example.js # 使用示例
│   └── README.md               # 模块文档
│
├── validation/         # 数据验证模块
│   └── DataValidator.js        # 数据验证器（待实现）
│
└── README.md           # 本文件
```

## 模块说明

### 1. Buffer 模块 (buffer/)

**功能**: 数据缓冲和内存管理

**核心组件**:
- `RingBuffer`: 环形缓冲区，实现FIFO行为，用于滚动模式录制

**使用场景**:
- 滚动模式录制（只保留最近N条数据）
- 内存限制管理
- 实时数据流处理

**Requirements**: 9.3

### 2. Compression 模块 (compression/)

**功能**: 数据压缩和解压

**核心组件**:
- `DataCompressor`: 使用LZ-String进行数据压缩

**使用场景**:
- 减少内存占用
- 减小导出文件大小
- 提高数据传输效率

**Requirements**: 9.2, 10.1

### 3. Export 模块 (export/)

**功能**: 数据导出和文件生成

**核心组件**:
- `DataExporter`: 导出为JSON、分片处理大文件、生成元数据

**使用场景**:
- 导出录制数据为JSON文件
- 处理超过10MB的大文件（分片）
- 生成校验和和元数据

**Requirements**: 10.2, 10.3, 10.4, 10.6

**状态**: ✅ 已实现

### 4. Validation 模块 (validation/)

**功能**: 数据验证和完整性检查

**核心组件**:
- `DataValidator`: 验证文件格式、版本兼容性、校验和

**使用场景**:
- 加载录制文件前验证
- 确保数据完整性
- 版本兼容性检查

**Requirements**: 11.1

## 数据流

```
录制数据
    ↓
RingBuffer (缓冲)
    ↓
DataCompressor (压缩)
    ↓
DataExporter (导出)
    ↓
JSON文件
    ↓
DataValidator (验证)
    ↓
回放系统
```

## 快速开始

### 使用RingBuffer

```javascript
const RingBuffer = require('./buffer/RingBuffer.js');

const buffer = new RingBuffer(100);
buffer.push({ event: 'click', timestamp: Date.now() });
const allData = buffer.getAll();
```

### 使用DataCompressor

```javascript
const DataCompressor = require('./compression/DataCompressor.js');

const compressor = new DataCompressor();
const compressed = compressor.compress(largeData);
const decompressed = compressor.decompress(compressed);
```

### 使用DataExporter

```javascript
const DataExporter = require('./export/DataExporter.js');

const exporter = new DataExporter();
const blob = await exporter.exportJSON(recordingData);
// 或者分片导出
const chunks = await exporter.exportChunked(largeData, 10 * 1024 * 1024);
```

### 使用DataValidator

```javascript
const DataValidator = require('./validation/DataValidator.js');

const validator = new DataValidator();
const isValid = validator.validateFormat(fileContent);
const isCompatible = validator.checkVersion(fileContent);
```

## 性能考虑

1. **内存管理**: RingBuffer限制内存使用
2. **压缩策略**: 自动压缩达到阈值的数据
3. **分片导出**: 大文件自动分片，避免内存溢出
4. **增量验证**: 边加载边验证，不需要全部加载到内存

## 测试

每个模块都有对应的测试文件：

```bash
# 测试RingBuffer
node buffer/test-ringbuffer.js

# 测试DataCompressor
# 在浏览器中打开 compression/test-datacompressor.html
```

## 实现状态

- ✅ RingBuffer (buffer/)
- ✅ DataCompressor (compression/)
- ✅ DataExporter (export/)
- ⏳ DataValidator (validation/) - 待实现
