/**
 * DataCompressor - 数据压缩器
 * 
 * 使用 LZ-String 库对录制数据进行压缩和解压，以减少内存占用和存储空间。
 * 支持自动压缩触发逻辑，当数据达到阈值时自动压缩旧数据。
 * 
 * @class DataCompressor
 * 
 * Requirements:
 * - 9.2: 数据缓冲区达到阈值时应自动压缩旧数据
 * - 10.1: 保存录制数据时应使用 LZ-String 压缩数据
 */
class DataCompressor {
  /**
   * 创建一个数据压缩器
   * @param {Object} options - 配置选项
   * @param {number} [options.compressionThreshold=1048576] - 自动压缩阈值（字节），默认 1MB
   * @param {boolean} [options.autoCompress=true] - 是否启用自动压缩
   * @param {string} [options.compressionMethod='compressToUTF16'] - 压缩方法
   */
  constructor(options = {}) {
    this.compressionThreshold = options.compressionThreshold || 1048576; // 1MB
    this.autoCompress = options.autoCompress !== false;
    this.compressionMethod = options.compressionMethod || 'compressToUTF16';
    
    // 验证 LZ-String 库是否可用
    if (typeof LZString === 'undefined') {
      throw new Error('LZ-String library is not available. Please ensure lz-string.min.js is loaded.');
    }
    
    // 验证压缩方法是否有效
    const validMethods = [
      'compress',
      'compressToBase64',
      'compressToUTF16',
      'compressToEncodedURIComponent',
      'compressToUint8Array'
    ];
    
    if (!validMethods.includes(this.compressionMethod)) {
      throw new Error(`Invalid compression method: ${this.compressionMethod}. Valid methods: ${validMethods.join(', ')}`);
    }
    
    // 统计信息
    this.stats = {
      compressionCount: 0,
      decompressionCount: 0,
      totalOriginalSize: 0,
      totalCompressedSize: 0,
      errors: []
    };
  }
  
  /**
   * 压缩数据
   * @param {*} data - 要压缩的数据（将被 JSON 序列化）
   * @returns {string} 压缩后的字符串
   * @throws {Error} 如果压缩失败
   */
  compress(data) {
    try {
      // 将数据序列化为 JSON 字符串
      const jsonString = JSON.stringify(data);
      const originalSize = this._getStringSize(jsonString);
      
      // 使用 LZ-String 压缩
      let compressed;
      switch (this.compressionMethod) {
        case 'compress':
          compressed = LZString.compress(jsonString);
          break;
        case 'compressToBase64':
          compressed = LZString.compressToBase64(jsonString);
          break;
        case 'compressToUTF16':
          compressed = LZString.compressToUTF16(jsonString);
          break;
        case 'compressToEncodedURIComponent':
          compressed = LZString.compressToEncodedURIComponent(jsonString);
          break;
        case 'compressToUint8Array':
          // 对于 Uint8Array，我们需要转换为 Base64 字符串以便存储
          const uint8Array = LZString.compressToUint8Array(jsonString);
          compressed = this._uint8ArrayToBase64(uint8Array);
          break;
        default:
          throw new Error(`Unsupported compression method: ${this.compressionMethod}`);
      }
      
      const compressedSize = this._getStringSize(compressed);
      
      // 更新统计信息
      this.stats.compressionCount++;
      this.stats.totalOriginalSize += originalSize;
      this.stats.totalCompressedSize += compressedSize;
      
      return compressed;
    } catch (error) {
      this.stats.errors.push({
        timestamp: Date.now(),
        operation: 'compress',
        error: error.message
      });
      throw new Error(`Compression failed: ${error.message}`);
    }
  }
  
  /**
   * 解压数据
   * @param {string} compressedData - 压缩后的字符串
   * @returns {*} 解压后的原始数据
   * @throws {Error} 如果解压失败
   */
  decompress(compressedData) {
    try {
      // 使用 LZ-String 解压
      let decompressed;
      switch (this.compressionMethod) {
        case 'compress':
          decompressed = LZString.decompress(compressedData);
          break;
        case 'compressToBase64':
          decompressed = LZString.decompressFromBase64(compressedData);
          break;
        case 'compressToUTF16':
          decompressed = LZString.decompressFromUTF16(compressedData);
          break;
        case 'compressToEncodedURIComponent':
          decompressed = LZString.decompressFromEncodedURIComponent(compressedData);
          break;
        case 'compressToUint8Array':
          // 从 Base64 字符串转换回 Uint8Array
          const uint8Array = this._base64ToUint8Array(compressedData);
          decompressed = LZString.decompressFromUint8Array(uint8Array);
          break;
        default:
          throw new Error(`Unsupported compression method: ${this.compressionMethod}`);
      }
      
      if (decompressed === null || decompressed === undefined) {
        throw new Error('Decompression returned null or undefined');
      }
      
      // 将 JSON 字符串解析回原始数据
      const data = JSON.parse(decompressed);
      
      // 更新统计信息
      this.stats.decompressionCount++;
      
      return data;
    } catch (error) {
      this.stats.errors.push({
        timestamp: Date.now(),
        operation: 'decompress',
        error: error.message
      });
      throw new Error(`Decompression failed: ${error.message}`);
    }
  }
  
  /**
   * 检查数据大小是否超过压缩阈值
   * @param {*} data - 要检查的数据
   * @returns {boolean} 如果数据大小超过阈值返回 true
   */
  shouldCompress(data) {
    if (!this.autoCompress) {
      return false;
    }
    
    try {
      const jsonString = JSON.stringify(data);
      const size = this._getStringSize(jsonString);
      return size >= this.compressionThreshold;
    } catch (error) {
      console.error('Failed to check data size:', error);
      return false;
    }
  }
  
  /**
   * 自动压缩数据（如果超过阈值）
   * @param {*} data - 要压缩的数据
   * @returns {Object} 包含压缩结果的对象 { compressed: boolean, data: string|* }
   */
  autoCompress(data) {
    if (this.shouldCompress(data)) {
      return {
        compressed: true,
        data: this.compress(data)
      };
    } else {
      return {
        compressed: false,
        data: data
      };
    }
  }
  
  /**
   * 获取压缩统计信息
   * @returns {Object} 统计信息对象
   */
  getStats() {
    const compressionRatio = this.stats.totalOriginalSize > 0
      ? (this.stats.totalCompressedSize / this.stats.totalOriginalSize * 100).toFixed(2)
      : 0;
    
    return {
      ...this.stats,
      compressionRatio: `${compressionRatio}%`,
      averageOriginalSize: this.stats.compressionCount > 0
        ? Math.round(this.stats.totalOriginalSize / this.stats.compressionCount)
        : 0,
      averageCompressedSize: this.stats.compressionCount > 0
        ? Math.round(this.stats.totalCompressedSize / this.stats.compressionCount)
        : 0
    };
  }
  
  /**
   * 重置统计信息
   */
  resetStats() {
    this.stats = {
      compressionCount: 0,
      decompressionCount: 0,
      totalOriginalSize: 0,
      totalCompressedSize: 0,
      errors: []
    };
  }
  
  /**
   * 获取字符串的字节大小
   * @private
   * @param {string} str - 要计算大小的字符串
   * @returns {number} 字节大小
   */
  _getStringSize(str) {
    if (typeof TextEncoder !== 'undefined') {
      const encoder = new TextEncoder();
      return encoder.encode(str).length;
    } else {
      // 降级方案：假设每个字符 2 字节（UTF-16）
      return str.length * 2;
    }
  }
  
  /**
   * 将 Uint8Array 转换为 Base64 字符串
   * @private
   * @param {Uint8Array} uint8Array - 要转换的数组
   * @returns {string} Base64 字符串
   */
  _uint8ArrayToBase64(uint8Array) {
    let binary = '';
    const len = uint8Array.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(uint8Array[i]);
    }
    return btoa(binary);
  }
  
  /**
   * 将 Base64 字符串转换为 Uint8Array
   * @private
   * @param {string} base64 - Base64 字符串
   * @returns {Uint8Array} Uint8Array
   */
  _base64ToUint8Array(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const uint8Array = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      uint8Array[i] = binary.charCodeAt(i);
    }
    return uint8Array;
  }
  
  /**
   * 测试压缩和解压的往返一致性
   * @param {*} data - 要测试的数据
   * @returns {boolean} 如果往返一致返回 true
   */
  testRoundTrip(data) {
    try {
      const compressed = this.compress(data);
      const decompressed = this.decompress(compressed);
      
      // 深度比较原始数据和解压后的数据
      return JSON.stringify(data) === JSON.stringify(decompressed);
    } catch (error) {
      console.error('Round-trip test failed:', error);
      return false;
    }
  }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = DataCompressor;
}
