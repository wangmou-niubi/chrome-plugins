/**
 * Content Script - 整合录制功能和页面函数调用 + 悬浮面板
 */

console.log('[Streamax Tool] Content script 已加载');

// ==================== 扩展上下文检查 ====================
let extensionContextValid = true;
let contextInvalidatedHandled = false; // 防止重复处理

// 检查扩展上下文是否有效
function checkExtensionContext() {
    try {
        // 尝试访问 chrome.runtime.id，如果失败说明上下文已失效
        if (!chrome.runtime?.id) {
            extensionContextValid = false;
            return false;
        }
        extensionContextValid = true;
        return true;
    } catch (e) {
        extensionContextValid = false;
        return false;
    }
}

// 安全的发送消息（带错误处理）
function safeSendMessage(message, callback) {
    if (!checkExtensionContext()) {
        // 只在第一次检测到上下文失效时输出日志和停止录制
        if (!contextInvalidatedHandled) {
            console.warn('[Streamax Tool] 扩展上下文已失效，请刷新页面');
            contextInvalidatedHandled = true;
            
            // 如果是录制相关的消息且上下文失效，停止录制
            if (isRecording) {
                console.warn('[Streamax Tool] 检测到上下文失效，自动停止录制');
                stopRecordingLocally();
            }
        }
        
        if (callback) callback({ success: false, error: 'Extension context invalidated' });
        return;
    }
    
    try {
        chrome.runtime.sendMessage(message, (response) => {
            if (chrome.runtime.lastError) {
                if (!contextInvalidatedHandled) {
                    console.warn('[Streamax Tool] 消息发送失败:', chrome.runtime.lastError.message);
                    extensionContextValid = false;
                    contextInvalidatedHandled = true;
                    
                    // 如果是录制相关的消息失败，停止录制
                    if (isRecording) {
                        stopRecordingLocally();
                    }
                }
                
                if (callback) callback({ success: false, error: chrome.runtime.lastError.message });
            } else {
                if (callback) callback(response);
            }
        });
    } catch (e) {
        if (!contextInvalidatedHandled) {
            console.warn('[Streamax Tool] 发送消息异常:', e.message);
            extensionContextValid = false;
            contextInvalidatedHandled = true;
            
            // 如果是录制相关的消息异常，停止录制
            if (isRecording) {
                stopRecordingLocally();
            }
        }
        
        if (callback) callback({ success: false, error: e.message });
    }
}

// 安全的存储操作
function safeStorageGet(keys, callback) {
    if (!checkExtensionContext()) {
        console.warn('[Streamax Tool] 扩展上下文已失效，使用默认配置');
        // 确保异步调用回调
        setTimeout(() => {
            callback(typeof keys === 'object' ? keys : {});
        }, 0);
        return;
    }
    
    try {
        chrome.storage.sync.get(keys, (result) => {
            if (chrome.runtime.lastError) {
                console.warn('[Streamax Tool] 读取存储失败:', chrome.runtime.lastError.message);
                callback(typeof keys === 'object' ? keys : {});
            } else {
                callback(result);
            }
        });
    } catch (e) {
        console.warn('[Streamax Tool] 读取存储异常:', e.message);
        callback(typeof keys === 'object' ? keys : {});
    }
}

function safeStorageSet(items, callback) {
    if (!checkExtensionContext()) {
        console.warn('[Streamax Tool] 扩展上下文已失效，无法保存配置');
        if (callback) callback();
        return;
    }
    
    try {
        chrome.storage.sync.set(items, callback);
    } catch (e) {
        console.warn('[Streamax Tool] 保存存储失败:', e.message);
        if (callback) callback();
    }
}

// ==================== RRWeb 录制功能 ====================
let stopRecordFn = null;
let isRecording = false;
let fullRecordingMode = false;
let rollingDuration = 30; // 默认 30 秒，可配置

// 网络日志和控制台日志缓冲区（全量保存，不受时间限制）
let networkLogs = [];
let consoleLogs = [];
let storageLogs = []; // 新增：存储变化日志
let logStartTime = null; // 日志开始时间

// 事件批量发送优化
let eventBuffer = [];
let eventBufferTimer = null;
const EVENT_BATCH_SIZE = 50; // 每 50 个事件批量发送一次
const EVENT_BATCH_INTERVAL = 1000; // 或每 1 秒发送一次

function flushEventBuffer() {
    if (eventBuffer.length === 0) return;
    
    safeSendMessage({
        type: 'ADD_EVENTS_BATCH',
        events: eventBuffer,
        mode: fullRecordingMode ? 'full' : 'rolling'
    });
    
    eventBuffer = [];
}

function addEventToBuffer(event) {
    eventBuffer.push(event);
    
    // 达到批量大小时立即发送
    if (eventBuffer.length >= EVENT_BATCH_SIZE) {
        if (eventBufferTimer) {
            clearTimeout(eventBufferTimer);
            eventBufferTimer = null;
        }
        flushEventBuffer();
    } else {
        // 否则延迟发送
        if (!eventBufferTimer) {
            eventBufferTimer = setTimeout(() => {
                eventBufferTimer = null;
                flushEventBuffer();
            }, EVENT_BATCH_INTERVAL);
        }
    }
}

function startRecording(mode = 'rolling') {
    if (typeof rrweb === 'undefined') {
        console.error('[Recorder] rrweb 未加载');
        return;
    }

    if (mode === 'rolling') {
        // 滚动录制：如果已经在运行，不重复启动
        if (isRecording && !fullRecordingMode) return;
        
        // 如果正在完整录制，不影响
        if (fullRecordingMode) return;
        
        // 停止之前的录制
        if (stopRecordFn) {
            stopRecordFn();
        }
        
        fullRecordingMode = false;
        
        // 滚动录制不清空日志，一直累积
        if (!logStartTime) {
            logStartTime = Date.now();
        }
    } else {
        // 完整录制：独立启动
        if (fullRecordingMode) return; // 已经在完整录制中
        
        fullRecordingMode = true;
        
        // 完整录制清空日志
        networkLogs = [];
        consoleLogs = [];
        storageLogs = [];
        logStartTime = Date.now();
        
        // 只保存完整录制状态
        safeStorageSet({ 
            fullRecordingActive: true 
        });
    }

    // 清空事件缓冲区
    eventBuffer = [];
    if (eventBufferTimer) {
        clearTimeout(eventBufferTimer);
        eventBufferTimer = null;
    }

    // 开始捕获网络和控制台日志
    startLogCapture();

    const recordOptions = {
        emit(event) {
            addEventToBuffer(event);
        },
        sampling: {
            mousemove: true,
            mouseInteraction: { 
                Click: true, 
                DblClick: true, 
                TouchStart: true, 
                TouchEnd: true 
            },
            scroll: 150,
            input: 'last',
            canvas: 30
        },
        recordCanvas: true,
        dataURLOptions: {
            type: 'image/webp',
            quality: 1  // 降低质量以减少数据量
        },
        recordCanvasMutations: true,
        onCanvasError: () => true,
        collectFonts: true,
        inlineStylesheet: true,
        checkoutEveryNms: fullRecordingMode ? undefined : 10000,
        // 捕获 Canvas 的 ImageBitmap 而不是 dataURL（性能更好）
        recordCrossOriginIframes: false,
        // 启用 Canvas 2D 上下文捕获
        recordCanvas2D: true
    };

    try {
        stopRecordFn = rrweb.record(recordOptions);
        isRecording = true;
        
        // 捕获 SPA 路由变化（history.pushState / replaceState）
        captureHistoryChanges();
        
        safeSendMessage({
            type: 'RECORDING_STATUS',
            isRecording: true,
            mode: fullRecordingMode ? 'full' : 'rolling'
        });
        updateRecordingUI();
    } catch (error) {
        console.error('[Recorder] 录制启动失败:', error);
    }
}

function stopRecording() {
    if (!isRecording) return;
    if (stopRecordFn) {
        stopRecordFn();
        stopRecordFn = null;
    }
    isRecording = false;
    
    // 只有完整录制才真正停止
    if (fullRecordingMode) {
        fullRecordingMode = false;
        
        // 清除完整录制状态
        safeStorageSet({ 
            fullRecordingActive: false 
        });
        
        safeSendMessage({ type: 'RECORDING_STATUS', isRecording: false });
        updateRecordingUI();
        
        // 停止日志捕获
        stopLogCapture();
    }
}

// 本地停止录制（不发送消息，用于上下文失效时）
function stopRecordingLocally() {
    if (!isRecording) return;
    if (stopRecordFn) {
        stopRecordFn();
        stopRecordFn = null;
    }
    isRecording = false;
    fullRecordingMode = false;
    updateRecordingUI();
    
    // 停止日志捕获
    stopLogCapture();
    
    // 恢复 history 方法
    restoreHistoryMethods();
}

// ==================== 捕获 SPA 路由变化 ====================
let originalPushState = null;
let originalReplaceState = null;
let historyMethodsPatched = false;

function captureHistoryChanges() {
    if (historyMethodsPatched) return;
    historyMethodsPatched = true;
    
    // 保存原始方法
    originalPushState = window.history.pushState;
    originalReplaceState = window.history.replaceState;
    
    // 拦截 pushState
    window.history.pushState = function(...args) {
        const result = originalPushState.apply(this, args);
        
        // 记录路由变化事件
        if (isRecording) {
            const event = {
                type: 5, // Custom event type
                data: {
                    tag: 'navigation',
                    payload: {
                        href: window.location.href,
                        method: 'pushState',
                        state: args[0],
                        title: args[1],
                        url: args[2],
                        timestamp: Date.now()
                    }
                },
                timestamp: Date.now()
            };
            
            addEventToBuffer(event);
            console.log('[Recorder] 捕获 pushState:', window.location.href);
        }
        
        return result;
    };
    
    // 拦截 replaceState
    window.history.replaceState = function(...args) {
        const result = originalReplaceState.apply(this, args);
        
        // 记录路由变化事件
        if (isRecording) {
            const event = {
                type: 5, // Custom event type
                data: {
                    tag: 'navigation',
                    payload: {
                        href: window.location.href,
                        method: 'replaceState',
                        state: args[0],
                        title: args[1],
                        url: args[2],
                        timestamp: Date.now()
                    }
                },
                timestamp: Date.now()
            };
            
            addEventToBuffer(event);
            console.log('[Recorder] 捕获 replaceState:', window.location.href);
        }
        
        return result;
    };
    
    // 监听 popstate 事件（浏览器前进/后退）
    window.addEventListener('popstate', function(e) {
        if (isRecording) {
            const event = {
                type: 5, // Custom event type
                data: {
                    tag: 'navigation',
                    payload: {
                        href: window.location.href,
                        method: 'popstate',
                        state: e.state,
                        timestamp: Date.now()
                    }
                },
                timestamp: Date.now()
            };
            
            addEventToBuffer(event);
            console.log('[Recorder] 捕获 popstate:', window.location.href);
        }
    });
    
    // 监听 hashchange 事件
    window.addEventListener('hashchange', function(e) {
        if (isRecording) {
            const event = {
                type: 5, // Custom event type
                data: {
                    tag: 'navigation',
                    payload: {
                        href: window.location.href,
                        method: 'hashchange',
                        oldURL: e.oldURL,
                        newURL: e.newURL,
                        timestamp: Date.now()
                    }
                },
                timestamp: Date.now()
            };
            
            addEventToBuffer(event);
            console.log('[Recorder] 捕获 hashchange:', window.location.href);
        }
    });
}

function restoreHistoryMethods() {
    if (!historyMethodsPatched) return;
    
    if (originalPushState) {
        window.history.pushState = originalPushState;
        originalPushState = null;
    }
    
    if (originalReplaceState) {
        window.history.replaceState = originalReplaceState;
        originalReplaceState = null;
    }
    
    historyMethodsPatched = false;
}

// ==================== 网络和控制台日志捕获 ====================
let isCapturingLogs = false;

function startLogCapture() {
    if (isCapturingLogs) return;
    isCapturingLogs = true;
    
    // 强制使用拦截器捕获控制台日志（确保能捕获到所有日志）
    window.dispatchEvent(new CustomEvent('start-log-capture', {
        detail: { 
            mode: fullRecordingMode ? 'full' : 'rolling',
            useInterceptor: true // 强制启用拦截器
        }
    }));
    
    // 通知 injected.js 开始监控存储
    window.dispatchEvent(new CustomEvent('start-storage-monitor'));
    
    // 监听来自 injected.js 的日志
    window.addEventListener('network-log', handleNetworkLog);
    window.addEventListener('console-log', handleConsoleLog);
    window.addEventListener('storage-change', handleStorageChange);
    
    // 监听来自 DevTools 的控制台日志（双重捕获）
    window.addEventListener('message', handleDevToolsMessage);
}

function stopLogCapture() {
    if (!isCapturingLogs) return;
    isCapturingLogs = false;
    
    // 通知 injected.js 停止捕获
    window.dispatchEvent(new CustomEvent('stop-log-capture'));
    
    // 通知 injected.js 停止监控存储
    window.dispatchEvent(new CustomEvent('stop-storage-monitor'));
    
    // 移除监听器
    window.removeEventListener('network-log', handleNetworkLog);
    window.removeEventListener('console-log', handleConsoleLog);
    window.removeEventListener('storage-change', handleStorageChange);
    window.removeEventListener('message', handleDevToolsMessage);
}

// 处理来自 DevTools 的消息
function handleDevToolsMessage(event) {
    // 只处理来自同源的消息
    if (event.source !== window) return;
    
    if (event.data && event.data.type === 'STREAMAX_CONSOLE_LOG') {
        handleConsoleLog({ detail: event.data.data });
    }
}

function handleNetworkLog(event) {
    const log = event.detail;
    networkLogs.push(log);
    
    // 只在数量过多时进行限制（防止内存溢出）
    if (networkLogs.length > 10000) {
        networkLogs = networkLogs.slice(1000);
    }
}

function handleConsoleLog(event) {
    const log = event.detail;
    consoleLogs.push(log);
    
    // 只在数量过多时进行限制（防止内存溢出）
    if (consoleLogs.length > 10000) {
        consoleLogs = consoleLogs.slice(1000);
    }
}

function handleStorageChange(event) {
    const log = event.detail;
    storageLogs.push(log);
    
    // 只在数量过多时进行限制（防止内存溢出）
    if (storageLogs.length > 10000) {
        storageLogs = storageLogs.slice(1000);
    }
}

// 请求存储快照
function requestStorageSnapshot() {
    return new Promise((resolve) => {
        let responded = false;
        const timeout = setTimeout(() => {
            if (!responded) {
                responded = true;
                resolve(null);
            }
        }, 5000);
        
        const listener = (event) => {
            if (event.detail && !responded) {
                responded = true;
                clearTimeout(timeout);
                window.removeEventListener('storage-snapshot-ready', listener);
                resolve(event.detail);
            }
        };
        
        window.addEventListener('storage-snapshot-ready', listener);
        
        // 触发导出
        window.dispatchEvent(new CustomEvent('export-all-storage'));
    });
}

function updateRecordingUI() {
    const statusEl = document.getElementById('streamax-record-status');
    const bufferEl = document.getElementById('streamax-buffer-size');
    
    if (statusEl) {
        statusEl.textContent = isRecording ? 
            (fullRecordingMode ? '🔴 完整录制中' : '🔴 滚动录制中') : 
            '⚪ 未录制';
        statusEl.style.color = isRecording ? '#f44336' : '#666';
    }
    
    // 更新缓冲区大小
    if (bufferEl) {
        safeSendMessage({ type: 'GET_RECORDING_STATUS' }, (response) => {
            if (response && bufferEl) {
                bufferEl.textContent = `${response.bufferSize || 0} 事件`;
            }
        });
    }
}

// ==================== 页面函数调用（通过 injected.js）====================
function callPageFunction(functionName, args = []) {
    return new Promise((resolve) => {
        const eventId = 'api-interceptor-call-' + Date.now() + '-' + Math.random();
        let responded = false;
        
        const listener = (event) => {
            if (event.detail && event.detail.eventId === eventId) {
                responded = true;
                window.removeEventListener(eventId + '-response', listener);
                // 返回完整的 result 对象
                resolve(event.detail.result || { success: event.detail.success });
            }
        };
        
        window.addEventListener(eventId + '-response', listener);
        
        setTimeout(() => {
            window.dispatchEvent(new CustomEvent('api-interceptor-call-function', {
                detail: {
                    eventId: eventId,
                    functionName: functionName,
                    args: args
                }
            }));
        }, 10);
        
        setTimeout(() => {
            if (!responded) {
                window.removeEventListener(eventId + '-response', listener);
                resolve({ success: false, error: '超时' });
            }
        }, 2000);
    });
}

// ==================== 创建悬浮面板 ====================
let floatingPanel = null;

// 验证按钮位置是否在视口范围内
function validatePosition(position) {
    const minDistance = 10;
    const btnSize = 56;
    
    // 获取视口尺寸
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    // 验证并修正位置
    let bottom = position.bottom || 20;
    let right = position.right || 20;
    
    // 确保不超出视口范围
    const maxBottom = viewportHeight - btnSize - minDistance;
    const maxRight = viewportWidth - btnSize - minDistance;
    
    bottom = Math.max(minDistance, Math.min(maxBottom, bottom));
    right = Math.max(minDistance, Math.min(maxRight, right));
    
    return { bottom, right };
}

function createFloatingPanel(initialConfig) {
    // 等待 DOM 加载
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => createFloatingPanel(initialConfig));
        return;
    }
    
    // 避免重复创建
    if (document.getElementById('streamax-tool-btn')) {
        return;
    }
    
    // 加载 CSS 样式
    loadUIStyles();
    
    // 加载并初始化 UI 组件
    loadUIComponent(initialConfig);
    
    // 创建浮动按钮
    const floatingBtn = document.createElement('div');
    floatingBtn.id = 'streamax-tool-btn';
    floatingBtn.innerHTML = '🛠️';
    
    // 加载保存的位置
    safeStorageGet({ 
        floatingBtnPosition: { bottom: 20, right: 20 } 
    }, (result) => {
        const position = result.floatingBtnPosition || { bottom: 20, right: 20 };
        
        // 验证位置是否有效（在视口范围内）
        const validPosition = validatePosition(position);
        
        floatingBtn.style.cssText = `
            position: fixed;
            bottom: ${validPosition.bottom}px;
            right: ${validPosition.right}px;
            width: 56px;
            height: 56px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 28px;
            cursor: move;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            z-index: 999999;
            transition: transform 0.3s ease, box-shadow 0.3s ease;
            user-select: none;
        `;
        
        // 初始化面板位置
        setTimeout(() => {
            if (panel) {
                updatePanelPosition();
            }
        }, 50);
    });
    
    // 拖动相关变量
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let btnStartBottom = 0;
    let btnStartRight = 0;
    
    floatingBtn.onmousedown = (e) => {
        // 只响应左键
        if (e.button !== 0) return;
        
        isDragging = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        
        // 获取当前位置
        const rect = floatingBtn.getBoundingClientRect();
        btnStartBottom = window.innerHeight - rect.bottom;
        btnStartRight = window.innerWidth - rect.right;
        
        // 禁用过渡效果，使拖动更流畅
        floatingBtn.style.transition = 'none';
        
        // 防止文本选择
        e.preventDefault();
    };
    
    document.onmousemove = (e) => {
        if (!isDragging) return;
        
        // 计算移动距离
        const deltaX = e.clientX - dragStartX;
        const deltaY = e.clientY - dragStartY;
        
        // 计算新位置（注意：bottom 和 right 是反向的）
        let newBottom = btnStartBottom - deltaY;
        let newRight = btnStartRight - deltaX;
        
        // 限制在视口范围内
        const minDistance = 10; // 距离边缘最小距离
        const maxBottom = window.innerHeight - 56 - minDistance;
        const maxRight = window.innerWidth - 56 - minDistance;
        
        newBottom = Math.max(minDistance, Math.min(maxBottom, newBottom));
        newRight = Math.max(minDistance, Math.min(maxRight, newRight));
        
        // 更新位置
        floatingBtn.style.bottom = `${newBottom}px`;
        floatingBtn.style.right = `${newRight}px`;
        
        // 更新面板位置
        if (panel) {
            updatePanelPosition();
        }
    };
    
    document.onmouseup = (e) => {
        if (!isDragging) return;
        
        isDragging = false;
        
        // 恢复过渡效果
        floatingBtn.style.transition = 'transform 0.3s ease, box-shadow 0.3s ease';
        
        // 保存位置到存储
        const rect = floatingBtn.getBoundingClientRect();
        const position = {
            bottom: window.innerHeight - rect.bottom,
            right: window.innerWidth - rect.right
        };
        
        safeStorageSet({ floatingBtnPosition: position }, () => {
            console.log('[Streamax Tool] 按钮位置已保存:', position);
        });
        
        // 如果移动距离很小，视为点击事件
        const deltaX = Math.abs(e.clientX - dragStartX);
        const deltaY = Math.abs(e.clientY - dragStartY);
        
        if (deltaX < 5 && deltaY < 5) {
            // 触发点击事件
            togglePanel();
        }
    };
    
    floatingBtn.onmouseover = () => {
        if (!isDragging) {
            floatingBtn.style.transform = 'scale(1.1)';
            floatingBtn.style.boxShadow = '0 6px 16px rgba(0,0,0,0.4)';
        }
    };
    
    floatingBtn.onmouseout = () => {
        if (!isDragging) {
            floatingBtn.style.transform = 'scale(1)';
            floatingBtn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
        }
    };
    
    // 创建配置面板
    const panel = document.createElement('div');
    panel.id = 'streamax-tool-panel';
    
    // 更新面板位置的函数
    function updatePanelPosition() {
        const rect = floatingBtn.getBoundingClientRect();
        const btnBottom = window.innerHeight - rect.bottom;
        const btnRight = window.innerWidth - rect.right;
        
        const panelWidth = 400;
        const panelMaxHeight = 600;
        const spacing = 10; // 按钮和面板之间的间距
        
        // 默认显示在按钮上方
        let panelBottom = btnBottom + 56 + spacing; // 按钮高度 56px + 间距
        let panelRight = btnRight;
        
        // 检查面板是否会超出视口顶部
        const panelTop = window.innerHeight - panelBottom - panelMaxHeight;
        if (panelTop < 10) {
            // 如果上方空间不足，显示在按钮下方
            panelBottom = btnBottom - panelMaxHeight - spacing;
            
            // 如果下方也不足，显示在按钮右侧
            if (panelBottom < 10) {
                panelBottom = btnBottom;
                panelRight = btnRight + 56 + spacing; // 显示在按钮右侧
                
                // 如果右侧也不足，显示在按钮左侧
                if (panelRight + panelWidth > window.innerWidth - 10) {
                    panelRight = btnRight - panelWidth - spacing;
                }
            }
        }
        
        // 确保面板不超出视口右边界
        if (panelRight + panelWidth > window.innerWidth - 10) {
            panelRight = window.innerWidth - panelWidth - 10;
        }
        
        // 确保面板不超出视口左边界
        if (panelRight < 10) {
            panelRight = 10;
        }
        
        panel.style.bottom = `${panelBottom}px`;
        panel.style.right = `${panelRight}px`;
    }
    
    panel.style.cssText = `
        position: fixed;
        bottom: 85px;
        right: 20px;
        width: 400px;
        max-height: 600px;
        background: white;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.2);
        z-index: 999999;
        display: none;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        overflow: hidden;
    `;
    
    panel.innerHTML = `
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 16px;">
            <div style="font-weight: bold; font-size: 18px; margin-bottom: 4px;">🛠️ Streamax 工具箱</div>
            <div style="font-size: 12px; opacity: 0.9;">开发工具集</div>
        </div>
        
        <div style="max-height: 500px; overflow-y: auto; padding: 16px;">
            <!-- 录制功能 -->
            <div style="background: #f8f9fa; border-radius: 12px; padding: 14px; margin-bottom: 12px;">
                <div style="font-weight: 600; font-size: 14px; color: #333; margin-bottom: 10px;">🎬 页面录制</div>
                <div style="font-size: 12px; color: #666; margin-bottom: 8px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                        <span>录制状态:</span>
                        <span id="streamax-record-status" style="font-weight: 600;">⚪ 未录制</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                        <span>缓冲区:</span>
                        <span id="streamax-buffer-size" style="font-weight: 600;">0 事件</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                        <span>滚动时长:</span>
                        <select id="streamax-rolling-duration" style="padding: 4px 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 12px; cursor: pointer;">
                            <option value="30">30 秒</option>
                            <option value="45">45 秒</option>
                            <option value="60">60 秒</option>
                            <option value="90">90 秒</option>
                            <option value="120">120 秒</option>
                        </select>
                    </div>
                </div>
                <div style="display: flex; gap: 8px; margin-bottom: 8px;">
                    <button id="streamax-save-last-30" style="flex: 1; padding: 8px; background: #4CAF50; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        💾 保存滚动录制
                    </button>
                    <button id="streamax-toggle-full-recording" style="flex: 1; padding: 8px; background: #f44336; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        ▶️ 完整录制
                    </button>
                </div>
                <button id="streamax-open-player" style="width: 100%; padding: 8px; background: #2196F3; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                    📺 打开回放器
                </button>
            </div>

            <!-- API Mock -->
            <div style="background: #f8f9fa; border-radius: 12px; padding: 14px; margin-bottom: 12px;">
                <div style="font-weight: 600; font-size: 14px; color: #333; margin-bottom: 10px;">🔄 API Mock</div>
                <label style="display: flex; align-items: center; font-size: 12px; color: #666; margin-bottom: 8px;">
                    <input type="checkbox" id="streamax-api-mock-enabled" ${initialConfig.ENABLED ? 'checked' : ''} style="margin-right: 6px;">
                    启用 API 拦截
                </label>
                <input type="text" id="streamax-target-url" value="${initialConfig.TARGET_URL}" placeholder="目标 URL" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 6px; font-size: 12px; margin-bottom: 6px; box-sizing: border-box; font-family: monospace;">
                <input type="text" id="streamax-mock-url" value="${initialConfig.MOCK_URL}" placeholder="Mock URL" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 6px; font-size: 12px; margin-bottom: 8px; box-sizing: border-box; font-family: monospace;">
                <button id="streamax-save-mock-config" style="width: 100%; padding: 8px; background: #2196F3; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                    保存配置
                </button>
            </div>

            <!-- 权限控制 -->
            <div style="background: #f8f9fa; border-radius: 12px; padding: 14px; margin-bottom: 12px;">
                <div style="font-weight: 600; font-size: 14px; color: #333; margin-bottom: 10px;">🔐 权限控制</div>
                <div style="display: flex; gap: 8px;">
                    <button id="streamax-auth-enable" style="flex: 1; padding: 8px; background: #f44336; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        🔒 启用权限
                    </button>
                    <button id="streamax-auth-disable" style="flex: 1; padding: 8px; background: #4CAF50; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        🔓 禁用权限
                    </button>
                </div>
            </div>

            <!-- 样式风格 -->
            <div style="background: #f8f9fa; border-radius: 12px; padding: 14px; margin-bottom: 12px;">
                <div style="font-weight: 600; font-size: 14px; color: #333; margin-bottom: 10px;">🎨 样式风格</div>
                <div style="display: flex; gap: 8px;">
                    <button id="streamax-style-domestic" style="flex: 1; padding: 8px; background: #4CAF50; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        国内风格
                    </button>
                    <button id="streamax-style-abroad" style="flex: 1; padding: 8px; background: #2196F3; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        国外风格
                    </button>
                </div>
            </div>

            <!-- 主题风格 -->
            <div style="background: #f8f9fa; border-radius: 12px; padding: 14px; margin-bottom: 12px;">
                <div style="font-weight: 600; font-size: 14px; color: #333; margin-bottom: 10px;">🌙 主题风格</div>
                <div style="display: flex; gap: 8px;">
                    <button id="streamax-theme-dark" style="flex: 1; padding: 8px; background: #424242; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        暗黑
                    </button>
                    <button id="streamax-theme-light" style="flex: 1; padding: 8px; background: #FFF; color: #333; border: 1px solid #ddd; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        明亮
                    </button>
                    <button id="streamax-theme-mix" style="flex: 1; padding: 8px; background: linear-gradient(135deg, #424242 0%, #FFF 100%); color: #333; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 500;">
                        混合
                    </button>
                </div>
            </div>

            <!-- 状态消息 -->
            <div id="streamax-status-message" style="padding: 10px; border-radius: 8px; font-size: 12px; display: none; margin-top: 12px;"></div>
        </div>
    `;
    
    document.body.appendChild(floatingBtn);
    document.body.appendChild(panel);
    
    // 面板切换函数
    function togglePanel() {
        const isVisible = panel.style.display === 'block';
        panel.style.display = isVisible ? 'none' : 'block';
        if (!isVisible) {
            updatePanelPosition(); // 打开面板时更新位置
            updateRecordingUI();
        }
    }
    
    // 录制相关
    
    // 滚动时长选择
    const rollingDurationSelect = document.getElementById('streamax-rolling-duration');
    rollingDurationSelect.value = rollingDuration;
    rollingDurationSelect.onchange = () => {
        rollingDuration = parseInt(rollingDurationSelect.value);
        
        // 保存到存储
        safeStorageSet({ ROLLING_DURATION: rollingDuration }, () => {
            console.log('[Streamax Tool] 滚动时长已保存:', rollingDuration);
        });
        
        // 通知 background 更新缓冲区大小
        safeSendMessage({ 
            type: 'UPDATE_ROLLING_DURATION',
            duration: rollingDuration * 1000
        });
        showStatus(`✅ 滚动时长已设置为 ${rollingDuration} 秒`);
    };
    
    document.getElementById('streamax-save-last-30').onclick = () => {
        // 先请求存储快照
        requestStorageSnapshot().then(storageSnapshot => {
            safeSendMessage({ 
                type: 'SAVE_ROLLING',
                networkLogs: networkLogs.slice(),
                consoleLogs: consoleLogs.slice(),
                storageLogs: storageLogs.slice(),
                storageSnapshot: storageSnapshot
            });
            showStatus(`✅ 正在保存最近 ${rollingDuration} 秒...`);
        });
    };
    
    const fullRecBtn = document.getElementById('streamax-toggle-full-recording');
    fullRecBtn.onclick = () => {
        if (!fullRecordingMode) {
            startRecording('full');
            fullRecBtn.textContent = '⏹️ 停止录制';
            fullRecBtn.style.background = '#9E9E9E';
            showStatus('✅ 开始完整录制');
        } else {
            // 先请求存储快照
            requestStorageSnapshot().then(storageSnapshot => {
                safeSendMessage({ 
                    type: 'SAVE_FULL',
                    networkLogs: networkLogs.slice(),
                    consoleLogs: consoleLogs.slice(),
                    storageLogs: storageLogs.slice(),
                    storageSnapshot: storageSnapshot,
                    enhancedLogs: getAllEnhancedLogs()
                });
                
                // 停止完整录制
                stopRecording();
                
                // 清空完整录制的缓冲区
                safeSendMessage({ type: 'CLEAR_FULL_BUFFER' });
                
                // 重新启动滚动录制
                setTimeout(() => {
                    startRecording('rolling');
                }, 100);
                
                fullRecBtn.textContent = '▶️ 完整录制';
                fullRecBtn.style.background = '#f44336';
                showStatus('✅ 录制已保存，滚动录制继续运行');
            });
        }
    };
    
    document.getElementById('streamax-open-player').onclick = () => {
        safeSendMessage({ type: 'OPEN_PLAYER' });
    };
    
    // API Mock
    document.getElementById('streamax-save-mock-config').onclick = () => {
        const targetUrl = document.getElementById('streamax-target-url').value.trim();
        const mockUrl = document.getElementById('streamax-mock-url').value.trim();
        const enabled = document.getElementById('streamax-api-mock-enabled').checked;
        
        if (!targetUrl || !mockUrl) {
            showStatus('❌ 请填写完整的 URL 配置', 'error');
            return;
        }
        
        safeStorageSet({ TARGET_URL: targetUrl, MOCK_URL: mockUrl, ENABLED: enabled }, () => {
            showStatus('✅ Mock 配置已保存，刷新页面生效');
        });
    };
    
    // 权限控制
    document.getElementById('streamax-auth-enable').onclick = async () => {
        const result = await callPageFunction('setDisableAuth', [false]);
        showStatus(result.success ? '✅ 权限已启用' : '❌ ' + (result.error || '设置失败'));
    };
    
    document.getElementById('streamax-auth-disable').onclick = async () => {
        const result = await callPageFunction('setDisableAuth', [true]);
        showStatus(result.success ? '✅ 权限已禁用' : '❌ ' + (result.error || '设置失败'));
    };
    
    // 样式风格
    document.getElementById('streamax-style-domestic').onclick = async () => {
        const result = await callPageFunction('changeGlobalSystemComponentStyle', []);
        showStatus(result.success ? '✅ 已切换到国内风格' : '❌ ' + (result.error || '方法不存在'));
    };
    
    document.getElementById('streamax-style-abroad').onclick = async () => {
        const result = await callPageFunction('changeGlobalSystemComponentStyle', ['abroad']);
        showStatus(result.success ? '✅ 已切换到国外风格' : '❌ ' + (result.error || '方法不存在'));
    };
    
    // 主题风格
    document.getElementById('streamax-theme-dark').onclick = async () => {
        const result = await callPageFunction('changeGlobalThemeStyle', ['dark']);
        showStatus(result.success ? '✅ 已切换到暗黑主题' : '❌ ' + (result.error || '方法不存在'));
    };
    
    document.getElementById('streamax-theme-light').onclick = async () => {
        const result = await callPageFunction('changeGlobalThemeStyle', ['light']);
        showStatus(result.success ? '✅ 已切换到明亮主题' : '❌ ' + (result.error || '方法不存在'));
    };
    
    document.getElementById('streamax-theme-mix').onclick = async () => {
        const result = await callPageFunction('changeGlobalThemeStyle', ['mix']);
        showStatus(result.success ? '✅ 已切换到混合主题' : '❌ ' + (result.error || '方法不存在'));
    };
    
    // 点击外部关闭
    document.addEventListener('click', (e) => {
        if (!panel.contains(e.target) && !floatingBtn.contains(e.target)) {
            panel.style.display = 'none';
        }
    });
    
    // 定期更新录制状态
    setInterval(() => {
        updateRecordingUI();
        showExtensionInvalidWarning();
    }, 2000);
}

function showStatus(message) {
    const statusEl = document.getElementById('streamax-status-message');
    if (statusEl) {
        statusEl.textContent = message;
        statusEl.style.display = 'block';
        statusEl.style.background = message.includes('✅') ? '#d4edda' : '#f8d7da';
        statusEl.style.color = message.includes('✅') ? '#155724' : '#721c24';
        setTimeout(() => {
            statusEl.style.display = 'none';
        }, 3000);
    }
}

// 显示扩展上下文失效警告
function showExtensionInvalidWarning() {
    if (!extensionContextValid && document.getElementById('streamax-tool-panel')) {
        const panel = document.getElementById('streamax-tool-panel');
        let warningEl = document.getElementById('streamax-context-warning');
        
        if (!warningEl) {
            warningEl = document.createElement('div');
            warningEl.id = 'streamax-context-warning';
            warningEl.style.cssText = `
                background: #ff9800;
                color: white;
                padding: 12px;
                text-align: center;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
            `;
            warningEl.innerHTML = '⚠️ 扩展已更新，点击刷新页面';
            warningEl.onclick = () => window.location.reload();
            
            panel.insertBefore(warningEl, panel.firstChild);
        }
    }
}

// ==================== 增强日志系统事件聚合器 ====================
let enhancedLoggingActive = false;
let performanceMetrics = [];
let trackedErrors = [];
let userBehaviors = [];
let diagnosticData = [];

// 启动增强日志系统
function startEnhancedLogging() {
    if (enhancedLoggingActive) return;
    
    // 监听性能指标
    window.addEventListener('performance-metric', handlePerformanceMetric);
    
    // 监听错误追踪
    window.addEventListener('error-tracked', handleErrorTracked);
    
    // 监听用户行为
    window.addEventListener('user-behavior', handleUserBehavior);
    
    // 监听诊断数据
    window.addEventListener('diagnostic-data', handleDiagnosticData);
    
    // 通知 injected.js 启动
    window.dispatchEvent(new CustomEvent('start-enhanced-logging'));
    
    // 等待启动确认
    window.addEventListener('enhanced-logging-started', (event) => {
        if (event.detail.success) {
            enhancedLoggingActive = true;
        }
    }, { once: true });
}

// 停止增强日志系统
function stopEnhancedLogging() {
    if (!enhancedLoggingActive) return;
    
    // 移除监听器
    window.removeEventListener('performance-metric', handlePerformanceMetric);
    window.removeEventListener('error-tracked', handleErrorTracked);
    window.removeEventListener('user-behavior', handleUserBehavior);
    window.removeEventListener('diagnostic-data', handleDiagnosticData);
    
    // 通知 injected.js 停止
    window.dispatchEvent(new CustomEvent('stop-enhanced-logging'));
    
    enhancedLoggingActive = false;
}

// 处理性能指标
function handlePerformanceMetric(event) {
    const metric = event.detail;
    performanceMetrics.push(metric);
    
    // 限制数量
    if (performanceMetrics.length > 1000) {
        performanceMetrics.shift();
    }
}

// 处理错误追踪
function handleErrorTracked(event) {
    const error = event.detail;
    trackedErrors.push(error);
    
    // 限制数量
    if (trackedErrors.length > 100) {
        trackedErrors.shift();
    }
    
    // 发送到 background
    safeSendMessage({ type: 'ERROR_TRACKED', data: error });
}

// 处理用户行为
function handleUserBehavior(event) {
    const behavior = event.detail;
    userBehaviors.push(behavior);
    
    // 限制数量
    if (userBehaviors.length > 1000) {
        userBehaviors.shift();
    }
}

// 处理诊断数据
function handleDiagnosticData(event) {
    const data = event.detail;
    diagnosticData.push(data);
    
    // 限制数量
    if (diagnosticData.length > 500) {
        diagnosticData.shift();
    }
}

// 获取所有增强日志数据
function getAllEnhancedLogs() {
    return {
        performanceMetrics: performanceMetrics.slice(),
        trackedErrors: trackedErrors.slice(),
        userBehaviors: userBehaviors.slice(),
        diagnosticData: diagnosticData.slice()
    };
}

// 清除增强日志数据
function clearEnhancedLogs() {
    performanceMetrics = [];
    trackedErrors = [];
    userBehaviors = [];
    diagnosticData = [];
}


// ==================== 消息监听 ====================
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.type) {
        case 'GET_STATUS':
            sendResponse({
                isRecording: isRecording,
                mode: fullRecordingMode ? 'full' : 'rolling'
            });
            break;
        
        case 'NETWORK_LOG_FROM_BACKGROUND':
            // 接收来自 background 的网络日志（Chrome API）
            if (request.log) {
                networkLogs.push(request.log);
                
                // 限制数量
                if (networkLogs.length > 10000) {
                    networkLogs = networkLogs.slice(1000);
                }
            }
            sendResponse({ success: true });
            break;

        default:
            sendResponse({ success: false, error: 'Unknown message type' });
    }

    return true;
});

// ==================== 初始化 ====================
async function init() {
    // 等待 injected.js 加载
    let injectedReady = false;
    window.addEventListener('api-interceptor-injected', () => {
        injectedReady = true;
        loadAndApplyConfig();
    });

    setTimeout(() => {
        if (!injectedReady && window.__API_INTERCEPTOR_INJECTED__) {
            injectedReady = true;
            loadAndApplyConfig();
        } else if (!injectedReady) {
            loadAndApplyConfig();
        }
    }, 100);

    // 启动录制
    if (typeof rrweb !== 'undefined') {
        setTimeout(() => {
            // 滚动录制始终自动启动
            startRecording('rolling');
            
            // 检查是否有未完成的完整录制
            safeStorageGet({
                fullRecordingActive: false
            }, (result) => {
                if (result.fullRecordingActive) {
                    // 恢复完整录制
                    startRecording('full');
                    // 更新 UI
                    setTimeout(() => {
                        const fullRecBtn = document.getElementById('streamax-toggle-full-recording');
                        if (fullRecBtn) {
                            fullRecBtn.textContent = '⏹️ 停止录制';
                            fullRecBtn.style.background = '#9E9E9E';
                        }
                    }, 1500);
                }
            });
            
            // 同时启动增强日志系统
            startEnhancedLogging();
        }, 1000);
    } else {
        // 即使 rrweb 未加载，也启动增强日志系统
        setTimeout(() => startEnhancedLogging(), 1000);
    }
}

// 加载并应用配置
function loadAndApplyConfig() {
    safeStorageGet({
        TARGET_URL: '',
        MOCK_URL: 'http://127.0.0.1:4523/m1/xxx/',
        ENABLED: true,
        ROLLING_DURATION: 30  // 默认 30 秒
    }, function(config) {
        // 设置滚动时长
        if (config.ROLLING_DURATION) {
            rollingDuration = config.ROLLING_DURATION;
            // 通知 background 更新缓冲区大小
            safeSendMessage({ 
                type: 'UPDATE_ROLLING_DURATION',
                duration: rollingDuration * 1000
            });
        }
        
        // 发送配置到 MAIN world
        window.dispatchEvent(new CustomEvent('api-interceptor-config', {
            detail: config
        }));
        
        // 创建浮动面板
        createFloatingPanel(config);
        
        // 面板创建后，更新下拉框的值
        setTimeout(() => {
            const rollingDurationSelect = document.getElementById('streamax-rolling-duration');
            if (rollingDurationSelect) {
                rollingDurationSelect.value = rollingDuration;
            }
        }, 100);
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}


// ==================== UI 更新函数 ====================

// 加载 UI 样式
function loadUIStyles() {
    if (document.getElementById('streamax-ui-styles')) {
        return;
    }
    
    const link = document.createElement('link');
    link.id = 'streamax-ui-styles';
    link.rel = 'stylesheet';
    link.href = chrome.runtime.getURL('ui/styles.css');
    document.head.appendChild(link);
}

// 加载 UI 组件
function loadUIComponent(initialConfig) {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('ui/floating-panel.js');
    script.onload = () => {
        loadUIUpdates(initialConfig);
    };
    document.head.appendChild(script);
}

// 加载 UI 更新函数
function loadUIUpdates(initialConfig) {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('ui/ui-updates.js');
    script.onload = () => {
        initializeFloatingPanel(initialConfig);
    };
    document.head.appendChild(script);
}

// 初始化悬浮面板
function initializeFloatingPanel(initialConfig) {
    if (typeof StreamaxFloatingPanel === 'undefined') {
        return;
    }
    
    floatingPanel = new StreamaxFloatingPanel();
    floatingPanel.create(initialConfig);
    
    // 绑定事件处理器
    bindPanelEvents(initialConfig);
    
    // 启动实时更新
    startRealtimeUpdates();
}

// 绑定面板事件
function bindPanelEvents(initialConfig) {
    // 录制相关
    bindRecordingEvents();
    
    // API Mock 相关
    bindMockEvents();
    
    // 权限控制相关
    bindAuthEvents();
    
    // 样式主题相关
    bindStyleEvents();
    
    // 日志相关
    bindLogEvents();
    
    // 错误相关
    bindErrorEvents();
    
    // 配置相关
    bindConfigEvents();
}

// 绑定录制事件
function bindRecordingEvents() {
    const rollingDurationSelect = document.getElementById('streamax-rolling-duration');
    if (rollingDurationSelect) {
        rollingDurationSelect.value = rollingDuration;
        rollingDurationSelect.onchange = () => {
            rollingDuration = parseInt(rollingDurationSelect.value);
            
            // 保存到存储
            safeStorageSet({ ROLLING_DURATION: rollingDuration }, () => {
                console.log('[Streamax Tool] 滚动时长已保存:', rollingDuration);
            });
            
            // 通知 background 更新缓冲区大小
            safeSendMessage({ 
                type: 'UPDATE_ROLLING_DURATION',
                duration: rollingDuration * 1000
            });
            
            if (floatingPanel) {
                floatingPanel.showStatus(`✅ 滚动时长已设置为 ${rollingDuration} 秒`);
            }
        };
    }
    
    const saveRollingBtn = document.getElementById('streamax-save-last-30');
    if (saveRollingBtn) {
        saveRollingBtn.onclick = () => {
            // 保存滚动录制，不影响录制状态
            requestStorageSnapshot().then(storageSnapshot => {
                safeSendMessage({ 
                    type: 'SAVE_ROLLING',
                    networkLogs: networkLogs.slice(),
                    consoleLogs: consoleLogs.slice(),
                    storageLogs: storageLogs.slice(),
                    storageSnapshot: storageSnapshot,
                    enhancedLogs: getAllEnhancedLogs()
                });
                if (floatingPanel) {
                    floatingPanel.showStatus(`✅ 正在保存最近 ${rollingDuration} 秒...`);
                }
            });
        };
    }
    
    const fullRecBtn = document.getElementById('streamax-toggle-full-recording');
    if (fullRecBtn) {
        fullRecBtn.onclick = () => {
            if (!fullRecordingMode) {
                // 开始完整录制（独立于滚动录制）
                startRecording('full');
                fullRecBtn.textContent = '⏹️ 停止录制';
                fullRecBtn.className = 'streamax-button streamax-button-secondary';
                if (floatingPanel) {
                    floatingPanel.showStatus('✅ 开始完整录制');
                }
            } else {
                // 停止并保存完整录制
                requestStorageSnapshot().then(storageSnapshot => {
                    // 保存完整录制的数据
                    safeSendMessage({ 
                        type: 'SAVE_FULL',
                        networkLogs: networkLogs.slice(),
                        consoleLogs: consoleLogs.slice(),
                        storageLogs: storageLogs.slice(),
                        storageSnapshot: storageSnapshot,
                        enhancedLogs: getAllEnhancedLogs()
                    });
                    
                    // 停止完整录制
                    stopRecording();
                    
                    // 清空完整录制的缓冲区
                    safeSendMessage({ type: 'CLEAR_FULL_BUFFER' });
                    
                    // 重新启动滚动录制
                    setTimeout(() => {
                        startRecording('rolling');
                    }, 100);
                    
                    fullRecBtn.textContent = '▶️ 完整录制';
                    fullRecBtn.className = 'streamax-button streamax-button-danger';
                    if (floatingPanel) {
                        floatingPanel.showStatus('✅ 录制已保存');
                    }
                });
            }
        };
    }
    
    const openPlayerBtn = document.getElementById('streamax-open-player');
    if (openPlayerBtn) {
        openPlayerBtn.onclick = () => {
            safeSendMessage({ type: 'OPEN_PLAYER' });
        };
    }
}

// 绑定 Mock 事件
function bindMockEvents() {
    const saveMockBtn = document.getElementById('streamax-save-mock-config');
    if (saveMockBtn) {
        saveMockBtn.onclick = () => {
            const targetUrl = document.getElementById('streamax-target-url').value.trim();
            const mockUrl = document.getElementById('streamax-mock-url').value.trim();
            const enabled = document.getElementById('streamax-api-mock-enabled').checked;
            
            if (!targetUrl || !mockUrl) {
                if (floatingPanel) {
                    floatingPanel.showStatus('❌ 请填写完整的 URL 配置', 'error');
                }
                return;
            }
            
            safeStorageSet({ TARGET_URL: targetUrl, MOCK_URL: mockUrl, ENABLED: enabled }, () => {
                if (floatingPanel) {
                    floatingPanel.showStatus('✅ Mock 配置已保存，刷新页面生效');
                }
            });
        };
    }
}

// 绑定权限事件
function bindAuthEvents() {
    const authEnableBtn = document.getElementById('streamax-auth-enable');
    if (authEnableBtn) {
        authEnableBtn.onclick = async () => {
            const result = await callPageFunction('setDisableAuth', [false]);
            if (floatingPanel) {
                floatingPanel.showStatus(
                    result.success ? '✅ 权限已启用' : '❌ ' + (result.error || '设置失败'),
                    result.success ? 'success' : 'error'
                );
            }
        };
    }
    
    const authDisableBtn = document.getElementById('streamax-auth-disable');
    if (authDisableBtn) {
        authDisableBtn.onclick = async () => {
            const result = await callPageFunction('setDisableAuth', [true]);
            if (floatingPanel) {
                floatingPanel.showStatus(
                    result.success ? '✅ 权限已禁用' : '❌ ' + (result.error || '设置失败'),
                    result.success ? 'success' : 'error'
                );
            }
        };
    }
}

// 绑定样式事件
function bindStyleEvents() {
    const domesticBtn = document.getElementById('streamax-style-domestic');
    if (domesticBtn) {
        domesticBtn.onclick = async () => {
            const result = await callPageFunction('changeGlobalSystemComponentStyle', []);
            if (floatingPanel) {
                floatingPanel.showStatus(
                    result.success ? '✅ 已切换到国内风格' : '❌ ' + (result.error || '方法不存在'),
                    result.success ? 'success' : 'error'
                );
            }
        };
    }
    
    const abroadBtn = document.getElementById('streamax-style-abroad');
    if (abroadBtn) {
        abroadBtn.onclick = async () => {
            const result = await callPageFunction('changeGlobalSystemComponentStyle', ['abroad']);
            if (floatingPanel) {
                floatingPanel.showStatus(
                    result.success ? '✅ 已切换到国外风格' : '❌ ' + (result.error || '方法不存在'),
                    result.success ? 'success' : 'error'
                );
            }
        };
    }
    
    const darkBtn = document.getElementById('streamax-theme-dark');
    if (darkBtn) {
        darkBtn.onclick = async () => {
            const result = await callPageFunction('changeGlobalThemeStyle', ['dark']);
            if (floatingPanel) {
                floatingPanel.showStatus(
                    result.success ? '✅ 已切换到暗黑主题' : '❌ ' + (result.error || '方法不存在'),
                    result.success ? 'success' : 'error'
                );
            }
        };
    }
    
    const lightBtn = document.getElementById('streamax-theme-light');
    if (lightBtn) {
        lightBtn.onclick = async () => {
            const result = await callPageFunction('changeGlobalThemeStyle', ['light']);
            if (floatingPanel) {
                floatingPanel.showStatus(
                    result.success ? '✅ 已切换到明亮主题' : '❌ ' + (result.error || '方法不存在'),
                    result.success ? 'success' : 'error'
                );
            }
        };
    }
    
    const mixBtn = document.getElementById('streamax-theme-mix');
    if (mixBtn) {
        mixBtn.onclick = async () => {
            const result = await callPageFunction('changeGlobalThemeStyle', ['mix']);
            if (floatingPanel) {
                floatingPanel.showStatus(
                    result.success ? '✅ 已切换到混合主题' : '❌ ' + (result.error || '方法不存在'),
                    result.success ? 'success' : 'error'
                );
            }
        };
    }
}

// 绑定日志事件
function bindLogEvents() {
    const clearLogsBtn = document.getElementById('clear-logs');
    if (clearLogsBtn) {
        clearLogsBtn.onclick = () => {
            consoleLogs = [];
            updateLogsTabUI();
            if (floatingPanel) {
                floatingPanel.showStatus('✅ 日志已清空');
            }
        };
    }
    
    const exportLogsBtn = document.getElementById('export-logs');
    if (exportLogsBtn) {
        exportLogsBtn.onclick = () => {
            if (typeof StreamaxUIUpdates !== 'undefined') {
                StreamaxUIUpdates.exportLogs(consoleLogs);
                if (floatingPanel) {
                    floatingPanel.showStatus('✅ 日志已导出');
                }
            }
        };
    }
    
    const logSearch = document.getElementById('log-search');
    if (logSearch) {
        logSearch.oninput = () => {
            updateLogsTabUI();
        };
    }
    
    const logLevelFilter = document.getElementById('log-level-filter');
    if (logLevelFilter) {
        logLevelFilter.onchange = () => {
            updateLogsTabUI();
        };
    }
}

// 绑定错误事件
function bindErrorEvents() {
    const clearErrorsBtn = document.getElementById('clear-errors');
    if (clearErrorsBtn) {
        clearErrorsBtn.onclick = () => {
            trackedErrors = [];
            updateErrorsTabUI();
            if (floatingPanel) {
                floatingPanel.showStatus('✅ 错误已清空');
            }
        };
    }
    
    const errorTypeFilter = document.getElementById('error-type-filter');
    if (errorTypeFilter) {
        errorTypeFilter.onchange = () => {
            updateErrorsTabUI();
        };
    }
}

// 绑定配置事件
function bindConfigEvents() {
    const exportAllBtn = document.getElementById('export-all');
    if (exportAllBtn) {
        exportAllBtn.onclick = () => {
            const allData = {
                networkLogs: networkLogs,
                consoleLogs: consoleLogs,
                storageLogs: storageLogs,
                enhancedLogs: getAllEnhancedLogs()
            };
            
            if (typeof StreamaxUIUpdates !== 'undefined') {
                StreamaxUIUpdates.exportAllData(allData);
                if (floatingPanel) {
                    floatingPanel.showStatus('✅ 数据已导出');
                }
            }
        };
    }
    
    const clearAllBtn = document.getElementById('clear-all');
    if (clearAllBtn) {
        clearAllBtn.onclick = () => {
            if (confirm('确定要清空所有数据吗？此操作不可恢复。')) {
                clearEnhancedLogs();
                networkLogs = [];
                consoleLogs = [];
                storageLogs = [];
                if (floatingPanel) {
                    floatingPanel.showStatus('✅ 所有数据已清空');
                }
            }
        };
    }
}

// 启动实时更新
let realtimeUpdateInterval = null;

function startRealtimeUpdates() {
    if (realtimeUpdateInterval) {
        clearInterval(realtimeUpdateInterval);
    }
    
    realtimeUpdateInterval = setInterval(() => {
        updateAllTabs();
    }, 2000);
}

// 更新所有标签页
function updateAllTabs() {
    if (typeof StreamaxUIUpdates === 'undefined') return;
    
    // 更新录制统计
    updateRecordingStatsUI();
    
    // 根据当前标签页更新对应内容
    if (floatingPanel && floatingPanel.currentTab) {
        switch (floatingPanel.currentTab) {
            case 'logs':
                updateLogsTabUI();
                break;
            case 'performance':
                updatePerformanceTabUI();
                break;
            case 'errors':
                updateErrorsTabUI();
                break;
        }
    }
    
    // 更新状态栏
    updateStatusBarUI();
}

// 更新录制统计
function updateRecordingStatsUI() {
    if (typeof StreamaxUIUpdates === 'undefined') return;
    
    const stats = {
        eventCount: eventBuffer.length,
        networkCount: networkLogs.length,
        consoleCount: consoleLogs.length,
        errorCount: trackedErrors.length
    };
    
    StreamaxUIUpdates.updateRecordingStats(stats);
    
    // 更新录制状态
    const statusEl = document.getElementById('streamax-record-status');
    if (statusEl) {
        statusEl.textContent = isRecording ? 
            (fullRecordingMode ? '🔴 完整录制中' : '🔴 滚动录制中') : 
            '⚪ 未录制';
        statusEl.style.color = isRecording ? '#f44336' : '#666';
    }
    
    // 更新缓冲区大小
    const bufferEl = document.getElementById('streamax-buffer-size');
    if (bufferEl) {
        safeSendMessage({ type: 'GET_RECORDING_STATUS' }, (response) => {
            if (response && bufferEl) {
                bufferEl.textContent = `${response.bufferSize || 0} 事件`;
            }
        });
    }
}

// 更新日志标签页
function updateLogsTabUI() {
    if (typeof StreamaxUIUpdates === 'undefined') return;
    
    const searchEl = document.getElementById('log-search');
    const filterEl = document.getElementById('log-level-filter');
    
    const searchTerm = searchEl ? searchEl.value : '';
    const levelFilter = filterEl ? filterEl.value : 'all';
    
    StreamaxUIUpdates.updateLogsTab(consoleLogs, searchTerm, levelFilter);
}

// 更新性能标签页
function updatePerformanceTabUI() {
    if (typeof StreamaxUIUpdates === 'undefined') return;
    
    const enhancedLogs = getAllEnhancedLogs();
    
    // 获取最新的性能指标
    const metrics = {
        lcp: null,
        fid: null,
        cls: null,
        fps: 60,
        memory: null,
        longTasks: []
    };
    
    // 从性能指标中提取数据
    if (enhancedLogs.performanceMetrics && enhancedLogs.performanceMetrics.length > 0) {
        enhancedLogs.performanceMetrics.forEach(metric => {
            if (metric.name === 'LCP') metrics.lcp = metric;
            else if (metric.name === 'FID') metrics.fid = metric;
            else if (metric.name === 'CLS') metrics.cls = metric;
            else if (metric.type === 'fps') metrics.fps = metric.value;
            else if (metric.type === 'memory') metrics.memory = metric;
            else if (metric.type === 'longtask') metrics.longTasks.push(metric);
        });
    }
    
    StreamaxUIUpdates.updatePerformanceTab(metrics);
}

// 更新错误标签页
function updateErrorsTabUI() {
    if (typeof StreamaxUIUpdates === 'undefined') return;
    
    const filterEl = document.getElementById('error-type-filter');
    const typeFilter = filterEl ? filterEl.value : 'all';
    
    StreamaxUIUpdates.updateErrorsTab(trackedErrors, typeFilter);
}

// 更新状态栏
function updateStatusBarUI() {
    if (typeof StreamaxUIUpdates === 'undefined') return;
    
    const stats = {
        cpu: 0, // TODO: 实现 CPU 监控
        memory: performance.memory ? performance.memory.usedJSHeapSize : 0,
        eventCount: eventBuffer.length + networkLogs.length + consoleLogs.length
    };
    
    StreamaxUIUpdates.updateStatusBar(stats);
}
