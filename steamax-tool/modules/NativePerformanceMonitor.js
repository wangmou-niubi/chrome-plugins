/**
 * Native Performance Monitor
 * 使用浏览器原生 PerformanceObserver API 监控性能指标
 * 包括 Web Vitals (LCP, FID, CLS), 长任务, 资源加载, 内存, FPS
 */

class NativePerformanceMonitor {
  constructor() {
    this.observers = [];
    this.metrics = new Map();
    this.fpsMonitor = null;
    this.memoryMonitor = null;
  }

  /**
   * 初始化所有性能监控
   */
  initialize() {
    this.observeLCP();
    this.observeFID();
    this.observeCLS();
    this.observeFCP();
    this.observeTTFB();
    this.observeLongTasks();
    this.observeResourceTiming();
    this.monitorMemory();
    this.monitorFPS();
  }

  /**
   * 监控 LCP (Largest Contentful Paint)
   */
  observeLCP() {
    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1];
        
        const value = lastEntry.renderTime || lastEntry.loadTime;
        
        this.reportMetric({
          name: 'LCP',
          value: value,
          rating: this.getRating('LCP', value),
          timestamp: Date.now(),
          entry: {
            element: lastEntry.element?.tagName || 'unknown',
            url: lastEntry.url || '',
            size: lastEntry.size || 0
          }
        });
      });
      
      observer.observe({ type: 'largest-contentful-paint', buffered: true });
      this.observers.push(observer);

    } catch (error) {
      console.warn('[NativePerformanceMonitor] LCP 监控不支持:', error);
    }
  }

  /**
   * 监控 FID (First Input Delay)
   */
  observeFID() {
    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          const value = entry.processingStart - entry.startTime;
          
          this.reportMetric({
            name: 'FID',
            value: value,
            rating: this.getRating('FID', value),
            timestamp: Date.now(),
            entry: {
              name: entry.name,
              duration: entry.duration
            }
          });
        });
      });
      
      observer.observe({ type: 'first-input', buffered: true });
      this.observers.push(observer);

    } catch (error) {
      console.warn('[NativePerformanceMonitor] FID 监控不支持:', error);
    }
  }

  /**
   * 监控 CLS (Cumulative Layout Shift)
   */
  observeCLS() {
    try {
      let clsValue = 0;
      
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            clsValue += entry.value;
          }
        }
        
        this.reportMetric({
          name: 'CLS',
          value: clsValue,
          rating: this.getRating('CLS', clsValue),
          timestamp: Date.now()
        });
      });
      
      observer.observe({ type: 'layout-shift', buffered: true });
      this.observers.push(observer);

    } catch (error) {
      console.warn('[NativePerformanceMonitor] CLS 监控不支持:', error);
    }
  }

  /**
   * 监控 FCP (First Contentful Paint)
   */
  observeFCP() {
    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          this.reportMetric({
            name: 'FCP',
            value: entry.startTime,
            rating: this.getRating('FCP', entry.startTime),
            timestamp: Date.now()
          });
        });
      });
      
      observer.observe({ type: 'paint', buffered: true });
      this.observers.push(observer);

    } catch (error) {
      console.warn('[NativePerformanceMonitor] FCP 监控不支持:', error);
    }
  }

  /**
   * 监控 TTFB (Time to First Byte)
   */
  observeTTFB() {
    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          const ttfb = entry.responseStart - entry.requestStart;
          
          this.reportMetric({
            name: 'TTFB',
            value: ttfb,
            rating: this.getRating('TTFB', ttfb),
            timestamp: Date.now()
          });
        });
      });
      
      observer.observe({ type: 'navigation', buffered: true });
      this.observers.push(observer);

    } catch (error) {
      console.warn('[NativePerformanceMonitor] TTFB 监控不支持:', error);
    }
  }

  /**
   * 监控长任务 (>50ms)
   */
  observeLongTasks() {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.reportMetric({
            name: 'LongTask',
            value: entry.duration,
            timestamp: Date.now(),
            entry: {
              name: entry.name,
              startTime: entry.startTime,
              duration: entry.duration,
              attribution: entry.attribution ? entry.attribution.map(attr => ({
                name: attr.name,
                entryType: attr.entryType,
                startTime: attr.startTime,
                duration: attr.duration
              })) : []
            }
          });
        }
      });
      
      observer.observe({ type: 'longtask', buffered: true });
      this.observers.push(observer);

    } catch (error) {
      console.warn('[NativePerformanceMonitor] 长任务监控不支持:', error);
    }
  }

  /**
   * 监控资源加载时序
   */
  observeResourceTiming() {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const resource = entry;
          
          this.reportMetric({
            name: 'Resource',
            timestamp: Date.now(),
            entry: {
              name: resource.name,
              initiatorType: resource.initiatorType,
              duration: resource.duration,
              transferSize: resource.transferSize,
              encodedBodySize: resource.encodedBodySize,
              decodedBodySize: resource.decodedBodySize,
              timing: {
                dns: resource.domainLookupEnd - resource.domainLookupStart,
                tcp: resource.connectEnd - resource.connectStart,
                request: resource.responseStart - resource.requestStart,
                response: resource.responseEnd - resource.responseStart,
                total: resource.duration
              }
            }
          });
        }
      });
      
      observer.observe({ type: 'resource', buffered: true });
      this.observers.push(observer);

    } catch (error) {
      console.warn('[NativePerformanceMonitor] 资源加载监控不支持:', error);
    }
  }

  /**
   * 监控内存使用
   */
  monitorMemory() {
    if (!performance.memory) {
      console.warn('[NativePerformanceMonitor] Memory API 不支持');
      return;
    }
    
    this.memoryMonitor = setInterval(() => {
      const memory = performance.memory;
      
      this.reportMetric({
        name: 'Memory',
        timestamp: Date.now(),
        value: {
          usedJSHeapSize: memory.usedJSHeapSize,
          totalJSHeapSize: memory.totalJSHeapSize,
          jsHeapSizeLimit: memory.jsHeapSizeLimit,
          usagePercent: (memory.usedJSHeapSize / memory.jsHeapSizeLimit * 100).toFixed(2)
        }
      });
    }, 5000); // 每 5 秒收集一次

  }

  /**
   * 监控 FPS (帧率)
   */
  monitorFPS() {
    let lastTime = performance.now();
    let frames = 0;
    
    const tick = () => {
      const now = performance.now();
      frames++;
      
      if (now >= lastTime + 1000) {
        const fps = Math.round((frames * 1000) / (now - lastTime));
        
        this.reportMetric({
          name: 'FPS',
          value: fps,
          timestamp: Date.now()
        });
        
        frames = 0;
        lastTime = now;
      }
      
      this.fpsMonitor = requestAnimationFrame(tick);
    };
    
    this.fpsMonitor = requestAnimationFrame(tick);

  }

  /**
   * 获取指标评级
   * @param {string} metric - 指标名称
   * @param {number} value - 指标值
   * @returns {string} 评级 (good, needs-improvement, poor)
   */
  getRating(metric, value) {
    const thresholds = {
      LCP: { good: 2500, poor: 4000 },
      FID: { good: 100, poor: 300 },
      CLS: { good: 0.1, poor: 0.25 },
      FCP: { good: 1800, poor: 3000 },
      TTFB: { good: 800, poor: 1800 }
    };
    
    const t = thresholds[metric];
    if (!t) return 'unknown';
    
    if (value <= t.good) return 'good';
    if (value <= t.poor) return 'needs-improvement';
    return 'poor';
  }

  /**
   * 报告指标
   * @param {Object} metric - 指标对象
   */
  reportMetric(metric) {
    this.metrics.set(metric.name, metric);
    
    // 发送到 content script
    window.dispatchEvent(new CustomEvent('performance-metric', {
      detail: metric
    }));
  }

  /**
   * 获取所有指标
   * @returns {Object} 所有指标
   */
  getAllMetrics() {
    const result = {};
    this.metrics.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }

  /**
   * 销毁监控器
   */
  destroy() {
    
    this.observers.forEach(observer => observer.disconnect());
    this.observers = [];
    
    // 停止内存监控
    if (this.memoryMonitor) {
      clearInterval(this.memoryMonitor);
      this.memoryMonitor = null;
    }
    
    // 停止 FPS 监控
    if (this.fpsMonitor) {
      cancelAnimationFrame(this.fpsMonitor);
      this.fpsMonitor = null;
    }
  }
}

// 导出为全局变量（用于 injected.js）
if (typeof window !== 'undefined') {
  window.NativePerformanceMonitor = NativePerformanceMonitor;
}

// 导出为模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = NativePerformanceMonitor;
}
