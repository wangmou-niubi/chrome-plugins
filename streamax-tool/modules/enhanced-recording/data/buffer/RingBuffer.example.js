/**
 * RingBuffer Usage Examples
 * 
 * This file demonstrates how to use the RingBuffer class
 * for rolling mode recording in the enhanced Chrome recording system.
 */

const RingBuffer = require('./RingBuffer.js');

const buffer = new RingBuffer(5);

buffer.push({ type: 'event', data: 'Event 1' });
buffer.push({ type: 'event', data: 'Event 2' });
buffer.push({ type: 'event', data: 'Event 3' });

);
);
, null, 2));
, 'bytes\n');

// Example 2: FIFO Behavior (Rolling Mode)

const rollingBuffer = new RingBuffer(3);

// Simulate recording events

for (let i = 1; i <= 5; i++) {
  rollingBuffer.push({
    timestamp: Date.now(),
    type: 'network',
    url: `https://api.example.com/endpoint${i}`,
    method: 'GET'
  });
  }`);
}

:');
, null, 2));
\n');

// Example 3: Memory Monitoring

const monitoredBuffer = new RingBuffer(100);

// Add some events
for (let i = 0; i < 50; i++) {
  monitoredBuffer.push({
    timestamp: Date.now(),
    type: 'console',
    level: 'log',
    message: `Log message ${i}`,
    stack: 'at function() { ... }'
  });
}

);
, 'bytes');
:', (monitoredBuffer.getMemoryUsage() / 1024).toFixed(2), 'KB');

// Check if we need to compress or export
const MAX_MEMORY = 100 * 1024 * 1024; // 100MB (from Requirement 9.1)
if (monitoredBuffer.getMemoryUsage() > MAX_MEMORY) {
  
} else {
  
}

// Example 4: Clear and Reset

const sessionBuffer = new RingBuffer(10);

// Record some events
sessionBuffer.push({ event: 'session_start' });
sessionBuffer.push({ event: 'user_action' });
sessionBuffer.push({ event: 'api_call' });

);
.length);

// User stops recording - clear buffer
sessionBuffer.clear();

);
);

// Start new recording session
sessionBuffer.push({ event: 'new_session_start' });
);
, null, 2));

const recordingBuffer = new RingBuffer(1000);

// Simulate capturing different types of events
const eventTypes = [
  { type: 'network', data: { url: 'https://api.example.com', method: 'POST' } },
  { type: 'console', data: { level: 'error', message: 'API failed' } },
  { type: 'dom', data: { mutation: 'childList', target: 'div#app' } },
  { type: 'performance', data: { metric: 'LCP', value: 2500 } },
  { type: 'user', data: { action: 'click', target: 'button#submit' } }
];

// Record 100 random events
for (let i = 0; i < 100; i++) {
  const randomEvent = eventTypes[Math.floor(Math.random() * eventTypes.length)];
  recordingBuffer.push({
    timestamp: Date.now() + i,
    ...randomEvent
  });
}

);
);
);
/ 1024).toFixed(2), 'KB');

// Get events for export
const eventsToExport = recordingBuffer.getAll();

);
);

