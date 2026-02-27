/**
 * DataExporter - 数据导出器
 * 
 * 负责将录制数据导出为 JSON 文件，支持大文件分片、校验和生成和元数据管理。
 * 
 * @class DataExporter
 * 
 * Requirements:
 * - 10.2: 导出录制数据时应生成包含所有捕获信息的 JSON 文件
 * - 10.3: 录制数据超过 10MB 时应分片导出多个文件
 * - 10.4: 导出录制数据时应包含元数据（版本、时间戳、环境信息）
 * - 10.6: 导出录制数据时应验证数据完整性并生成校验和
 */
class DataExporter {
  /**
   * 创建一个数据导出器
   * @param {Object} options - 配置选项
   * @param {number} [options.chunkSize=10485760] - 分片大小（字节），默认 10MB
   * @param {string} [options.version='1.0.0'] - 录制数据格式版本
   * @param {string} [options.checksumAlgorithm='sha256'] - 校验和算法
   */
  constructor(options = {}) {
    this.chunkSize = options.chunkSize || 10 * 1024 * 1024; // 10MB
    this.version = options.version || '1.0.0';
    this.checksumAlgorithm = options.checksumAlgorithm || 'sha256';
    
    // 统计信息
    this.stats = {
      exportCount: 0,
      totalExportedSize: 0,
      chunkedExportCount: 0,
      errors: []
    };
  }
  
  /**
   * 导出录制数据为 JSON
   * 自动判断是否需要分片导出
   * 
   * @param {Object} recordingData - 录制数据
   * @param {Object} options - 导出选项
   * @param {boolean} [options.compress=false] - 是否压缩数据
   * @param {Array<string>} [options.includeCategories] - 要包含的数据类别
   * @returns {Promise<Object>} 导出结果 { chunked: boolean, data: Blob|Blob[], metadata: Object }
   */
  async exportJSON(recordingData, options = {}) {
    try {
      // 生成元数据
      const metadata = this._generateMetadata(recordingData, options);
      
      // 过滤数据类别（如果指定）
      let dataToExport = recordingData;
      if (options.includeCategories && Array.isArray(options.includeCategories)) {
        dataToExport = this._filterCategories(recordingData, options.includeCategories);
      }
      
      // 构建完整的导出数据
      const exportData = {
        metadata,
        data: dataToExport
      };
      
      // 序列化为 JSON
      const jsonString = JSON.stringify(exportData, null, 2);
      const dataSize = this._getStringSize(jsonString);
      
      // 判断是否需要分片
      if (dataSize > this.chunkSize) {
        // 分片导出
        const chunks = await this._exportChunked(exportData, metadata);
        
        this.stats.exportCount++;
        this.stats.chunkedExportCount++;
        this.stats.totalExportedSize += dataSize;
        
        return {
          chunked: true,
          data: chunks,
          metadata,
          totalSize: dataSize,
          chunkCount: chunks.length
        };
      } else {
        // 单文件导出
        // 生成校验和
        const checksum = await this._generateChecksum(jsonString);
        
        // 添加校验和到元数据
        const finalData = {
          ...exportData,
          metadata: {
            ...metadata,
            checksum
          }
        };
        
        const finalJsonString = JSON.stringify(finalData, null, 2);
        const blob = new Blob([finalJsonString], { type: 'application/json' });
        
        this.stats.exportCount++;
        this.stats.totalExportedSize += dataSize;
        
        return {
          chunked: false,
          data: blob,
          metadata: {
            ...metadata,
            checksum
          },
          totalSize: dataSize
        };
      }
    } catch (error) {
      this.stats.errors.push({
        timestamp: Date.now(),
        operation: 'exportJSON',
        error: error.message
      });
      throw new Error(`Export failed: ${error.message}`);
    }
  }
  
  /**
   * 分片导出大文件
   * @private
   * @param {Object} exportData - 要导出的数据
   * @param {Object} metadata - 元数据
   * @returns {Promise<Array<Blob>>} 分片 Blob 数组
   */
  async _exportChunked(exportData, metadata) {
    const chunks = [];
    const dataCategories = Object.keys(exportData.data);
    
    // 计算每个类别的大小
    const categorySizes = {};
    let totalSize = 0;
    
    for (const category of dataCategories) {
      const categoryData = exportData.data[category];
      const categoryJson = JSON.stringify(categoryData);
      const size = this._getStringSize(categoryJson);
      categorySizes[category] = size;
      totalSize += size;
    }
    
    // 按大小排序类别
    const sortedCategories = dataCategories.sort((a, b) => categorySizes[b] - categorySizes[a]);
    
    // 分配类别到分片
    let currentChunk = {
      chunkIndex: 0,
      categories: [],
      data: {},
      size: 0
    };
    
    for (const category of sortedCategories) {
      const categorySize = categorySizes[category];
      
      // 如果单个类别超过分片大小，需要进一步拆分
      if (categorySize > this.chunkSize) {
        // 先保存当前分片（如果有数据）
        if (currentChunk.categories.length > 0) {
          chunks.push(currentChunk);
          currentChunk = {
            chunkIndex: chunks.length,
            categories: [],
            data: {},
            size: 0
          };
        }
        
        // 拆分大类别
        const subChunks = this._splitLargeCategory(category, exportData.data[category]);
        chunks.push(...subChunks);
      } else if (currentChunk.size + categorySize > this.chunkSize) {
        // 当前分片已满，创建新分片
        chunks.push(currentChunk);
        currentChunk = {
          chunkIndex: chunks.length,
          categories: [category],
          data: { [category]: exportData.data[category] },
          size: categorySize
        };
      } else {
        // 添加到当前分片
        currentChunk.categories.push(category);
        currentChunk.data[category] = exportData.data[category];
        currentChunk.size += categorySize;
      }
    }
    
    // 添加最后一个分片
    if (currentChunk.categories.length > 0) {
      chunks.push(currentChunk);
    }
    
    // 生成分片文件
    const chunkBlobs = [];
    const chunkMetadata = [];
    
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      // 为每个分片生成元数据
      const chunkMeta = {
        ...metadata,
        chunkIndex: i,
        totalChunks: chunks.length,
        categories: chunk.categories,
        chunkSize: chunk.size
      };
      
      const chunkData = {
        metadata: chunkMeta,
        data: chunk.data
      };
      
      const chunkJson = JSON.stringify(chunkData, null, 2);
      
      // 生成分片校验和
      const checksum = await this._generateChecksum(chunkJson);
      chunkData.metadata.checksum = checksum;
      
      const finalChunkJson = JSON.stringify(chunkData, null, 2);
      const blob = new Blob([finalChunkJson], { type: 'application/json' });
      
      chunkBlobs.push(blob);
      chunkMetadata.push({
        index: i,
        size: chunk.size,
        categories: chunk.categories,
        checksum
      });
    }
    
    // 创建索引文件
    const indexData = {
      metadata: {
        ...metadata,
        chunked: true,
        totalChunks: chunks.length,
        chunks: chunkMetadata
      }
    };
    
    const indexJson = JSON.stringify(indexData, null, 2);
    const indexBlob = new Blob([indexJson], { type: 'application/json' });
    
    // 返回索引文件和所有分片
    return [indexBlob, ...chunkBlobs];
  }
  
  /**
   * 拆分大类别数据
   * @private
   * @param {string} category - 类别名称
   * @param {*} categoryData - 类别数据
   * @returns {Array<Object>} 子分片数组
   */
  _splitLargeCategory(category, categoryData) {
    const subChunks = [];
    
    // 如果是数组，按元素拆分
    if (Array.isArray(categoryData)) {
      let currentSubChunk = {
        chunkIndex: 0,
        categories: [category],
        data: { [category]: [] },
        size: 0
      };
      
      for (const item of categoryData) {
        const itemJson = JSON.stringify(item);
        const itemSize = this._getStringSize(itemJson);
        
        if (currentSubChunk.size + itemSize > this.chunkSize && currentSubChunk.data[category].length > 0) {
          subChunks.push(currentSubChunk);
          currentSubChunk = {
            chunkIndex: subChunks.length,
            categories: [category],
            data: { [category]: [] },
            size: 0
          };
        }
        
        currentSubChunk.data[category].push(item);
        currentSubChunk.size += itemSize;
      }
      
      if (currentSubChunk.data[category].length > 0) {
        subChunks.push(currentSubChunk);
      }
    } else {
      // 如果不是数组，尝试按对象键拆分
      const keys = Object.keys(categoryData);
      let currentSubChunk = {
        chunkIndex: 0,
        categories: [category],
        data: { [category]: {} },
        size: 0
      };
      
      for (const key of keys) {
        const value = categoryData[key];
        const itemJson = JSON.stringify({ [key]: value });
        const itemSize = this._getStringSize(itemJson);
        
        if (currentSubChunk.size + itemSize > this.chunkSize && Object.keys(currentSubChunk.data[category]).length > 0) {
          subChunks.push(currentSubChunk);
          currentSubChunk = {
            chunkIndex: subChunks.length,
            categories: [category],
            data: { [category]: {} },
            size: 0
          };
        }
        
        currentSubChunk.data[category][key] = value;
        currentSubChunk.size += itemSize;
      }
      
      if (Object.keys(currentSubChunk.data[category]).length > 0) {
        subChunks.push(currentSubChunk);
      }
    }
    
    return subChunks;
  }
  
  /**
   * 生成元数据
   * @private
   * @param {Object} recordingData - 录制数据
   * @param {Object} options - 导出选项
   * @returns {Object} 元数据对象
   */
  _generateMetadata(recordingData, options = {}) {
    const now = Date.now();
    
    // 计算录制时长
    let duration = 0;
    if (recordingData.metadata && recordingData.metadata.startTime) {
      duration = now - recordingData.metadata.startTime;
    }
    
    // 获取启用的模块列表
    const enabledModules = recordingData.metadata?.enabledModules || [];
    
    // 获取录制模式
    const mode = recordingData.metadata?.mode || 'full';
    
    // 获取配置
    const config = recordingData.metadata?.config || {};
    
    // 获取浏览器环境信息
    const browserEnvironment = recordingData.browserEnvironment || {};
    
    return {
      version: this.version,
      exportTimestamp: now,
      exportDate: new Date(now).toISOString(),
      recordingStartTime: recordingData.metadata?.startTime || now,
      recordingEndTime: recordingData.metadata?.endTime || now,
      duration,
      mode,
      config,
      enabledModules,
      browserEnvironment: {
        userAgent: browserEnvironment.userAgent || navigator.userAgent,
        platform: browserEnvironment.platform || navigator.platform,
        language: browserEnvironment.locale?.language || navigator.language
      },
      compressed: options.compress || false,
      categories: Object.keys(recordingData).filter(key => key !== 'metadata')
    };
  }
  
  /**
   * 过滤数据类别
   * @private
   * @param {Object} recordingData - 录制数据
   * @param {Array<string>} includeCategories - 要包含的类别
   * @returns {Object} 过滤后的数据
   */
  _filterCategories(recordingData, includeCategories) {
    const filtered = {};
    
    for (const category of includeCategories) {
      if (recordingData.hasOwnProperty(category)) {
        filtered[category] = recordingData[category];
      }
    }
    
    // 始终包含元数据
    if (recordingData.metadata) {
      filtered.metadata = recordingData.metadata;
    }
    
    return filtered;
  }
  
  /**
   * 生成校验和
   * @private
   * @param {string} data - 要计算校验和的数据
   * @returns {Promise<string>} 校验和字符串
   */
  async _generateChecksum(data) {
    try {
      // 使用 Web Crypto API 生成 SHA-256 校验和
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        const encoder = new TextEncoder();
        const dataBuffer = encoder.encode(data);
        const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return hashHex;
      } else {
        // 降级方案：使用简单的哈希函数
        return this._simpleHash(data);
      }
    } catch (error) {
      console.error('Failed to generate checksum:', error);
      // 降级到简单哈希
      return this._simpleHash(data);
    }
  }
  
  /**
   * 简单哈希函数（降级方案）
   * @private
   * @param {string} str - 要哈希的字符串
   * @returns {string} 哈希值
   */
  _simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(16);
  }
  
  /**
   * 验证校验和
   * @param {string} data - 数据
   * @param {string} expectedChecksum - 期望的校验和
   * @returns {Promise<boolean>} 如果校验和匹配返回 true
   */
  async verifyChecksum(data, expectedChecksum) {
    try {
      const actualChecksum = await this._generateChecksum(data);
      return actualChecksum === expectedChecksum;
    } catch (error) {
      console.error('Failed to verify checksum:', error);
      return false;
    }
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
   * 下载导出的数据
   * @param {Blob|Array<Blob>} data - 要下载的数据
   * @param {string} filename - 文件名（不含扩展名）
   * @param {boolean} chunked - 是否为分片数据
   */
  downloadExport(data, filename = 'recording', chunked = false) {
    if (chunked && Array.isArray(data)) {
      // 下载分片文件
      data.forEach((blob, index) => {
        const chunkFilename = index === 0 
          ? `${filename}_index.json` 
          : `${filename}_chunk_${index}.json`;
        this._downloadBlob(blob, chunkFilename);
      });
    } else if (data instanceof Blob) {
      // 下载单个文件
      this._downloadBlob(data, `${filename}.json`);
    } else {
      throw new Error('Invalid data format for download');
    }
  }
  
  /**
   * 下载 Blob
   * @private
   * @param {Blob} blob - 要下载的 Blob
   * @param {string} filename - 文件名
   */
  _downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  
  /**
   * 获取导出统计信息
   * @returns {Object} 统计信息对象
   */
  getStats() {
    return {
      ...this.stats,
      averageExportSize: this.stats.exportCount > 0
        ? Math.round(this.stats.totalExportedSize / this.stats.exportCount)
        : 0
    };
  }
  
  /**
   * 重置统计信息
   */
  resetStats() {
    this.stats = {
      exportCount: 0,
      totalExportedSize: 0,
      chunkedExportCount: 0,
      errors: []
    };
  }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = DataExporter;
}
