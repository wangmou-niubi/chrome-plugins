/**
 * Injected Script - 运行在页面上下文（MAIN world）
 * 这个脚本可以直接访问页面的 window 对象和全局变量
 * 
 * 在 Chrome 扩展的 MAIN world 中：
 * - window 对象就是页面的真实 window（相当于 Tampermonkey 的 unsafeWindow）
 * - 可以直接调用页面定义的全局函数
 * - 可以直接访问和修改页面的全局变量
 * 
 * 这与 Tampermonkey 的 unsafeWindow 功能完全相同
 */

(function() {
    'use strict';
    
    
    // 标记注入成功
    window.__API_INTERCEPTOR_INJECTED__ = true;
    
    // 等待配置从 content script 传递过来
    let CONFIG = {
        TARGET_URL: '',
        MOCK_URL: '',
        ENABLED: true
    };
    
    // 监听配置更新
    window.addEventListener('api-interceptor-config', (event) => {
        CONFIG = event.detail;
        if (CONFIG.ENABLED) {
            initInterceptor();
        }
    });
    
    // 初始化拦截器
    function initInterceptor() {
        // 解析目标 URL
        function parseTargetUrl(targetUrl) {
            try {
                const urlObj = new URL(targetUrl);
                return {
                    fullUrl: targetUrl,
                    origin: urlObj.origin,
                    pathname: urlObj.pathname
                };
            } catch (e) {
                console.error('[API拦截器] 无效的目标URL:', targetUrl);
                return null;
            }
        }
        
        // 检查 URL 是否需要拦截
        function shouldIntercept(url) {
            if (!CONFIG.TARGET_URL) return false;
            
            const parsedTarget = parseTargetUrl(CONFIG.TARGET_URL);
            if (!parsedTarget) return false;
            
            // 完整 URL 匹配
            if (url.includes(CONFIG.TARGET_URL)) {
                return true;
            }
            
            // 相对路径匹配
            if (url.startsWith(parsedTarget.pathname)) {
                return true;
            }
            
            // 当前页面在目标域名下的相对路径
            if (url.startsWith('/') && window.location.origin === parsedTarget.origin) {
                if (url.startsWith(parsedTarget.pathname)) {
                    return true;
                }
            }
            
            return false;
        }
        
        // 构建新的 URL
        function buildNewUrl(url) {
            const parsedTarget = parseTargetUrl(CONFIG.TARGET_URL);
            if (!parsedTarget) return url;
            
            // 完整 URL 替换
            if (url.includes(CONFIG.TARGET_URL)) {
                return url.replace(CONFIG.TARGET_URL, CONFIG.MOCK_URL.replace(/\/$/, ''));
            }
            
            // 相对路径构建
            if (url.startsWith(parsedTarget.pathname)) {
                const relativePath = url.substring(parsedTarget.pathname.length);
                const mockUrlBase = CONFIG.MOCK_URL.endsWith('/') ? CONFIG.MOCK_URL : CONFIG.MOCK_URL + '/';
                const cleanRelativePath = relativePath.startsWith('/') ? relativePath.substring(1) : relativePath;
                return mockUrlBase + cleanRelativePath;
            }
            
            return url;
        }
        
        // 拦截 XMLHttpRequest
        if (!window.__XHR_INTERCEPTED__) {
            window.__XHR_INTERCEPTED__ = true;
            
            const originalXHROpen = XMLHttpRequest.prototype.open;
            const originalXHRSend = XMLHttpRequest.prototype.send;
            
            XMLHttpRequest.prototype.open = function(method, url, ...rest) {
                this._method = method;
                this._url = url;
                
                if (shouldIntercept(url)) {
                    const newUrl = buildNewUrl(url);
                    return originalXHROpen.call(this, method, newUrl, ...rest);
                }
                
                return originalXHROpen.call(this, method, url, ...rest);
            };
            
            XMLHttpRequest.prototype.send = function(...args) {
                return originalXHRSend.apply(this, args);
            };
        }
        
        // 拦截 Fetch API
        if (!window.__FETCH_INTERCEPTED__) {
            window.__FETCH_INTERCEPTED__ = true;
            
            const originalFetch = window.fetch;
            window.fetch = function(url, options = {}) {
                const urlString = typeof url === 'string' ? url : url.url;
                
                if (shouldIntercept(urlString)) {
                    const newUrl = buildNewUrl(urlString);
                    
                    if (typeof url === 'string') {
                        return originalFetch(newUrl, options);
                    } else {
                        const newRequest = new Request(newUrl, url);
                        return originalFetch(newRequest, options);
                    }
                }
                
                return originalFetch(url, options);
            };
        }
    }
    
    // 暴露全局函数供浮动面板调用
    // 在 Chrome 扩展的 MAIN world 中，window 就相当于 Tampermonkey 的 unsafeWindow
    window.__API_INTERCEPTOR__ = {
        changeGlobalSystemComponentStyle: function(style) {
            // 直接调用页面的全局函数（相当于 unsafeWindow.changeGlobalSystemComponentStyle）
            if (typeof window.changeGlobalSystemComponentStyle === 'function') {
                if (style === undefined) {
                    // 国内风格：不传参数
                    window.changeGlobalSystemComponentStyle();
                } else {
                    // 国外风格：传 'abroad'
                    window.changeGlobalSystemComponentStyle(style);
                }
                return { success: true };
            }
            return { success: false, error: 'changeGlobalSystemComponentStyle 方法不存在' };
        },
        changeGlobalThemeStyle: function(theme) {
            // 直接调用页面的全局函数（相当于 unsafeWindow.changeGlobalThemeStyle）
            if (typeof window.changeGlobalThemeStyle === 'function') {
                window.changeGlobalThemeStyle(theme);
                return { success: true };
            }
            return { success: false, error: 'changeGlobalThemeStyle 方法不存在' };
        },
        setDisableAuth: function(value) {
            // 直接访问页面的全局变量（相当于 unsafeWindow.APP_GLOBAL_DATA）
            try {
                if (window.APP_GLOBAL_DATA && 
                    window.APP_GLOBAL_DATA.__RUNTIME_STARRY_CONFIG) {
                    window.APP_GLOBAL_DATA.__RUNTIME_STARRY_CONFIG.disableAuth = value;
                    return { success: true };
                } else {
                    return { success: false, error: 'APP_GLOBAL_DATA.__RUNTIME_STARRY_CONFIG 不存在' };
                }
            } catch (e) {
                return { success: false, error: e.message };
            }
        },
        getTimeZoneInfo: function() {
            try {
                if (window.APP_GLOBAL_DATA && window.APP_GLOBAL_DATA.APP_USER_CONFIG) {
                    const config = window.APP_GLOBAL_DATA.APP_USER_CONFIG;
                    const timeZoneNum = Number(config.timeZone) || 0;
                    const summerTimeOffsetNum = Number(config.summerTimeOffset) || 0;
                    const timeZoneHours = timeZoneNum / 3600;
                    const summerTimeHours = summerTimeOffsetNum / 3600;
                    
                    return {
                        success: true,
                        timeZone: timeZoneNum,
                        timeZoneHours,
                        summerTimeOffset: summerTimeOffsetNum,
                        summerTimeHours
                    };
                } else {
                    return { success: false, error: 'APP_USER_CONFIG 不存在' };
                }
            } catch (e) {
                return { success: false, error: e.message };
            }
        },
        getConfig: function() {
            return CONFIG;
        },
        updateConfig: function(newConfig) {
            CONFIG = Object.assign(CONFIG, newConfig);
            if (CONFIG.ENABLED) {
                initInterceptor();
            }
            return { success: true };
        }
    };
    
    // 监听来自 content script 的函数调用请求
    window.addEventListener('api-interceptor-call-function', (event) => {
        const { eventId, functionName, args } = event.detail;
        
        let result = null;
        let success = false;
        
        try {
            // 优先从 __API_INTERCEPTOR__ 调用（我们封装的函数）
            if (window.__API_INTERCEPTOR__ && typeof window.__API_INTERCEPTOR__[functionName] === 'function') {
                result = window.__API_INTERCEPTOR__[functionName].apply(window, args);
                
                if (result && typeof result === 'object' && 'success' in result) {
                    success = result.success;
                } else {
                    success = result !== false;
                }
            }
            // 如果 __API_INTERCEPTOR__ 中没有，尝试直接调用页面的全局函数
            else if (typeof window[functionName] === 'function') {
                result = window[functionName].apply(window, args);
                success = result !== false;
            } else {
                console.warn('[Injected] 函数不存在:', functionName);
                result = { success: false, error: '函数不存在: ' + functionName };
            }
        } catch (e) {
            console.error('[Injected] 函数调用异常:', e);
            success = false;
            result = { success: false, error: e.message };
        }
        
        // 发送结果回 content script
        window.dispatchEvent(new CustomEvent(eventId + '-response', {
            detail: { 
                eventId: eventId, 
                success: success,
                result: result
            }
        }));
    });
    
    // 通知 content script 注入成功
    window.dispatchEvent(new CustomEvent('api-interceptor-injected', {
        detail: { success: true }
    }));
    
    // ==================== 存储变化监控 ====================
    let isMonitoringStorage = false;
    let storageSnapshots = {
        localStorage: {},
        sessionStorage: {},
        cookies: {},
        indexedDB: {}
    };
    
    // 监听开始存储监控
    window.addEventListener('start-storage-monitor', () => {
        if (isMonitoringStorage) return;
        isMonitoringStorage = true;
        
        // 初始化快照
        captureStorageSnapshot();
        
        // 监控 LocalStorage
        monitorLocalStorage();
        
        // 监控 SessionStorage
        monitorSessionStorage();
        
        // 监控 Cookie
        monitorCookies();
        
        // 监控 IndexedDB
        monitorIndexedDB();
    });
    
    // 监听停止存储监控
    window.addEventListener('stop-storage-monitor', () => {
        if (!isMonitoringStorage) return;
        isMonitoringStorage = false;
        // 恢复原始方法
        restoreStorageMethods();
    });
    
    // 捕获存储快照
    function captureStorageSnapshot() {
        try {
            // LocalStorage 快照
            storageSnapshots.localStorage = {};
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                storageSnapshots.localStorage[key] = localStorage.getItem(key);
            }
            
            // SessionStorage 快照
            storageSnapshots.sessionStorage = {};
            for (let i = 0; i < sessionStorage.length; i++) {
                const key = sessionStorage.key(i);
                storageSnapshots.sessionStorage[key] = sessionStorage.getItem(key);
            }
            
            // Cookie 快照
            storageSnapshots.cookies = parseCookies(document.cookie);
            
        } catch (e) {
            console.error('[Injected] 捕获存储快照失败:', e);
        }
    }
    
    // 解析 Cookie
    function parseCookies(cookieString) {
        const cookies = {};
        if (!cookieString) return cookies;
        
        cookieString.split(';').forEach(cookie => {
            const parts = cookie.trim().split('=');
            if (parts.length >= 2) {
                cookies[parts[0]] = parts.slice(1).join('=');
            }
        });
        
        return cookies;
    }
    
    // 监控 LocalStorage
    const originalLocalStorageSetItem = Storage.prototype.setItem;
    const originalLocalStorageRemoveItem = Storage.prototype.removeItem;
    const originalLocalStorageClear = Storage.prototype.clear;
    
    // 分析存储变化
    function analyzeStorageChange(oldValue, newValue) {
        const analysis = {
            sizeChange: 0,
            typeChange: false,
            isJSON: false,
            structureChange: null
        };
        
        // 计算大小变化
        const oldSize = oldValue ? oldValue.length : 0;
        const newSize = newValue ? newValue.length : 0;
        analysis.sizeChange = newSize - oldSize;
        
        // 检测类型变化
        try {
            const oldParsed = oldValue ? JSON.parse(oldValue) : null;
            const newParsed = newValue ? JSON.parse(newValue) : null;
            
            analysis.isJSON = true;
            
            if (oldParsed !== null && newParsed !== null) {
                const oldType = typeof oldParsed;
                const newType = typeof newParsed;
                analysis.typeChange = oldType !== newType;
                
                // 如果都是对象，分析结构变化
                if (oldType === 'object' && newType === 'object' && !Array.isArray(oldParsed) && !Array.isArray(newParsed)) {
                    const oldKeys = Object.keys(oldParsed);
                    const newKeys = Object.keys(newParsed);
                    
                    analysis.structureChange = {
                        addedKeys: newKeys.filter(k => !oldKeys.includes(k)),
                        removedKeys: oldKeys.filter(k => !newKeys.includes(k)),
                        modifiedKeys: newKeys.filter(k => oldKeys.includes(k) && oldParsed[k] !== newParsed[k])
                    };
                }
            }
        } catch (e) {
            // 不是 JSON，跳过结构分析
            analysis.isJSON = false;
        }
        
        return analysis;
    }
    
    function monitorLocalStorage() {
        Storage.prototype.setItem = function(key, value) {
            const oldValue = this.getItem(key);
            const result = originalLocalStorageSetItem.call(this, key, value);
            
            if (isMonitoringStorage) {
                const storageType = this === window.localStorage ? 'localStorage' : 
                                   this === window.sessionStorage ? 'sessionStorage' : 'unknown';
                
                if (storageType !== 'unknown') {
                    // 计算变化分析
                    const changeAnalysis = analyzeStorageChange(oldValue, value);
                    
                    window.dispatchEvent(new CustomEvent('storage-change', {
                        detail: {
                            type: storageType,
                            action: oldValue === null ? 'add' : 'update',
                            key: key,
                            oldValue: oldValue,
                            newValue: value,
                            timestamp: Date.now(),
                            changeAnalysis: changeAnalysis // 新增变化分析
                        }
                    }));
                }
            }
            
            return result;
        };
        
        Storage.prototype.removeItem = function(key) {
            const oldValue = this.getItem(key);
            const result = originalLocalStorageRemoveItem.call(this, key);
            
            if (isMonitoringStorage && oldValue !== null) {
                const storageType = this === window.localStorage ? 'localStorage' : 
                                   this === window.sessionStorage ? 'sessionStorage' : 'unknown';
                
                if (storageType !== 'unknown') {
                    window.dispatchEvent(new CustomEvent('storage-change', {
                        detail: {
                            type: storageType,
                            action: 'remove',
                            key: key,
                            oldValue: oldValue,
                            newValue: null,
                            timestamp: Date.now()
                        }
                    }));
                }
            }
            
            return result;
        };
        
        Storage.prototype.clear = function() {
            const snapshot = {};
            const storageType = this === window.localStorage ? 'localStorage' : 
                               this === window.sessionStorage ? 'sessionStorage' : 'unknown';
            
            if (isMonitoringStorage && storageType !== 'unknown') {
                for (let i = 0; i < this.length; i++) {
                    const key = this.key(i);
                    snapshot[key] = this.getItem(key);
                }
            }
            
            const result = originalLocalStorageClear.call(this);
            
            if (isMonitoringStorage && storageType !== 'unknown') {
                window.dispatchEvent(new CustomEvent('storage-change', {
                    detail: {
                        type: storageType,
                        action: 'clear',
                        snapshot: snapshot,
                        timestamp: Date.now()
                    }
                }));
            }
            
            return result;
        };
    }
    
    // 监控 SessionStorage（使用相同的拦截器）
    function monitorSessionStorage() {
        // SessionStorage 使用相同的 Storage.prototype，已经被拦截
        // 只需要在事件中区分类型
    }
    
    // 监控 Cookie
    const originalCookieDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
    
    function monitorCookies() {
        Object.defineProperty(document, 'cookie', {
            get() {
                return originalCookieDescriptor.get.call(this);
            },
            set(value) {
                const oldCookies = parseCookies(originalCookieDescriptor.get.call(this));
                const result = originalCookieDescriptor.set.call(this, value);
                
                if (isMonitoringStorage) {
                    const newCookies = parseCookies(originalCookieDescriptor.get.call(this));
                    
                    // 检测变化
                    const cookieName = value.split('=')[0].trim();
                    const oldValue = oldCookies[cookieName];
                    const newValue = newCookies[cookieName];
                    
                    window.dispatchEvent(new CustomEvent('storage-change', {
                        detail: {
                            type: 'cookie',
                            action: oldValue === undefined ? 'add' : (newValue === undefined ? 'remove' : 'update'),
                            key: cookieName,
                            oldValue: oldValue,
                            newValue: newValue,
                            rawValue: value,
                            timestamp: Date.now()
                        }
                    }));
                }
                
                return result;
            },
            configurable: true
        });
    }
    
    // 监控 IndexedDB
    const originalIDBOpen = window.indexedDB.open;
    const originalIDBDeleteDatabase = window.indexedDB.deleteDatabase;
    
    function monitorIndexedDB() {
        window.indexedDB.open = function(name, version) {
            const request = originalIDBOpen.call(this, name, version);
            
            if (isMonitoringStorage) {
                window.dispatchEvent(new CustomEvent('storage-change', {
                    detail: {
                        type: 'indexedDB',
                        action: 'open',
                        database: name,
                        version: version,
                        timestamp: Date.now()
                    }
                }));
            }
            
            // 监听成功事件
            request.addEventListener('success', function() {
                const db = this.result;
                
                if (isMonitoringStorage) {
                    window.dispatchEvent(new CustomEvent('storage-change', {
                        detail: {
                            type: 'indexedDB',
                            action: 'opened',
                            database: name,
                            version: db.version,
                            objectStores: Array.from(db.objectStoreNames),
                            timestamp: Date.now()
                        }
                    }));
                }
                
                // 拦截事务操作
                const originalTransaction = db.transaction.bind(db);
                db.transaction = function(storeNames, mode) {
                    const transaction = originalTransaction(storeNames, mode);
                    
                    if (isMonitoringStorage && mode === 'readwrite') {
                        window.dispatchEvent(new CustomEvent('storage-change', {
                            detail: {
                                type: 'indexedDB',
                                action: 'transaction',
                                database: name,
                                stores: Array.isArray(storeNames) ? storeNames : [storeNames],
                                mode: mode,
                                timestamp: Date.now()
                            }
                        }));
                    }
                    
                    return transaction;
                };
            });
            
            return request;
        };
        
        window.indexedDB.deleteDatabase = function(name) {
            const request = originalIDBDeleteDatabase.call(this, name);
            
            if (isMonitoringStorage) {
                window.dispatchEvent(new CustomEvent('storage-change', {
                    detail: {
                        type: 'indexedDB',
                        action: 'deleteDatabase',
                        database: name,
                        timestamp: Date.now()
                    }
                }));
            }
            
            return request;
        };
    }
    
    // 恢复原始存储方法
    function restoreStorageMethods() {
        Storage.prototype.setItem = originalLocalStorageSetItem;
        Storage.prototype.removeItem = originalLocalStorageRemoveItem;
        Storage.prototype.clear = originalLocalStorageClear;
        
        if (originalCookieDescriptor) {
            Object.defineProperty(document, 'cookie', originalCookieDescriptor);
        }
        
        window.indexedDB.open = originalIDBOpen;
        window.indexedDB.deleteDatabase = originalIDBDeleteDatabase;
    }
    
    // ==================== 捕获系统信息 ====================
    
    // 安全的深拷贝函数，处理循环引用
    function safeDeepCopy(obj, maxDepth = 10, seen = new WeakMap()) {
        // 处理基本类型
        if (obj === null || typeof obj !== 'object') {
            return obj;
        }
        
        // 检查深度限制
        if (maxDepth <= 0) {
            return '[Max Depth Reached]';
        }
        
        // 检查循环引用
        if (seen.has(obj)) {
            return '[Circular Reference]';
        }
        
        // 处理日期
        if (obj instanceof Date) {
            return obj.toISOString();
        }
        
        // 处理正则表达式
        if (obj instanceof RegExp) {
            return obj.toString();
        }
        
        // 处理数组
        if (Array.isArray(obj)) {
            seen.set(obj, true);
            const result = obj.map(item => safeDeepCopy(item, maxDepth - 1, seen));
            seen.delete(obj);
            return result;
        }
        
        // 处理普通对象
        seen.set(obj, true);
        const result = {};
        
        try {
            for (const key in obj) {
                if (obj.hasOwnProperty(key)) {
                    try {
                        const value = obj[key];
                        
                        // 跳过函数
                        if (typeof value === 'function') {
                            result[key] = '[Function]';
                            continue;
                        }
                        
                        // 跳过 DOM 元素
                        if (value instanceof Element || value instanceof Node) {
                            result[key] = '[DOM Element]';
                            continue;
                        }
                        
                        // 跳过 Symbol
                        if (typeof value === 'symbol') {
                            result[key] = '[Symbol]';
                            continue;
                        }
                        
                        // 递归拷贝
                        result[key] = safeDeepCopy(value, maxDepth - 1, seen);
                    } catch (e) {
                        result[key] = `[Error: ${e.message}]`;
                    }
                }
            }
        } catch (e) {
            seen.delete(obj);
            return { error: e.message };
        }
        
        seen.delete(obj);
        return result;
    }
    
    window.addEventListener('capture-system-info', () => {
        const systemInfo = {
            timestamp: Date.now(),
            url: window.location.href,
            APP_CONFIG: null,
            APP_GLOBAL_DATA: null,
            RUNTIME_CONFIG: null,
            MODULE_VERSION_INFO: null
        };
        
        try {
            // 捕获 APP_CONFIG
            if (typeof window.APP_CONFIG !== 'undefined') {
                systemInfo.APP_CONFIG = safeDeepCopy(window.APP_CONFIG);
            }
        } catch (e) {
            console.warn('[Injected] 捕获 APP_CONFIG 失败:', e);
            systemInfo.APP_CONFIG = { error: e.message };
        }
        
        try {
            // 捕获 APP_GLOBAL_DATA
            if (typeof window.APP_GLOBAL_DATA !== 'undefined') {
                systemInfo.APP_GLOBAL_DATA = safeDeepCopy(window.APP_GLOBAL_DATA);
            }
        } catch (e) {
            console.warn('[Injected] 捕获 APP_GLOBAL_DATA 失败:', e);
            systemInfo.APP_GLOBAL_DATA = { error: e.message };
        }
        
        try {
            // 捕获 RUNTIME_CONFIG
            if (typeof window.RUNTIME_CONFIG !== 'undefined') {
                systemInfo.RUNTIME_CONFIG = safeDeepCopy(window.RUNTIME_CONFIG);
            }
        } catch (e) {
            console.warn('[Injected] 捕获 RUNTIME_CONFIG 失败:', e);
            systemInfo.RUNTIME_CONFIG = { error: e.message };
        }
        
        try {
            // 捕获 MODULE_VERSION_INFO
            if (typeof window.MODULE_VERSION_INFO !== 'undefined') {
                systemInfo.MODULE_VERSION_INFO = safeDeepCopy(window.MODULE_VERSION_INFO);
            }
        } catch (e) {
            console.warn('[Injected] 捕获 MODULE_VERSION_INFO 失败:', e);
            systemInfo.MODULE_VERSION_INFO = { error: e.message };
        }
        
        // 发送到 content script
        window.dispatchEvent(new CustomEvent('system-info-ready', {
            detail: systemInfo
        }));
    });
    
    // ==================== 导出所有存储内容 ====================
    window.addEventListener('export-all-storage', async (event) => {
        
        const storageSnapshot = {
            timestamp: Date.now(),
            url: window.location.href,
            localStorage: {},
            sessionStorage: {},
            cookies: {},
            indexedDB: {}
        };
        
        try {
            // 导出 LocalStorage
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                storageSnapshot.localStorage[key] = localStorage.getItem(key);
            }
            
            // 导出 SessionStorage
            for (let i = 0; i < sessionStorage.length; i++) {
                const key = sessionStorage.key(i);
                storageSnapshot.sessionStorage[key] = sessionStorage.getItem(key);
            }
            
            // 导出 Cookies
            storageSnapshot.cookies = parseCookies(document.cookie);
            
            // 导出 IndexedDB
            const databases = await window.indexedDB.databases();
            
            for (const dbInfo of databases) {
                try {
                    const dbData = await exportIndexedDB(dbInfo.name);
                    storageSnapshot.indexedDB[dbInfo.name] = dbData;
                } catch (e) {
                    console.error('[Injected] 导出 IndexedDB 失败:', dbInfo.name, e);
                    storageSnapshot.indexedDB[dbInfo.name] = { error: e.message };
                }
            }
            
            
            // 发送到 content script
            window.dispatchEvent(new CustomEvent('storage-snapshot-ready', {
                detail: storageSnapshot
            }));
            
        } catch (e) {
            console.error('[Injected] 导出存储内容失败:', e);
            window.dispatchEvent(new CustomEvent('storage-snapshot-ready', {
                detail: { error: e.message }
            }));
        }
    });
    
    // 导出单个 IndexedDB 数据库
    async function exportIndexedDB(dbName) {
        return new Promise((resolve, reject) => {
            const request = window.indexedDB.open(dbName);
            
            request.onerror = () => reject(request.error);
            
            request.onsuccess = async () => {
                const db = request.result;
                const dbData = {
                    version: db.version,
                    objectStores: {}
                };
                
                try {
                    // 遍历所有对象存储
                    for (const storeName of db.objectStoreNames) {
                        try {
                            const storeData = await exportObjectStore(db, storeName);
                            dbData.objectStores[storeName] = storeData;
                        } catch (e) {
                            console.error('[Injected] 导出对象存储失败:', storeName, e);
                            dbData.objectStores[storeName] = { error: e.message };
                        }
                    }
                    
                    db.close();
                    resolve(dbData);
                } catch (e) {
                    db.close();
                    reject(e);
                }
            };
        });
    }
    
    // 导出单个对象存储
    async function exportObjectStore(db, storeName) {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();
            
            request.onerror = () => reject(request.error);
            
            request.onsuccess = () => {
                const data = {
                    keyPath: store.keyPath,
                    autoIncrement: store.autoIncrement,
                    indexNames: Array.from(store.indexNames),
                    records: request.result
                };
                resolve(data);
            };
        });
    }
    
    // ==================== 日志捕获功能 ====================
    let isCapturingLogs = false;
    let useInterceptor = false; // 是否使用拦截方式（默认关闭，使用 Chrome API）
    let originalXHROpen = null;
    let originalXHRSend = null;
    let originalFetch = null;
    let originalConsole = {};
    let originalWebSocket = null;
    
    // 监听开始捕获日志
    window.addEventListener('start-log-capture', (event) => {
        if (isCapturingLogs) return;
        isCapturingLogs = true;
        
        // 检查是否使用拦截方式（从配置中读取）
        useInterceptor = event.detail?.useInterceptor || false;
        
        if (useInterceptor) {
            // 使用拦截方式（备用方案）
            captureConsoleLogs();
            captureNetworkLogs();
        }
        
        // WebSocket 始终使用拦截方式（Chrome API 不支持 WebSocket）
        captureWebSocketLogs();
        
        // 否则使用 Chrome API（在 background.js 和 devtools.js 中处理）
    });
    
    // 监听停止捕获日志
    window.addEventListener('stop-log-capture', () => {
        if (!isCapturingLogs) return;
        isCapturingLogs = false;
        
        if (useInterceptor) {
            // 恢复拦截的方法
            restoreConsoleLogs();
        }
    });
    
    // 捕获控制台日志
    function captureConsoleLogs() {
        const methods = ['log', 'info', 'warn', 'error', 'debug', 'trace', 'table', 'dir', 'dirxml', 'group', 'groupCollapsed', 'groupEnd'];
        
        methods.forEach(method => {
            originalConsole[method] = console[method];
            
            console[method] = function(...args) {
                // 调用原始方法
                originalConsole[method].apply(console, args);
                
                // 发送日志到 content script
                try {
                    // 序列化参数，保留完整信息
                    const serializedArgs = args.map(arg => {
                        try {
                            if (arg === null) return 'null';
                            if (arg === undefined) return 'undefined';
                            
                            const type = typeof arg;
                            
                            if (type === 'string' || type === 'number' || type === 'boolean') {
                                return String(arg);
                            }
                            
                            if (type === 'function') {
                                return `[Function: ${arg.name || 'anonymous'}]`;
                            }
                            
                            if (arg instanceof Error) {
                                return {
                                    type: 'Error',
                                    name: arg.name,
                                    message: arg.message,
                                    stack: arg.stack
                                };
                            }
                            
                            if (type === 'object') {
                                // 尝试深度序列化对象
                                try {
                                    return JSON.stringify(arg, (key, value) => {
                                        // 处理循环引用
                                        if (typeof value === 'object' && value !== null) {
                                            if (value instanceof Error) {
                                                return {
                                                    type: 'Error',
                                                    name: value.name,
                                                    message: value.message,
                                                    stack: value.stack
                                                };
                                            }
                                            if (value instanceof HTMLElement) {
                                                return `[HTMLElement: ${value.tagName}]`;
                                            }
                                            if (value instanceof Node) {
                                                return `[Node: ${value.nodeName}]`;
                                            }
                                        }
                                        if (typeof value === 'function') {
                                            return `[Function: ${value.name || 'anonymous'}]`;
                                        }
                                        return value;
                                    }, 2);
                                } catch (e) {
                                    // JSON 序列化失败，使用 toString
                                    return String(arg);
                                }
                            }
                            
                            return String(arg);
                        } catch (e) {
                            return '[无法序列化]';
                        }
                    });
                    
                    // 捕获堆栈信息
                    let stack = null;
                    try {
                        throw new Error();
                    } catch (e) {
                        stack = e.stack;
                    }
                    
                    window.dispatchEvent(new CustomEvent('console-log', {
                        detail: {
                            type: method,
                            args: serializedArgs,
                            stack: stack,
                            timestamp: Date.now(),
                            url: window.location.href
                        }
                    }));
                } catch (e) {
                    // 静默失败
                }
            };
        });
    }
    
    // 恢复控制台日志
    function restoreConsoleLogs() {
        Object.keys(originalConsole).forEach(method => {
            console[method] = originalConsole[method];
        });
        originalConsole = {};
    }
    
    // 获取资源性能时序信息
    function getResourceTiming(url) {
        try {
            // 使用 Performance API 获取资源时序
            const entries = performance.getEntriesByName(url, 'resource');
            if (entries && entries.length > 0) {
                const entry = entries[entries.length - 1]; // 获取最新的条目
                return {
                    dns: entry.domainLookupEnd - entry.domainLookupStart,
                    tcp: entry.connectEnd - entry.connectStart,
                    ssl: entry.secureConnectionStart > 0 ? entry.connectEnd - entry.secureConnectionStart : 0,
                    request: entry.responseStart - entry.requestStart,
                    response: entry.responseEnd - entry.responseStart,
                    total: entry.duration,
                    transferSize: entry.transferSize || 0,
                    encodedBodySize: entry.encodedBodySize || 0,
                    decodedBodySize: entry.decodedBodySize || 0
                };
            }
        } catch (e) {
            // Performance API 不可用或出错
        }
        return null;
    }
    
    // 捕获网络日志
    function captureNetworkLogs() {
        // 拦截 XMLHttpRequest - 捕获完整信息
        if (!originalXHROpen) {
            originalXHROpen = XMLHttpRequest.prototype.open;
            originalXHRSend = XMLHttpRequest.prototype.send;
            const originalSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;
            
            XMLHttpRequest.prototype.open = function(method, url, ...rest) {
                this._captureMethod = method;
                this._captureUrl = url;
                this._captureStartTime = Date.now();
                this._captureRequestHeaders = {};
                
                return originalXHROpen.call(this, method, url, ...rest);
            };
            
            // 捕获请求头
            XMLHttpRequest.prototype.setRequestHeader = function(header, value) {
                if (!this._captureRequestHeaders) {
                    this._captureRequestHeaders = {};
                }
                this._captureRequestHeaders[header] = value;
                return originalSetRequestHeader.call(this, header, value);
            };
            
            XMLHttpRequest.prototype.send = function(body) {
                const xhr = this;
                const startTime = this._captureStartTime;
                const method = this._captureMethod;
                const url = this._captureUrl;
                const requestHeaders = this._captureRequestHeaders || {};
                
                // 记录请求（完整信息）
                const requestLog = {
                    type: 'xhr',
                    method: method,
                    url: url,
                    requestHeaders: requestHeaders,
                    requestBody: body ? (typeof body === 'string' ? body : '[Binary Data]') : null,
                    timestamp: startTime,
                    status: 'pending'
                };
                
                window.dispatchEvent(new CustomEvent('network-log', {
                    detail: requestLog
                }));
                
                // 监听响应
                xhr.addEventListener('load', function() {
                    // 捕获响应头
                    const responseHeaders = {};
                    const headersString = xhr.getAllResponseHeaders();
                    if (headersString) {
                        headersString.trim().split('\r\n').forEach(line => {
                            const parts = line.split(': ');
                            if (parts.length === 2) {
                                responseHeaders[parts[0]] = parts[1];
                            }
                        });
                    }
                    
                    // 获取性能时序信息
                    const performanceTiming = getResourceTiming(url);
                    
                    const responseLog = {
                        type: 'xhr',
                        method: method,
                        url: url,
                        status: xhr.status,
                        statusText: xhr.statusText,
                        requestHeaders: requestHeaders,
                        responseHeaders: responseHeaders,
                        requestBody: body ? (typeof body === 'string' ? body : '[Binary Data]') : null,
                        responseBody: xhr.responseText || null,
                        responseType: xhr.responseType || 'text',
                        duration: Date.now() - startTime,
                        timestamp: Date.now(),
                        performanceTiming: performanceTiming // 新增性能时序
                    };
                    
                    window.dispatchEvent(new CustomEvent('network-log', {
                        detail: responseLog
                    }));
                });
                
                xhr.addEventListener('error', function() {
                    const errorLog = {
                        type: 'xhr',
                        method: method,
                        url: url,
                        status: 'error',
                        requestHeaders: requestHeaders,
                        requestBody: body ? (typeof body === 'string' ? body : '[Binary Data]') : null,
                        duration: Date.now() - startTime,
                        timestamp: Date.now()
                    };
                    
                    window.dispatchEvent(new CustomEvent('network-log', {
                        detail: errorLog
                    }));
                });
                
                return originalXHRSend.call(this, body);
            };
        }
        
        // 拦截 Fetch API - 捕获完整信息
        if (!originalFetch) {
            originalFetch = window.fetch;
            
            window.fetch = function(url, options = {}) {
                const startTime = Date.now();
                const method = options.method || 'GET';
                const urlString = typeof url === 'string' ? url : url.url;
                const requestHeaders = options.headers || {};
                const requestBody = options.body;
                
                // 记录请求（完整信息）
                const requestLog = {
                    type: 'fetch',
                    method: method,
                    url: urlString,
                    requestHeaders: requestHeaders,
                    requestBody: requestBody ? (typeof requestBody === 'string' ? requestBody : '[Binary Data]') : null,
                    timestamp: startTime,
                    status: 'pending'
                };
                
                window.dispatchEvent(new CustomEvent('network-log', {
                    detail: requestLog
                }));
                
                // 调用原始 fetch
                return originalFetch(url, options).then(response => {
                    // 克隆响应以便读取
                    const clonedResponse = response.clone();
                    
                    // 捕获响应头
                    const responseHeaders = {};
                    response.headers.forEach((value, key) => {
                        responseHeaders[key] = value;
                    });
                    
                    // 尝试读取响应体
                    clonedResponse.text().then(text => {
                        // 获取性能时序信息
                        const performanceTiming = getResourceTiming(urlString);
                        
                        const responseLog = {
                            type: 'fetch',
                            method: method,
                            url: urlString,
                            status: response.status,
                            statusText: response.statusText,
                            requestHeaders: requestHeaders,
                            responseHeaders: responseHeaders,
                            requestBody: requestBody ? (typeof requestBody === 'string' ? requestBody : '[Binary Data]') : null,
                            responseBody: text || null,
                            duration: Date.now() - startTime,
                            timestamp: Date.now(),
                            performanceTiming: performanceTiming // 新增性能时序
                        };
                        
                        window.dispatchEvent(new CustomEvent('network-log', {
                            detail: responseLog
                        }));
                    }).catch(() => {
                        // 无法读取响应体，记录基本信息
                        const performanceTiming = getResourceTiming(urlString);
                        
                        const responseLog = {
                            type: 'fetch',
                            method: method,
                            url: urlString,
                            status: response.status,
                            statusText: response.statusText,
                            requestHeaders: requestHeaders,
                            responseHeaders: responseHeaders,
                            requestBody: requestBody ? (typeof requestBody === 'string' ? requestBody : '[Binary Data]') : null,
                            responseBody: '[Unable to read response body]',
                            duration: Date.now() - startTime,
                            timestamp: Date.now(),
                            performanceTiming: performanceTiming // 新增性能时序
                        };
                        
                        window.dispatchEvent(new CustomEvent('network-log', {
                            detail: responseLog
                        }));
                    });
                    
                    return response;
                }).catch(error => {
                    const errorLog = {
                        type: 'fetch',
                        method: method,
                        url: urlString,
                        status: 'error',
                        error: error.message,
                        requestHeaders: requestHeaders,
                        requestBody: requestBody ? (typeof requestBody === 'string' ? requestBody : '[Binary Data]') : null,
                        duration: Date.now() - startTime,
                        timestamp: Date.now()
                    };
                    
                    window.dispatchEvent(new CustomEvent('network-log', {
                        detail: errorLog
                    }));
                    
                    throw error;
                });
            };
        }
    }
    
    // 捕获 WebSocket 日志
    function captureWebSocketLogs() {
        if (originalWebSocket) return; // 已经拦截过了
        
        originalWebSocket = window.WebSocket;
        
        window.WebSocket = function(url, protocols) {
            const ws = new originalWebSocket(url, protocols);
            const wsId = 'ws_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            const startTime = Date.now();
            
            // 记录 WebSocket 连接
            window.dispatchEvent(new CustomEvent('network-log', {
                detail: {
                    type: 'websocket',
                    action: 'connect',
                    wsId: wsId,
                    url: url,
                    protocols: protocols,
                    timestamp: startTime,
                    readyState: ws.readyState
                }
            }));
            
            // 拦截 send 方法
            const originalSend = ws.send.bind(ws);
            ws.send = function(data) {
                const sendTime = Date.now();
                
                // 记录发送的消息
                window.dispatchEvent(new CustomEvent('network-log', {
                    detail: {
                        type: 'websocket',
                        action: 'send',
                        wsId: wsId,
                        url: url,
                        data: typeof data === 'string' ? data : (data instanceof Blob ? '[Blob]' : '[ArrayBuffer]'),
                        dataType: typeof data === 'string' ? 'string' : (data instanceof Blob ? 'blob' : 'arraybuffer'),
                        dataSize: typeof data === 'string' ? data.length : (data.size || data.byteLength || 0),
                        timestamp: sendTime,
                        readyState: ws.readyState
                    }
                }));
                
                return originalSend(data);
            };
            
            // 监听消息接收
            ws.addEventListener('message', function(event) {
                const receiveTime = Date.now();
                
                window.dispatchEvent(new CustomEvent('network-log', {
                    detail: {
                        type: 'websocket',
                        action: 'receive',
                        wsId: wsId,
                        url: url,
                        data: typeof event.data === 'string' ? event.data : (event.data instanceof Blob ? '[Blob]' : '[ArrayBuffer]'),
                        dataType: typeof event.data === 'string' ? 'string' : (event.data instanceof Blob ? 'blob' : 'arraybuffer'),
                        dataSize: typeof event.data === 'string' ? event.data.length : (event.data.size || event.data.byteLength || 0),
                        timestamp: receiveTime,
                        readyState: ws.readyState
                    }
                }));
            });
            
            // 监听连接打开
            ws.addEventListener('open', function(event) {
                window.dispatchEvent(new CustomEvent('network-log', {
                    detail: {
                        type: 'websocket',
                        action: 'open',
                        wsId: wsId,
                        url: url,
                        timestamp: Date.now(),
                        duration: Date.now() - startTime,
                        readyState: ws.readyState
                    }
                }));
            });
            
            // 监听连接关闭
            ws.addEventListener('close', function(event) {
                window.dispatchEvent(new CustomEvent('network-log', {
                    detail: {
                        type: 'websocket',
                        action: 'close',
                        wsId: wsId,
                        url: url,
                        code: event.code,
                        reason: event.reason,
                        wasClean: event.wasClean,
                        timestamp: Date.now(),
                        duration: Date.now() - startTime,
                        readyState: ws.readyState
                    }
                }));
            });
            
            // 监听错误
            ws.addEventListener('error', function(event) {
                window.dispatchEvent(new CustomEvent('network-log', {
                    detail: {
                        type: 'websocket',
                        action: 'error',
                        wsId: wsId,
                        url: url,
                        timestamp: Date.now(),
                        duration: Date.now() - startTime,
                        readyState: ws.readyState
                    }
                }));
            });
            
            return ws;
        };
        
        // 保留原始 WebSocket 的属性
        window.WebSocket.prototype = originalWebSocket.prototype;
        window.WebSocket.CONNECTING = originalWebSocket.CONNECTING;
        window.WebSocket.OPEN = originalWebSocket.OPEN;
        window.WebSocket.CLOSING = originalWebSocket.CLOSING;
        window.WebSocket.CLOSED = originalWebSocket.CLOSED;
    }
    
    // ==================== 增强日志系统集成 ====================
    let enhancedLoggingEnabled = false;
    let performanceMonitor = null;
    let errorTracker = null;
    let behaviorTracker = null;
    let diagnosticEngine = null;
    
    // 监听启动增强日志系统
    window.addEventListener('start-enhanced-logging', (event) => {
        if (enhancedLoggingEnabled) return;
        
        try {
            // 动态加载模块（如果需要）
            // 注意：模块已经通过 web_accessible_resources 暴露
            
            // 初始化性能监控器
            if (typeof NativePerformanceMonitor !== 'undefined') {
                performanceMonitor = new NativePerformanceMonitor();
                performanceMonitor.initialize();
            } else {
                console.warn('[Injected] NativePerformanceMonitor 未加载');
            }
            
            // 初始化错误追踪器
            if (typeof ErrorTracker !== 'undefined') {
                errorTracker = new ErrorTracker();
                errorTracker.initialize();
            } else {
                console.warn('[Injected] ErrorTracker 未加载');
            }
            
            // 初始化行为追踪器
            if (typeof BehaviorTracker !== 'undefined') {
                behaviorTracker = new BehaviorTracker();
                behaviorTracker.initialize();
            } else {
                console.warn('[Injected] BehaviorTracker 未加载');
            }
            
            // 初始化诊断引擎
            if (typeof DiagnosticEngine !== 'undefined') {
                diagnosticEngine = new DiagnosticEngine();
                diagnosticEngine.initialize();
            } else {
                console.warn('[Injected] DiagnosticEngine 未加载');
            }
            
            enhancedLoggingEnabled = true;
            
            // 通知 content script 启动成功
            window.dispatchEvent(new CustomEvent('enhanced-logging-started', {
                detail: { success: true }
            }));
            
        } catch (error) {
            console.error('[Injected] 启动增强日志系统失败:', error);
            window.dispatchEvent(new CustomEvent('enhanced-logging-started', {
                detail: { success: false, error: error.message }
            }));
        }
    });
    
    // 监听停止增强日志系统
    window.addEventListener('stop-enhanced-logging', () => {
        if (!enhancedLoggingEnabled) return;
        
        
        try {
            if (performanceMonitor) {
                performanceMonitor.destroy();
                performanceMonitor = null;
            }
            
            if (errorTracker) {
                errorTracker.destroy();
                errorTracker = null;
            }
            
            if (behaviorTracker) {
                behaviorTracker.destroy();
                behaviorTracker = null;
            }
            
            if (diagnosticEngine) {
                diagnosticEngine.destroy();
                diagnosticEngine = null;
            }
            
            enhancedLoggingEnabled = false;
            
        } catch (error) {
            console.error('[Injected] 停止增强日志系统失败:', error);
        }
    });
    
    // 监听配置更新
    window.addEventListener('update-enhanced-logging-config', (event) => {
        const config = event.detail;
        
        // 根据配置启用/禁用各模块
        if (config.enablePerformanceMonitoring && !performanceMonitor) {
            if (typeof NativePerformanceMonitor !== 'undefined') {
                performanceMonitor = new NativePerformanceMonitor();
                performanceMonitor.initialize();
            }
        } else if (!config.enablePerformanceMonitoring && performanceMonitor) {
            performanceMonitor.destroy();
            performanceMonitor = null;
        }
        
        if (config.enableErrorTracking && !errorTracker) {
            if (typeof ErrorTracker !== 'undefined') {
                errorTracker = new ErrorTracker();
                errorTracker.initialize();
            }
        } else if (!config.enableErrorTracking && errorTracker) {
            errorTracker.destroy();
            errorTracker = null;
        }
        
        if (config.enableBehaviorTracking && !behaviorTracker) {
            if (typeof BehaviorTracker !== 'undefined') {
                behaviorTracker = new BehaviorTracker();
                behaviorTracker.initialize();
            }
        } else if (!config.enableBehaviorTracking && behaviorTracker) {
            behaviorTracker.destroy();
            behaviorTracker = null;
        }
        
        if (config.enableDiagnostics && !diagnosticEngine) {
            if (typeof DiagnosticEngine !== 'undefined') {
                diagnosticEngine = new DiagnosticEngine();
                diagnosticEngine.initialize();
            }
        } else if (!config.enableDiagnostics && diagnosticEngine) {
            diagnosticEngine.destroy();
            diagnosticEngine = null;
        }
    });
    
    // 暴露全局 API 用于调试
    window.__STREAMAX_ENHANCED_LOGGING__ = {
        getPerformanceMetrics: () => performanceMonitor?.getAllMetrics() || {},
        getErrors: () => errorTracker?.getAllErrors() || [],
        getBehaviors: () => behaviorTracker?.getAllBehaviors() || [],
        getDiagnostics: () => diagnosticEngine?.getStats() || {},
        isEnabled: () => enhancedLoggingEnabled
    };
    
})();
