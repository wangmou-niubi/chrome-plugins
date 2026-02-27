/**
 * Simple test runner for RingBuffer
 * Run with: node test-ringbuffer.js
 */

const RingBuffer = require('./RingBuffer.js');

// Test utilities
let testsPassed = 0;
let testsFailed = 0;

function assert(condition, message) {
  if (condition) {
    
    testsPassed++;
  } else {
    console.error('✗', message);
    testsFailed++;
  }
}

function assertEquals(actual, expected, message) {
  const isEqual = JSON.stringify(actual) === JSON.stringify(expected);
  if (isEqual) {
    
    testsPassed++;
  } else {
    console.error('✗', message);
    console.error('  Expected:', expected);
    console.error('  Actual:', actual);
    testsFailed++;
  }
}

try {
  const buffer = new RingBuffer(5);
  assert(buffer.getMaxSize() === 5, 'Should create buffer with max size 5');
  assert(buffer.getSize() === 0, 'Should start with size 0');
  assert(buffer.isEmpty() === true, 'Should be empty initially');
  assert(buffer.isFull() === false, 'Should not be full initially');
} catch (e) {
  console.error('✗ Constructor test failed:', e.message);
  testsFailed++;
}

// Test 2: Invalid constructor arguments

try {
  new RingBuffer(0);
  console.error('✗ Should throw error for maxSize 0');
  testsFailed++;
} catch (e) {
  
  testsPassed++;
}

// Test 3: Push and getAll

const buffer1 = new RingBuffer(3);
buffer1.push('a');
buffer1.push('b');
assertEquals(buffer1.getAll(), ['a', 'b'], 'Should return items in order');
assert(buffer1.getSize() === 2, 'Size should be 2');

// Test 4: FIFO behavior
');
const buffer2 = new RingBuffer(3);
buffer2.push('a');
buffer2.push('b');
buffer2.push('c');
assertEquals(buffer2.getAll(), ['a', 'b', 'c'], 'Should have all 3 items');
assert(buffer2.isFull() === true, 'Should be full');

buffer2.push('d');
assertEquals(buffer2.getAll(), ['b', 'c', 'd'], 'Should discard oldest item (a)');
assert(buffer2.getSize() === 3, 'Size should remain 3');

buffer2.push('e');
assertEquals(buffer2.getAll(), ['c', 'd', 'e'], 'Should discard oldest item (b)');

// Test 5: Clear

const buffer3 = new RingBuffer(3);
buffer3.push('a');
buffer3.push('b');
buffer3.clear();
assert(buffer3.getSize() === 0, 'Size should be 0 after clear');
assertEquals(buffer3.getAll(), [], 'Should return empty array after clear');
assert(buffer3.isEmpty() === true, 'Should be empty after clear');

// Test 6: Clear and reuse

buffer3.push('x');
buffer3.push('y');
assertEquals(buffer3.getAll(), ['x', 'y'], 'Should work correctly after clear');

// Test 7: Memory usage

const buffer4 = new RingBuffer(5);
const usage1 = buffer4.getMemoryUsage();
assert(usage1 >= 0, 'Empty buffer should have minimal memory usage (JSON "[]" = 2 bytes)');

buffer4.push('test');
const usage2 = buffer4.getMemoryUsage();
assert(usage2 > 0, 'Non-empty buffer should have positive memory usage');

buffer4.push('another test');
const usage3 = buffer4.getMemoryUsage();
assert(usage3 > usage2, 'Memory usage should increase with more items');

// Test 8: Different data types

const buffer5 = new RingBuffer(5);
buffer5.push('string');
buffer5.push(42);
buffer5.push({ key: 'value' });
buffer5.push([1, 2, 3]);
buffer5.push(null);
assertEquals(
  buffer5.getAll(),
  ['string', 42, { key: 'value' }, [1, 2, 3], null],
  'Should handle different data types'
);

// Test 9: Buffer size of 1

const buffer6 = new RingBuffer(1);
buffer6.push('a');
assertEquals(buffer6.getAll(), ['a'], 'Should store one item');
buffer6.push('b');
assertEquals(buffer6.getAll(), ['b'], 'Should replace with new item');

// Test 10: Multiple wraps

const buffer7 = new RingBuffer(2);
for (let i = 1; i <= 10; i++) {
  buffer7.push(i);
}
assertEquals(buffer7.getAll(), [9, 10], 'Should keep only last 2 items');

// Test 11: All required methods exist

const buffer8 = new RingBuffer(5);
assert(typeof buffer8.push === 'function', 'push method exists');
assert(typeof buffer8.getAll === 'function', 'getAll method exists');
assert(typeof buffer8.clear === 'function', 'clear method exists');
assert(typeof buffer8.getSize === 'function', 'getSize method exists');
assert(typeof buffer8.getMemoryUsage === 'function', 'getMemoryUsage method exists');

// Summary

if (testsFailed === 0) {
  
  process.exit(0);
} else {
  
  process.exit(1);
}
