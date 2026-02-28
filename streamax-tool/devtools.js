/**
 * DevTools Script - 捕获控制台日志
 */

// 获取当前 tab ID
const tabId = chrome.devtools.inspectedWindow.tabId;

// 监听控制台消息
chrome.devtools.inspectedWindow.onResourceAdded.addListener((resource) => {
    // 可以在这里处理资源加载
});

// 使用 eval 来捕获控制台日志
// 注入一个脚本来拦截 console 方法
const consoleInterceptorScript = `
(function() {
    if (window.__STREAMAX_CONSOLE_INTERCEPTED__) return;
    window.__STREAMAX_CONSOLE_INTERCEPTED__ = true;
    
    const originalConsole = {};
    const methods = ['log', 'info', 'warn', 'error', 'debug'];
    
    methods.forEach(method => {
        originalConsole[method] = console[method];
        console[method] = function(...args) {
            // 调用原始方法
            originalConsole[method].apply(console, args);
            
            // 发送到 DevTools
            try {
                const serializedArgs = args.map(arg => {
                    if (arg === null) return 'null';
                    if (arg === undefined) return 'undefined';
                    if (typeof arg === 'function') return arg.toString();
                    if (typeof arg === 'object') {
                        try {
                            return JSON.stringify(arg);
                        } catch (e) {
                            return String(arg);
                        }
                    }
                    return String(arg);
                });
                
                // 获取堆栈信息
                let stack = null;
                try {
                    throw new Error();
                } catch (e) {
                    stack = e.stack;
                }
                
                // 发送消息到 content script
                window.postMessage({
                    type: 'STREAMAX_CONSOLE_LOG',
                    data: {
                        type: method,
                        args: serializedArgs,
                        stack: stack,
                        timestamp: Date.now(),
                        url: window.location.href
                    }
                }, '*');
            } catch (e) {
                // 静默失败
            }
        };
    });
})();
`;

// 注入控制台拦截脚本
chrome.devtools.inspectedWindow.eval(consoleInterceptorScript, (result, isException) => {
    if (isException) {
        console.error('Failed to inject console interceptor:', isException);
    }
});

// 监听来自页面的消息并转发到 content script
// 注意：DevTools 不能直接监听 postMessage，需要通过 content script 中转

// 创建一个 DevTools 面板，用于导出已部署资源
chrome.devtools.panels.create(
    'Streamax Tools',
    '',
    'devtools-panel.html',
    function () {
        // 面板创建成功后的回调，目前不需要额外处理
    }
);
