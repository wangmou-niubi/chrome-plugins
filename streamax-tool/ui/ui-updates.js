/**
 * Streamax Tool - UI 更新辅助函数
 * 用于更新各个标签页的数据显示
 * 包含统一搜索引擎
 */

// ==================== 搜索引擎 ====================
const StreamaxSearchEngine = {
    /**
     * 解析搜索输入，支持正则和普通文本
     * @param {string} input - 搜索输入
     * @param {object} options - { caseSensitive, regexMode }
     * @returns {{ test: Function, highlight: Function } | null}
     */
    parse(input, options = {}) {
        if (!input || !input.trim()) return null;

        const { caseSensitive = false, regexMode = false } = options;
        let regex;

        try {
            // 自动检测 /pattern/flags 格式
            const regexMatch = input.match(/^\/(.+)\/([gimsuy]*)$/);
            if (regexMatch || regexMode) {
                const pattern = regexMatch ? regexMatch[1] : input;
                const flags = regexMatch ? regexMatch[2] : (caseSensitive ? 'g' : 'gi');
                regex = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
            } else {
                // 普通文本搜索，转义特殊字符
                const escaped = input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
            }
        } catch (e) {
            // 正则无效时回退到普通文本
            const escaped = input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
        }

        return {
            test(text) {
                if (!text) return false;
                regex.lastIndex = 0;
                return regex.test(String(text));
            },
            highlight(text) {
                if (!text) return '';
                const str = String(text);
                regex.lastIndex = 0;
                return str.replace(regex, '<mark class="streamax-highlight">$&</mark>');
            }
        };
    }
};

// 更新录制统计
function updateRecordingStats(stats) {
    const eventCountEl = document.getElementById('stat-event-count');
    const networkCountEl = document.getElementById('stat-network-count');
    const consoleCountEl = document.getElementById('stat-console-count');
    const errorCountEl = document.getElementById('stat-error-value');
    
    if (eventCountEl) eventCountEl.textContent = stats.eventCount || 0;
    if (networkCountEl) networkCountEl.textContent = stats.networkCount || 0;
    if (consoleCountEl) consoleCountEl.textContent = stats.consoleCount || 0;
    if (errorCountEl) errorCountEl.textContent = stats.errorCount || 0;
}

// ==================== 网络日志标签页 ====================
function updateNetworkTab(logs, searchTerm = '', methodFilter = 'all', statusFilter = 'all', searchOptions = {}) {
    const container = document.getElementById('network-container');
    const statsEl = document.getElementById('network-search-stats');
    if (!container) return;

    const searcher = StreamaxSearchEngine.parse(searchTerm, searchOptions);
    let filtered = logs;

    // 方法过滤
    if (methodFilter !== 'all') {
        filtered = filtered.filter(log => (log.method || '').toUpperCase() === methodFilter);
    }

    // 状态码过滤
    if (statusFilter !== 'all') {
        filtered = filtered.filter(log => {
            const s = log.status || 0;
            if (statusFilter === '0') return s === 0;
            if (statusFilter === '2xx') return s >= 200 && s < 300;
            if (statusFilter === '3xx') return s >= 300 && s < 400;
            if (statusFilter === '4xx') return s >= 400 && s < 500;
            if (statusFilter === '5xx') return s >= 500 && s < 600;
            return true;
        });
    }

    // 搜索过滤
    if (searcher) {
        filtered = filtered.filter(log => {
            const searchable = [log.url, log.method, String(log.status || ''), log.type || ''].join(' ');
            return searcher.test(searchable);
        });
    }

    // 更新统计
    if (statsEl) {
        if (searchTerm || methodFilter !== 'all' || statusFilter !== 'all') {
            statsEl.textContent = `匹配 ${filtered.length} / ${logs.length} 条`;
            statsEl.style.display = 'block';
        } else {
            statsEl.style.display = 'none';
        }
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="streamax-empty-state">
                <div class="streamax-empty-icon">🌐</div>
                <div class="streamax-empty-text">${searchTerm ? '无匹配结果' : '暂无网络请求'}</div>
            </div>
        `;
        return;
    }

    const recent = filtered.slice(-200);
    container.innerHTML = recent.map(log => {
        const time = new Date(log.timestamp).toLocaleTimeString();
        const method = log.method || 'GET';
        const status = log.status || 0;
        const url = log.url || '';
        const duration = log.duration ? `${Math.round(log.duration)}ms` : '-';
        const statusClass = status >= 400 || status === 0 ? 'error' : status >= 300 ? 'warn' : 'success';

        const displayUrl = searcher ? searcher.highlight(escapeHtml(url)) : escapeHtml(url);

        return `
            <div class="streamax-network-item">
                <div class="streamax-network-header">
                    <span class="streamax-network-method ${method.toLowerCase()}">${method}</span>
                    <span class="streamax-network-status ${statusClass}">${status || 'ERR'}</span>
                    <span class="streamax-network-duration">${duration}</span>
                    <span class="streamax-network-time">${time}</span>
                </div>
                <div class="streamax-network-url" title="${escapeHtml(url)}">${displayUrl}</div>
            </div>
        `;
    }).join('');

    container.scrollTop = container.scrollHeight;
}

// ==================== 日志标签页（增强搜索） ====================
function updateLogsTab(logs, searchTerm = '', levelFilter = 'all', searchOptions = {}) {
    const container = document.getElementById('log-container');
    const statsEl = document.getElementById('log-search-stats');
    if (!container) return;

    const searcher = StreamaxSearchEngine.parse(searchTerm, searchOptions);
    let filteredLogs = logs;

    if (levelFilter !== 'all') {
        filteredLogs = filteredLogs.filter(log => log.type === levelFilter);
    }
    if (searcher) {
        filteredLogs = filteredLogs.filter(log => {
            const text = Array.isArray(log.args) ? log.args.join(' ') : String(log.args);
            return searcher.test(text);
        });
    }

    // 更新统计
    if (statsEl) {
        if (searchTerm || levelFilter !== 'all') {
            statsEl.textContent = `匹配 ${filteredLogs.length} / ${logs.length} 条`;
            statsEl.style.display = 'block';
        } else {
            statsEl.style.display = 'none';
        }
    }

    if (filteredLogs.length === 0) {
        container.innerHTML = `
            <div class="streamax-empty-state">
                <div class="streamax-empty-icon">📋</div>
                <div class="streamax-empty-text">${searchTerm ? '无匹配结果' : '暂无日志'}</div>
            </div>
        `;
        return;
    }

    const recentLogs = filteredLogs.slice(-100);
    container.innerHTML = recentLogs.map(log => {
        const time = new Date(log.timestamp).toLocaleTimeString();
        const levelClass = log.type || 'info';
        const message = Array.isArray(log.args) ? log.args.join(' ') : String(log.args);
        const truncated = message.substring(0, 500);
        const displayMsg = searcher ? searcher.highlight(escapeHtml(truncated)) : escapeHtml(truncated);

        return `
            <div class="streamax-log-item">
                <span class="streamax-log-time">${time}</span>
                <span class="streamax-log-level ${levelClass}">${levelClass.toUpperCase()}</span>
                <span class="streamax-log-message">${displayMsg}</span>
            </div>
        `;
    }).join('');

    container.scrollTop = container.scrollHeight;
}

// ==================== 性能标签页 ====================
function updatePerformanceTab(metrics) {
    if (metrics.lcp) updateVitalCard('vital-lcp', 'LCP', metrics.lcp.value, metrics.lcp.rating);
    if (metrics.fid) updateVitalCard('vital-fid', 'FID', metrics.fid.value, metrics.fid.rating);
    if (metrics.cls) updateVitalCard('vital-cls', 'CLS', metrics.cls.value, metrics.cls.rating);

    if (metrics.fps !== undefined) {
        const fpsEl = document.getElementById('fps-value');
        if (fpsEl) fpsEl.textContent = Math.round(metrics.fps);
    }

    if (metrics.memory) {
        const usedEl = document.getElementById('memory-used');
        const limitEl = document.getElementById('memory-limit');
        const percentEl = document.getElementById('memory-percent');
        if (usedEl) usedEl.textContent = (metrics.memory.usedJSHeapSize / 1024 / 1024).toFixed(1);
        if (limitEl) limitEl.textContent = (metrics.memory.jsHeapSizeLimit / 1024 / 1024).toFixed(1);
        if (percentEl) percentEl.textContent = metrics.memory.usagePercent.toFixed(1);
    }

    if (metrics.longTasks && metrics.longTasks.length > 0) {
        updateLongTasksList(metrics.longTasks);
    }
}

function updateVitalCard(cardId, name, value, rating) {
    const card = document.getElementById(cardId);
    if (!card) return;
    card.classList.remove('good', 'needs-improvement', 'poor');
    card.classList.add(rating);

    const valueEl = card.querySelector('.streamax-vital-value');
    const ratingEl = card.querySelector('.streamax-vital-rating');

    if (valueEl) {
        if (name === 'CLS') valueEl.textContent = value.toFixed(3);
        else if (name === 'FID') valueEl.textContent = Math.round(value) + 'ms';
        else valueEl.textContent = (value / 1000).toFixed(2) + 's';
    }

    if (ratingEl) {
        const ratingText = { 'good': 'Good', 'needs-improvement': 'Needs Improvement', 'poor': 'Poor' };
        ratingEl.textContent = ratingText[rating] || rating;
    }
}

function updateLongTasksList(longTasks) {
    const container = document.getElementById('long-tasks-list');
    if (!container) return;
    if (longTasks.length === 0) {
        container.innerHTML = '<div class="streamax-empty-state"><div class="streamax-empty-text">暂无长任务</div></div>';
        return;
    }
    const recentTasks = longTasks.slice(-10);
    container.innerHTML = recentTasks.map(task => {
        const time = new Date(task.timestamp).toLocaleTimeString();
        return `
            <div style="padding: 8px; border-bottom: 1px solid #f0f0f0; font-size: 11px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                    <span style="font-weight: 600;">${task.name || 'Unknown'}</span>
                    <span style="color: #f44336; font-weight: 600;">${Math.round(task.duration)}ms</span>
                </div>
                <div style="color: #999;">${time}</div>
            </div>
        `;
    }).join('');
}

// ==================== 错误标签页（增强搜索） ====================
function updateErrorsTab(errors, typeFilter = 'all', searchTerm = '', searchOptions = {}) {
    const container = document.getElementById('error-container');
    const statsEl = document.getElementById('error-search-stats');
    if (!container) return;

    const searcher = StreamaxSearchEngine.parse(searchTerm, searchOptions);
    let filtered = errors;

    if (typeFilter !== 'all') {
        filtered = filtered.filter(error => error.type === typeFilter);
    }
    if (searcher) {
        filtered = filtered.filter(error => {
            const text = [error.message, error.reason, error.filename, error.stack].filter(Boolean).join(' ');
            return searcher.test(text);
        });
    }

    if (statsEl) {
        if (searchTerm || typeFilter !== 'all') {
            statsEl.textContent = `匹配 ${filtered.length} / ${errors.length} 条`;
            statsEl.style.display = 'block';
        } else {
            statsEl.style.display = 'none';
        }
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="streamax-empty-state">
                <div class="streamax-empty-icon">✅</div>
                <div class="streamax-empty-text">${searchTerm ? '无匹配结果' : '暂无错误'}</div>
            </div>
        `;
        return;
    }

    const recent = filtered.slice(-20);
    container.innerHTML = recent.map(error => {
        const time = getRelativeTime(error.timestamp);
        const message = error.message || error.reason || '未知错误';
        const location = error.filename ? `at ${error.filename}:${error.lineno}:${error.colno}` : '';
        const stack = error.stack || '';
        const displayMsg = searcher ? searcher.highlight(escapeHtml(message)) : escapeHtml(message);

        return `
            <div class="streamax-error-item">
                <div class="streamax-error-header">
                    <span class="streamax-error-type">${getErrorTypeName(error.type)}</span>
                    <span class="streamax-error-time">${time}</span>
                </div>
                <div class="streamax-error-message">${displayMsg}</div>
                ${location ? `<div class="streamax-error-location">${escapeHtml(location)}</div>` : ''}
                ${stack ? `
                    <details class="streamax-error-stack">
                        <summary>查看堆栈</summary>
                        <pre>${escapeHtml(stack)}</pre>
                    </details>
                ` : ''}
            </div>
        `;
    }).join('');
}

// ==================== 状态栏 ====================
function updateStatusBar(stats) {
    const cpuEl = document.getElementById('streamax-cpu-usage');
    const memoryEl = document.getElementById('streamax-memory-usage');
    const eventEl = document.getElementById('streamax-event-count');
    if (cpuEl && stats.cpu !== undefined) cpuEl.textContent = `CPU: ${stats.cpu.toFixed(1)}%`;
    if (memoryEl && stats.memory !== undefined) memoryEl.textContent = `${(stats.memory / 1024 / 1024).toFixed(1)} MB`;
    if (eventEl && stats.eventCount !== undefined) eventEl.textContent = `${stats.eventCount} 事件`;
}

// ==================== 导出函数 ====================
function exportLogs(logs) {
    const data = JSON.stringify(logs, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `streamax-logs-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function exportAllData(data) {
    const exportData = { timestamp: Date.now(), date: new Date().toISOString(), ...data };
    const jsonData = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `streamax-data-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

// ==================== 辅助函数 ====================
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getRelativeTime(timestamp) {
    const diff = Date.now() - timestamp;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    return `${Math.floor(diff / 86400000)}天前`;
}

function getErrorTypeName(type) {
    const names = {
        'runtime-error': '运行时错误',
        'unhandled-rejection': 'Promise Rejection',
        'resource-error': '资源加载失败'
    };
    return names[type] || type;
}

// ==================== 导出到全局 ====================
window.StreamaxSearchEngine = StreamaxSearchEngine;
window.StreamaxUIUpdates = {
    updateRecordingStats,
    updateNetworkTab,
    updateLogsTab,
    updatePerformanceTab,
    updateErrorsTab,
    updateStatusBar,
    exportLogs,
    exportAllData
};
