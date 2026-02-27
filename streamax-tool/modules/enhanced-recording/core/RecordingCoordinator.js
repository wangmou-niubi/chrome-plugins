/**
 * RecordingCoordinator - Main coordinator for all capture modules
 * 
 * Manages the lifecycle of all capture modules, coordinates data collection,
 * and handles configuration management.
 */
class RecordingCoordinator {
  constructor() {
    this.modules = new Map(); // moduleId -> CaptureModule instance
    this.config = null;
    this.isRecording = false;
    this.recordingMode = null; // 'rolling' or 'full'
    this.startTime = null;
  }

  // ==================== Configuration Management ====================

  /**
   * Load configuration from Chrome Storage
   * @returns {Promise<Object>}
   */
  async loadConfig() {
    try {
      const result = await chrome.storage.local.get('enhancedRecordingConfig');
      
      if (result.enhancedRecordingConfig) {
        this.config = result.enhancedRecordingConfig;
      } else {
        // Use default configuration
        this.config = this._getDefaultConfig();
        await this.updateConfig(this.config);
      }

      return this.config;
    } catch (error) {
      console.error('[RecordingCoordinator] Failed to load config:', error);
      this.config = this._getDefaultConfig();
      return this.config;
    }
  }

  /**
   * Update configuration and save to Chrome Storage
   * @param {Object} partialConfig - Partial configuration to update
   * @returns {Promise<void>}
   */
  async updateConfig(partialConfig) {
    try {
      // Merge with existing config
      this.config = {
        ...this.config,
        ...partialConfig
      };

      // Validate configuration
      if (!this._validateConfig(this.config)) {
        throw new Error('Invalid configuration');
      }

      // Save to Chrome Storage
      await chrome.storage.local.set({
        enhancedRecordingConfig: this.config
      });

    } catch (error) {
      console.error('[RecordingCoordinator] Failed to update config:', error);
      throw error;
    }
  }

  /**
   * Get default configuration
   * @private
   * @returns {Object}
   */
  _getDefaultConfig() {
    return {
      // Core modules configuration (all enabled by default)
      coreModules: {
        browserEnvironment: true,
        navigationLifecycle: true,
        resourceTiming: true,
        performanceMetrics: true,
        networkRequests: true,
        consoleLogs: true,
        securityEvents: true,
        privacyProtection: true,
        windowSnapshot: true
      },
      
      // Extended modules configuration (all disabled by default)
      extendedModules: {
        systemResource: false,
        tabState: false,
        extensionState: false,
        asyncTask: false,
        userInteraction: false,
        domChange: false,
        thirdPartyService: false,
        experimentalFeature: false,
        networkCondition: false,
        mediaDevice: false,
        serviceWorker: false
      },
      
      // Performance configuration
      performance: {
        maxBufferSize: 100,           // MB
        compressionEnabled: true,
        throttleHighFrequency: true
      },
      
      // Privacy configuration
      privacy: {
        sanitizeAuthHeaders: true,
        sanitizeCookies: true,
        sanitizePasswords: true,
        sanitizeCreditCards: true,
        excludeStorageKeys: [],
        detectPII: false
      },
      
      // CDP configuration
      cdp: {
        enabled: false,
        networkDomain: false,
        runtimeDomain: false,
        performanceDomain: false
      }
    };
  }

  /**
   * Validate configuration
   * @private
   * @param {Object} config
   * @returns {boolean}
   */
  _validateConfig(config) {
    // Check required sections exist
    if (!config.coreModules || !config.extendedModules || 
        !config.performance || !config.privacy || !config.cdp) {
      return false;
    }

    // Validate performance settings
    if (config.performance.maxBufferSize <= 0 || config.performance.maxBufferSize > 1000) {
      return false;
    }

    return true;
  }

  // ==================== Module Management ====================

  /**
   * Register a capture module
   * @param {CaptureModule} module - Module instance
   */
  registerModule(module) {
    if (this.modules.has(module.id)) {
      console.warn(`[RecordingCoordinator] Module ${module.id} already registered`);
      return;
    }

    this.modules.set(module.id, module);
    `);
  }

  /**
   * Enable a module
   * @param {string} moduleId
   * @returns {Promise<void>}
   */
  async enableModule(moduleId) {
    const module = this.modules.get(moduleId);
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    try {
      // Get module-specific config
      const moduleConfig = this._getModuleConfig(moduleId);
      
      // Initialize if not already initialized
      if (!module.getStatus().enabled) {
        await module.initialize(moduleConfig);
      }

      // Start if recording is active
      if (this.isRecording && !module.isRunning()) {
        await module.start();
      }

    } catch (error) {
      console.error(`[RecordingCoordinator] Failed to enable module ${moduleId}:`, error);
      throw error;
    }
  }

  /**
   * Disable a module
   * @param {string} moduleId
   * @returns {Promise<void>}
   */
  async disableModule(moduleId) {
    const module = this.modules.get(moduleId);
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    try {
      if (module.isRunning()) {
        await module.stop();
      }

    } catch (error) {
      console.error(`[RecordingCoordinator] Failed to disable module ${moduleId}:`, error);
      throw error;
    }
  }

  /**
   * Get module-specific configuration
   * @private
   * @param {string} moduleId
   * @returns {Object}
   */
  _getModuleConfig(moduleId) {
    // Return relevant config for the module
    return {
      ...this.config,
      moduleId
    };
  }

  // ==================== Recording Control ====================

  /**
   * Start recording
   * @param {'rolling' | 'full'} mode - Recording mode
   * @returns {Promise<void>}
   */
  async startRecording(mode = 'rolling') {
    if (this.isRecording) {
      console.warn('[RecordingCoordinator] Recording already in progress');
      return;
    }

    try {
      this.recordingMode = mode;
      this.startTime = Date.now();

      // Start all enabled modules
      const startPromises = [];
      for (const [moduleId, module] of this.modules) {
        if (this._isModuleEnabled(moduleId)) {
          // Initialize if needed
          if (!module.getStatus().enabled) {
            await module.initialize(this._getModuleConfig(moduleId));
          }
          
          // Start the module
          startPromises.push(module.start());
        }
      }

      await Promise.all(startPromises);
      this.isRecording = true;

    } catch (error) {
      console.error('[RecordingCoordinator] Failed to start recording:', error);
      throw error;
    }
  }

  /**
   * Stop recording
   * @returns {Promise<void>}
   */
  async stopRecording() {
    if (!this.isRecording) {
      console.warn('[RecordingCoordinator] No recording in progress');
      return;
    }

    try {
      // Stop all running modules
      const stopPromises = [];
      for (const module of this.modules.values()) {
        if (module.isRunning()) {
          stopPromises.push(module.stop());
        }
      }

      await Promise.all(stopPromises);
      this.isRecording = false;

    } catch (error) {
      console.error('[RecordingCoordinator] Failed to stop recording:', error);
      throw error;
    }
  }

  /**
   * Pause recording
   * @returns {Promise<void>}
   */
  async pauseRecording() {
    if (!this.isRecording) {
      console.warn('[RecordingCoordinator] No recording in progress');
      return;
    }

    await this.stopRecording();
    
  }

  /**
   * Resume recording
   * @returns {Promise<void>}
   */
  async resumeRecording() {
    if (this.isRecording) {
      console.warn('[RecordingCoordinator] Recording already in progress');
      return;
    }

    if (!this.recordingMode) {
      throw new Error('No previous recording to resume');
    }

    await this.startRecording(this.recordingMode);
    
  }

  /**
   * Check if a module is enabled in config
   * @private
   * @param {string} moduleId
   * @returns {boolean}
   */
  _isModuleEnabled(moduleId) {
    // Check in core modules
    if (this.config.coreModules[moduleId] !== undefined) {
      return this.config.coreModules[moduleId];
    }
    
    // Check in extended modules
    if (this.config.extendedModules[moduleId] !== undefined) {
      return this.config.extendedModules[moduleId];
    }

    return false;
  }

  // ==================== Data Management ====================

  /**
   * Get all recording data from all modules
   * @returns {Promise<Object>}
   */
  async getRecordingData() {
    try {
      const data = {
        metadata: {
          version: '1.0.0',
          timestamp: this.startTime,
          duration: this.startTime ? Date.now() - this.startTime : 0,
          mode: this.recordingMode,
          config: this.config,
          enabledModules: this._getEnabledModuleIds()
        }
      };

      // Collect data from all modules
      for (const [moduleId, module] of this.modules) {
        if (module.getStatus().enabled) {
          try {
            data[moduleId] = await module.getData();
          } catch (error) {
            console.error(`[RecordingCoordinator] Failed to get data from ${moduleId}:`, error);
            data[moduleId] = null;
          }
        }
      }

      return data;
    } catch (error) {
      console.error('[RecordingCoordinator] Failed to get recording data:', error);
      throw error;
    }
  }

  /**
   * Export recording data
   * @param {'json' | 'compressed'} format - Export format
   * @returns {Promise<Blob>}
   */
  async exportRecording(format = 'json') {
    try {
      const data = await this.getRecordingData();
      
      if (format === 'json') {
        const jsonString = JSON.stringify(data, null, 2);
        return new Blob([jsonString], { type: 'application/json' });
      } else if (format === 'compressed') {
        // TODO: Implement compression using LZ-String
        throw new Error('Compressed format not yet implemented');
      } else {
        throw new Error(`Unknown format: ${format}`);
      }
    } catch (error) {
      console.error('[RecordingCoordinator] Failed to export recording:', error);
      throw error;
    }
  }

  /**
   * Get list of enabled module IDs
   * @private
   * @returns {string[]}
   */
  _getEnabledModuleIds() {
    const enabled = [];
    for (const [moduleId, module] of this.modules) {
      if (module.getStatus().enabled) {
        enabled.push(moduleId);
      }
    }
    return enabled;
  }

  // ==================== Status Query ====================

  /**
   * Get coordinator status
   * @returns {Object}
   */
  getStatus() {
    const moduleStatuses = {};
    for (const [moduleId, module] of this.modules) {
      moduleStatuses[moduleId] = module.getStatus();
    }

    return {
      isRecording: this.isRecording,
      recordingMode: this.recordingMode,
      startTime: this.startTime,
      duration: this.startTime ? Date.now() - this.startTime : 0,
      modules: moduleStatuses,
      config: this.config
    };
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RecordingCoordinator;
}
