/**
 * DataCompressorWasm - 基于 Rust+WASM 的数据压缩器
 *
 * 使用 wasm-compressor 模块替代 LZ-String，提供更高性能的压缩/解压。
 * 输出格式：gzip + base64（与 LZ-String 不兼容，需单独存储）。
 *
 * @class DataCompressorWasm
 */
class DataCompressorWasm {
  /**
   * @param {Object} options - 配置选项
   * @param {number} [options.compressionThreshold=1048576] - 自动压缩阈值（字节），默认 1MB
   * @param {boolean} [options.autoCompress=true] - 是否启用自动压缩
   */
  constructor(options = {}) {
    this.compressionThreshold = options.compressionThreshold || 1048576;
    this.autoCompress = options.autoCompress !== false;
    this._wasmModule = null;
    this._initPromise = null;

    this.stats = {
      compressionCount: 0,
      decompressionCount: 0,
      totalOriginalSize: 0,
      totalCompressedSize: 0,
      errors: []
    };
  }

  /**
   * 初始化 WASM 模块（懒加载）
   * @returns {Promise<void>}
   */
  async _ensureInit() {
    if (this._wasmModule) return;
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      try {
        // 动态导入 wasm-compressor（构建后路径）
        const wasmPath = chrome?.runtime?.getURL
          ? chrome.runtime.getURL('libs/wasm-compressor/streamax_wasm_compressor.js')
          : new URL('../libs/wasm-compressor/streamax_wasm_compressor.js', import.meta.url).href;

        const { default: init, compress, decompress } = await import(/* webpackIgnore: true */ wasmPath);
        await init();
        this._wasmModule = { compress, decompress };
      } catch (e) {
        this.stats.errors.push({ timestamp: Date.now(), operation: 'init', error: e.message });
        throw new Error(`WASM compressor init failed: ${e.message}`);
      }
    })();

    return this._initPromise;
  }

  /**
   * 压缩数据
   * @param {*} data - 要压缩的数据（将被 JSON 序列化）
   * @returns {Promise<string>} 压缩后的 base64 字符串
   */
  async compressAsync(data) {
    await this._ensureInit();
    try {
      const jsonString = JSON.stringify(data);
      const originalSize = this._getStringSize(jsonString);
      const compressed = this._wasmModule.compress(jsonString);
      const compressedSize = this._getStringSize(compressed);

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
   * @returns {Promise<*>} 解压后的原始数据
   */
  async decompressAsync(compressedData) {
    await this._ensureInit();
    try {
      const jsonString = this._wasmModule.decompress(compressedData);
      const data = JSON.parse(jsonString);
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
   * 同步压缩（需先 await ensureInit()，仅用于已初始化场景）
   * @param {*} data - 要压缩的数据
   * @returns {string} 压缩后的字符串
   */
  compress(data) {
    if (!this._wasmModule) {
      throw new Error('WASM module not initialized. Call ensureInit() or use compressAsync() first.');
    }
    const jsonString = JSON.stringify(data);
    const compressed = this._wasmModule.compress(jsonString);
    this.stats.compressionCount++;
    this.stats.totalOriginalSize += this._getStringSize(jsonString);
    this.stats.totalCompressedSize += this._getStringSize(compressed);
    return compressed;
  }

  /**
   * 同步解压
   * @param {string} compressedData - 压缩后的字符串
   * @returns {*} 解压后的原始数据
   */
  decompress(compressedData) {
    if (!this._wasmModule) {
      throw new Error('WASM module not initialized. Call ensureInit() or use decompressAsync() first.');
    }
    const jsonString = this._wasmModule.decompress(compressedData);
    this.stats.decompressionCount++;
    return JSON.parse(jsonString);
  }

  /**
   * 确保初始化（供外部预加载）
   * @returns {Promise<void>}
   */
  async ensureInit() {
    return this._ensureInit();
  }

  _getStringSize(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    return str.length * 2;
  }

  getStats() {
    const ratio =
      this.stats.totalOriginalSize > 0
        ? ((this.stats.totalCompressedSize / this.stats.totalOriginalSize) * 100).toFixed(2)
        : 0;
    return {
      ...this.stats,
      compressionRatio: `${ratio}%`,
      averageOriginalSize:
        this.stats.compressionCount > 0
          ? Math.round(this.stats.totalOriginalSize / this.stats.compressionCount)
          : 0,
      averageCompressedSize:
        this.stats.compressionCount > 0
          ? Math.round(this.stats.totalCompressedSize / this.stats.compressionCount)
          : 0
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DataCompressorWasm;
}
