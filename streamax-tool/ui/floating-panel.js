/**
 * Streamax Tool - 悬浮窗 UI 组件
 * 现代化标签页界面
 */

class StreamaxFloatingPanel {
    constructor() {
        this.currentTab = 'recording';
        this.panel = null;
        this.floatingBtn = null;
        this.updateInterval = null;
    }

    /**
     * 创建悬浮窗
     */
    create(initialConfig) {
        // 避免重复创建
        if (document.getElementById('streamax-tool-btn')) {
            console.log('[FloatingPanel] 已存在，跳过创建');
            return;
        }

        this.createFloatingButton();
        this.createPanel(initialConfig);
        this.bindEvents();
        this.startAutoUpdate();
    }

    /**
     * 创建浮动按钮
     */
    createFloatingButton() {
        this.floatingBtn = document.createElement('div');
        this.floatingBtn.id = 'streamax-tool-btn';
        this.floatingBtn.innerHTML = '🛠️';
        this.floatingBtn.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            width: 56px;
            height: 56px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 28px;
            cursor: pointer;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            z-index: 999999;
            transition: all 0.3s ease;
            user-select: none;
        `;

        this.floatingBtn.onmouseover = () => {
            this.floatingBtn.style.transform = 'scale(1.1)';
            this.floatingBtn.style.boxShadow = '0 6px 16px rgba(0,0,0,0.4)';
        };

        this.floatingBtn.onmouseout = () => {
            this.floatingBtn.style.transform = 'scale(1)';
            this.floatingBtn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
        };

        document.body.appendChild(this.floatingBtn);
    }

    /**
     * 创建面板
     */
    createPanel(config) {
        this.panel = document.createElement('div');
        this.panel.id = 'streamax-tool-panel';
        this.panel.className = 'streamax-panel';
        this.panel.style.cssText = `
            position: fixed;
            bottom: 85px;
            right: 20px;
            width: 500px;
            max-height: 650px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.2);
            z-index: 999999;
            display: none;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            overflow: hidden;
        `;

        this.panel.innerHTML = this.getPanelHTML(config);
        document.body.appendChild(this.panel);
    }

    /**
     * 获取面板 HTML
     */
    getPanelHTML(config) {
        return `
            <!-- 标题栏 -->
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 16px;">
                <div style="font-weight: bold; font-size: 18px; margin-bottom: 4px;">🛠️ Streamax 工具箱</div>
                <div style="font-size: 12px; opacity: 0.9;">开发工具集</div>
            </div>

            <!-- 标签页导航 -->
            <div class="streamax-tabs">
                <button class="streamax-tab active" data-tab="recording">🎬 录制</button>
                <button class="streamax-tab" data-tab="network">🌐 网络</button>
                <button class="streamax-tab" data-tab="logs">📋 日志</button>
                <button class="streamax-tab" data-tab="performance">⚡ 性能</button>
                <button class="streamax-tab" data-tab="errors">🐛 错误</button>
                <button class="streamax-tab" data-tab="config">⚙️ 配置</button>
            </div>

            <!-- 标签页内容 -->
            <div style="position: relative;">
                ${this.getRecordingTabHTML(config)}
                ${this.getNetworkTabHTML()}
                ${this.getLogsTabHTML()}
                ${this.getPerformanceTabHTML()}
                ${this.getErrorsTabHTML()}
                ${this.getConfigTabHTML(config)}
            </div>

            <!-- 状态栏 -->
            <div class="streamax-status-bar">
                <div class="streamax-status-item">
                    <span>📊</span>
                    <span id="streamax-cpu-usage">CPU: 0%</span>
                </div>
                <div class="streamax-status-item">
                    <span>💾</span>
                    <span id="streamax-memory-usage">0 MB</span>
                </div>
                <div class="streamax-status-item">
                    <span>🔄</span>
                    <span id="streamax-event-count">0 事件</span>
                </div>
            </div>

            <!-- 状态消息 -->
            <div id="streamax-status-message" class="streamax-status-message" style="display: none; margin: 12px;"></div>
        `;
    }

    /**
     * 录制标签页 HTML
     */
    getRecordingTabHTML(config) {
        return `
            <div class="streamax-tab-content active" data-tab-content="recording">
                <!-- 页面录制 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">🎬 页面录制</div>
                    <div class="streamax-status-row">
                        <span class="streamax-status-label">录制状态:</span>
                        <span class="streamax-status-value" id="streamax-record-status">⚪ 未录制</span>
                    </div>
                    <div class="streamax-status-row">
                        <span class="streamax-status-label">缓冲区:</span>
                        <span class="streamax-status-value" id="streamax-buffer-size">0 事件</span>
                    </div>
                    <div class="streamax-status-row" style="align-items: center;">
                        <span class="streamax-status-label">滚动时长:</span>
                        <select id="streamax-rolling-duration" class="streamax-select">
                            <option value="30">30 秒</option>
                            <option value="45">45 秒</option>
                            <option value="60">60 秒</option>
                            <option value="90">90 秒</option>
                            <option value="120">120 秒</option>
                        </select>
                    </div>
                    <div class="streamax-button-group" style="margin-top: 12px;">
                        <button id="streamax-save-last-30" class="streamax-button streamax-button-success">
                            💾 保存滚动录制
                        </button>
                        <button id="streamax-toggle-full-recording" class="streamax-button streamax-button-danger">
                            ▶️ 完整录制
                        </button>
                    </div>
                    <button id="streamax-open-player" class="streamax-button streamax-button-primary streamax-button-full">
                        📺 打开回放器
                    </button>
                </div>

                <!-- 录制统计 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">📊 录制统计</div>
                    <div class="streamax-stats-grid">
                        <div class="streamax-stat-item">
                            <span class="streamax-stat-label">事件数</span>
                            <span class="streamax-stat-value" id="stat-event-count">0</span>
                        </div>
                        <div class="streamax-stat-item">
                            <span class="streamax-stat-label">网络请求</span>
                            <span class="streamax-stat-value" id="stat-network-count">0</span>
                        </div>
                        <div class="streamax-stat-item">
                            <span class="streamax-stat-label">控制台日志</span>
                            <span class="streamax-stat-value" id="stat-console-count">0</span>
                        </div>
                        <div class="streamax-stat-item">
                            <span class="streamax-stat-label error" id="stat-error-count">错误数</span>
                            <span class="streamax-stat-value error" id="stat-error-value">0</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 网络日志标签页 HTML
     */
    getNetworkTabHTML() {
        return `
            <div class="streamax-tab-content" data-tab-content="network">
                <div class="streamax-search-bar">
                    <div class="streamax-search-row">
                        <div class="streamax-search-input-wrap">
                            <input type="search" class="streamax-search" id="network-search" placeholder="搜索 URL / 状态码 / 方法...  支持正则 /pattern/">
                            <button class="streamax-search-options-btn" id="network-search-options-toggle" title="搜索选项">⚙</button>
                        </div>
                        <select id="network-method-filter" class="streamax-select">
                            <option value="all">所有方法</option>
                            <option value="GET">GET</option>
                            <option value="POST">POST</option>
                            <option value="PUT">PUT</option>
                            <option value="DELETE">DELETE</option>
                            <option value="PATCH">PATCH</option>
                        </select>
                        <select id="network-status-filter" class="streamax-select">
                            <option value="all">所有状态</option>
                            <option value="2xx">2xx 成功</option>
                            <option value="3xx">3xx 重定向</option>
                            <option value="4xx">4xx 客户端错误</option>
                            <option value="5xx">5xx 服务端错误</option>
                            <option value="0">失败/取消</option>
                        </select>
                    </div>
                    <div class="streamax-search-options" id="network-search-options" style="display:none;">
                        <label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="network-search-case"> 区分大小写</label>
                        <label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="network-search-regex"> 正则模式</label>
                    </div>
                    <div class="streamax-search-stats" id="network-search-stats"></div>
                </div>
                <div class="streamax-toolbar" style="margin-bottom:8px;">
                    <button id="clear-network" class="streamax-button streamax-button-secondary" style="padding: 6px 12px;">清空</button>
                    <button id="export-network" class="streamax-button streamax-button-primary" style="padding: 6px 12px;">导出</button>
                </div>
                <div class="streamax-network-list" id="network-container">
                    <div class="streamax-empty-state">
                        <div class="streamax-empty-icon">🌐</div>
                        <div class="streamax-empty-text">暂无网络请求</div>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 日志标签页 HTML
     */
    getLogsTabHTML() {
        return `
            <div class="streamax-tab-content" data-tab-content="logs">
                <div class="streamax-search-bar">
                    <div class="streamax-search-row">
                        <div class="streamax-search-input-wrap">
                            <input type="search" class="streamax-search" id="log-search" placeholder="搜索日志...  支持正则 /pattern/">
                            <button class="streamax-search-options-btn" id="log-search-options-toggle" title="搜索选项">⚙</button>
                        </div>
                        <select id="log-level-filter" class="streamax-select">
                            <option value="all">所有级别</option>
                            <option value="error">错误</option>
                            <option value="warn">警告</option>
                            <option value="info">信息</option>
                            <option value="debug">调试</option>
                        </select>
                    </div>
                    <div class="streamax-search-options" id="log-search-options" style="display:none;">
                        <label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="log-search-case"> 区分大小写</label>
                        <label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="log-search-regex"> 正则模式</label>
                    </div>
                    <div class="streamax-search-stats" id="log-search-stats"></div>
                </div>
                <div class="streamax-toolbar" style="margin-bottom:8px;">
                    <button id="clear-logs" class="streamax-button streamax-button-secondary" style="padding: 6px 12px;">清空</button>
                    <button id="export-logs" class="streamax-button streamax-button-primary" style="padding: 6px 12px;">导出</button>
                </div>
                <div class="streamax-log-list" id="log-container">
                    <div class="streamax-empty-state">
                        <div class="streamax-empty-icon">📋</div>
                        <div class="streamax-empty-text">暂无日志</div>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 性能标签页 HTML
     */
    getPerformanceTabHTML() {
        return `
            <div class="streamax-tab-content" data-tab-content="performance">
                <!-- Web Vitals -->
                <div class="streamax-section">
                    <div class="streamax-section-title">⚡ Web Vitals</div>
                    <div class="streamax-vitals-grid">
                        <div class="streamax-vital-card" id="vital-lcp">
                            <div class="streamax-vital-name">LCP</div>
                            <div class="streamax-vital-value">-</div>
                            <div class="streamax-vital-rating">-</div>
                        </div>
                        <div class="streamax-vital-card" id="vital-fid">
                            <div class="streamax-vital-name">FID</div>
                            <div class="streamax-vital-value">-</div>
                            <div class="streamax-vital-rating">-</div>
                        </div>
                        <div class="streamax-vital-card" id="vital-cls">
                            <div class="streamax-vital-name">CLS</div>
                            <div class="streamax-vital-value">-</div>
                            <div class="streamax-vital-rating">-</div>
                        </div>
                    </div>
                </div>

                <!-- 实时监控 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">📈 实时监控</div>
                    <div class="streamax-chart-container">
                        <div class="streamax-chart-title">FPS (帧率)</div>
                        <div id="fps-display" style="font-size: 24px; font-weight: 700; text-align: center; padding: 20px;">
                            <span id="fps-value">60</span> FPS
                        </div>
                    </div>
                    <div class="streamax-chart-container">
                        <div class="streamax-chart-title">内存使用</div>
                        <div id="memory-display" style="font-size: 18px; text-align: center; padding: 20px;">
                            <div><span id="memory-used">0</span> MB / <span id="memory-limit">0</span> MB</div>
                            <div style="margin-top: 8px; font-size: 14px; color: #666;">
                                使用率: <span id="memory-percent">0</span>%
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 长任务 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">⏱️ 长任务 (>50ms)</div>
                    <div id="long-tasks-list" style="max-height: 150px; overflow-y: auto;">
                        <div class="streamax-empty-state">
                            <div class="streamax-empty-text">暂无长任务</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 错误标签页 HTML
     */
    getErrorsTabHTML() {
        return `
            <div class="streamax-tab-content" data-tab-content="errors">
                <div class="streamax-search-bar">
                    <div class="streamax-search-row">
                        <div class="streamax-search-input-wrap">
                            <input type="search" class="streamax-search" id="error-search" placeholder="搜索错误信息...  支持正则 /pattern/">
                            <button class="streamax-search-options-btn" id="error-search-options-toggle" title="搜索选项">⚙</button>
                        </div>
                        <select id="error-type-filter" class="streamax-select">
                            <option value="all">所有类型</option>
                            <option value="runtime-error">运行时错误</option>
                            <option value="unhandled-rejection">Promise Rejection</option>
                            <option value="resource-error">资源加载失败</option>
                        </select>
                    </div>
                    <div class="streamax-search-options" id="error-search-options" style="display:none;">
                        <label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="error-search-case"> 区分大小写</label>
                        <label class="streamax-checkbox-label"><input type="checkbox" class="streamax-checkbox" id="error-search-regex"> 正则模式</label>
                    </div>
                    <div class="streamax-search-stats" id="error-search-stats"></div>
                </div>
                <div class="streamax-toolbar" style="margin-bottom:8px;">
                    <button id="clear-errors" class="streamax-button streamax-button-secondary" style="padding: 6px 12px;">清空</button>
                </div>
                <div class="streamax-error-list" id="error-container">
                    <div class="streamax-empty-state">
                        <div class="streamax-empty-icon">✅</div>
                        <div class="streamax-empty-text">暂无错误</div>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 配置标签页 HTML
     */
    getConfigTabHTML(config) {
        return `
            <div class="streamax-tab-content" data-tab-content="config">
                <!-- API Mock -->
                <div class="streamax-section">
                    <div class="streamax-section-title">🔄 API Mock</div>
                    <label class="streamax-checkbox-label">
                        <input type="checkbox" class="streamax-checkbox" id="streamax-api-mock-enabled" ${config.ENABLED ? 'checked' : ''}>
                        启用 API 拦截
                    </label>
                    <input type="text" class="streamax-input" id="streamax-target-url" value="${config.TARGET_URL}" placeholder="目标 URL">
                    <input type="text" class="streamax-input" id="streamax-mock-url" value="${config.MOCK_URL}" placeholder="Mock URL">
                    <button id="streamax-save-mock-config" class="streamax-button streamax-button-primary streamax-button-full">
                        保存配置
                    </button>
                </div>

                <!-- 权限控制 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">🔐 权限控制</div>
                    <div class="streamax-button-group">
                        <button id="streamax-auth-enable" class="streamax-button streamax-button-danger">
                            🔒 启用权限
                        </button>
                        <button id="streamax-auth-disable" class="streamax-button streamax-button-success">
                            🔓 禁用权限
                        </button>
                    </div>
                </div>

                <!-- 样式风格 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">🎨 样式风格</div>
                    <div class="streamax-button-group">
                        <button id="streamax-style-domestic" class="streamax-button streamax-button-success">
                            国内风格
                        </button>
                        <button id="streamax-style-abroad" class="streamax-button streamax-button-primary">
                            国外风格
                        </button>
                    </div>
                </div>

                <!-- 主题风格 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">🌙 主题风格</div>
                    <div class="streamax-button-group">
                        <button id="streamax-theme-dark" class="streamax-button" style="background: #424242; color: white;">
                            暗黑
                        </button>
                        <button id="streamax-theme-light" class="streamax-button" style="background: #FFF; color: #333; border: 1px solid #ddd;">
                            明亮
                        </button>
                        <button id="streamax-theme-mix" class="streamax-button" style="background: linear-gradient(135deg, #424242 0%, #FFF 100%); color: #333;">
                            混合
                        </button>
                    </div>
                </div>

                <!-- 日志配置 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">⚙️ 日志配置</div>
                    <label class="streamax-checkbox-label">
                        <input type="checkbox" class="streamax-checkbox" id="enable-performance" checked>
                        启用性能监控
                    </label>
                    <label class="streamax-checkbox-label">
                        <input type="checkbox" class="streamax-checkbox" id="enable-error-tracking" checked>
                        启用错误追踪
                    </label>
                    <label class="streamax-checkbox-label">
                        <input type="checkbox" class="streamax-checkbox" id="enable-behavior-tracking" checked>
                        启用行为追踪
                    </label>
                </div>

                <!-- 数据管理 -->
                <div class="streamax-section">
                    <div class="streamax-section-title">💾 数据管理</div>
                    <div class="streamax-button-group">
                        <button id="export-all" class="streamax-button streamax-button-primary">导出所有数据</button>
                        <button id="clear-all" class="streamax-button streamax-button-danger">清空所有数据</button>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 浮动按钮点击
        this.floatingBtn.onclick = () => {
            const isVisible = this.panel.style.display === 'block';
            this.panel.style.display = isVisible ? 'none' : 'block';
        };

        // 标签页切换
        const tabs = this.panel.querySelectorAll('.streamax-tab');
        tabs.forEach(tab => {
            tab.onclick = () => {
                const tabName = tab.dataset.tab;
                this.switchTab(tabName);
            };
        });

        // 点击外部关闭
        document.addEventListener('click', (e) => {
            if (!this.panel.contains(e.target) && !this.floatingBtn.contains(e.target)) {
                this.panel.style.display = 'none';
            }
        });
    }

    /**
     * 切换标签页
     */
    switchTab(tabName) {
        this.currentTab = tabName;

        // 更新标签按钮状态
        const tabs = this.panel.querySelectorAll('.streamax-tab');
        tabs.forEach(tab => {
            if (tab.dataset.tab === tabName) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });

        // 更新内容区域
        const contents = this.panel.querySelectorAll('.streamax-tab-content');
        contents.forEach(content => {
            if (content.dataset.tabContent === tabName) {
                content.classList.add('active');
            } else {
                content.classList.remove('active');
            }
        });
    }

    /**
     * 显示状态消息
     */
    showStatus(message, type = 'success') {
        const statusEl = this.panel.querySelector('#streamax-status-message');
        if (statusEl) {
            statusEl.textContent = message;
            statusEl.className = `streamax-status-message ${type}`;
            statusEl.style.display = 'block';
            setTimeout(() => {
                statusEl.style.display = 'none';
            }, 3000);
        }
    }

    /**
     * 启动自动更新
     */
    startAutoUpdate() {
        this.updateInterval = setInterval(() => {
            this.updateUI();
        }, 2000);
    }

    /**
     * 更新 UI
     */
    updateUI() {
        // 这个方法将由 content.js 调用来更新数据
    }

    /**
     * 销毁面板
     */
    destroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
        if (this.panel) {
            this.panel.remove();
        }
        if (this.floatingBtn) {
            this.floatingBtn.remove();
        }
    }
}

// 导出到全局
window.StreamaxFloatingPanel = StreamaxFloatingPanel;
