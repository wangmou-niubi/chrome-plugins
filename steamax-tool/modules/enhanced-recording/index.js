/**
 * Enhanced Recording Module - Main Entry Point
 * 
 * This file exports all the core components of the enhanced recording system.
 * Import this file to access the RecordingCoordinator and other utilities.
 */

// Core components
const CaptureModule = (typeof window !== 'undefined' && window.CaptureModule) || 
                      (typeof require !== 'undefined' ? require('./core/CaptureModule.js') : null);

const RecordingCoordinator = (typeof window !== 'undefined' && window.RecordingCoordinator) || 
                             (typeof require !== 'undefined' ? require('./core/RecordingCoordinator.js') : null);

// Utilities
const ErrorHandler = (typeof window !== 'undefined' && window.ErrorHandler) || 
                     (typeof require !== 'undefined' ? require('./utils/ErrorHandler.js') : null);

const Serializer = (typeof window !== 'undefined' && window.Serializer) || 
                   (typeof require !== 'undefined' ? require('./utils/Serializer.js') : null);

// Export for CommonJS
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CaptureModule,
    RecordingCoordinator,
    ErrorHandler,
    Serializer
  };
}

// Export for browser (attach to window)
if (typeof window !== 'undefined') {
  window.EnhancedRecording = {
    CaptureModule,
    RecordingCoordinator,
    ErrorHandler,
    Serializer
  };
}
