/**
 * ErrorHandler - Centralized error handling for capture modules
 * 
 * Provides consistent error logging, categorization, and recovery strategies.
 */
class ErrorHandler {
  constructor() {
    this.errorLog = [];
    this.maxErrors = 1000; // Limit error log size
  }

  /**
   * Handle an error with context and severity
   * @param {Error} error - The error object
   * @param {string} context - Context where error occurred (e.g., 'NetworkCapture.start')
   * @param {'low' | 'medium' | 'high'} severity - Error severity level
   */
  handleError(error, context, severity = 'medium') {
    const errorEntry = {
      timestamp: Date.now(),
      error: error.message,
      stack: error.stack,
      context,
      severity
    };

    // Add to error log
    this.errorLog.push(errorEntry);

    // Trim log if too large
    if (this.errorLog.length > this.maxErrors) {
      this.errorLog = this.errorLog.slice(-this.maxErrors);
    }

    // Take action based on severity
    switch (severity) {
      case 'low':
        // Just log, continue execution
        console.warn(`[ErrorHandler] ${context}:`, error);
        break;

      case 'medium':
        // Log and attempt fallback
        console.error(`[ErrorHandler] ${context}:`, error);
        this.attemptFallback(context);
        break;

      case 'high':
        // Log and disable module
        console.error(`[ErrorHandler] CRITICAL - ${context}:`, error);
        this.disableModule(context);
        break;
    }

    return errorEntry;
  }

  /**
   * Attempt fallback strategy for a context
   * @private
   * @param {string} context
   */
  attemptFallback(context) {
    // Implement fallback logic based on context
    
    if (context.includes('CDP')) {
      
    }
  }

  /**
   * Disable a module due to critical error
   * @private
   * @param {string} context
   */
  disableModule(context) {
    // Extract module name from context
    const moduleName = context.split('.')[0];
    console.error(`[ErrorHandler] Disabling module: ${moduleName}`);
    
    // Notify coordinator to disable module
    // This would be implemented by the coordinator
  }

  /**
   * Get all errors
   * @returns {Array}
   */
  getErrors() {
    return this.errorLog.slice();
  }

  /**
   * Get errors by severity
   * @param {'low' | 'medium' | 'high'} severity
   * @returns {Array}
   */
  getErrorsBySeverity(severity) {
    return this.errorLog.filter(e => e.severity === severity);
  }

  /**
   * Get errors by context
   * @param {string} context
   * @returns {Array}
   */
  getErrorsByContext(context) {
    return this.errorLog.filter(e => e.context.includes(context));
  }

  /**
   * Clear error log
   */
  clearErrors() {
    this.errorLog = [];
  }

  /**
   * Get error statistics
   * @returns {Object}
   */
  getStatistics() {
    const stats = {
      total: this.errorLog.length,
      byContext: {},
      bySeverity: {
        low: 0,
        medium: 0,
        high: 0
      }
    };

    for (const error of this.errorLog) {
      // Count by context
      if (!stats.byContext[error.context]) {
        stats.byContext[error.context] = 0;
      }
      stats.byContext[error.context]++;

      // Count by severity
      stats.bySeverity[error.severity]++;
    }

    return stats;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ErrorHandler;
}
