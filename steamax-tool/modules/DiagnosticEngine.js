/**
 * Diagnostic Engine
 * 高级诊断功能：DOM 变化监控、事件监听器追踪、定时器追踪、WebSocket 监控、Service Worker 监控
 */

class DiagnosticEngine {
  constructor() {
    this.mutationObserver = null;
    this.domChanges = [];
    this.eventListeners = new Map();
    this.timers = {
      setTimeout: new Map(),
      setInterval: new Map()
    };
    this.webSockets = [];
    this.config = {
      maxDomChanges: 500,
      domChangeThrottle: 100
    };
    this.lastDomChangeTime = 0;
  }

  /**
   * 初始化诊断引擎
   */
  initialize() {
    this.monitorDomChanges();
    this.trackEventListeners();
    this.trackTimers();
    this.monitorWebSockets();
    this.monitorServiceWorker();
  }

  /**
   * 监控 DOM 变化
   */
  monitorDomChanges() {
    try {
      this.mutationObserver = new MutationObserver((mutations) => {
        // 节流处理
        const now = Date.now();
        if (now - this.lastDomChangeTime < this.config.domChangeThrottle) {
          return;
        }
        this.lastDomChangeTime = now;

        const changes = {
          type: 'dom-changes',
          count: mutations.length,
          addedNodes: 0,
          removedNodes: 0,
          attributeChanges: 0,
          timestamp: Date.now()
        };

        mutations.forEach(mutation => {
          if (mutation.type === 'childList') {
            changes.addedNodes += mutation.addedNodes.length;
            changes.removedNodes += mutation.removedNodes.length;
          } else if (mutation.type === 'attributes') {
            changes.attributeChanges++;
          }
        });

        this.recordDomChange(changes);
      });

      this.mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeOldValue: false,
        characterData: false
      });

    } catch (error) {
      console.warn('[DiagnosticEngine] DOM 变化监控失败:', error);
    }
  }

  /**
   * 追踪事件监听器
   */
  trackEventListeners() {
    const originalAddEventListener = EventTarget.prototype.addEventListener;
    const originalRemoveEventListener = EventTarget.prototype.removeEventListener;
    const self = this;

    EventTarget.prototype.addEventListener = function(type, listener, options) {
      // 记录监听器
      const key = `${this.constructor.name || 'Unknown'}_${type}`;
      const count = self.eventListeners.get(key) || 0;
      self.eventListeners.set(key, count + 1);

      return originalAddEventListener.call(this, type, listener, options);
    };

    EventTarget.prototype.removeEventListener = function(type, listener, options) {
      // 更新计数
      const key = `${this.constructor.name || 'Unknown'}_${type}`;
      const count = self.eventListeners.get(key) || 0;
      if (count > 0) {
        self.eventListeners.set(key, count - 1);
      }

      return originalRemoveEventListener.call(this, type, listener, options);
    };

    // 定期报告监听器统计
    setInterval(() => {
      const stats = {
        type: 'event-listeners',
        total: 0,
        byType: {},
        timestamp: Date.now()
      };

      self.eventListeners.forEach((count, key) => {
        if (count > 0) {
          stats.total += count;
          stats.byType[key] = count;
        }
      });

      if (stats.total > 0) {
        window.dispatchEvent(new CustomEvent('diagnostic-data', {
          detail: stats
        }));
      }
    }, 10000); // 每 10 秒报告一次

  }

  /**
   * 追踪定时器
   */
  trackTimers() {
    const self = this;

    // 追踪 setTimeout
    const originalSetTimeout = window.setTimeout;
    window.setTimeout = function(callback, delay, ...args) {
      const id = originalSetTimeout.call(window, function() {
        self.timers.setTimeout.delete(id);
        return callback.apply(this, args);
      }, delay, ...args);

      self.timers.setTimeout.set(id, {
        delay,
        createdAt: Date.now()
      });

      return id;
    };

    // 追踪 clearTimeout
    const originalClearTimeout = window.clearTimeout;
    window.clearTimeout = function(id) {
      self.timers.setTimeout.delete(id);
      return originalClearTimeout.call(window, id);
    };

    // 追踪 setInterval
    const originalSetInterval = window.setInterval;
    window.setInterval = function(callback, delay, ...args) {
      const id = originalSetInterval.call(window, callback, delay, ...args);

      self.timers.setInterval.set(id, {
        delay,
        createdAt: Date.now()
      });

      return id;
    };

    // 追踪 clearInterval
    const originalClearInterval = window.clearInterval;
    window.clearInterval = function(id) {
      self.timers.setInterval.delete(id);
      return originalClearInterval.call(window, id);
    };

    // 定期报告定时器统计
    setInterval(() => {
      const stats = {
        type: 'timers',
        setTimeout: self.timers.setTimeout.size,
        setInterval: self.timers.setInterval.size,
        timestamp: Date.now()
      };

      window.dispatchEvent(new CustomEvent('diagnostic-data', {
        detail: stats
      }));
    }, 10000); // 每 10 秒报告一次

  }

  /**
   * 监控 WebSocket
   */
  monitorWebSockets() {
    const self = this;
    const OriginalWebSocket = window.WebSocket;

    window.WebSocket = function(url, protocols) {
      const ws = new OriginalWebSocket(url, protocols);
      
      const wsInfo = {
        url,
        protocols,
        readyState: ws.readyState,
        createdAt: Date.now(),
        events: []
      };

      self.webSockets.push(wsInfo);

      // 监听状态变化
      ws.addEventListener('open', () => {
        wsInfo.readyState = ws.readyState;
        wsInfo.events.push({ type: 'open', timestamp: Date.now() });
        
        window.dispatchEvent(new CustomEvent('diagnostic-data', {
          detail: {
            type: 'websocket',
            action: 'open',
            url,
            timestamp: Date.now()
          }
        }));
      });

      ws.addEventListener('close', () => {
        wsInfo.readyState = ws.readyState;
        wsInfo.events.push({ type: 'close', timestamp: Date.now() });
        
        window.dispatchEvent(new CustomEvent('diagnostic-data', {
          detail: {
            type: 'websocket',
            action: 'close',
            url,
            timestamp: Date.now()
          }
        }));
      });

      ws.addEventListener('error', () => {
        wsInfo.events.push({ type: 'error', timestamp: Date.now() });
        
        window.dispatchEvent(new CustomEvent('diagnostic-data', {
          detail: {
            type: 'websocket',
            action: 'error',
            url,
            timestamp: Date.now()
          }
        }));
      });

      return ws;
    };

  }

  /**
   * 监控 Service Worker
   */
  monitorServiceWorker() {
    if (!navigator.serviceWorker) {
      console.warn('[DiagnosticEngine] Service Worker 不支持');
      return;
    }

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.dispatchEvent(new CustomEvent('diagnostic-data', {
        detail: {
          type: 'service-worker',
          action: 'controller-change',
          timestamp: Date.now()
        }
      }));
    });

    // 检查当前状态
    navigator.serviceWorker.ready.then(registration => {
      window.dispatchEvent(new CustomEvent('diagnostic-data', {
        detail: {
          type: 'service-worker',
          action: 'ready',
          scope: registration.scope,
          timestamp: Date.now()
        }
      }));
    });

  }

  /**
   * 记录 DOM 变化
   * @param {Object} change - DOM 变化对象
   */
  recordDomChange(change) {
    this.domChanges.push(change);

    // 限制数量
    if (this.domChanges.length > this.config.maxDomChanges) {
      this.domChanges.shift();
    }

    // 发送到 content script
    window.dispatchEvent(new CustomEvent('diagnostic-data', {
      detail: change
    }));
  }

  /**
   * 获取诊断统计
   * @returns {Object} 诊断统计
   */
  getStats() {
    return {
      domChanges: this.domChanges.length,
      eventListeners: this.eventListeners.size,
      setTimeout: this.timers.setTimeout.size,
      setInterval: this.timers.setInterval.size,
      webSockets: this.webSockets.length
    };
  }

  /**
   * 销毁诊断引擎
   */
  destroy() {
    
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
      this.mutationObserver = null;
    }

    this.domChanges = [];
    this.eventListeners.clear();
    this.timers.setTimeout.clear();
    this.timers.setInterval.clear();
    this.webSockets = [];
  }
}

// 导出为全局变量（用于 injected.js）
if (typeof window !== 'undefined') {
  window.DiagnosticEngine = DiagnosticEngine;
}

// 导出为模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = DiagnosticEngine;
}
