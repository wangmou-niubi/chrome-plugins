/**
 * Streamax Tool - 内联搜索引擎和面板更新函数
 * 直接在 content script 中运行（不依赖页面注入）
 */

// ==================== 搜索引擎 ====================
function streamaxSearchParse(input, options) {
    if (!input || !input.trim()) return null;
    const caseSensitive = options && options.caseSensitive;
    const regexMode = options && options.regexMode;
    let regex;
    try {
        const regexMatch = input.match(/^\/(.+)\/([gimsuy]*)$/);
        if (regexMatch || regexMode) {
            const pattern = regexMatch ? regexMatch[1] : input;
            const flags = regexMatch ? regexMatch[2] : (caseSensitive ? 'g' : 'gi');
            regex = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
        } else {
            const escaped = input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
        }
    } catch (e) {
        const escaped = input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
    }
    return {
        test: function(text) { if (!text) return false; regex.lastIndex = 0; return regex.test(String(text)); },
        highlight: function(text) { if (!text) return ''; regex.lastIndex = 0; return String(text).replace(regex, '<mark class="streamax-highlight">$&</mark>'); }
    };
}

function streamaxEscapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== 面板 HTML 生成 ====================
function getInlinePanelHTML(initialConfig) {
    return '<div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 16px;">' +
        '<div style="font-weight: bold; font-size: 16px; margin-bottom: 2px;">🛠️ Streamax 工具箱</div>' +
        '<div style="font-size: 11px; opacity: 0.9;">开发工具集</div></div>' +
        '<div class="streamax-tabs">' +
            '<button class="streamax-tab active" data-tab="recording">🎬 录制</button>' +
            '<button class="streamax-tab" data-tab="network">🌐 网络</button>' +
            '<button class="streamax-tab" data-tab="logs">📋 日志</button>' +
            '<button class="streamax-tab" data-tab="errors">🐛 错误</button>' +
            '<button class="streamax-tab" data-tab="config">⚙️ 配置</button>' +
        '</div>' +
        // 录制标签页
        '<div class="streamax-tab-content active" data-tab-content="recording" style="max-height:420px;overflow-y:auto;padding:12px;">' +
            '<div style="background:#f8f9fa;border-radius:12px;padding:14px;margin-bottom:12px;">' +
                '<div style="font-weight:600;font-size:14px;color:#333;margin-bottom:10px;">🎬 页面录制</div>' +
                '<div style="font-size:12px;color:#666;margin-bottom:8px;">' +
                    '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>录制状态:</span><span id="streamax-record-status" style="font-weight:600;">⚪ 未录制</span></div>' +
                    '<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>缓冲区:</span><span id="streamax-buffer-size" style="font-weight:600;">0 事件</span></div>' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><span>滚动时长:</span>' +
                        '<select id="streamax-rolling-duration" class="streamax-select"><option value="30">30 秒</option><option value="45">45 秒</option><option value="60">60 秒</option><option value="90">90 秒</option><option value="120">120 秒</option></select></div>' +
                '</div>' +
                '<div style="display:flex;gap:8px;margin-bottom:8px;">' +
                    '<button id="streamax-save-last-30" style="flex:1;padding:8px;background:#4CAF50;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">💾 保存滚动录制</button>' +
                    '<button id="streamax-toggle-full-recording" style="flex:1;padding:8px;background:#f44336;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">▶️ 完整录制</button>' +
                '</div>' +
                '<button id="streamax-open-player" style="width:100%;padding:8px;background:#2196F3;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">📺 打开回放器</button>' +
            '</div>' +
            '<div style="background:#f8f9fa;border-radius:12px;padding:14px;">' +
                '<div style="font-weight:600;font-size:14px;color:#333;margin-bottom:10px;">📊 录制统计</div>' +
                '<div class="streamax-stats-grid">' +
                    '<div class="streamax-stat-item"><span class="streamax-stat-label">事件数</span><span class="streamax-stat-value" id="stat-event-count">0</span></div>' +
                    '<div class="streamax-stat-item"><span class="streamax-stat-label">网络请求</span><span class="streamax-stat-value" id="stat-network-count">0</span></div>' +
                    '<div class="streamax-stat-item"><span class="streamax-stat-label">控制台日志</span><span class="streamax-stat-value" id="stat-console-count">0</span></div>' +
                    '<div class="streamax-stat-item"><span class="streamax-stat-label error">错误数</span><span class="streamax-stat-value error" id="stat-error-value">0</span></div>' +
                '</div>' +
            '</div>' +
        '</div>' +
        // 网络标签页
        '<div class="streamax-tab-content" data-tab-content="network" style="max-height:420px;overflow-y:auto;padding:12px;">' +
            '<div class="streamax-search-bar">' +
                '<div class="streamax-search-row">' +
                    '<div class="streamax-search-input-wrap"><input type="search" class="streamax-search" id="network-search" placeholder="搜索 URL / 状态码...  支持正则 /pattern/"><button class="streamax-search-options-btn" id="network-search-options-toggle" title="搜索选项">⚙</button></div>' +
                    '<select id="network-method-filter" class="streamax-select"><option value="all">方法</option><option value="GET">GET</option><option value="POST">POST</option><option value="PUT">PUT</option><option value="DELETE">DELETE</option><option value="PATCH">PATCH</option></select>' +
                    '<select id="network-status-filter" class="streamax-select"><option value="all">状态</option><option value="2xx">2xx</option><option value="3xx">3xx</option><option value="4xx">4xx</option><option value="5xx">5xx</option><option value="0">失败</option></select>' +
                '</div>' +
                '<div class="streamax-search-options" id="network-search-options" style="display:none;"><label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="network-search-case"> 区分大小写</label><label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="network-search-regex"> 正则模式</label></div>' +
                '<div class="streamax-search-stats" id="network-search-stats"></div>' +
            '</div>' +
            '<div style="display:flex;gap:6px;margin-bottom:8px;"><button id="clear-network" style="padding:4px 10px;background:#9E9E9E;color:white;border:none;border-radius:6px;cursor:pointer;font-size:11px;">清空</button><button id="export-network" style="padding:4px 10px;background:#2196F3;color:white;border:none;border-radius:6px;cursor:pointer;font-size:11px;">导出</button></div>' +
            '<div class="streamax-network-list" id="network-container"><div class="streamax-empty-state"><div class="streamax-empty-icon">🌐</div><div class="streamax-empty-text">暂无网络请求</div></div></div>' +
        '</div>' +
        // 日志标签页
        '<div class="streamax-tab-content" data-tab-content="logs" style="max-height:420px;overflow-y:auto;padding:12px;">' +
            '<div class="streamax-search-bar">' +
                '<div class="streamax-search-row">' +
                    '<div class="streamax-search-input-wrap"><input type="search" class="streamax-search" id="log-search" placeholder="搜索日志...  支持正则 /pattern/"><button class="streamax-search-options-btn" id="log-search-options-toggle" title="搜索选项">⚙</button></div>' +
                    '<select id="log-level-filter" class="streamax-select"><option value="all">所有级别</option><option value="error">错误</option><option value="warn">警告</option><option value="info">信息</option><option value="debug">调试</option></select>' +
                '</div>' +
                '<div class="streamax-search-options" id="log-search-options" style="display:none;"><label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="log-search-case"> 区分大小写</label><label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="log-search-regex"> 正则模式</label></div>' +
                '<div class="streamax-search-stats" id="log-search-stats"></div>' +
            '</div>' +
            '<div style="display:flex;gap:6px;margin-bottom:8px;"><button id="clear-logs" style="padding:4px 10px;background:#9E9E9E;color:white;border:none;border-radius:6px;cursor:pointer;font-size:11px;">清空</button><button id="export-logs" style="padding:4px 10px;background:#2196F3;color:white;border:none;border-radius:6px;cursor:pointer;font-size:11px;">导出</button></div>' +
            '<div class="streamax-log-list" id="log-container"><div class="streamax-empty-state"><div class="streamax-empty-icon">📋</div><div class="streamax-empty-text">暂无日志</div></div></div>' +
        '</div>' +
        // 错误标签页
        '<div class="streamax-tab-content" data-tab-content="errors" style="max-height:420px;overflow-y:auto;padding:12px;">' +
            '<div class="streamax-search-bar">' +
                '<div class="streamax-search-row">' +
                    '<div class="streamax-search-input-wrap"><input type="search" class="streamax-search" id="error-search" placeholder="搜索错误信息...  支持正则 /pattern/"><button class="streamax-search-options-btn" id="error-search-options-toggle" title="搜索选项">⚙</button></div>' +
                    '<select id="error-type-filter" class="streamax-select"><option value="all">所有类型</option><option value="runtime-error">运行时错误</option><option value="unhandled-rejection">Promise Rejection</option><option value="resource-error">资源加载失败</option></select>' +
                '</div>' +
                '<div class="streamax-search-options" id="error-search-options" style="display:none;"><label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="error-search-case"> 区分大小写</label><label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="error-search-regex"> 正则模式</label></div>' +
                '<div class="streamax-search-stats" id="error-search-stats"></div>' +
            '</div>' +
            '<div style="display:flex;gap:6px;margin-bottom:8px;"><button id="clear-errors" style="padding:4px 10px;background:#9E9E9E;color:white;border:none;border-radius:6px;cursor:pointer;font-size:11px;">清空</button></div>' +
            '<div class="streamax-error-list" id="error-container"><div class="streamax-empty-state"><div class="streamax-empty-icon">✅</div><div class="streamax-empty-text">暂无错误</div></div></div>' +
        '</div>' +
        // 配置标签页
        '<div class="streamax-tab-content" data-tab-content="config" style="max-height:420px;overflow-y:auto;padding:12px;">' +
            '<div style="background:#f8f9fa;border-radius:12px;padding:14px;margin-bottom:12px;">' +
                '<div style="font-weight:600;font-size:14px;color:#333;margin-bottom:10px;">🔄 API Mock</div>' +
                '<label style="display:flex;align-items:center;font-size:12px;color:#666;margin-bottom:8px;"><input type="checkbox" id="streamax-api-mock-enabled" ' + (initialConfig.ENABLED ? 'checked' : '') + ' style="margin-right:6px;"> 启用 API 拦截</label>' +
                '<input type="text" id="streamax-target-url" value="' + initialConfig.TARGET_URL + '" placeholder="目标 URL" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;font-size:12px;margin-bottom:6px;box-sizing:border-box;font-family:monospace;">' +
                '<input type="text" id="streamax-mock-url" value="' + initialConfig.MOCK_URL + '" placeholder="Mock URL" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;font-size:12px;margin-bottom:8px;box-sizing:border-box;font-family:monospace;">' +
                '<button id="streamax-save-mock-config" style="width:100%;padding:8px;background:#2196F3;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">保存配置</button>' +
            '</div>' +
            '<div style="background:#f8f9fa;border-radius:12px;padding:14px;margin-bottom:12px;">' +
                '<div style="font-weight:600;font-size:14px;color:#333;margin-bottom:10px;">🔐 权限控制</div>' +
                '<div style="display:flex;gap:8px;"><button id="streamax-auth-enable" style="flex:1;padding:8px;background:#f44336;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">🔒 启用权限</button><button id="streamax-auth-disable" style="flex:1;padding:8px;background:#4CAF50;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">🔓 禁用权限</button></div>' +
            '</div>' +
            '<div style="background:#f8f9fa;border-radius:12px;padding:14px;margin-bottom:12px;">' +
                '<div style="font-weight:600;font-size:14px;color:#333;margin-bottom:10px;">🎨 样式风格</div>' +
                '<div style="display:flex;gap:8px;"><button id="streamax-style-domestic" style="flex:1;padding:8px;background:#4CAF50;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">国内风格</button><button id="streamax-style-abroad" style="flex:1;padding:8px;background:#2196F3;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">国外风格</button></div>' +
            '</div>' +
            '<div style="background:#f8f9fa;border-radius:12px;padding:14px;margin-bottom:12px;">' +
                '<div style="font-weight:600;font-size:14px;color:#333;margin-bottom:10px;">🌙 主题风格</div>' +
                '<div style="display:flex;gap:8px;"><button id="streamax-theme-dark" style="flex:1;padding:8px;background:#424242;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">暗黑</button><button id="streamax-theme-light" style="flex:1;padding:8px;background:#FFF;color:#333;border:1px solid #ddd;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">明亮</button><button id="streamax-theme-mix" style="flex:1;padding:8px;background:linear-gradient(135deg,#424242 0%,#FFF 100%);color:#333;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">混合</button></div>' +
            '</div>' +
            '<div style="background:#f8f9fa;border-radius:12px;padding:14px;">' +
                '<div style="font-weight:600;font-size:14px;color:#333;margin-bottom:10px;">💾 数据管理</div>' +
                '<div style="display:flex;gap:8px;"><button id="export-all" style="flex:1;padding:8px;background:#2196F3;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">导出所有数据</button><button id="clear-all" style="flex:1;padding:8px;background:#f44336;color:white;border:none;border-radius:8px;cursor:pointer;font-size:12px;font-weight:500;">清空所有数据</button></div>' +
            '</div>' +
        '</div>' +
        // 状态栏
        '<div class="streamax-status-bar"><div class="streamax-status-item"><span>📊</span><span id="streamax-cpu-usage">CPU: 0%</span></div><div class="streamax-status-item"><span>💾</span><span id="streamax-memory-usage">0 MB</span></div><div class="streamax-status-item"><span>🔄</span><span id="streamax-event-count">0 事件</span></div></div>' +
        '<div id="streamax-status-message" style="padding:10px;border-radius:8px;font-size:12px;display:none;margin:8px 12px;"></div>';
}

// ==================== 搜索事件绑定 ====================
function bindInlineSearchEvents(prefix, updateFn) {
    var searchEl = document.getElementById(prefix + '-search');
    if (searchEl) searchEl.oninput = updateFn;

    var filterEl = document.getElementById(prefix + '-level-filter') || document.getElementById(prefix + '-type-filter') || document.getElementById(prefix + '-method-filter');
    if (filterEl) filterEl.onchange = updateFn;

    var statusFilterEl = document.getElementById(prefix + '-status-filter');
    if (statusFilterEl) statusFilterEl.onchange = updateFn;

    var toggleBtn = document.getElementById(prefix + '-search-options-toggle');
    if (toggleBtn) {
        toggleBtn.onclick = function() {
            var opts = document.getElementById(prefix + '-search-options');
            if (opts) opts.style.display = opts.style.display === 'none' ? 'flex' : 'none';
        };
    }

    var caseEl = document.getElementById(prefix + '-search-case');
    var regexEl = document.getElementById(prefix + '-search-regex');
    if (caseEl) caseEl.onchange = updateFn;
    if (regexEl) regexEl.onchange = updateFn;
}

// ==================== 内联更新函数 ====================
function inlineGetSearchOptions(prefix) {
    var caseEl = document.getElementById(prefix + '-search-case');
    var regexEl = document.getElementById(prefix + '-search-regex');
    return {
        caseSensitive: caseEl ? caseEl.checked : false,
        regexMode: regexEl ? regexEl.checked : false
    };
}

function inlineUpdateNetworkTab() {
    var container = document.getElementById('network-container');
    var statsEl = document.getElementById('network-search-stats');
    if (!container) return;

    var searchEl = document.getElementById('network-search');
    var methodEl = document.getElementById('network-method-filter');
    var statusEl = document.getElementById('network-status-filter');
    var searchTerm = searchEl ? searchEl.value : '';
    var methodFilter = methodEl ? methodEl.value : 'all';
    var statusFilter = statusEl ? statusEl.value : 'all';
    var opts = inlineGetSearchOptions('network');
    var searcher = streamaxSearchParse(searchTerm, opts);
    var filtered = networkLogs;

    if (methodFilter !== 'all') filtered = filtered.filter(function(l) { return (l.method || '').toUpperCase() === methodFilter; });
    if (statusFilter !== 'all') {
        filtered = filtered.filter(function(l) {
            var s = l.status || 0;
            if (statusFilter === '0') return s === 0;
            if (statusFilter === '2xx') return s >= 200 && s < 300;
            if (statusFilter === '3xx') return s >= 300 && s < 400;
            if (statusFilter === '4xx') return s >= 400 && s < 500;
            if (statusFilter === '5xx') return s >= 500 && s < 600;
            return true;
        });
    }
    if (searcher) filtered = filtered.filter(function(l) { return searcher.test([l.url, l.method, String(l.status || '')].join(' ')); });

    if (statsEl) {
        if (searchTerm || methodFilter !== 'all' || statusFilter !== 'all') { statsEl.textContent = '匹配 ' + filtered.length + ' / ' + networkLogs.length + ' 条'; statsEl.style.display = 'block'; }
        else { statsEl.style.display = 'none'; }
    }

    if (filtered.length === 0) {
        container.innerHTML = '<div class="streamax-empty-state"><div class="streamax-empty-icon">🌐</div><div class="streamax-empty-text">' + (searchTerm ? '无匹配结果' : '暂无网络请求') + '</div></div>';
        return;
    }

    var recent = filtered.slice(-200);
    container.innerHTML = recent.map(function(log) {
        var time = new Date(log.timestamp).toLocaleTimeString();
        var method = log.method || 'GET';
        var status = log.status || 0;
        var url = log.url || '';
        var duration = log.duration ? Math.round(log.duration) + 'ms' : '-';
        var statusClass = status >= 400 || status === 0 ? 'error' : status >= 300 ? 'warn' : 'success';
        var displayUrl = searcher ? searcher.highlight(streamaxEscapeHtml(url)) : streamaxEscapeHtml(url);
        return '<div class="streamax-network-item"><div class="streamax-network-header">' +
            '<span class="streamax-network-method ' + method.toLowerCase() + '">' + method + '</span>' +
            '<span class="streamax-network-status ' + statusClass + '">' + (status || 'ERR') + '</span>' +
            '<span class="streamax-network-duration">' + duration + '</span>' +
            '<span class="streamax-network-time">' + time + '</span></div>' +
            '<div class="streamax-network-url" title="' + streamaxEscapeHtml(url) + '">' + displayUrl + '</div></div>';
    }).join('');
    container.scrollTop = container.scrollHeight;
}

function inlineUpdateLogsTab() {
    var container = document.getElementById('log-container');
    var statsEl = document.getElementById('log-search-stats');
    if (!container) return;

    var searchEl = document.getElementById('log-search');
    var filterEl = document.getElementById('log-level-filter');
    var searchTerm = searchEl ? searchEl.value : '';
    var levelFilter = filterEl ? filterEl.value : 'all';
    var opts = inlineGetSearchOptions('log');
    var searcher = streamaxSearchParse(searchTerm, opts);
    var filtered = consoleLogs;

    if (levelFilter !== 'all') filtered = filtered.filter(function(l) { return l.type === levelFilter; });
    if (searcher) filtered = filtered.filter(function(l) {
        var text = Array.isArray(l.args) ? l.args.join(' ') : String(l.args);
        return searcher.test(text);
    });

    if (statsEl) {
        if (searchTerm || levelFilter !== 'all') { statsEl.textContent = '匹配 ' + filtered.length + ' / ' + consoleLogs.length + ' 条'; statsEl.style.display = 'block'; }
        else { statsEl.style.display = 'none'; }
    }

    if (filtered.length === 0) {
        container.innerHTML = '<div class="streamax-empty-state"><div class="streamax-empty-icon">📋</div><div class="streamax-empty-text">' + (searchTerm ? '无匹配结果' : '暂无日志') + '</div></div>';
        return;
    }

    var recent = filtered.slice(-100);
    container.innerHTML = recent.map(function(log) {
        var time = new Date(log.timestamp).toLocaleTimeString();
        var levelClass = log.type || 'info';
        var message = Array.isArray(log.args) ? log.args.join(' ') : String(log.args);
        var truncated = message.substring(0, 500);
        var displayMsg = searcher ? searcher.highlight(streamaxEscapeHtml(truncated)) : streamaxEscapeHtml(truncated);
        return '<div class="streamax-log-item"><span class="streamax-log-time">' + time + '</span>' +
            '<span class="streamax-log-level ' + levelClass + '">' + levelClass.toUpperCase() + '</span>' +
            '<span class="streamax-log-message">' + displayMsg + '</span></div>';
    }).join('');
    container.scrollTop = container.scrollHeight;
}

function inlineUpdateErrorsTab() {
    var container = document.getElementById('error-container');
    var statsEl = document.getElementById('error-search-stats');
    if (!container) return;

    var filterEl = document.getElementById('error-type-filter');
    var searchEl = document.getElementById('error-search');
    var typeFilter = filterEl ? filterEl.value : 'all';
    var searchTerm = searchEl ? searchEl.value : '';
    var opts = inlineGetSearchOptions('error');
    var searcher = streamaxSearchParse(searchTerm, opts);
    var filtered = trackedErrors;

    if (typeFilter !== 'all') filtered = filtered.filter(function(e) { return e.type === typeFilter; });
    if (searcher) filtered = filtered.filter(function(e) {
        return searcher.test([e.message, e.reason, e.filename, e.stack].filter(Boolean).join(' '));
    });

    if (statsEl) {
        if (searchTerm || typeFilter !== 'all') { statsEl.textContent = '匹配 ' + filtered.length + ' / ' + trackedErrors.length + ' 条'; statsEl.style.display = 'block'; }
        else { statsEl.style.display = 'none'; }
    }

    if (filtered.length === 0) {
        container.innerHTML = '<div class="streamax-empty-state"><div class="streamax-empty-icon">✅</div><div class="streamax-empty-text">' + (searchTerm ? '无匹配结果' : '暂无错误') + '</div></div>';
        return;
    }

    var recent = filtered.slice(-20);
    var errorTypeNames = { 'runtime-error': '运行时错误', 'unhandled-rejection': 'Promise Rejection', 'resource-error': '资源加载失败' };
    container.innerHTML = recent.map(function(error) {
        var now = Date.now();
        var diff = now - error.timestamp;
        var time = diff < 60000 ? '刚刚' : diff < 3600000 ? Math.floor(diff / 60000) + '分钟前' : diff < 86400000 ? Math.floor(diff / 3600000) + '小时前' : Math.floor(diff / 86400000) + '天前';
        var message = error.message || error.reason || '未知错误';
        var location = error.filename ? 'at ' + error.filename + ':' + error.lineno + ':' + error.colno : '';
        var stack = error.stack || '';
        var displayMsg = searcher ? searcher.highlight(streamaxEscapeHtml(message)) : streamaxEscapeHtml(message);
        return '<div class="streamax-error-item"><div class="streamax-error-header"><span class="streamax-error-type">' + (errorTypeNames[error.type] || error.type) + '</span><span class="streamax-error-time">' + time + '</span></div>' +
            '<div class="streamax-error-message">' + displayMsg + '</div>' +
            (location ? '<div class="streamax-error-location">' + streamaxEscapeHtml(location) + '</div>' : '') +
            (stack ? '<details class="streamax-error-stack"><summary>查看堆栈</summary><pre>' + streamaxEscapeHtml(stack) + '</pre></details>' : '') +
            '</div>';
    }).join('');
}

function inlineUpdateRecordingStats() {
    var el1 = document.getElementById('stat-event-count');
    var el2 = document.getElementById('stat-network-count');
    var el3 = document.getElementById('stat-console-count');
    var el4 = document.getElementById('stat-error-value');
    if (el1) el1.textContent = eventBuffer.length;
    if (el2) el2.textContent = networkLogs.length;
    if (el3) el3.textContent = consoleLogs.length;
    if (el4) el4.textContent = trackedErrors.length;
}

function inlineUpdateStatusBar() {
    var memoryEl = document.getElementById('streamax-memory-usage');
    var eventEl = document.getElementById('streamax-event-count');
    if (memoryEl && performance.memory) memoryEl.textContent = (performance.memory.usedJSHeapSize / 1024 / 1024).toFixed(1) + ' MB';
    if (eventEl) eventEl.textContent = (eventBuffer.length + networkLogs.length + consoleLogs.length) + ' 事件';
}
