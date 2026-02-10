/**
 * Chrome Storage Manager
 * 使用 chrome.storage.local 替代 IndexedDB 进行数据存储
 * 支持数据压缩和分片存储
 */

class ChromeStorageManager {
  constructor() {
    this.CHUNK_SIZE = 1024 * 1024; // 1MB per chunk
    this.MAX_STORAGE_SIZE = 10 * 1024 * 1024; // 10MB total limit for chrome.storage.local
  }

  /**
   * 保存日志数据
   * @param {Array} logs - 日志数组
   * @returns {Promise<Object>} 保存结果
   */
  async saveLogs(logs) {
    try {
      // 压缩数据
      const jsonString = JSON.stringify(logs);
      const compressed = LZString.compress(jsonString);

      const chunks = this.splitIntoChunks(compressed, this.CHUNK_SIZE);
      
      // 清除旧数据
      await this.clearLogs();
      
      // 保存所有分片
      for (let i = 0; i < chunks.length; i++) {
        await chrome.storage.local.set({
          [`logs_chunk_${i}`]: chunks[i]
        });
      }
      
      // 保存元数据
      const metadata = {
        chunkCount: chunks.length,
        timestamp: Date.now(),
        totalSize: compressed.length,
        originalSize: jsonString.length,
        compressionRatio: (compressed.length / jsonString.length * 100).toFixed(2) + '%'
      };
      
      await chrome.storage.local.set({ logs_metadata: metadata });
      
      return { success: true, metadata };
    } catch (error) {
      console.error('[ChromeStorageManager] 保存日志失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 加载日志数据
   * @returns {Promise<Array>} 日志数组
   */
  async loadLogs() {
    try {
      // 读取元数据
      const result = await chrome.storage.local.get('logs_metadata');
      const metadata = result.logs_metadata;
      
      if (!metadata) {
        return [];
      }

      // 读取所有分片
      const chunks = [];
      for (let i = 0; i < metadata.chunkCount; i++) {
        const chunkResult = await chrome.storage.local.get(`logs_chunk_${i}`);
        const chunk = chunkResult[`logs_chunk_${i}`];
        
        if (!chunk) {
          console.warn('[ChromeStorageManager] 分片缺失:', i);
          continue;
        }
        
        chunks.push(chunk);
      }
      
      // 合并分片
      const compressed = chunks.join('');
      
      // 解压缩
      const decompressed = LZString.decompress(compressed);
      
      if (!decompressed) {
        console.error('[ChromeStorageManager] 解压缩失败');
        return [];
      }
      
      // 解析 JSON
      const logs = JSON.parse(decompressed);

      return logs;
    } catch (error) {
      console.error('[ChromeStorageManager] 加载日志失败:', error);
      return [];
    }
  }

  /**
   * 清除日志数据
   * @returns {Promise<void>}
   */
  async clearLogs() {
    try {
      // 读取元数据
      const result = await chrome.storage.local.get('logs_metadata');
      const metadata = result.logs_metadata;
      
      if (metadata) {
        // 删除所有分片
        const keysToRemove = [];
        for (let i = 0; i < metadata.chunkCount; i++) {
          keysToRemove.push(`logs_chunk_${i}`);
        }
        
        await chrome.storage.local.remove(keysToRemove);
      }
      
      // 删除元数据
      await chrome.storage.local.remove('logs_metadata');
    } catch (error) {
      console.error('[ChromeStorageManager] 清除日志失败:', error);
    }
  }

  /**
   * 保存配置
   * @param {Object} config - 配置对象
   * @returns {Promise<Object>} 保存结果
   */
  async saveConfig(config) {
    try {
      await chrome.storage.sync.set({ config });
      
      return { success: true };
    } catch (error) {
      console.error('[ChromeStorageManager] 保存配置失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 加载配置
   * @param {Object} defaultConfig - 默认配置
   * @returns {Promise<Object>} 配置对象
   */
  async loadConfig(defaultConfig = {}) {
    try {
      const result = await chrome.storage.sync.get('config');
      const config = result.config || defaultConfig;
      
      return config;
    } catch (error) {
      console.error('[ChromeStorageManager] 加载配置失败:', error);
      return defaultConfig;
    }
  }

  /**
   * 获取存储使用情况
   * @returns {Promise<Object>} 存储使用情况
   */
  async getStorageUsage() {
    try {
      const bytesInUse = await chrome.storage.local.getBytesInUse();
      const quota = chrome.storage.local.QUOTA_BYTES || this.MAX_STORAGE_SIZE;
      
      return {
        bytesInUse,
        quota,
        usagePercent: (bytesInUse / quota * 100).toFixed(2) + '%',
        available: quota - bytesInUse
      };
    } catch (error) {
      console.error('[ChromeStorageManager] 获取存储使用情况失败:', error);
      return null;
    }
  }

  /**
   * 将字符串分割成固定大小的块
   * @param {string} str - 要分割的字符串
   * @param {number} chunkSize - 每块的大小
   * @returns {Array<string>} 分片数组
   */
  splitIntoChunks(str, chunkSize) {
    const chunks = [];
    for (let i = 0; i < str.length; i += chunkSize) {
      chunks.push(str.substring(i, i + chunkSize));
    }
    return chunks;
  }
}

// 导出为全局变量（用于 background.js）
if (typeof window !== 'undefined') {
  window.ChromeStorageManager = ChromeStorageManager;
}

// 导出为模块（用于其他模块）
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ChromeStorageManager;
}
