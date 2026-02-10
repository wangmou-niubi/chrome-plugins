/**
 * Behavior Tracker
 * 追踪用户行为：点击、滚动、表单交互、路由变化、页面可见性
 * 带节流机制和隐私保护
 */

class BehaviorTracker {
  constructor() {
    this.behaviors = [];
    this.throttleMap = new Map();
    this.config = {
      clickThrottle: 100,
      scrollThrottle: 150,
      inputThrottle: 300,
      maxBehaviors: 1000
    };
  }

  /**
   * 初始化行为追踪
   */
  initialize() {
    this.trackClicks();
    this.trackScrolls();
    this.trackFormInteractions();
    this.trackRouteChanges();
    this.trackVisibilityChanges();
  }

  /**
   * 追踪点击事件
   */
  trackClicks() {
    document.addEventListener('click', (event) => {
      if (this.shouldThrottle('click', this.config.clickThrottle)) {
        return;
      }

      const target = event.target;
      const clickData = {
        type: 'click',
        selector: this.getElementSelector(target),
        tagName: target.tagName,
        className: target.className,
        id: target.id,
        text: target.textContent?.substring(0, 100) || '',
        x: event.clientX,
        y: event.clientY,
        timestamp: Date.now()
      };

      this.recordBehavior(clickData);
    }, true);
  }

  /**
   * 追踪滚动事件
   */
  trackScrolls() {
    let ticking = false;

    window.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (this.shouldThrottle('scroll', this.config.scrollThrottle)) {
            ticking = false;
            return;
          }

          const scrollData = {
            type: 'scroll',
            scrollX: window.scrollX,
            scrollY: window.scrollY,
            scrollHeight: document.documentElement.scrollHeight,
            clientHeight: document.documentElement.clientHeight,
            scrollPercent: Math.round((window.scrollY / (document.documentElement.scrollHeight - document.documentElement.clientHeight)) * 100),
            timestamp: Date.now()
          };

          this.recordBehavior(scrollData);
          ticking = false;
        });

        ticking = true;
      }
    }, { passive: true });

  }

  /**
   * 追踪表单交互（隐私保护）
   */
  trackFormInteractions() {
    document.addEventListener('input', (event) => {
      if (this.shouldThrottle('input', this.config.inputThrottle)) {
        return;
      }

      const target = event.target;

      // 跳过密码和敏感字段
      if (target.type === 'password' || 
          target.autocomplete === 'cc-number' ||
          target.autocomplete === 'cc-csc' ||
          target.autocomplete === 'cc-exp') {
        return;
      }

      const inputData = {
        type: 'input',
        selector: this.getElementSelector(target),
        inputType: target.type,
        name: target.name,
        valueLength: target.value?.length || 0, // 只记录长度，不记录内容
        timestamp: Date.now()
      };

      this.recordBehavior(inputData);
    }, true);

    // 追踪表单提交
    document.addEventListener('submit', (event) => {
      const target = event.target;

      const submitData = {
        type: 'form-submit',
        selector: this.getElementSelector(target),
        action: target.action,
        method: target.method,
        timestamp: Date.now()
      };

      this.recordBehavior(submitData);
    }, true);

  }

  /**
   * 追踪路由变化
   */
  trackRouteChanges() {
    // 监听 History API
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = function(...args) {
      const result = originalPushState.apply(this, args);
      window.dispatchEvent(new Event('pushstate'));
      return result;
    };

    history.replaceState = function(...args) {
      const result = originalReplaceState.apply(this, args);
      window.dispatchEvent(new Event('replacestate'));
      return result;
    };

    const trackRoute = () => {
      const routeData = {
        type: 'route-change',
        url: window.location.href,
        pathname: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
        timestamp: Date.now()
      };

      this.recordBehavior(routeData);
    };

    window.addEventListener('pushstate', trackRoute);
    window.addEventListener('replacestate', trackRoute);
    window.addEventListener('popstate', trackRoute);
  }

  /**
   * 追踪页面可见性变化
   */
  trackVisibilityChanges() {
    document.addEventListener('visibilitychange', () => {
      const visibilityData = {
        type: 'visibility-change',
        hidden: document.hidden,
        visibilityState: document.visibilityState,
        timestamp: Date.now()
      };

      this.recordBehavior(visibilityData);
    });
  }

  /**
   * 记录行为
   * @param {Object} behavior - 行为对象
   */
  recordBehavior(behavior) {
    this.behaviors.push(behavior);

    // 限制行为数量
    if (this.behaviors.length > this.config.maxBehaviors) {
      this.behaviors.shift();
    }

    // 发送到 content script
    window.dispatchEvent(new CustomEvent('user-behavior', {
      detail: behavior
    }));
  }

  /**
   * 节流检查
   * @param {string} key - 节流键
   * @param {number} delay - 延迟时间（毫秒）
   * @returns {boolean} 是否应该节流
   */
  shouldThrottle(key, delay) {
    const now = Date.now();
    const lastTime = this.throttleMap.get(key) || 0;

    if (now - lastTime < delay) {
      return true;
    }

    this.throttleMap.set(key, now);
    return false;
  }

  /**
   * 获取元素选择器
   * @param {HTMLElement} element - DOM 元素
   * @returns {string} CSS 选择器
   */
  getElementSelector(element) {
    if (!element || !element.tagName) {
      return '';
    }

    // 如果有 ID，直接使用
    if (element.id) {
      return `#${element.id}`;
    }

    // 构建路径
    const path = [];
    let current = element;

    while (current && current.tagName) {
      let selector = current.tagName.toLowerCase();

      // 添加类名
      if (current.className && typeof current.className === 'string') {
        const classes = current.className.trim().split(/\s+/).slice(0, 2);
        if (classes.length > 0) {
          selector += '.' + classes.join('.');
        }
      }

      path.unshift(selector);

      // 最多 5 层
      if (path.length >= 5) {
        break;
      }

      current = current.parentElement;
    }

    return path.join(' > ');
  }

  /**
   * 获取所有行为
   * @returns {Array} 行为列表
   */
  getAllBehaviors() {
    return [...this.behaviors];
  }

  /**
   * 清除所有行为
   */
  clearBehaviors() {
    this.behaviors = [];
  }

  /**
   * 销毁行为追踪器
   */
  destroy() {
    
    this.behaviors = [];
    this.throttleMap.clear();
  }
}

// 导出为全局变量（用于 injected.js）
if (typeof window !== 'undefined') {
  window.BehaviorTracker = BehaviorTracker;
}

// 导出为模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = BehaviorTracker;
}
