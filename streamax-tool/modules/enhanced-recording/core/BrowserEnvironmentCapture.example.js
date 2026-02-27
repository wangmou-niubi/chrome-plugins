/**
 * BrowserEnvironmentCapture - Example implementation
 * 
 * This is an example implementation showing how to create a capture module.
 * This module captures browser environment information at the start of recording.
 * 
 * NOTE: This is a simplified example. The full implementation will be done in later tasks.
 */

// This would normally be imported, but for the example we'll assume it's available
// const CaptureModule = require('./CaptureModule.js');

class BrowserEnvironmentCapture extends CaptureModule {
  constructor() {
    super();
    this.environmentData = null;
    this.changeListeners = [];
  }

  // ==================== Module Metadata ====================

  get id() {
    return 'browserEnvironment';
  }

  get name() {
    return 'Browser Environment Capture';
  }

  get description() {
    return 'Captures browser environment information including user agent, viewport, network status, and locale settings';
  }

  get category() {
    return 'core';
  }

  get performanceImpact() {
    return 'low';
  }

  // ==================== Lifecycle Implementation ====================

  async _onInitialize(config) {
    
  }

  async _onStart() {
    
    this.environmentData = this._captureEnvironment();
    this._addData(this.environmentData);

    // Set up listeners for environment changes
    this._setupListeners();
  }

  async _onStop() {
    
    this._removeListeners();
  }

  async _onDestroy() {
    
    this.environmentData = null;
  }

  async _onGetData() {
    return {
      initial: this.environmentData,
      changes: this._data.slice()
    };
  }

  // ==================== Private Methods ====================

  /**
   * Capture current environment information
   * @private
   * @returns {Object}
   */
  _captureEnvironment() {
    return {
      timestamp: Date.now(),
      userAgent: navigator.userAgent,
      browserVersion: this._getBrowserVersion(),
      platform: navigator.platform,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio || 1
      },
      screen: {
        width: screen.width,
        height: screen.height,
        colorDepth: screen.colorDepth
      },
      network: this._getNetworkInfo(),
      locale: {
        language: navigator.language,
        languages: navigator.languages || [navigator.language],
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        timezoneOffset: new Date().getTimezoneOffset()
      },
      online: navigator.onLine
    };
  }

  /**
   * Get browser version from user agent
   * @private
   * @returns {string}
   */
  _getBrowserVersion() {
    const ua = navigator.userAgent;
    let match;

    // Chrome
    if ((match = ua.match(/Chrome\/(\d+\.\d+\.\d+\.\d+)/))) {
      return `Chrome ${match[1]}`;
    }
    // Firefox
    if ((match = ua.match(/Firefox\/(\d+\.\d+)/))) {
      return `Firefox ${match[1]}`;
    }
    // Safari
    if ((match = ua.match(/Version\/(\d+\.\d+).*Safari/))) {
      return `Safari ${match[1]}`;
    }
    // Edge
    if ((match = ua.match(/Edg\/(\d+\.\d+\.\d+\.\d+)/))) {
      return `Edge ${match[1]}`;
    }

    return 'Unknown';
  }

  /**
   * Get network information
   * @private
   * @returns {Object}
   */
  _getNetworkInfo() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    
    if (!connection) {
      return {
        type: 'unknown',
        effectiveType: 'unknown',
        downlink: null,
        rtt: null,
        saveData: false
      };
    }

    return {
      type: connection.type || 'unknown',
      effectiveType: connection.effectiveType || 'unknown',
      downlink: connection.downlink || null,
      rtt: connection.rtt || null,
      saveData: connection.saveData || false
    };
  }

  /**
   * Set up event listeners for environment changes
   * @private
   */
  _setupListeners() {
    // Viewport resize
    const resizeHandler = () => {
      this._addData({
        type: 'viewport-change',
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight,
          devicePixelRatio: window.devicePixelRatio || 1
        }
      });
    };
    window.addEventListener('resize', resizeHandler);
    this.changeListeners.push({ event: 'resize', handler: resizeHandler, target: window });

    // Online/offline status
    const onlineHandler = () => {
      this._addData({
        type: 'network-status-change',
        online: true
      });
    };
    const offlineHandler = () => {
      this._addData({
        type: 'network-status-change',
        online: false
      });
    };
    window.addEventListener('online', onlineHandler);
    window.addEventListener('offline', offlineHandler);
    this.changeListeners.push({ event: 'online', handler: onlineHandler, target: window });
    this.changeListeners.push({ event: 'offline', handler: offlineHandler, target: window });

    // Network information changes
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (connection) {
      const connectionHandler = () => {
        this._addData({
          type: 'network-info-change',
          network: this._getNetworkInfo()
        });
      };
      connection.addEventListener('change', connectionHandler);
      this.changeListeners.push({ event: 'change', handler: connectionHandler, target: connection });
    }
  }

  /**
   * Remove all event listeners
   * @private
   */
  _removeListeners() {
    for (const listener of this.changeListeners) {
      listener.target.removeEventListener(listener.event, listener.handler);
    }
    this.changeListeners = [];
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = BrowserEnvironmentCapture;
}
