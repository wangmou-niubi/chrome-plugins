# DataExporter - 数据导出器

数据导出模块，负责将录制数据导出为 JSON 文件，支持大文件分片、校验和生成和元数据管理。

## 功能特性

- ✅ **JSON 导出**: 将录制数据导出为格式化的 JSON 文件
- ✅ **自动分片**: 超过 10MB 的数据自动分片导出
- ✅ **校验和生成**: 使用 SHA-256 生成数据完整性校验和
- ✅ **元数据管理**: 自动生成包含版本、时间戳、环境信息的元数据
- ✅ **选择性导出**: 支持只导出特定数据类别
- ✅ **统计信息**: 跟踪导出次数、大小等统计数据

## Requirements

- **10.2**: 导出录制数据时应生成包含所有捕获信息的 JSON 文件
- **10.3**: 录制数据超过 10MB 时应分片导出多个文件
- **10.4**: 导出录制数据时应包含元数据（版本、时间戳、环境信息）
- **10.6**: 导出录制数据时应验证数据完整性并生成校验和

## 使用方法

### 基本使用

```javascript
const exporter = new DataExporter();

// 导出录制数据
const result = await exporter.exportJSON(recordingData);

// 检查是否分片
if (result.chunked) {
  console.log(`Data exported in ${result.chunkCount} chunks`);
} else {
  console.log('Data exported as single file');
}

// 下载文件
exporter.downloadExport(result.data, 'my-recording', result.chunked);
```

### 自定义配置

```javascript
const exporter = new DataExporter({
  chunkSize: 5 * 1024 * 1024,  // 5MB chunks
  version: '2.0.0',             // 自定义版本
  checksumAlgorithm: 'sha256'   // 校验和算法
});
```

### 选择性导出

```javascript
// 只导出网络和控制台数据
const result = await exporter.exportJSON(recordingData, {
  includeCategories: ['network', 'console']
});
```

### 校验和验证

```javascript
const result = await exporter.exportJSON(recordingData);
const checksum = result.metadata.checksum;

// 验证数据完整性
const isValid = await exporter.verifyChecksum(jsonString, checksum);
console.log(`Data integrity: ${isValid ? 'Valid' : 'Invalid'}`);
```

## API 文档

### Constructor

```javascript
new DataExporter(options)
```

**参数**:
- `options.chunkSize` (number): 分片大小（字节），默认 10MB
- `options.version` (string): 录制数据格式版本，默认 '1.0.0'
- `options.checksumAlgorithm` (string): 校验和算法，默认 'sha256'

### exportJSON(recordingData, options)

导出录制数据为 JSON。

**参数**:
- `recordingData` (Object): 录制数据对象
- `options.compress` (boolean): 是否压缩数据，默认 false
- `options.includeCategories` (Array<string>): 要包含的数据类别

**返回**: Promise<Object>
```javascript
{
  chunked: boolean,           // 是否分片
  data: Blob | Blob[],       // 单个 Blob 或 Blob 数组
  metadata: Object,          // 元数据
  totalSize: number,         // 总大小（字节）
  chunkCount?: number        // 分片数量（仅分片时）
}
```

### verifyChecksum(data, expectedChecksum)

验证数据的校验和。

**参数**:
- `data` (string): 要验证的数据
- `expectedChecksum` (string): 期望的校验和

**返回**: Promise<boolean>

### downloadExport(data, filename, chunked)

下载导出的数据。

**参数**:
- `data` (Blob | Blob[]): 要下载的数据
- `filename` (string): 文件名（不含扩展名）
- `chunked` (boolean): 是否为分片数据

### getStats()

获取导出统计信息。

**返回**: Object
```javascript
{
  exportCount: number,        // 导出次数
  totalExportedSize: number,  // 总导出大小
  chunkedExportCount: number, // 分片导出次数
  averageExportSize: number,  // 平均导出大小
  errors: Array               // 错误列表
}
```

### resetStats()

重置统计信息。

## 导出数据格式

### 单文件格式

```json
{
  "metadata": {
    "version": "1.0.0",
    "exportTimestamp": 1234567890,
    "exportDate": "2024-01-01T00:00:00.000Z",
    "recordingStartTime": 1234567890,
    "recordingEndTime": 1234567890,
    "duration": 60000,
    "mode": "full",
    "config": {},
    "enabledModules": ["browserEnvironment", "network"],
    "browserEnvironment": {
      "userAgent": "...",
      "platform": "...",
      "language": "..."
    },
    "compressed": false,
    "categories": ["browserEnvironment", "network"],
    "checksum": "abc123..."
  },
  "data": {
    "browserEnvironment": {},
    "network": {},
    "console": {}
  }
}
```

### 分片格式

**索引文件** (`recording_index.json`):
```json
{
  "metadata": {
    "version": "1.0.0",
    "chunked": true,
    "totalChunks": 3,
    "chunks": [
      {
        "index": 0,
        "size": 5242880,
        "categories": ["network"],
        "checksum": "abc123..."
      },
      {
        "index": 1,
        "size": 5242880,
        "categories": ["console"],
        "checksum": "def456..."
      }
    ]
  }
}
```

**分片文件** (`recording_chunk_1.json`):
```json
{
  "metadata": {
    "version": "1.0.0",
    "chunkIndex": 0,
    "totalChunks": 3,
    "categories": ["network"],
    "chunkSize": 5242880,
    "checksum": "abc123..."
  },
  "data": {
    "network": {}
  }
}
```

## 分片策略

1. **按类别分片**: 优先按数据类别分配到不同分片
2. **大小优化**: 按类别大小排序，优化分片分配
3. **大类别拆分**: 单个类别超过分片大小时，进一步拆分
4. **数组拆分**: 数组类型数据按元素拆分
5. **对象拆分**: 对象类型数据按键拆分

## 性能考虑

- **内存效率**: 使用流式处理，避免一次性加载所有数据到内存
- **分片大小**: 默认 10MB，可根据需要调整
- **校验和**: 使用 Web Crypto API 的 SHA-256，性能优秀
- **降级方案**: 当 Web Crypto API 不可用时，使用简单哈希函数

## 测试

运行单元测试：

```bash
node DataExporter.test.js
```

测试覆盖：
- ✅ 构造函数和配置
- ✅ 小文件导出（单文件）
- ✅ 大文件导出（分片）
- ✅ 元数据生成
- ✅ 校验和生成和验证
- ✅ 类别过滤
- ✅ 统计信息
- ✅ 错误处理

## 示例

查看 `DataExporter.example.js` 获取更多使用示例：

1. 基本导出
2. 大文件分片导出
3. 选择性导出
4. 校验和验证
5. 统计信息
6. 自定义配置

## 集成

DataExporter 与其他数据管理模块集成：

```
RingBuffer → DataCompressor → DataExporter → JSON Files
                                    ↓
                              DataValidator
```

## 未来改进

- [ ] 支持更多导出格式（CSV、XML）
- [ ] 支持流式导出（大数据集）
- [ ] 支持增量导出（只导出变化）
- [ ] 支持加密导出（敏感数据保护）
- [ ] 支持云存储导出（S3、GCS）

## 相关文档

- [RingBuffer](../buffer/README.md) - 环形缓冲区
- [DataCompressor](../compression/README.md) - 数据压缩器
- [DataValidator](../validation/README.md) - 数据验证器
- [Design Document](../../../../.kiro/specs/enhanced-chrome-recording/design.md) - 设计文档
