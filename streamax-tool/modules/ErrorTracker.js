/**
 * Error Tracker
 * 捕获和追踪各类错误：运行时错误、Promise rejection、资源加载错误
 * 收集错误上下文信息用于调试
 */

class ErrorTracker {
  constructor() {
    this.errors = [];
    this.errorContext = {
      recentLogs: [],
      recentActions: [],
      networkState: navigator.onLine ? 'online' : 'offline'
    };
    this.maxErrors = 100; // 最多保存 100 个错误
  }

  /**
   * 初始化错误追踪
   */
  initialize() {
    this.captureRuntimeErrors();
    this.captureUnhandledRejections();
    this.captureResourceErrors();
    this.monitorNetworkState();
  }

  /**
   * 捕获运行时错误
   */
  captureRuntimeErrors() {
    window.addEventListener('error', (event) => {
      // 过滤资源加载错误（由 captureResourceErrors 处理）
      if (event.target !== window) {
        return;
      }

      const error = {
        type: 'runtime-error',
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        stack: event.error?.stack || null,
        timestamp: Date.now(),
        context: this.getErrorContext()
      };

      this.recordError(error);
    }, true);

  }

  /**
   * 捕获未处理的 Promise rejection
   */
  captureUnhandledRejections() {
    window.addEventListener('unhandledrejection', (event) => {
      const error = {
        type: 'unhandled-rejection',
        reason: event.reason?.message || String(event.reason),
        promise: String(event.promise),
        stack: event.reason?.stack || null,
        timestamp: Date.now(),
        context: this.getErrorContext()
      };

      this.recordError(error);
    });

  }

  /**
   * 捕获资源加载错误
   */
  captureResourceErrors() {
    window.addEventListener('error', (event) => {
      const target = event.target;

      // 只处理资源加载错误
      if (target && target !== window && 
          (target.tagName === 'IMG' || target.tagName === 'SCRIPT' || 
           target.tagName === 'LINK' || target.tagName === 'VIDEO' ||
           target.tagName === 'AUDIO' || target.tagName === 'SOURCE')) {
        
        const error = {
          type: 'resource-error',
          tagName: target.tagName,
          src: target.src || target.href || '',
          outerHTML: target.outerHTML?.substring(0, 200) || '',
          timestamp: Date.now(),
          context: this.getErrorContext()
        };

        this.recordError(error);
      }
    }, true);

  }

  /**
   * 监控网络状态
   */
  monitorNetworkState() {
    window.addEventListener('online', () => {
      this.errorContext.networkState = 'online';
      
    });

    window.addEventListener('offline', () => {
      this.errorContext.networkState = 'offline';
      
    });
  }

  /**
   * 记录错误
   * @param {Object} error - 错误对象
   */
  recordError(error) {
    // 添加到错误列表
    this.errors.push(error);

    // 限制错误数量
    if (this.errors.length > this.maxErrors) {
      this.errors.shift();
    }

    // 发送到 content script
    window.dispatchEvent(new CustomEvent('error-tracked', {
      detail: error
    }));

    console.error('[ErrorTracker] 错误已记录:', error.type, error.message || error.reason);
  }

  /**
   * 获取错误上下文
   * @returns {Object} 错误上下文
   */
  getErrorContext() {
    return {
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: Date.now(),
      networkState: this.errorContext.networkState,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      },
      screen: {
        width: window.screen.width,
        height: window.screen.height
      }
    };
  }

  /**
   * 更新上下文信息
   * @param {string} key - 键
   * @param {*} value - 值
   */
  updateContext(key, value) {
    this.errorContext[key] = value;
  }

  /**
   * 获取所有错误
   * @returns {Array} 错误列表
   */
  getAllErrors() {
    return [...this.errors];
  }

  /**
   * 清除所有错误
   */
  clearErrors() {
    this.errors = [];
    
  }

  /**
   * 销毁错误追踪器
   */
  destroy() {
    
    this.errors = [];
  }
}

// 导出为全局变量（用于 injected.js）
if (typeof window !== 'undefined') {
  window.ErrorTracker = ErrorTracker;
}

// 导出为模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ErrorTracker;
}
