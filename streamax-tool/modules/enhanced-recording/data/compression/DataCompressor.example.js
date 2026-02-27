/**
 * DataCompressor Usage Examples
 * 
 * This file demonstrates how to use the DataCompressor class for compressing
 * and decompressing recording data.
 */

// Note: In a browser environment, ensure lz-string.min.js is loaded first
// <script src="libs/lz-string.min.js"></script>
// <script src="modules/enhanced-recording/data/DataCompressor.js"></script>

// Example 1: Basic compression and decompression
function example1_BasicUsage() {
  
  const compressor = new DataCompressor();
  
  // Sample recording data
  const recordingData = {
    timestamp: Date.now(),
    events: [
      { type: 'click', x: 100, y: 200, time: 1000 },
      { type: 'scroll', scrollY: 500, time: 2000 },
      { type: 'input', value: 'test', time: 3000 }
    ],
    metadata: {
      userAgent: navigator.userAgent,
      viewport: { width: 1920, height: 1080 }
    }
  };
  
  // Compress the data
  const compressed = compressor.compress(recordingData);
  .length, 'bytes');
  
  const decompressed = compressor.decompress(compressed);
  === JSON.stringify(decompressed));
  
  // Get compression statistics
  const stats = compressor.getStats();
  
}

// Example 2: Auto-compression based on threshold
function example2_AutoCompression() {
  
  const compressor = new DataCompressor({
    compressionThreshold: 1000, // 1KB threshold
    autoCompress: true
  });
  
  // Small data - won't be compressed
  const smallData = { message: 'Hello' };
  const result1 = compressor.autoCompress(smallData);

  // Large data - will be compressed
  const largeData = {
    items: new Array(100).fill({
      id: 'item-id-with-long-string',
      name: 'Item name with additional text',
      description: 'A longer description to increase data size'
    })
  };
  const result2 = compressor.autoCompress(largeData);

  if (result2.compressed) {
    // Decompress when needed
    const decompressed = compressor.decompress(result2.data);
    
  }
}

// Example 3: Different compression methods
function example3_CompressionMethods() {
  
  const testData = {
    message: 'Test data for compression',
    numbers: [1, 2, 3, 4, 5],
    nested: { key: 'value' }
  };
  
  const methods = [
    'compress',
    'compressToBase64',
    'compressToUTF16',
    'compressToEncodedURIComponent'
  ];
  
  methods.forEach(method => {
    const compressor = new DataCompressor({ compressionMethod: method });
    const compressed = compressor.compress(testData);
    const decompressed = compressor.decompress(compressed);

    === JSON.stringify(decompressed)}`);
  });
}

// Example 4: Integration with RingBuffer
function example4_IntegrationWithRingBuffer() {
  
  const buffer = new RingBuffer(100); // Store up to 100 events
  const compressor = new DataCompressor({
    compressionThreshold: 10000, // 10KB
    autoCompress: true
  });
  
  // Simulate recording events
  for (let i = 0; i < 150; i++) {
    const event = {
      type: 'event',
      id: i,
      timestamp: Date.now() + i * 100,
      data: `Event data ${i}`
    };
    buffer.push(event);
  }
  
  // Get all buffered events
  const allEvents = buffer.getAll();
  
  if (compressor.shouldCompress(allEvents)) {
    
    const compressed = compressor.compress(allEvents);
    
    const decompressed = compressor.decompress(compressed);
    
  } else {
    
  }
}

// Example 5: Handling compression errors
function example5_ErrorHandling() {
  
  const compressor = new DataCompressor();
  
  // Try to compress data with circular reference
  try {
    const circularData = { a: 1 };
    circularData.self = circularData; // Create circular reference
    compressor.compress(circularData);
  } catch (error) {
    
  }
  
  // Try to decompress invalid data
  try {
    compressor.decompress('invalid-compressed-data');
  } catch (error) {
    
  }
  
  // Check error statistics
  const stats = compressor.getStats();
  
  stats.errors.forEach(err => {
    
  });
}

// Example 6: Performance monitoring
function example6_PerformanceMonitoring() {
  
  const compressor = new DataCompressor();
  
  // Create test data of various sizes
  const sizes = [1000, 10000, 100000];
  
  sizes.forEach(size => {
    const testData = {
      items: new Array(size).fill({ id: 'test', value: 123 })
    };
    
    const startTime = performance.now();
    const compressed = compressor.compress(testData);
    const compressTime = performance.now() - startTime;
    
    const decompressStart = performance.now();
    const decompressed = compressor.decompress(compressed);
    const decompressTime = performance.now() - decompressStart;

    }ms`);
    }ms`);
    .length} bytes`);
    
  });
  
  // Overall statistics
  const stats = compressor.getStats();

}

// Example 7: Round-trip testing
function example7_RoundTripTesting() {
  
  const compressor = new DataCompressor();
  
  // Test various data types
  const testCases = [
    { name: 'String', data: 'Hello, World!' },
    { name: 'Number', data: 42 },
    { name: 'Boolean', data: true },
    { name: 'Null', data: null },
    { name: 'Array', data: [1, 2, 3, 4, 5] },
    { name: 'Object', data: { key: 'value', nested: { deep: true } } },
    { name: 'Mixed', data: { 
      string: 'test', 
      number: 123, 
      array: [1, 2, 3], 
      object: { a: 1 } 
    }}
  ];
  
  testCases.forEach(testCase => {
    const passed = compressor.testRoundTrip(testCase.data);
    
  });
}

// Run all examples
if (typeof window !== 'undefined') {
  // Browser environment

  // example1_BasicUsage();
  // example2_AutoCompression();
  // example3_CompressionMethods();
  // example4_IntegrationWithRingBuffer();
  // example5_ErrorHandling();
  // example6_PerformanceMonitoring();
  // example7_RoundTripTesting();
} else {
  // Node.js environment

}
