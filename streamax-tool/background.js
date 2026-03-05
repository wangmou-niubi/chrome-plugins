// Background Service Worker - 整合所有功能
'use strict';

// ==================== 数据缓冲区（RRWeb 录制）====================
class RingBuffer {
  constructor(maxDuration = 30000) {
    this.events = [];
    this.maxDuration = maxDuration;
    this.startTime = null;
    this.lastFullSnapshot = null; // 保存最后一个完整快照
    this.lastMetaEvent = null; // 保存最后一个 meta 事件
  }

  add(event) {
    if (!this.startTime) {
      this.startTime = event.timestamp;
    }

    // 保存最新的 meta 事件 (type: 4)
    if (event.type === 4) {
      this.lastMetaEvent = event;
    }

    // 保存最新的完整快照 (type: 2)
    if (event.type === 2) {
      this.lastFullSnapshot = event;
    }

    this.events.push(event);

    // 清理超过指定时长的事件（使用事件的 timestamp）
    if (this.events.length > 0) {
      const latestTimestamp = event.timestamp;
      const cutoffTime = latestTimestamp - this.maxDuration;
      
      // 先过滤掉超时的事件
      const filteredEvents = this.events.filter(e => e.timestamp > cutoffTime);
      
      // 检查是否还有 meta 和 snapshot
      const hasMeta = filteredEvents.some(e => e.type === 4);
      const hasSnapshot = filteredEvents.some(e => e.type === 2);
      
      // 如果过滤后缺少必要的事件，从保存的最新事件中补充
      const finalEvents = [];
      
      // 补充 meta（如果需要且在时间范围内）
      if (!hasMeta && this.lastMetaEvent && this.lastMetaEvent.timestamp > cutoffTime) {
        finalEvents.push(this.lastMetaEvent);
      }
      
      // 补充 snapshot（如果需要且在时间范围内）
      if (!hasSnapshot && this.lastFullSnapshot && this.lastFullSnapshot.timestamp > cutoffTime) {
        finalEvents.push(this.lastFullSnapshot);
      }
      
      // 合并并去重
      this.events = [...finalEvents, ...filteredEvents].filter((event, index, self) => 
        index === self.findIndex(e => e.timestamp === event.timestamp && e.type === event.type)
      );
    }
  }

  getEvents() {
    // 直接返回已经过滤好的事件，按时间戳排序
    const events = [...this.events];
    events.sort((a, b) => a.timestamp - b.timestamp);
    return events;
  }

  clear() {
    this.events = [];
    this.startTime = null;
    this.lastFullSnapshot = null;
    this.lastMetaEvent = null;
  }

  getSize() {
    return this.events.length;
  }

  getDuration() {
    if (this.events.length === 0) return 0;
    const first = this.events[0].timestamp;
    const last = this.events[this.events.length - 1].timestamp;
    return last - first;
  }
}

class FullBuffer {
  constructor() {
    this.events = [];
    this.startTime = null;
  }

  add(event) {
    if (!this.startTime) {
      this.startTime = event.timestamp;
    }
    this.events.push(event);
  }

  getEvents() {
    return [...this.events];
  }

  clear() {
    this.events = [];
    this.startTime = null;
  }

  getSize() {
    return this.events.length;
  }
}

// 初始化缓冲区
const rollingBuffer = new RingBuffer(30000);
const fullBuffer = new FullBuffer();

let recordingStatus = {
  isRecording: false,
  mode: 'rolling',
  bufferSize: 0,
  duration: 0
};

// ==================== 网络请求监控（Chrome API）====================
const networkRequests = new Map(); // 存储请求信息
const activeTabNetworkLogs = new Map(); // 按 tabId 存储网络日志

// 监听请求开始
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return; // 忽略非标签页请求
    
    networkRequests.set(details.requestId, {
      requestId: details.requestId,
      tabId: details.tabId,
      url: details.url,
      method: details.method,
      type: details.type,
      startTime: details.timeStamp,
      requestBody: details.requestBody
    });
  },
  { urls: ['<all_urls>'] },
  ['requestBody']
);

// 监听请求头发送
chrome.webRequest.onSendHeaders.addListener(
  (details) => {
    const request = networkRequests.get(details.requestId);
    if (request) {
      request.requestHeaders = details.requestHeaders;
    }
  },
  { urls: ['<all_urls>'] },
  ['requestHeaders']
);

// 监听响应头接收
chrome.webRequest.onResponseStarted.addListener(
  (details) => {
    const request = networkRequests.get(details.requestId);
    if (request) {
      request.statusCode = details.statusCode;
      request.statusLine = details.statusLine;
      request.responseHeaders = details.responseHeaders;
      request.responseTime = details.timeStamp;
    }
  },
  { urls: ['<all_urls>'] },
  ['responseHeaders']
);

// 监听请求完成
chrome.webRequest.onCompleted.addListener(
  (details) => {
    const request = networkRequests.get(details.requestId);
    if (request) {
      request.endTime = details.timeStamp;
      request.duration = details.timeStamp - request.startTime;
      request.statusCode = details.statusCode;
      request.fromCache = details.fromCache;
      request.ip = details.ip;
      
      // 构建网络日志
      const networkLog = {
        type: 'chrome-api',
        method: request.method,
        url: request.url,
        resourceType: request.type,
        status: request.statusCode,
        statusLine: request.statusLine,
        requestHeaders: formatHeaders(request.requestHeaders),
        responseHeaders: formatHeaders(request.responseHeaders),
        duration: request.duration,
        fromCache: request.fromCache,
        ip: request.ip,
        timestamp: request.startTime
      };
      
      // 发送到对应的 tab
      if (request.tabId >= 0) {
        chrome.tabs.sendMessage(request.tabId, {
          type: 'NETWORK_LOG_FROM_BACKGROUND',
          log: networkLog
        }).catch(() => {
          // 忽略发送失败（tab 可能已关闭）
        });
      }
      
      networkRequests.delete(details.requestId);
    }
  },
  { urls: ['<all_urls>'] }
);

// 监听请求错误
chrome.webRequest.onErrorOccurred.addListener(
  (details) => {
    const request = networkRequests.get(details.requestId);
    if (request) {
      const networkLog = {
        type: 'chrome-api',
        method: request.method,
        url: request.url,
        resourceType: request.type,
        status: 'error',
        error: details.error,
        duration: details.timeStamp - request.startTime,
        timestamp: request.startTime
      };
      
      // 发送到对应的 tab
      if (request.tabId >= 0) {
        chrome.tabs.sendMessage(request.tabId, {
          type: 'NETWORK_LOG_FROM_BACKGROUND',
          log: networkLog
        }).catch(() => {});
      }
      
      networkRequests.delete(details.requestId);
    }
  },
  { urls: ['<all_urls>'] }
);

// 格式化请求头
function formatHeaders(headers) {
  if (!headers) return {};
  const formatted = {};
  headers.forEach(header => {
    formatted[header.name] = header.value;
  });
  return formatted;
}

// ==================== 消息处理 ====================
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {

  switch (request.type) {
    // ===== 录制相关 =====
    case 'ADD_EVENT':
      handleAddEvent(request.event, request.mode);
      sendResponse({ success: true });
      break;

    case 'ADD_EVENTS_BATCH':
      // 批量添加事件（性能优化）
      if (request.events && Array.isArray(request.events)) {
        request.events.forEach(event => {
          handleAddEvent(event, request.mode);
        });
      }
      sendResponse({ success: true });
      break;

    case 'UPDATE_ROLLING_DURATION':
      rollingBuffer.maxDuration = request.duration;
      // 立即清理超时的事件
      if (rollingBuffer.events.length > 0) {
        const latestEvent = rollingBuffer.events[rollingBuffer.events.length - 1];
        const cutoffTime = latestEvent.timestamp - request.duration;
        
        const filteredEvents = rollingBuffer.events.filter(e => e.timestamp > cutoffTime);
        const hasMeta = filteredEvents.some(e => e.type === 4);
        const hasSnapshot = filteredEvents.some(e => e.type === 2);
        
        const finalEvents = [];
        if (!hasMeta && rollingBuffer.lastMetaEvent && rollingBuffer.lastMetaEvent.timestamp > cutoffTime) {
          finalEvents.push(rollingBuffer.lastMetaEvent);
        }
        if (!hasSnapshot && rollingBuffer.lastFullSnapshot && rollingBuffer.lastFullSnapshot.timestamp > cutoffTime) {
          finalEvents.push(rollingBuffer.lastFullSnapshot);
        }
        
        rollingBuffer.events = [...finalEvents, ...filteredEvents].filter((event, index, self) => 
          index === self.findIndex(e => e.timestamp === event.timestamp && e.type === event.type)
        );
      }
      sendResponse({ success: true });
      break;

    case 'SAVE_ROLLING':
      saveRollingBuffer(
        request.networkLogs, 
        request.consoleLogs, 
        request.storageLogs, 
        request.storageSnapshot,
        request.enhancedLogs,
        request.systemInfo
      ).then(() => sendResponse({ success: true })).catch(e => sendResponse({ success: false, error: e.message }));
      return true;

    case 'SAVE_FULL':
      saveFullBuffer(
        request.networkLogs, 
        request.consoleLogs, 
        request.storageLogs, 
        request.storageSnapshot,
        request.enhancedLogs,
        request.systemInfo
      ).then(() => sendResponse({ success: true })).catch(e => sendResponse({ success: false, error: e.message }));
      return true;

    case 'CLEAR_FULL_BUFFER':
      // 清空完整录制缓冲区
      fullBuffer.clear();
      sendResponse({ success: true });
      break;

    case 'RECORDING_STATUS':
      recordingStatus.isRecording = request.isRecording;
      recordingStatus.mode = request.mode || 'rolling';
      updateBadge();
      sendResponse({ success: true });
      break;

    case 'GET_RECORDING_STATUS':
      sendResponse({
        ...recordingStatus,
        bufferSize: rollingBuffer.getSize(),
        duration: rollingBuffer.getDuration()
      });
      break;

    case 'OPEN_PLAYER':
      chrome.tabs.create({ url: chrome.runtime.getURL('test/player.html') });
      sendResponse({ success: true });
      break;

    // ===== 增强日志相关 =====
    case 'ERROR_TRACKED':
      handleErrorTracked(request.data);
      sendResponse({ success: true });
      break;

    case 'PERFORMANCE_METRIC':
      handlePerformanceMetric(request.data);
      sendResponse({ success: true });
      break;

    case 'USER_BEHAVIOR':
      handleUserBehavior(request.data);
      sendResponse({ success: true });
      break;

    case 'DIAGNOSTIC_DATA':
      handleDiagnosticData(request.data);
      sendResponse({ success: true });
      break;

    default:
      sendResponse({ success: false, error: 'Unknown message type' });
  }

  return true;
});

// ==================== WASM 压缩模块 ====================
const COMPRESSION_THRESHOLD = 500 * 1024; // 500KB 以上使用 WASM 压缩
let wasmCompressor = null;

async function initWasmCompressor() {
  if (wasmCompressor) return;
  try {
    const url = chrome.runtime.getURL('libs/wasm-compressor/streamax_wasm_compressor.js');
    const mod = await import(/* webpackIgnore: true */ url);
    await mod.default();
    wasmCompressor = { compress: mod.compress, decompress: mod.decompress };
  } catch (e) {
    console.warn('[Background] WASM 压缩模块加载失败，将使用未压缩保存:', e.message);
  }
}

// ==================== 录制数据处理 ====================
function handleAddEvent(event, mode) {
  rollingBuffer.add(event);

  if (mode === 'full') {
    fullBuffer.add(event);
  }

  if (rollingBuffer.getSize() % 100 === 0) {
    recordingStatus.bufferSize = rollingBuffer.getSize();
    recordingStatus.duration = rollingBuffer.getDuration();
  }
}

async function saveRollingBuffer(networkLogs = [], consoleLogs = [], storageLogs = [], storageSnapshot = null, enhancedLogs = null, systemInfo = null) {
  const events = rollingBuffer.getEvents();

  if (events.length === 0) {
    return;
  }

  const startTimestamp = events[0].timestamp;
  const endTimestamp = events[events.length - 1].timestamp;
  const startDate = new Date(startTimestamp);
  const endDate = new Date(endTimestamp);

  const recordingData = {
    events: events,
    networkLogs: networkLogs,
    consoleLogs: consoleLogs,
    storageLogs: storageLogs,
    storageSnapshot: storageSnapshot,
    systemInfo: systemInfo,
    enhancedLogs: enhancedLogs || {
      performanceMetrics: [],
      trackedErrors: [],
      userBehaviors: [],
      diagnosticData: []
    },
    metadata: {
      duration: rollingBuffer.getDuration(),
      eventCount: events.length,
      networkLogCount: networkLogs.length,
      consoleLogCount: consoleLogs.length,
      storageLogCount: storageLogs.length,
      hasStorageSnapshot: !!storageSnapshot,
      hasSystemInfo: !!systemInfo,
      hasEnhancedLogs: !!enhancedLogs,
      performanceMetricCount: enhancedLogs?.performanceMetrics?.length || 0,
      errorCount: enhancedLogs?.trackedErrors?.length || 0,
      behaviorCount: enhancedLogs?.userBehaviors?.length || 0,
      diagnosticCount: enhancedLogs?.diagnosticData?.length || 0,
      startTime: startTimestamp,
      endTime: endTimestamp,
      startTimeReadable: startDate.toLocaleString('zh-CN', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit', 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: false
      }),
      endTimeReadable: endDate.toLocaleString('zh-CN', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit', 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: false
      }),
      savedAt: new Date().toLocaleString('zh-CN', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit', 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: false
      }),
      type: 'rolling',
      version: '3.0.0'
    }
  };

  await   await downloadRecording(recordingData, `streamax-rolling-${Date.now()}.json`);
}

async function saveFullBuffer(networkLogs = [], consoleLogs = [], storageLogs = [], storageSnapshot = null, enhancedLogs = null, systemInfo = null) {
  const events = fullBuffer.getEvents();

  if (events.length === 0) {
    return;
  }

  const startTimestamp = events[0].timestamp;
  const endTimestamp = events[events.length - 1].timestamp;
  const startDate = new Date(startTimestamp);
  const endDate = new Date(endTimestamp);

  const recordingData = {
    events: events,
    networkLogs: networkLogs,
    consoleLogs: consoleLogs,
    storageLogs: storageLogs,
    storageSnapshot: storageSnapshot,
    systemInfo: systemInfo,
    enhancedLogs: enhancedLogs || {
      performanceMetrics: [],
      trackedErrors: [],
      userBehaviors: [],
      diagnosticData: []
    },
    metadata: {
      duration: endTimestamp - startTimestamp,
      eventCount: events.length,
      networkLogCount: networkLogs.length,
      consoleLogCount: consoleLogs.length,
      storageLogCount: storageLogs.length,
      hasStorageSnapshot: !!storageSnapshot,
      hasSystemInfo: !!systemInfo,
      hasEnhancedLogs: !!enhancedLogs,
      performanceMetricCount: enhancedLogs?.performanceMetrics?.length || 0,
      errorCount: enhancedLogs?.trackedErrors?.length || 0,
      behaviorCount: enhancedLogs?.userBehaviors?.length || 0,
      diagnosticCount: enhancedLogs?.diagnosticData?.length || 0,
      startTime: startTimestamp,
      endTime: endTimestamp,
      startTimeReadable: startDate.toLocaleString('zh-CN', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit', 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: false
      }),
      endTimeReadable: endDate.toLocaleString('zh-CN', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit', 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: false
      }),
      savedAt: new Date().toLocaleString('zh-CN', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit', 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: false
      }),
      type: 'full',
      version: '3.0.0'
    }
  };

  await downloadRecording(recordingData, `streamax-full-${Date.now()}.json`);
  fullBuffer.clear();
}

async function downloadRecording(data, filename) {
  try {
    let content;
    let mimeType = 'application/json';

    const jsonStr = JSON.stringify(data, null, 2);
    if (jsonStr.length > COMPRESSION_THRESHOLD) {
      await initWasmCompressor();
      if (wasmCompressor) {
        const compressed = wasmCompressor.compress(jsonStr);
        content = JSON.stringify({ __streamaxCompressed: true, data: compressed });
      } else {
        content = jsonStr;
      }
    } else {
      content = jsonStr;
    }

    const base64Content = btoa(unescape(encodeURIComponent(content)));
    const dataUrl = `data:${mimeType};base64,` + base64Content;

    return new Promise((resolve, reject) => {
      chrome.downloads.download({
        url: dataUrl,
        filename: filename,
        saveAs: true
      }, (downloadId) => {
        if (chrome.runtime.lastError) {
          console.error('[Background] 下载失败:', chrome.runtime.lastError);
          reject(chrome.runtime.lastError);
        } else {
          resolve(downloadId);
        }
      });
    });
  } catch (error) {
    console.error('[Background] 下载过程出错:', error);
    try {
      const content = JSON.stringify(data, null, 2);
      const dataUrl = 'data:application/json;charset=utf-8,' + encodeURIComponent(content);
      return new Promise((resolve, reject) => {
        chrome.downloads.download({
          url: dataUrl,
          filename: filename,
          saveAs: true
        }, () => {
          if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
          else resolve();
        });
      });
    } catch (fallbackError) {
      console.error('[Background] 所有下载方式都失败:', fallbackError);
      throw fallbackError;
    }
  }
}

function updateBadge() {
  try {
    if (recordingStatus.isRecording) {
      chrome.action.setBadgeText({ text: 'REC' });
      chrome.action.setBadgeBackgroundColor({ color: '#FF0000' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch (error) {
    console.error('[Background] 更新徽章失败:', error);
  }
}

// ==================== 扩展安装 ====================
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // 设置默认配置
    chrome.storage.sync.set({
      TARGET_URL: '',
      MOCK_URL: 'http://127.0.0.1:4523/m1/xxx/',
      ENABLED: true
    });
  }

  updateBadge();
});

// ==================== 标签页更新 ====================
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // 可以在这里添加标签页更新逻辑
});

// ==================== 增强日志数据处理 ====================
let enhancedLogs = {
  errors: [],
  performanceMetrics: [],
  userBehaviors: [],
  diagnosticData: []
};

const MAX_ENHANCED_LOGS = {
  errors: 100,
  performanceMetrics: 1000,
  userBehaviors: 1000,
  diagnosticData: 500
};

// 处理错误追踪
function handleErrorTracked(error) {
  enhancedLogs.errors.push(error);
  
  // 限制数量
  if (enhancedLogs.errors.length > MAX_ENHANCED_LOGS.errors) {
    enhancedLogs.errors.shift();
  }
}

// 处理性能指标
function handlePerformanceMetric(metric) {
  enhancedLogs.performanceMetrics.push(metric);
  
  // 限制数量
  if (enhancedLogs.performanceMetrics.length > MAX_ENHANCED_LOGS.performanceMetrics) {
    enhancedLogs.performanceMetrics.shift();
  }
}

// 处理用户行为
function handleUserBehavior(behavior) {
  enhancedLogs.userBehaviors.push(behavior);
  
  // 限制数量
  if (enhancedLogs.userBehaviors.length > MAX_ENHANCED_LOGS.userBehaviors) {
    enhancedLogs.userBehaviors.shift();
  }
}

// 处理诊断数据
function handleDiagnosticData(data) {
  enhancedLogs.diagnosticData.push(data);
  
  // 限制数量
  if (enhancedLogs.diagnosticData.length > MAX_ENHANCED_LOGS.diagnosticData) {
    enhancedLogs.diagnosticData.shift();
  }
}

// 获取所有增强日志
function getAllEnhancedLogs() {
  return {
    errors: [...enhancedLogs.errors],
    performanceMetrics: [...enhancedLogs.performanceMetrics],
    userBehaviors: [...enhancedLogs.userBehaviors],
    diagnosticData: [...enhancedLogs.diagnosticData]
  };
}

// 清除增强日志
function clearEnhancedLogs() {
  enhancedLogs = {
    errors: [],
    performanceMetrics: [],
    userBehaviors: [],
    diagnosticData: []
  };
}

