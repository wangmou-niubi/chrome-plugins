/**
 * CaptureModule - Base class for all capture modules
 * 
 * All capture modules must extend this class and implement the required methods.
 * This provides a consistent interface for the RecordingCoordinator to manage modules.
 */
class CaptureModule {
  constructor() {
    this._isRunning = false;
    this._isInitialized = false;
    this._data = [];
    this._errors = [];
    this._config = null;
  }

  // ==================== Module Metadata ====================
  
  /**
   * Unique identifier for the module
   * @returns {string}
   */
  get id() {
    throw new Error('Module must implement id getter');
  }

  /**
   * Human-readable name of the module
   * @returns {string}
   */
  get name() {
    throw new Error('Module must implement name getter');
  }

  /**
   * Description of what the module captures
   * @returns {string}
   */
  get description() {
    throw new Error('Module must implement description getter');
  }

  /**
   * Module category: 'core' or 'extended'
   * @returns {'core' | 'extended'}
   */
  get category() {
    throw new Error('Module must implement category getter');
  }

  /**
   * Performance impact level: 'low', 'medium', or 'high'
   * @returns {'low' | 'medium' | 'high'}
   */
  get performanceImpact() {
    throw new Error('Module must implement performanceImpact getter');
  }

  // ==================== Lifecycle Methods ====================

  /**
   * Initialize the module with configuration
   * @param {Object} config - Module-specific configuration
   * @returns {Promise<void>}
   */
  async initialize(config) {
    if (this._isInitialized) {
      console.warn(`[${this.id}] Module already initialized`);
      return;
    }

    try {
      this._config = config || {};
      await this._onInitialize(config);
      this._isInitialized = true;
      
    } catch (error) {
      this._handleError('initialize', error);
      throw error;
    }
  }

  /**
   * Start capturing data
   * @returns {Promise<void>}
   */
  async start() {
    if (!this._isInitialized) {
      throw new Error(`[${this.id}] Module must be initialized before starting`);
    }

    if (this._isRunning) {
      console.warn(`[${this.id}] Module already running`);
      return;
    }

    try {
      await this._onStart();
      this._isRunning = true;
      
    } catch (error) {
      this._handleError('start', error);
      throw error;
    }
  }

  /**
   * Stop capturing data
   * @returns {Promise<void>}
   */
  async stop() {
    if (!this._isRunning) {
      console.warn(`[${this.id}] Module not running`);
      return;
    }

    try {
      await this._onStop();
      this._isRunning = false;
      
    } catch (error) {
      this._handleError('stop', error);
      throw error;
    }
  }

  /**
   * Destroy the module and clean up resources
   * @returns {Promise<void>}
   */
  async destroy() {
    try {
      if (this._isRunning) {
        await this.stop();
      }
      
      await this._onDestroy();
      this.clearData();
      this._isInitialized = false;
      
    } catch (error) {
      this._handleError('destroy', error);
      throw error;
    }
  }

  // ==================== Data Access ====================

  /**
   * Get captured data
   * @returns {Promise<any>}
   */
  async getData() {
    try {
      return await this._onGetData();
    } catch (error) {
      this._handleError('getData', error);
      return null;
    }
  }

  /**
   * Clear all captured data
   */
  clearData() {
    this._data = [];
    this._errors = [];
  }

  // ==================== Status Query ====================

  /**
   * Check if module is currently running
   * @returns {boolean}
   */
  isRunning() {
    return this._isRunning;
  }

  /**
   * Get module status
   * @returns {Object}
   */
  getStatus() {
    return {
      enabled: this._isInitialized,
      running: this._isRunning,
      dataCount: this._data.length,
      memoryUsage: this._estimateMemoryUsage(),
      errors: this._errors.slice()
    };
  }

  // ==================== Protected Methods (to be overridden) ====================

  /**
   * Called during initialization
   * @protected
   * @param {Object} config
   * @returns {Promise<void>}
   */
  async _onInitialize(config) {
    // Override in subclass
  }

  /**
   * Called when starting capture
   * @protected
   * @returns {Promise<void>}
   */
  async _onStart() {
    // Override in subclass
  }

  /**
   * Called when stopping capture
   * @protected
   * @returns {Promise<void>}
   */
  async _onStop() {
    // Override in subclass
  }

  /**
   * Called during destruction
   * @protected
   * @returns {Promise<void>}
   */
  async _onDestroy() {
    // Override in subclass
  }

  /**
   * Called when getting data
   * @protected
   * @returns {Promise<any>}
   */
  async _onGetData() {
    return this._data.slice();
  }

  // ==================== Utility Methods ====================

  /**
   * Handle errors consistently
   * @private
   * @param {string} context
   * @param {Error} error
   */
  _handleError(context, error) {
    const errorEntry = {
      timestamp: Date.now(),
      context,
      message: error.message,
      stack: error.stack
    };
    
    this._errors.push(errorEntry);
    console.error(`[${this.id}] Error in ${context}:`, error);
  }

  /**
   * Estimate memory usage of captured data
   * @private
   * @returns {number} Estimated bytes
   */
  _estimateMemoryUsage() {
    try {
      return JSON.stringify(this._data).length;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Add data to the internal buffer
   * @protected
   * @param {any} data
   */
  _addData(data) {
    this._data.push({
      timestamp: Date.now(),
      data
    });
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CaptureModule;
}
