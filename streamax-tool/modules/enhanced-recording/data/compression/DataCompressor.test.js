/**
 * DataCompressor Unit Tests
 * 
 * Tests for the DataCompressor class to verify compression and decompression functionality.
 */

// Mock LZString for testing environment
if (typeof LZString === 'undefined') {
  global.LZString = require('../../../libs/lz-string.min.js');
}

const DataCompressor = require('./DataCompressor.js');

describe('DataCompressor', () => {
  let compressor;
  
  beforeEach(() => {
    compressor = new DataCompressor();
  });
  
  afterEach(() => {
    compressor = null;
  });
  
  describe('Constructor', () => {
    it('should create a DataCompressor with default options', () => {
      expect(compressor.compressionThreshold).toBe(1048576); // 1MB
      expect(compressor.autoCompress).toBe(true);
      expect(compressor.compressionMethod).toBe('compressToUTF16');
    });
    
    it('should create a DataCompressor with custom options', () => {
      const customCompressor = new DataCompressor({
        compressionThreshold: 2097152, // 2MB
        autoCompress: false,
        compressionMethod: 'compressToBase64'
      });
      
      expect(customCompressor.compressionThreshold).toBe(2097152);
      expect(customCompressor.autoCompress).toBe(false);
      expect(customCompressor.compressionMethod).toBe('compressToBase64');
    });
    
    it('should throw error if invalid compression method is provided', () => {
      expect(() => {
        new DataCompressor({ compressionMethod: 'invalidMethod' });
      }).toThrow('Invalid compression method');
    });
  });
  
  describe('compress() and decompress()', () => {
    it('should compress and decompress simple string data', () => {
      const data = 'Hello, World!';
      const compressed = compressor.compress(data);
      const decompressed = compressor.decompress(compressed);
      
      expect(decompressed).toBe(data);
    });
    
    it('should compress and decompress object data', () => {
      const data = {
        name: 'Test',
        value: 123,
        nested: {
          array: [1, 2, 3],
          bool: true
        }
      };
      
      const compressed = compressor.compress(data);
      const decompressed = compressor.decompress(compressed);
      
      expect(decompressed).toEqual(data);
    });
    
    it('should compress and decompress array data', () => {
      const data = [1, 2, 3, 'test', { key: 'value' }, [4, 5, 6]];
      
      const compressed = compressor.compress(data);
      const decompressed = compressor.decompress(compressed);
      
      expect(decompressed).toEqual(data);
    });
    
    it('should compress and decompress empty data', () => {
      const data = {};
      const compressed = compressor.compress(data);
      const decompressed = compressor.decompress(compressed);
      
      expect(decompressed).toEqual(data);
    });
    
    it('should compress and decompress null values', () => {
      const data = { value: null };
      const compressed = compressor.compress(data);
      const decompressed = compressor.decompress(compressed);
      
      expect(decompressed).toEqual(data);
    });
    
    it('should update compression statistics', () => {
      const data = 'Test data for compression';
      compressor.compress(data);
      
      const stats = compressor.getStats();
      expect(stats.compressionCount).toBe(1);
      expect(stats.totalOriginalSize).toBeGreaterThan(0);
      expect(stats.totalCompressedSize).toBeGreaterThan(0);
    });
    
    it('should update decompression statistics', () => {
      const data = 'Test data';
      const compressed = compressor.compress(data);
      compressor.decompress(compressed);
      
      const stats = compressor.getStats();
      expect(stats.decompressionCount).toBe(1);
    });
  });
  
  describe('shouldCompress()', () => {
    it('should return false for small data', () => {
      const smallData = { test: 'small' };
      expect(compressor.shouldCompress(smallData)).toBe(false);
    });
    
    it('should return true for large data', () => {
      // Create data larger than 1MB
      const largeData = {
        items: new Array(50000).fill({ 
          id: 'test-id-with-long-string',
          name: 'Test Name with some additional text',
          description: 'A longer description to increase data size'
        })
      };
      
      expect(compressor.shouldCompress(largeData)).toBe(true);
    });
    
    it('should return false when autoCompress is disabled', () => {
      const noAutoCompressor = new DataCompressor({ autoCompress: false });
      const largeData = { items: new Array(50000).fill('test') };
      
      expect(noAutoCompressor.shouldCompress(largeData)).toBe(false);
    });
  });
  
  describe('autoCompress()', () => {
    it('should not compress small data', () => {
      const smallData = { test: 'small' };
      const result = compressor.autoCompress(smallData);
      
      expect(result.compressed).toBe(false);
      expect(result.data).toEqual(smallData);
    });
    
    it('should compress large data', () => {
      const largeData = {
        items: new Array(50000).fill({ 
          id: 'test-id',
          name: 'Test Name',
          value: 123
        })
      };
      
      const result = compressor.autoCompress(largeData);
      
      expect(result.compressed).toBe(true);
      expect(typeof result.data).toBe('string');
      
      // Verify we can decompress it back
      const decompressed = compressor.decompress(result.data);
      expect(decompressed).toEqual(largeData);
    });
  });
  
  describe('testRoundTrip()', () => {
    it('should pass round-trip test for simple data', () => {
      const data = { test: 'value', number: 42 };
      expect(compressor.testRoundTrip(data)).toBe(true);
    });
    
    it('should pass round-trip test for complex data', () => {
      const data = {
        string: 'test',
        number: 123,
        boolean: true,
        null: null,
        array: [1, 2, 3],
        nested: {
          deep: {
            value: 'nested'
          }
        }
      };
      
      expect(compressor.testRoundTrip(data)).toBe(true);
    });
  });
  
  describe('getStats() and resetStats()', () => {
    it('should return correct statistics', () => {
      const data = 'Test data';
      compressor.compress(data);
      compressor.compress(data);
      
      const stats = compressor.getStats();
      expect(stats.compressionCount).toBe(2);
      expect(stats.decompressionCount).toBe(0);
      expect(stats.compressionRatio).toBeDefined();
      expect(stats.averageOriginalSize).toBeGreaterThan(0);
      expect(stats.averageCompressedSize).toBeGreaterThan(0);
    });
    
    it('should reset statistics', () => {
      const data = 'Test data';
      compressor.compress(data);
      
      compressor.resetStats();
      
      const stats = compressor.getStats();
      expect(stats.compressionCount).toBe(0);
      expect(stats.decompressionCount).toBe(0);
      expect(stats.totalOriginalSize).toBe(0);
      expect(stats.totalCompressedSize).toBe(0);
    });
  });
  
  describe('Different compression methods', () => {
    const testData = { test: 'data', value: 123 };
    
    it('should work with compress method', () => {
      const comp = new DataCompressor({ compressionMethod: 'compress' });
      const compressed = comp.compress(testData);
      const decompressed = comp.decompress(compressed);
      expect(decompressed).toEqual(testData);
    });
    
    it('should work with compressToBase64 method', () => {
      const comp = new DataCompressor({ compressionMethod: 'compressToBase64' });
      const compressed = comp.compress(testData);
      const decompressed = comp.decompress(compressed);
      expect(decompressed).toEqual(testData);
    });
    
    it('should work with compressToUTF16 method', () => {
      const comp = new DataCompressor({ compressionMethod: 'compressToUTF16' });
      const compressed = comp.compress(testData);
      const decompressed = comp.decompress(compressed);
      expect(decompressed).toEqual(testData);
    });
    
    it('should work with compressToEncodedURIComponent method', () => {
      const comp = new DataCompressor({ compressionMethod: 'compressToEncodedURIComponent' });
      const compressed = comp.compress(testData);
      const decompressed = comp.decompress(compressed);
      expect(decompressed).toEqual(testData);
    });
  });
  
  describe('Error handling', () => {
    it('should handle compression errors gracefully', () => {
      // Create circular reference
      const circularData = { a: 1 };
      circularData.self = circularData;
      
      expect(() => {
        compressor.compress(circularData);
      }).toThrow('Compression failed');
      
      const stats = compressor.getStats();
      expect(stats.errors.length).toBeGreaterThan(0);
    });
    
    it('should handle decompression errors gracefully', () => {
      expect(() => {
        compressor.decompress('invalid-compressed-data');
      }).toThrow('Decompression failed');
      
      const stats = compressor.getStats();
      expect(stats.errors.length).toBeGreaterThan(0);
    });
  });
});
