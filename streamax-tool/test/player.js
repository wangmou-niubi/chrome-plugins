// Streamax 录制回放器脚本

const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const infoDiv = document.getElementById('info');
const playerDiv = document.getElementById('player');
const logsPanel = document.getElementById('logsPanel');
const logsPanelTitle = document.getElementById('logsPanelTitle');
const logsContent = document.getElementById('logsContent');
const logsToolbar = document.getElementById('logsToolbar');
const logsSearchInput = document.getElementById('logsSearchInput');
const logsExtraFilter = document.getElementById('logsExtraFilter');
const logsResultCount = document.getElementById('logsResultCount');

let currentPlayer = null;
let rrwebTimeRange = null; // 由 rrweb 的 onTimeRangeChange 传入的时间范围
let onTimeRangeChangeCallback = null; // 由 props 传入的外部回调
let currentData = null;
let currentLogType = null; // 'network' | 'console' | 'storage' | null
let currentLogs = [];

function showLogsToolbarFor(type) {
  currentLogType = type;
  if (!logsToolbar) return;
  logsToolbar.style.display = 'flex';
  if (logsSearchInput) {
    logsSearchInput.value = '';
  }
  if (logsExtraFilter) {
    logsExtraFilter.innerHTML = '';
    logsExtraFilter.style.display = 'none';
  }
  if (logsResultCount) {
    logsResultCount.textContent = '';
  }

  if (!logsExtraFilter) return;

  if (type === 'network') {
    logsExtraFilter.innerHTML = `
      <option value="all">全部请求</option>
      <option value="http">仅 HTTP</option>
      <option value="websocket">仅 WebSocket</option>
      <option value="success">仅成功 (2xx)</option>
      <option value="error">错误 / 异常</option>
    `;
    logsExtraFilter.value = 'all';
    logsExtraFilter.style.display = 'inline-block';
  } else if (type === 'console') {
    logsExtraFilter.innerHTML = `
      <option value="all">全部级别</option>
      <option value="log">log</option>
      <option value="info">info</option>
      <option value="warn">warn</option>
      <option value="error">error</option>
      <option value="debug">debug</option>
    `;
    logsExtraFilter.value = 'all';
    logsExtraFilter.style.display = 'inline-block';
  } else if (type === 'storage') {
    logsExtraFilter.innerHTML = `
      <option value="all">全部类型</option>
      <option value="localStorage">localStorage</option>
      <option value="sessionStorage">sessionStorage</option>
      <option value="cookie">cookie</option>
      <option value="indexedDB">indexedDB</option>
    `;
    logsExtraFilter.value = 'all';
    logsExtraFilter.style.display = 'inline-block';
  }
}

function hideLogsToolbar() {
  currentLogType = null;
  currentLogs = [];
  if (logsToolbar) logsToolbar.style.display = 'none';
  if (logsResultCount) logsResultCount.textContent = '';
}

function updateLogsResultCount(filtered, total) {
  if (!logsResultCount) return;
  if (typeof filtered === 'number' && typeof total === 'number') {
    logsResultCount.textContent = `${filtered} / ${total} 条`;
  } else if (typeof filtered === 'number') {
    logsResultCount.textContent = `${filtered} 条`;
  } else {
    logsResultCount.textContent = '';
  }
}

function getSearchText() {
  return logsSearchInput ? (logsSearchInput.value || '').trim().toLowerCase() : '';
}

function getExtraFilter() {
  return logsExtraFilter ? (logsExtraFilter.value || 'all') : 'all';
}

/** 获取时间范围筛选条件，返回 { start, end } 或 null（表示不筛选）。由 rrweb 的 onTimeRangeChange 传入。 */
function getTimeRangeFilter() {
  return rrwebTimeRange;
}

if (logsSearchInput) {
  logsSearchInput.addEventListener('input', () => {
    renderCurrentLogs();
  });
}

if (logsExtraFilter) {
  logsExtraFilter.addEventListener('change', () => {
    renderCurrentLogs();
  });
}

function renderCurrentLogs() {
  if (!currentLogType) return;
  if (currentLogType === 'network') {
    renderNetworkLogs();
  } else if (currentLogType === 'console') {
    renderConsoleLogs();
  } else if (currentLogType === 'storage') {
    renderStorageLogs();
  }
}

// 点击上传
uploadArea.addEventListener('click', () => {
  fileInput.click();
});

// 文件选择
fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    loadRecording(file);
  }
});

// 拖放上传
uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
  uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  
  const file = e.dataTransfer.files[0];
  if (file && file.name.endsWith('.json')) {
    loadRecording(file);
  } else {
    alert('请上传 .json 格式的录制文件');
  }
});

// 加载录制
function loadRecording(file) {
  const reader = new FileReader();

  reader.onload = async (e) => {
    try {
      let data = JSON.parse(e.target.result);

      // 支持 WASM 压缩格式
      if (data.__streamaxCompressed && data.data) {
        try {
          const wasmUrl = (typeof chrome !== 'undefined' && chrome.runtime)
            ? chrome.runtime.getURL('libs/wasm-compressor/streamax_wasm_compressor.js')
            : new URL('../libs/wasm-compressor/streamax_wasm_compressor.js', window.location.href).href;
          const mod = await import(/* webpackIgnore: true */ wasmUrl);
          await mod.default();
          const jsonStr = mod.decompress(data.data);
          data = JSON.parse(jsonStr);
        } catch (decompressError) {
          alert('解压失败，请确保使用最新版 Streamax 保存的压缩文件: ' + decompressError.message);
          console.error(decompressError);
          return;
        }
      }

      if (!data.events || !Array.isArray(data.events)) {
        alert('文件格式错误：缺少 events 数组');
        return;
      }

      currentData = data;
      rrwebTimeRange = null;
      displayInfo(data.metadata);
      playRecording(data.events);
    } catch (error) {
      alert('文件解析失败: ' + error.message);
      console.error(error);
    }
  };

  reader.readAsText(file);
}

// 显示信息
function displayInfo(metadata) {
  infoDiv.style.display = 'block';
  
  if (metadata) {
    document.getElementById('infoType').textContent = 
      metadata.type === 'rolling' ? '滚动录制' : '完整录制';
    document.getElementById('infoEvents').textContent = 
      (metadata.eventCount || '-') + ' 个';
    document.getElementById('infoDuration').textContent = 
      formatDuration(metadata.duration);
    document.getElementById('infoNetworkLogs').textContent = 
      (metadata.networkLogCount || 0) + ' 个';
    document.getElementById('infoConsoleLogs').textContent = 
      (metadata.consoleLogCount || 0) + ' 个';
    document.getElementById('infoStorageLogs').textContent = 
      (metadata.storageLogCount || 0) + ' 个';
    document.getElementById('infoVersion').textContent = 
      metadata.version || '-';
    
    // 显示时间信息
    const timeInfo = document.getElementById('infoTimeRange');
    if (timeInfo) {
      if (metadata.startTimeReadable && metadata.endTimeReadable) {
        timeInfo.textContent = `${metadata.startTimeReadable} ~ ${metadata.endTimeReadable}`;
      } else if (metadata.startTime && metadata.endTime) {
        // 兼容旧格式
        const start = new Date(metadata.startTime).toLocaleString('zh-CN');
        const end = new Date(metadata.endTime).toLocaleString('zh-CN');
        timeInfo.textContent = `${start} ~ ${end}`;
      } else {
        timeInfo.textContent = '-';
      }
    }
    
    const savedAtInfo = document.getElementById('infoSavedAt');
    if (savedAtInfo) {
      savedAtInfo.textContent = metadata.savedAt || '-';
    }
  } else {
    document.getElementById('infoType').textContent = '未知';
    document.getElementById('infoEvents').textContent = '-';
    document.getElementById('infoDuration').textContent = '-';
    document.getElementById('infoNetworkLogs').textContent = '-';
    document.getElementById('infoConsoleLogs').textContent = '-';
    document.getElementById('infoStorageLogs').textContent = '-';
    document.getElementById('infoVersion').textContent = '-';
    const timeInfo = document.getElementById('infoTimeRange');
    if (timeInfo) timeInfo.textContent = '-';
    const savedAtInfo = document.getElementById('infoSavedAt');
    if (savedAtInfo) savedAtInfo.textContent = '-';
  }
}

// 显示网络日志
document.getElementById('showNetworkBtn').addEventListener('click', () => {
  if (!currentData || !currentData.networkLogs) {
    alert('没有网络日志数据');
    return;
  }

  currentLogs = currentData.networkLogs || [];
  logsPanelTitle.textContent = '📡 网络日志 (' + currentLogs.length + ' 条)';
  showLogsToolbarFor('network');
  renderNetworkLogs();
  logsPanel.style.display = 'block';
});

function renderNetworkLogs() {
  if (!logsContent) return;
  logsContent.innerHTML = '';

  const search = getSearchText();
  const extra = getExtraFilter();
  const timeRange = getTimeRangeFilter();

  const filtered = (currentLogs || []).filter(log => {
    if (timeRange && log.timestamp != null) {
      const ts = Number(log.timestamp);
      if (ts < timeRange.start || ts > timeRange.end) return false;
    }

    if (search) {
      const pieces = [];
      if (log.url) pieces.push(String(log.url));
      if (log.method) pieces.push(String(log.method));
      if (typeof log.status !== 'undefined') pieces.push(String(log.status));
      if (log.type) pieces.push(String(log.type));
      if (log.action) pieces.push(String(log.action));
      if (log.requestBody) pieces.push(String(log.requestBody));
      if (log.responseBody) pieces.push(String(log.responseBody));
      const haystack = pieces.join(' ').toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    if (extra === 'http' && log.type === 'websocket') return false;
    if (extra === 'websocket' && log.type !== 'websocket') return false;

    if (extra === 'success') {
      if (!(typeof log.status === 'number' && log.status >= 200 && log.status < 300)) {
        return false;
      }
    }

    if (extra === 'error') {
      const isHttpError = typeof log.status === 'number' && log.status >= 400;
      const isWsError = log.type === 'websocket' && (log.action === 'error' || log.action === 'close');
      if (!isHttpError && !isWsError) return false;
    }

    return true;
  });

  filtered.forEach(log => {
    const logEl = document.createElement('div');

    // WebSocket 日志特殊处理
    if (log.type === 'websocket') {
      const actionColors = {
        connect: '#9C27B0',
        open: '#4CAF50',
        send: '#2196F3',
        receive: '#FF9800',
        close: '#666',
        error: '#f44336'
      };
      const color = actionColors[log.action] || '#666';

      logEl.style.cssText = 'margin-bottom: 12px; padding: 12px; background: white; border-radius: 4px; border-left: 3px solid ' + color + ';';

      const time = new Date(log.timestamp).toLocaleTimeString();

      let html = `
        <div style="font-weight: 600; color: ${color}; margin-bottom: 4px;">
          <span>WebSocket ${log.action ? log.action.toUpperCase() : ''}</span> ${log.url || ''}
        </div>
        <div style="font-size: 11px; color: #666; margin-bottom: 8px;">
          <span>时间: ${time}</span> | 
          <span>ID: ${log.wsId || '-'}</span> |
          <span>状态: ${log.readyState != null ? log.readyState : '-'}</span>
          ${log.duration ? ` | <span>耗时: ${log.duration}ms</span>` : ''}
        </div>
      `;

      // 显示消息数据
      if (log.action === 'send' || log.action === 'receive') {
        html += `<div style="font-size: 11px; color: #666; margin-bottom: 4px;">
          类型: ${log.dataType || '-'} | 大小: ${log.dataSize || 0} 字节
        </div>`;

        if (log.data && log.data !== '[Blob]' && log.data !== '[ArrayBuffer]') {
          html += `<details style="margin-top: 8px; font-size: 11px;">
            <summary style="cursor: pointer; color: ${color}; font-weight: 600;">消息内容</summary>
            <pre style="margin: 4px 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 300px;">${escapeHtml(log.data)}</pre>
          </details>`;
        }
      }

      // 显示关闭信息
      if (log.action === 'close') {
        html += `<div style="font-size: 11px; color: #666; margin-top: 4px;">
          关闭代码: ${log.code != null ? log.code : '-'} | 原因: ${log.reason || '无'} | 正常关闭: ${log.wasClean ? '是' : '否'}
        </div>`;
      }

      logEl.innerHTML = html;
      logsContent.appendChild(logEl);
      return;
    }

    // HTTP 请求日志
    logEl.style.cssText = 'margin-bottom: 12px; padding: 12px; background: white; border-radius: 4px; border-left: 3px solid #2196F3;';

    const time = new Date(log.timestamp).toLocaleTimeString();
    const statusColor = log.status >= 200 && log.status < 300 ? '#4CAF50' :
                       log.status >= 400 ? '#f44336' : '#FF9800';

    let html = `
      <div style="font-weight: 600; color: #333; margin-bottom: 4px;">
        <span style="color: ${statusColor};">${log.method || ''}</span> ${log.url || ''}
      </div>
      <div style="font-size: 11px; color: #666; margin-bottom: 8px;">
        <span>时间: ${time}</span> | 
        <span>状态: ${typeof log.status === 'number' ? log.status : '-'}</span>
        ${log.duration ? ` | <span>耗时: ${log.duration}ms</span>` : ''}
      </div>
    `;

    // 显示请求头
    if (log.requestHeaders && Object.keys(log.requestHeaders).length > 0) {
      html += `<details style="margin-top: 8px; font-size: 11px;">
        <summary style="cursor: pointer; color: #2196F3; font-weight: 600;">请求头 (${Object.keys(log.requestHeaders).length})</summary>
        <pre style="margin: 4px 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto;">${escapeHtml(JSON.stringify(log.requestHeaders, null, 2))}</pre>
      </details>`;
    }

    // 显示请求体
    if (log.requestBody) {
      html += `<details style="margin-top: 8px; font-size: 11px;">
        <summary style="cursor: pointer; color: #2196F3; font-weight: 600;">请求体</summary>
        <pre style="margin: 4px 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 200px;">${escapeHtml(log.requestBody)}</pre>
      </details>`;
    }

    // 显示响应头
    if (log.responseHeaders && Object.keys(log.responseHeaders).length > 0) {
      html += `<details style="margin-top: 8px; font-size: 11px;">
        <summary style="cursor: pointer; color: #4CAF50; font-weight: 600;">响应头 (${Object.keys(log.responseHeaders).length})</summary>
        <pre style="margin: 4px 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto;">${escapeHtml(JSON.stringify(log.responseHeaders, null, 2))}</pre>
      </details>`;
    }

    // 显示响应体
    if (log.responseBody || log.responseText) {
      const responseContent = log.responseBody || log.responseText;
      html += `<details style="margin-top: 8px; font-size: 11px;">
        <summary style="cursor: pointer; color: #4CAF50; font-weight: 600;">响应体 (${responseContent.length} 字符)</summary>
        <pre style="margin: 4px 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 300px;">${escapeHtml(responseContent)}</pre>
      </details>`;
    }

    logEl.innerHTML = html;
    logsContent.appendChild(logEl);
  });

  updateLogsResultCount(filtered.length, currentLogs.length);
}

// 显示控制台日志
document.getElementById('showConsoleBtn').addEventListener('click', () => {
  if (!currentData || !currentData.consoleLogs) {
    alert('没有控制台日志数据');
    return;
  }

  currentLogs = currentData.consoleLogs || [];
  logsPanelTitle.textContent = '💬 控制台日志 (' + currentLogs.length + ' 条)';
  showLogsToolbarFor('console');
  renderConsoleLogs();
  logsPanel.style.display = 'block';
});

function renderConsoleLogs() {
  if (!logsContent) return;
  logsContent.innerHTML = '';

  const search = getSearchText();
  const extra = getExtraFilter();
  const timeRange = getTimeRangeFilter();

  const filtered = (currentLogs || []).filter(log => {
    if (timeRange && log.timestamp != null) {
      const ts = Number(log.timestamp);
      if (ts < timeRange.start || ts > timeRange.end) return false;
    }

    if (extra !== 'all' && log.type !== extra) {
      return false;
    }

    if (search) {
      const pieces = [];
      if (log.type) pieces.push(String(log.type));
      if (log.stack) pieces.push(String(log.stack));
      if (Array.isArray(log.args)) {
        pieces.push(log.args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
      }
      const haystack = pieces.join(' ').toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  filtered.forEach(log => {
    const logEl = document.createElement('div');
    logEl.style.cssText = 'margin-bottom: 8px; padding: 8px; background: white; border-radius: 4px;';

    const time = new Date(log.timestamp).toLocaleTimeString();
    const typeColors = {
      log: '#666',
      info: '#2196F3',
      warn: '#FF9800',
      error: '#f44336',
      debug: '#9C27B0',
      trace: '#00BCD4',
      table: '#4CAF50',
      dir: '#795548',
      dirxml: '#795548'
    };
    const color = typeColors[log.type] || '#666';

    let html = `
      <div style="font-size: 11px; color: ${color}; font-weight: 600; margin-bottom: 4px;">
        [${(log.type || '').toUpperCase()}] ${time}
      </div>
      <div style="font-size: 11px; color: #333; white-space: pre-wrap; margin-bottom: 4px;">
        ${(log.args || []).map(arg => {
          if (typeof arg === 'string' && arg.startsWith('{')) {
            // 尝试格式化 JSON
            try {
              const parsed = JSON.parse(arg);
              return '<pre style="margin: 0; padding: 4px; background: #f5f5f5; border-radius: 4px; overflow-x: auto;">' + 
                     escapeHtml(JSON.stringify(parsed, null, 2)) + '</pre>';
            } catch (e) {
              return escapeHtml(arg);
            }
          }
          return escapeHtml(arg);
        }).join(' ')}
      </div>
    `;

    // 显示堆栈信息
    if (log.stack) {
      html += `<details style="margin-top: 4px; font-size: 10px;">
        <summary style="cursor: pointer; color: #999;">堆栈信息</summary>
        <pre style="margin: 4px 0; padding: 4px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 150px;">${escapeHtml(log.stack)}</pre>
      </details>`;
    }

    logEl.innerHTML = html;
    logsContent.appendChild(logEl);
  });

  updateLogsResultCount(filtered.length, currentLogs.length);
}

// 关闭日志面板
document.getElementById('closeLogsBtn').addEventListener('click', () => {
  logsPanel.style.display = 'none';
  hideLogsToolbar();
});

// 显示存储变化日志
document.getElementById('showStorageBtn').addEventListener('click', () => {
  if (!currentData || !currentData.storageLogs) {
    alert('没有存储变化数据');
    return;
  }

  currentLogs = currentData.storageLogs || [];
  logsPanelTitle.textContent = '💾 存储变化 (' + currentLogs.length + ' 条)';
  showLogsToolbarFor('storage');
  renderStorageLogs();
  logsPanel.style.display = 'block';
});

function renderStorageLogs() {
  if (!logsContent) return;
  logsContent.innerHTML = '';

  const search = getSearchText();
  const extra = getExtraFilter();
  const timeRange = getTimeRangeFilter();

  const filtered = (currentLogs || []).filter(log => {
    if (timeRange && log.timestamp != null) {
      const ts = Number(log.timestamp);
      if (ts < timeRange.start || ts > timeRange.end) return false;
    }

    if (extra !== 'all' && log.type !== extra) {
      return false;
    }

    if (search) {
      const pieces = [];
      if (log.type) pieces.push(String(log.type));
      if (log.action) pieces.push(String(log.action));
      if (log.key) pieces.push(String(log.key));
      if (log.database) pieces.push(String(log.database));
      if (log.rawValue) pieces.push(String(log.rawValue));
      if (log.oldValue) pieces.push(String(log.oldValue));
      if (log.newValue) pieces.push(String(log.newValue));
      const haystack = pieces.join(' ').toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  filtered.forEach(log => {
    const logEl = document.createElement('div');
    logEl.style.cssText = 'margin-bottom: 12px; padding: 12px; background: white; border-radius: 4px; border-left: 3px solid #9C27B0;';

    const time = new Date(log.timestamp).toLocaleTimeString();
    const typeColors = {
      localStorage: '#FF9800',
      sessionStorage: '#2196F3',
      cookie: '#4CAF50',
      indexedDB: '#9C27B0'
    };
    const color = typeColors[log.type] || '#666';

    let html = `
      <div style="font-weight: 600; color: ${color}; margin-bottom: 4px;">
        ${(log.type || '').toUpperCase()} - ${log.action || ''}
      </div>
      <div style="font-size: 11px; color: ${'#666'}; margin-bottom: 8px;">
        时间: ${time}
      </div>
    `;

    // 根据不同类型显示不同内容
    if (log.type === 'localStorage' || log.type === 'sessionStorage') {
      if (log.action === 'clear') {
        html += `<div style="font-size: 11px; color: #f44336;">清空所有数据</div>`;
        if (log.snapshot) {
          html += `<details style="margin-top: 4px; font-size: 11px;">
            <summary style="cursor: pointer; color: #999;">清空前的数据</summary>
            <pre style="margin: 4px 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 200px;">${escapeHtml(JSON.stringify(log.snapshot, null, 2))}</pre>
          </details>`;
        }
      } else {
        html += `<div style="font-size: 11px; margin-bottom: 4px;"><strong>Key:</strong> ${escapeHtml(log.key || '')}</div>`;
        if (log.oldValue !== null && log.oldValue !== undefined) {
          html += `<details style="margin-top: 4px; font-size: 11px;">
            <summary style="cursor: pointer; color: #f44336;">旧值</summary>
            <pre style="margin: 4px 0; padding: 8px; background: #fff3f3; border-radius: 4px; overflow-x: auto; max-height: 150px;">${escapeHtml(log.oldValue)}</pre>
          </details>`;
        }
        if (log.newValue !== null && log.newValue !== undefined) {
          html += `<details style="margin-top: 4px; font-size: 11px;">
            <summary style="cursor: pointer; color: #4CAF50;">新值</summary>
            <pre style="margin: 4px 0; padding: 8px; background: #f3fff3; border-radius: 4px; overflow-x: auto; max-height: 150px;">${escapeHtml(log.newValue)}</pre>
          </details>`;
        }
      }
    } else if (log.type === 'cookie') {
      html += `<div style="font-size: 11px; margin-bottom: 4px;"><strong>Cookie:</strong> ${escapeHtml(log.key || '')}</div>`;
      if (log.rawValue) {
        html += `<div style="font-size: 11px; color: #666; margin-top: 4px;">原始值: ${escapeHtml(log.rawValue)}</div>`;
      }
      if (log.oldValue) {
        html += `<div style="font-size: 11px; color: #f44336; margin-top: 4px;">旧值: ${escapeHtml(log.oldValue)}</div>`;
      }
      if (log.newValue) {
        html += `<div style="font-size: 11px; color: #4CAF50; margin-top: 4px;">新值: ${escapeHtml(log.newValue)}</div>`;
      }
    } else if (log.type === 'indexedDB') {
      html += `<div style="font-size: 11px; margin-bottom: 4px;"><strong>数据库:</strong> ${escapeHtml(log.database || '-')}</div>`;
      if (log.version) {
        html += `<div style="font-size: 11px; color: #666;">版本: ${log.version}</div>`;
      }
      if (log.objectStores) {
        html += `<div style="font-size: 11px; color: #666;">对象存储: ${log.objectStores.join(', ')}</div>`;
      }
      if (log.stores) {
        html += `<div style="font-size: 11px; color: #666;">操作存储: ${log.stores.join(', ')}</div>`;
      }
      if (log.mode) {
        html += `<div style="font-size: 11px; color: #666;">模式: ${log.mode}</div>`;
      }
    }

    logEl.innerHTML = html;
    logsContent.appendChild(logEl);
  });

  updateLogsResultCount(filtered.length, currentLogs.length);
}

// 显示存储快照
document.getElementById('showSnapshotBtn').addEventListener('click', () => {
  if (!currentData || !currentData.storageSnapshot) {
    alert('没有存储快照数据');
    return;
  }
  
  const snapshot = currentData.storageSnapshot;
  logsPanelTitle.textContent = '📸 存储快照 (保存时刻的完整内存)';
  logsContent.innerHTML = '';
  hideLogsToolbar();
  
  // LocalStorage
  if (snapshot.localStorage && Object.keys(snapshot.localStorage).length > 0) {
    const section = document.createElement('div');
    section.style.cssText = 'margin-bottom: 16px; padding: 12px; background: white; border-radius: 4px; border-left: 3px solid #FF9800;';
    section.innerHTML = `
      <div style="font-weight: 600; color: #FF9800; margin-bottom: 8px;">LocalStorage (${Object.keys(snapshot.localStorage).length} 项)</div>
      <pre style="margin: 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 300px; font-size: 11px;">${escapeHtml(JSON.stringify(snapshot.localStorage, null, 2))}</pre>
    `;
    logsContent.appendChild(section);
  }
  
  // SessionStorage
  if (snapshot.sessionStorage && Object.keys(snapshot.sessionStorage).length > 0) {
    const section = document.createElement('div');
    section.style.cssText = 'margin-bottom: 16px; padding: 12px; background: white; border-radius: 4px; border-left: 3px solid #2196F3;';
    section.innerHTML = `
      <div style="font-weight: 600; color: #2196F3; margin-bottom: 8px;">SessionStorage (${Object.keys(snapshot.sessionStorage).length} 项)</div>
      <pre style="margin: 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 300px; font-size: 11px;">${escapeHtml(JSON.stringify(snapshot.sessionStorage, null, 2))}</pre>
    `;
    logsContent.appendChild(section);
  }
  
  // Cookies
  if (snapshot.cookies && Object.keys(snapshot.cookies).length > 0) {
    const section = document.createElement('div');
    section.style.cssText = 'margin-bottom: 16px; padding: 12px; background: white; border-radius: 4px; border-left: 3px solid #4CAF50;';
    section.innerHTML = `
      <div style="font-weight: 600; color: #4CAF50; margin-bottom: 8px;">Cookies (${Object.keys(snapshot.cookies).length} 项)</div>
      <pre style="margin: 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 300px; font-size: 11px;">${escapeHtml(JSON.stringify(snapshot.cookies, null, 2))}</pre>
    `;
    logsContent.appendChild(section);
  }
  
  // IndexedDB
  if (snapshot.indexedDB && Object.keys(snapshot.indexedDB).length > 0) {
    const section = document.createElement('div');
    section.style.cssText = 'margin-bottom: 16px; padding: 12px; background: white; border-radius: 4px; border-left: 3px solid #9C27B0;';
    
    let html = `<div style="font-weight: 600; color: #9C27B0; margin-bottom: 8px;">IndexedDB (${Object.keys(snapshot.indexedDB).length} 个数据库)</div>`;
    
    for (const [dbName, dbData] of Object.entries(snapshot.indexedDB)) {
      html += `<details style="margin-top: 8px;">
        <summary style="cursor: pointer; font-weight: 600; color: #333; font-size: 12px;">${escapeHtml(dbName)} (版本: ${dbData.version || '-'})</summary>
        <pre style="margin: 8px 0 0 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 300px; font-size: 11px;">${escapeHtml(JSON.stringify(dbData, null, 2))}</pre>
      </details>`;
    }
    
    section.innerHTML = html;
    logsContent.appendChild(section);
  }
  
  // 显示快照时间
  if (snapshot.timestamp) {
    const timeSection = document.createElement('div');
    timeSection.style.cssText = 'margin-top: 16px; padding: 8px; background: #f0f0f0; border-radius: 4px; text-align: center; font-size: 11px; color: #666;';
    timeSection.textContent = `快照时间: ${new Date(snapshot.timestamp).toLocaleString('zh-CN')} | URL: ${snapshot.url}`;
    logsContent.appendChild(timeSection);
  }
  
  logsPanel.style.display = 'block';
});

// 显示系统信息
document.getElementById('showSystemInfoBtn').addEventListener('click', () => {
  if (!currentData || !currentData.systemInfo) {
    alert('没有系统信息数据');
    return;
  }

  const info = currentData.systemInfo;
  logsPanelTitle.textContent = '⚙️ 系统信息';
  logsContent.innerHTML = '';
  hideLogsToolbar();

  const sections = [
    { title: '🔧 APP_CONFIG', data: info.APP_CONFIG, color: '#2196F3' },
    { title: '🌐 APP_GLOBAL_DATA', data: info.APP_GLOBAL_DATA, color: '#4CAF50' }
  ];

  sections.forEach(sec => {
    const el = document.createElement('div');
    el.style.cssText = 'margin-bottom: 16px; padding: 12px; background: white; border-radius: 4px; border-left: 3px solid ' + sec.color + ';';
    if (sec.data != null) {
      el.innerHTML = '<div style="font-weight: 600; color: ' + sec.color + '; margin-bottom: 8px;">' + sec.title + '</div>' +
        '<pre style="margin: 0; padding: 8px; background: #f5f5f5; border-radius: 4px; overflow-x: auto; max-height: 400px; font-size: 11px;">' + escapeHtml(JSON.stringify(sec.data, null, 2)) + '</pre>';
    } else {
      el.innerHTML = '<div style="font-weight: 600; color: ' + sec.color + '; margin-bottom: 8px;">' + sec.title + '</div>' +
        '<div style="font-size: 12px; color: #999;">无数据</div>';
    }
    logsContent.appendChild(el);
  });

  // 显示采集时间
  if (info.timestamp) {
    const timeEl = document.createElement('div');
    timeEl.style.cssText = 'margin-top: 16px; padding: 8px; background: #f0f0f0; border-radius: 4px; text-align: center; font-size: 11px; color: #666;';
    timeEl.textContent = '采集时间: ' + new Date(info.timestamp).toLocaleString('zh-CN');
    logsContent.appendChild(timeEl);
  }

  logsPanel.style.display = 'block';
});

// HTML 转义
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 播放录制
function playRecording(events) {
  // 清除旧播放器
  if (currentPlayer) {
    playerDiv.innerHTML = '';
  }
  
  // 创建新播放器
  try {
    // 检查 rrwebPlayer 是否已加载
    if (typeof rrwebPlayer === 'undefined') {
      alert('rrweb-player 库未加载，请检查网络连接');
      console.error('rrwebPlayer is not defined');
      return;
    }
    
    // 从 consoleLogs 中提取控制台报错作为关键时间点
    const keyPoints = [];
    if (currentData && currentData.consoleLogs) {
      currentData.consoleLogs.forEach(log => {
        if (log.type === 'error' || log.type === 'warn') {
          const argsText = (log.args || []).map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ');
          const tooltip = argsText.length > 100 ? argsText.substring(0, 100) + '...' : argsText;
          keyPoints.push({
            timestamp: log.timestamp,
            type: log.type === 'error' ? 'console-error' : 'console-warn',
            color: log.type === 'error' ? '#F44336' : '#FF9800',
            tooltip: '[' + log.type.toUpperCase() + '] ' + tooltip,
            icon: log.type === 'error'
              ? '<svg viewBox="0 0 16 16" width="12" height="12"><circle cx="8" cy="8" r="7" fill="#F44336"/><text x="8" y="12" text-anchor="middle" fill="white" font-size="11" font-weight="bold">!</text></svg>'
              : '<svg viewBox="0 0 16 16" width="12" height="12"><polygon points="8,1 15,15 1,15" fill="#FF9800"/><text x="8" y="13" text-anchor="middle" fill="white" font-size="9" font-weight="bold">!</text></svg>',
            data: log,
          });
        }
      });
      console.log('关键时间点数量:', keyPoints.length, '(error:', keyPoints.filter(k => k.type === 'console-error').length, ', warn:', keyPoints.filter(k => k.type === 'console-warn').length, ')');
    }

    // 点击关键时间点的回调
    const onKeyPointClick = (marker) => {
      console.log('点击关键时间点:', marker.type, marker.tooltip);
      // 显示控制台日志面板并高亮对应日志
      if (marker.data && marker.data.type) {
        document.getElementById('showConsoleBtn').click();
      }
    };

        // 打印 rrwebPlayer 对象结构以便调试
    console.log('rrwebPlayer type:', typeof rrwebPlayer);
    console.log('rrwebPlayer:', rrwebPlayer);
    
    // 从全局配置获取 onTimeRangeChange，用于时间范围变更时通知外部
    const playerConfig = window.streamaxPlayerConfig || {};
    onTimeRangeChangeCallback = playerConfig.onTimeRangeChange || null;

    // rrweb 时间范围变更时：更新筛选条件、通知外部、刷新日志
    const handleTimeRangeChange = (range) => {
      if (!range || typeof range !== 'object') {
        rrwebTimeRange = null;
      } else {
        const start = range.start ?? range.startTime ?? 0;
        const end = range.end ?? range.endTime ?? Infinity;
        rrwebTimeRange = { start, end };
      }
      if (typeof onTimeRangeChangeCallback === 'function') {
        onTimeRangeChangeCallback(rrwebTimeRange);
      }
      renderCurrentLogs();
    };

    // 根据 rrweb-player 的实际导出方式，它可能直接就是构造函数
    // 或者是一个包含构造函数的对象
    currentPlayer = new rrwebPlayer({
      target: playerDiv,
      props: {
        events: events,
        width: 1200,
        height: 800,
        autoPlay: false,
        showController: true,
        speedOption: [0.5, 1, 2, 4, 8],
        skipInactive: true,
        showWarning: true,
        UNSAFE_replayCanvas: true,
        showTimeRangeSelector: true,
        mouseTail: {
          duration: 500,
          lineCap: 'round',
          lineWidth: 3,
          strokeStyle: 'red'
        },
        unpackFn: (raw) => raw,
        imageSmoothing: true,
        keyPoints: keyPoints,
        onKeyPointClick: onKeyPointClick,
        onTimeRangeChange: handleTimeRangeChange
      },
    });
    
    console.log('播放器创建成功，事件数量:', events.length);
  } catch (error) {
    // 如果直接使用失败，尝试其他方式
    console.error('第一次尝试失败:', error.message);
    
    try {
      // 尝试使用 default 导出
      if (rrwebPlayer.default) {
        console.log('尝试使用 rrwebPlayer.default');
        currentPlayer = new rrwebPlayer.default({
          target: playerDiv,
          props: {
            events: events,
            width: 1200,
            height: 800,
            autoPlay: false,
            showController: true,
            speedOption: [0.5, 1, 2, 4, 8],
            skipInactive: true,
            showWarning: true,
            UNSAFE_replayCanvas: true,
            mouseTail: {
              duration: 500,
              lineCap: 'round',
              lineWidth: 3,
              strokeStyle: 'red'
            },
        unpackFn: (raw) => raw,
        imageSmoothing: true,
        keyPoints: keyPoints,
        onKeyPointClick: onKeyPointClick,
        showTimeRangeSelector: true,
        onTimeRangeChange: handleTimeRangeChange
      }
    });
        console.log('使用 default 导出成功');
      } else {
        throw new Error('没有找到可用的播放器构造函数');
      }
    } catch (error2) {
      alert('播放器创建失败: ' + error.message + '\n' + error2.message);
      console.error('详细错误:', error, error2);
      console.error('rrwebPlayer 对象:', rrwebPlayer);
    }
  }
}

// 格式化时长
function formatDuration(ms) {
  if (!ms) return '-';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}
