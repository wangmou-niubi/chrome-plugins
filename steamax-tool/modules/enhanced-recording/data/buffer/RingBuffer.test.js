/**
 * Unit Tests for RingBuffer
 * 
 * Tests the circular buffer implementation including:
 * - Basic operations (push, getAll, clear)
 * - FIFO behavior when buffer is full
 * - Size and memory tracking
 * - Edge cases and error handling
 */

const RingBuffer = require('./RingBuffer.js');

describe('RingBuffer', () => {
  describe('Constructor', () => {
    it('should create a buffer with specified max size', () => {
      const buffer = new RingBuffer(5);
      expect(buffer.getMaxSize()).toBe(5);
      expect(buffer.getSize()).toBe(0);
      expect(buffer.isEmpty()).toBe(true);
      expect(buffer.isFull()).toBe(false);
    });
    
    it('should throw error for invalid max size', () => {
      expect(() => new RingBuffer(0)).toThrow('maxSize must be a positive integer');
      expect(() => new RingBuffer(-1)).toThrow('maxSize must be a positive integer');
      expect(() => new RingBuffer(1.5)).toThrow('maxSize must be a positive integer');
      expect(() => new RingBuffer('5')).toThrow('maxSize must be a positive integer');
    });
  });
  
  describe('push() and getAll()', () => {
    it('should add items to buffer', () => {
      const buffer = new RingBuffer(3);
      buffer.push('a');
      buffer.push('b');
      
      expect(buffer.getSize()).toBe(2);
      expect(buffer.getAll()).toEqual(['a', 'b']);
    });
    
    it('should maintain insertion order', () => {
      const buffer = new RingBuffer(5);
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);
      
      expect(buffer.getAll()).toEqual([1, 2, 3]);
    });
    
    it('should handle different data types', () => {
      const buffer = new RingBuffer(5);
      buffer.push('string');
      buffer.push(42);
      buffer.push({ key: 'value' });
      buffer.push([1, 2, 3]);
      buffer.push(null);
      
      const result = buffer.getAll();
      expect(result).toEqual(['string', 42, { key: 'value' }, [1, 2, 3], null]);
    });
  });
  
  describe('FIFO behavior', () => {
    it('should discard oldest item when buffer is full', () => {
      const buffer = new RingBuffer(3);
      buffer.push('a');
      buffer.push('b');
      buffer.push('c');
      expect(buffer.getAll()).toEqual(['a', 'b', 'c']);
      expect(buffer.isFull()).toBe(true);
      
      // Add one more item, should discard 'a'
      buffer.push('d');
      expect(buffer.getAll()).toEqual(['b', 'c', 'd']);
      expect(buffer.getSize()).toBe(3);
    });
    
    it('should continue FIFO behavior with multiple overwrites', () => {
      const buffer = new RingBuffer(3);
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);
      buffer.push(4);
      buffer.push(5);
      
      expect(buffer.getAll()).toEqual([3, 4, 5]);
      expect(buffer.getSize()).toBe(3);
    });
    
    it('should handle wrapping around multiple times', () => {
      const buffer = new RingBuffer(2);
      for (let i = 1; i <= 10; i++) {
        buffer.push(i);
      }
      
      expect(buffer.getAll()).toEqual([9, 10]);
      expect(buffer.getSize()).toBe(2);
    });
  });
  
  describe('clear()', () => {
    it('should clear all items from buffer', () => {
      const buffer = new RingBuffer(3);
      buffer.push('a');
      buffer.push('b');
      buffer.push('c');
      
      buffer.clear();
      
      expect(buffer.getSize()).toBe(0);
      expect(buffer.getAll()).toEqual([]);
      expect(buffer.isEmpty()).toBe(true);
    });
    
    it('should allow adding items after clear', () => {
      const buffer = new RingBuffer(3);
      buffer.push('a');
      buffer.push('b');
      buffer.clear();
      
      buffer.push('x');
      buffer.push('y');
      
      expect(buffer.getAll()).toEqual(['x', 'y']);
      expect(buffer.getSize()).toBe(2);
    });
  });
  
  describe('getSize()', () => {
    it('should return 0 for empty buffer', () => {
      const buffer = new RingBuffer(5);
      expect(buffer.getSize()).toBe(0);
    });
    
    it('should return correct size as items are added', () => {
      const buffer = new RingBuffer(5);
      expect(buffer.getSize()).toBe(0);
      
      buffer.push('a');
      expect(buffer.getSize()).toBe(1);
      
      buffer.push('b');
      expect(buffer.getSize()).toBe(2);
    });
    
    it('should not exceed max size', () => {
      const buffer = new RingBuffer(3);
      buffer.push('a');
      buffer.push('b');
      buffer.push('c');
      buffer.push('d');
      buffer.push('e');
      
      expect(buffer.getSize()).toBe(3);
    });
  });
  
  describe('getMemoryUsage()', () => {
    it('should return 0 for empty buffer', () => {
      const buffer = new RingBuffer(5);
      expect(buffer.getMemoryUsage()).toBe(0);
    });
    
    it('should return positive value for non-empty buffer', () => {
      const buffer = new RingBuffer(5);
      buffer.push('test');
      buffer.push({ key: 'value' });
      
      const memoryUsage = buffer.getMemoryUsage();
      expect(memoryUsage).toBeGreaterThan(0);
    });
    
    it('should increase as more items are added', () => {
      const buffer = new RingBuffer(10);
      buffer.push('a');
      const usage1 = buffer.getMemoryUsage();
      
      buffer.push('b');
      const usage2 = buffer.getMemoryUsage();
      
      expect(usage2).toBeGreaterThan(usage1);
    });
    
    it('should handle objects and arrays', () => {
      const buffer = new RingBuffer(5);
      buffer.push({ name: 'test', value: 123 });
      buffer.push([1, 2, 3, 4, 5]);
      
      const memoryUsage = buffer.getMemoryUsage();
      expect(memoryUsage).toBeGreaterThan(0);
    });
  });
  
  describe('isEmpty() and isFull()', () => {
    it('should correctly report empty state', () => {
      const buffer = new RingBuffer(3);
      expect(buffer.isEmpty()).toBe(true);
      
      buffer.push('a');
      expect(buffer.isEmpty()).toBe(false);
      
      buffer.clear();
      expect(buffer.isEmpty()).toBe(true);
    });
    
    it('should correctly report full state', () => {
      const buffer = new RingBuffer(2);
      expect(buffer.isFull()).toBe(false);
      
      buffer.push('a');
      expect(buffer.isFull()).toBe(false);
      
      buffer.push('b');
      expect(buffer.isFull()).toBe(true);
      
      buffer.push('c');
      expect(buffer.isFull()).toBe(true);
    });
  });
  
  describe('Edge cases', () => {
    it('should handle buffer size of 1', () => {
      const buffer = new RingBuffer(1);
      buffer.push('a');
      expect(buffer.getAll()).toEqual(['a']);
      
      buffer.push('b');
      expect(buffer.getAll()).toEqual(['b']);
    });
    
    it('should handle large buffer sizes', () => {
      const buffer = new RingBuffer(1000);
      for (let i = 0; i < 500; i++) {
        buffer.push(i);
      }
      
      expect(buffer.getSize()).toBe(500);
      expect(buffer.getAll()[0]).toBe(0);
      expect(buffer.getAll()[499]).toBe(499);
    });
    
    it('should handle undefined and null values', () => {
      const buffer = new RingBuffer(3);
      buffer.push(undefined);
      buffer.push(null);
      buffer.push(0);
      
      expect(buffer.getAll()).toEqual([undefined, null, 0]);
    });
    
    it('should return empty array when buffer is empty', () => {
      const buffer = new RingBuffer(5);
      expect(buffer.getAll()).toEqual([]);
    });
  });
  
  describe('Requirements validation', () => {
    it('should implement FIFO behavior (Requirement 9.3)', () => {
      const buffer = new RingBuffer(3);
      
      // Fill buffer
      buffer.push('first');
      buffer.push('second');
      buffer.push('third');
      
      // Verify buffer is full
      expect(buffer.isFull()).toBe(true);
      
      // Add more items - should discard oldest
      buffer.push('fourth');
      expect(buffer.getAll()).toEqual(['second', 'third', 'fourth']);
      
      buffer.push('fifth');
      expect(buffer.getAll()).toEqual(['third', 'fourth', 'fifth']);
    });
    
    it('should provide all required methods', () => {
      const buffer = new RingBuffer(5);
      
      // Verify all required methods exist
      expect(typeof buffer.push).toBe('function');
      expect(typeof buffer.getAll).toBe('function');
      expect(typeof buffer.clear).toBe('function');
      expect(typeof buffer.getSize).toBe('function');
      expect(typeof buffer.getMemoryUsage).toBe('function');
    });
  });
});
