/**
 * Streamax Tool - UI 更新辅助函数
 * 用于更新各个标签页的数据显示
 */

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

// 更新日志标签页
function updateLogsTab(logs, searchTerm = '', levelFilter = 'all') {
    const container = document.getElementById('log-container');
    if (!container) return;
    
    // 过滤日志
    let filteredLogs = logs;
    if (levelFilter !== 'all') {
        filteredLogs = logs.filter(log => log.type === levelFilter);
    }
    if (searchTerm) {
        filteredLogs = filteredLogs.filter(log => 
            JSON.stringify(log.args).toLowerCase().includes(searchTerm.toLowerCase())
        );
    }
    
    if (filteredLogs.length === 0) {
        container.innerHTML = `
            <div class="streamax-empty-state">
                <div class="streamax-empty-icon">📋</div>
                <div class="streamax-empty-text">暂无日志</div>
            </div>
        `;
        return;
    }
    
    // 只显示最近 100 条
    const recentLogs = filteredLogs.slice(-100);
    
    container.innerHTML = recentLogs.map(log => {
        const time = new Date(log.timestamp).toLocaleTimeString();
        const levelClass = log.type || 'info';
        const message = Array.isArray(log.args) ? log.args.join(' ') : String(log.args);
        
        return `
            <div class="streamax-log-item">
                <span class="streamax-log-time">${time}</span>
                <span class="streamax-log-level ${levelClass}">${levelClass.toUpperCase()}</span>
                <span class="streamax-log-message">${escapeHtml(message.substring(0, 200))}</span>
            </div>
        `;
    }).join('');
    
    // 滚动到底部
    container.scrollTop = container.scrollHeight;
}

// 更新性能标签页
function updatePerformanceTab(metrics) {
    // 更新 Web Vitals
    if (metrics.lcp) {
        updateVitalCard('vital-lcp', 'LCP', metrics.lcp.value, metrics.lcp.rating);
    }
    if (metrics.fid) {
        updateVitalCard('vital-fid', 'FID', metrics.fid.value, metrics.fid.rating);
    }
    if (metrics.cls) {
        updateVitalCard('vital-cls', 'CLS', metrics.cls.value, metrics.cls.rating);
    }
    
    // 更新 FPS
    if (metrics.fps !== undefined) {
        const fpsEl = document.getElementById('fps-value');
        if (fpsEl) {
            fpsEl.textContent = Math.round(metrics.fps);
        }
    }
    
    // 更新内存
    if (metrics.memory) {
        const usedEl = document.getElementById('memory-used');
        const limitEl = document.getElementById('memory-limit');
        const percentEl = document.getElementById('memory-percent');
        
        if (usedEl) usedEl.textContent = (metrics.memory.usedJSHeapSize / 1024 / 1024).toFixed(1);
        if (limitEl) limitEl.textContent = (metrics.memory.jsHeapSizeLimit / 1024 / 1024).toFixed(1);
        if (percentEl) percentEl.textContent = metrics.memory.usagePercent.toFixed(1);
    }
    
    // 更新长任务列表
    if (metrics.longTasks && metrics.longTasks.length > 0) {
        updateLongTasksList(metrics.longTasks);
    }
}

// 更新 Vital 卡片
function updateVitalCard(cardId, name, value, rating) {
    const card = document.getElementById(cardId);
    if (!card) return;
    
    // 移除旧的评级类
    card.classList.remove('good', 'needs-improvement', 'poor');
    card.classList.add(rating);
    
    // 更新值
    const valueEl = card.querySelector('.streamax-vital-value');
    const ratingEl = card.querySelector('.streamax-vital-rating');
    
    if (valueEl) {
        if (name === 'CLS') {
            valueEl.textContent = value.toFixed(3);
        } else if (name === 'FID') {
            valueEl.textContent = Math.round(value) + 'ms';
        } else {
            valueEl.textContent = (value / 1000).toFixed(2) + 's';
        }
    }
    
    if (ratingEl) {
        const ratingText = {
            'good': 'Good',
            'needs-improvement': 'Needs Improvement',
            'poor': 'Poor'
        };
        ratingEl.textContent = ratingText[rating] || rating;
    }
}

// 更新长任务列表
function updateLongTasksList(longTasks) {
    const container = document.getElementById('long-tasks-list');
    if (!container) return;
    
    if (longTasks.length === 0) {
        container.innerHTML = `
            <div class="streamax-empty-state">
                <div class="streamax-empty-text">暂无长任务</div>
            </div>
        `;
        return;
    }
    
    // 只显示最近 10 个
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

// 更新错误标签页
function updateErrorsTab(errors, typeFilter = 'all') {
    const container = document.getElementById('error-container');
    if (!container) return;
    
    // 过滤错误
    let filteredErrors = errors;
    if (typeFilter !== 'all') {
        filteredErrors = errors.filter(error => error.type === typeFilter);
    }
    
    if (filteredErrors.length === 0) {
        container.innerHTML = `
            <div class="streamax-empty-state">
                <div class="streamax-empty-icon">✅</div>
                <div class="streamax-empty-text">暂无错误</div>
            </div>
        `;
        return;
    }
    
    // 只显示最近 20 个
    const recentErrors = filteredErrors.slice(-20);
    
    container.innerHTML = recentErrors.map(error => {
        const time = getRelativeTime(error.timestamp);
        const message = error.message || error.reason || '未知错误';
        const location = error.filename ? `at ${error.filename}:${error.lineno}:${error.colno}` : '';
        const stack = error.stack || '';
        
        return `
            <div class="streamax-error-item">
                <div class="streamax-error-header">
                    <span class="streamax-error-type">${getErrorTypeName(error.type)}</span>
                    <span class="streamax-error-time">${time}</span>
                </div>
                <div class="streamax-error-message">${escapeHtml(message)}</div>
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

// 更新状态栏
function updateStatusBar(stats) {
    const cpuEl = document.getElementById('streamax-cpu-usage');
    const memoryEl = document.getElementById('streamax-memory-usage');
    const eventEl = document.getElementById('streamax-event-count');
    
    if (cpuEl && stats.cpu !== undefined) {
        cpuEl.textContent = `CPU: ${stats.cpu.toFixed(1)}%`;
    }
    
    if (memoryEl && stats.memory !== undefined) {
        memoryEl.textContent = `${(stats.memory / 1024 / 1024).toFixed(1)} MB`;
    }
    
    if (eventEl && stats.eventCount !== undefined) {
        eventEl.textContent = `${stats.eventCount} 事件`;
    }
}

// 导出日志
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

// 导出所有数据
function exportAllData(data) {
    const exportData = {
        timestamp: Date.now(),
        date: new Date().toISOString(),
        ...data
    };
    
    const jsonData = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `streamax-data-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

// 辅助函数
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getRelativeTime(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    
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

// 导出到全局
window.StreamaxUIUpdates = {
    updateRecordingStats,
    updateLogsTab,
    updatePerformanceTab,
    updateErrorsTab,
    updateStatusBar,
    exportLogs,
    exportAllData
};
