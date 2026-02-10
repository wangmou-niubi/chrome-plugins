/**
 * RingBuffer - 环形缓冲区
 * 
 * 用于滚动模式录制的数据缓冲区，实现 FIFO（先进先出）行为。
 * 当缓冲区达到最大容量时，自动丢弃最旧的数据。
 * 
 * @class RingBuffer
 * @template T - 缓冲区存储的数据类型
 * 
 * Requirements: 9.3 - 数据缓冲区达到最大限制时应丢弃最旧的数据
 */
class RingBuffer {
  /**
   * 创建一个环形缓冲区
   * @param {number} maxSize - 缓冲区的最大容量
   */
  constructor(maxSize) {
    if (!Number.isInteger(maxSize) || maxSize <= 0) {
      throw new Error('maxSize must be a positive integer');
    }
    
    this.maxSize = maxSize;
    this.buffer = new Array(maxSize);
    this.head = 0;  // 指向最旧数据的位置
    this.tail = 0;  // 指向下一个写入位置
    this.size = 0;  // 当前缓冲区中的元素数量
  }
  
  /**
   * 向缓冲区添加一个元素
   * 如果缓冲区已满，将覆盖最旧的元素（FIFO 行为）
   * @param {*} item - 要添加的元素
   */
  push(item) {
    this.buffer[this.tail] = item;
    this.tail = (this.tail + 1) % this.maxSize;
    
    if (this.size < this.maxSize) {
      // 缓冲区未满，增加大小
      this.size++;
    } else {
      // 缓冲区已满，移动 head 指针（丢弃最旧数据）
      this.head = (this.head + 1) % this.maxSize;
    }
  }
  
  /**
   * 获取缓冲区中的所有元素（按插入顺序）
   * @returns {Array} 包含所有元素的数组，从最旧到最新
   */
  getAll() {
    const result = [];
    for (let i = 0; i < this.size; i++) {
      const index = (this.head + i) % this.maxSize;
      result.push(this.buffer[index]);
    }
    return result;
  }
  
  /**
   * 清空缓冲区
   */
  clear() {
    this.head = 0;
    this.tail = 0;
    this.size = 0;
    // 可选：清空数组以释放内存
    this.buffer = new Array(this.maxSize);
  }
  
  /**
   * 获取缓冲区中当前的元素数量
   * @returns {number} 当前元素数量
   */
  getSize() {
    return this.size;
  }
  
  /**
   * 估算缓冲区的内存使用量（字节）
   * 通过 JSON 序列化来估算内存占用
   * @returns {number} 估算的内存使用量（字节）
   */
  getMemoryUsage() {
    try {
      // 获取所有数据并序列化
      const data = this.getAll();
      const jsonString = JSON.stringify(data);
      
      // 计算字符串的字节大小
      // JavaScript 字符串使用 UTF-16 编码，每个字符占 2 字节
      // 但为了更准确，我们使用 Blob 或 TextEncoder
      if (typeof TextEncoder !== 'undefined') {
        const encoder = new TextEncoder();
        return encoder.encode(jsonString).length;
      } else {
        // 降级方案：假设每个字符 2 字节
        return jsonString.length * 2;
      }
    } catch (error) {
      // 如果序列化失败（例如循环引用），返回 0
      console.error('Failed to calculate memory usage:', error);
      return 0;
    }
  }
  
  /**
   * 检查缓冲区是否为空
   * @returns {boolean} 如果缓冲区为空返回 true
   */
  isEmpty() {
    return this.size === 0;
  }
  
  /**
   * 检查缓冲区是否已满
   * @returns {boolean} 如果缓冲区已满返回 true
   */
  isFull() {
    return this.size === this.maxSize;
  }
  
  /**
   * 获取缓冲区的最大容量
   * @returns {number} 最大容量
   */
  getMaxSize() {
    return this.maxSize;
  }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RingBuffer;
}
