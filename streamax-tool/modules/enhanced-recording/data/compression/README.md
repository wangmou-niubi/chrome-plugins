# Compression Module

数据压缩模块，使用LZ-String算法压缩和解压录制数据。

## 文件列表

- `DataCompressor.js` - 数据压缩器核心实现
- `DataCompressor.test.js` - 单元测试
- `DataCompressor.example.js` - 使用示例
- `test-datacompressor.html` - 浏览器测试页面

## DataCompressor

数据压缩器，使用LZ-String库进行高效的字符串压缩。

### 核心特性

- ✅ 使用LZ-String算法
- ✅ 自动压缩触发（基于阈值）
- ✅ 压缩率统计
- ✅ Round-trip验证（压缩后可完全还原）
- ✅ 支持大数据压缩

### API

```javascript
const DataCompressor = require('./DataCompressor.js');

const compressor = new DataCompressor();

// 压缩数据
const compressed = compressor.compress(data);

// 解压数据
const decompressed = compressor.decompress(compressed);

// 自动压缩（超过阈值才压缩）
const result = compressor.compressIfNeeded(data, threshold);

// 获取压缩统计
const stats = compressor.getCompressionStats();
```

### 使用场景

1. **减少内存占用**: 压缩缓冲区中的旧数据
2. **减小文件大小**: 导出前压缩数据
3. **提高传输效率**: 压缩后传输到服务器

### Requirements

- **Requirement 9.2**: 数据缓冲区达到阈值时自动压缩旧数据
- **Requirement 10.1**: 使用LZ-String压缩数据

### 测试

在浏览器中打开 `test-datacompressor.html`
