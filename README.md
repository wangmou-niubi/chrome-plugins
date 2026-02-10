# Chrome 插件项目

这个文件夹包含了基于 Tampermonkey 技术开发的独立 Chrome 插件。

## 📦 项目列表

### 1. API 拦截器 (api-interceptor)

一个独立的 Chrome 插件，用于拦截特定 API 请求并重定向到 Mock 服务器。

**核心技术：**
- ✅ 使用 Tampermonkey 的 unsafeWindow 获取技术
- ✅ 脚本注入到页面真实上下文
- ✅ XMLHttpRequest 和 Fetch API 拦截
- ✅ 动态配置和浮动面板

**快速开始：**
```bash
cd api-interceptor
# 查看快速开始指南
cat QUICKSTART.md
```

**文档：**
- [快速开始](api-interceptor/QUICKSTART.md) - 5 分钟上手
- [安装指南](api-interceptor/INSTALL.md) - 详细安装步骤
- [使用文档](api-interceptor/README.md) - 完整功能说明
- [技术总结](api-interceptor/SUMMARY.md) - 技术原理和架构

## 🎯 项目特点

### 从 Tampermonkey 学到的技术

1. **unsafeWindow 获取**
   ```javascript
   const div = document.createElement('div');
   div.setAttribute('onclick', 'return {window: window}');
   const unsafeWindow = div.onclick().window;
   ```

2. **脚本注入**
   ```javascript
   const script = document.createElement('script');
   script.textContent = `(function() { /* 代码 */ })();`;
   document.head.appendChild(script);
   ```

3. **API 拦截**
   ```javascript
   const original = XMLHttpRequest.prototype.open;
   XMLHttpRequest.prototype.open = function(...args) {
       // 拦截逻辑
       return original.apply(this, args);
   };
   ```

### 与 Tampermonkey 的区别

| 特性 | Tampermonkey | 本项目插件 |
|------|--------------|-----------|
| 依赖 | 需要油猴 | 独立运行 ✓ |
| 安装 | 脚本安装 | 插件安装 ✓ |
| 配置 | GM_setValue | chrome.storage ✓ |
| 界面 | 油猴菜单 | 自定义面板 ✓ |
| 更新 | 自动更新 | 手动更新 |

## 🚀 开发新插件

### 基础模板

```javascript
// content.js
function getUnsafeWindow() {
    const div = document.createElement('div');
    div.setAttribute('onclick', 'return {window: window}');
    return div.onclick().window;
}

function injectScript(code) {
    const script = document.createElement('script');
    script.textContent = `(function() { ${code} })();`;
    document.head.appendChild(script);
    script.parentNode.removeChild(script);
}

// 使用
const unsafeWindow = getUnsafeWindow();
injectScript(`
    console.log('注入成功！');
    // 你的代码
`);
```

### Manifest V3 配置

```json
{
  "manifest_version": 3,
  "name": "你的插件名称",
  "version": "1.0.0",
  "permissions": ["storage", "activeTab"],
  "host_permissions": ["<all_urls>"],
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": ["content.js"],
    "run_at": "document_start"
  }]
}
```

## 📚 学习资源

### Tampermonkey 源码分析

关键文件：
- `src/content.js` - 内容脚本注入
- `src/background.js` - 后台脚本管理
- `src/environment.js` - 环境初始化
- `src/emulation.js` - API 模拟

关键技术：
- unsafeWindow 获取
- 脚本隔离和注入
- GM_* API 实现
- 事件系统

### Chrome 插件开发

官方文档：
- [Chrome Extension API](https://developer.chrome.com/docs/extensions/)
- [Manifest V3](https://developer.chrome.com/docs/extensions/mv3/intro/)
- [Content Scripts](https://developer.chrome.com/docs/extensions/mv3/content_scripts/)

## 🛠️ 开发工具

### 调试技巧

1. **查看日志**
   ```javascript
   // 控制台过滤
   [插件名称]
   ```

2. **检查注入**
   ```javascript
   // 在控制台执行
   console.log(window.__YOUR_PLUGIN__);
   ```

3. **重新加载插件**
   - chrome://extensions/
   - 点击刷新图标

### 常用代码片段

```javascript
// 1. 监听 DOM 加载
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// 2. 存储配置
chrome.storage.sync.set({ key: value }, () => {
    console.log('保存成功');
});

// 3. 读取配置
chrome.storage.sync.get({ key: defaultValue }, (config) => {
    console.log('配置:', config);
});

// 4. 发送消息
chrome.runtime.sendMessage({ action: 'test' }, (response) => {
    console.log('响应:', response);
});
```

## 📖 项目结构

```
chrome-plugins/
├── README.md                    # 本文件
├── api-interceptor/             # API 拦截器插件
│   ├── manifest.json            # 插件配置
│   ├── content.js               # 内容脚本
│   ├── background.js            # 后台脚本
│   ├── popup.html/js            # 弹出窗口
│   ├── icons/                   # 图标资源
│   ├── test.html                # 测试页面
│   ├── QUICKSTART.md            # 快速开始
│   ├── INSTALL.md               # 安装指南
│   ├── README.md                # 使用文档
│   └── SUMMARY.md               # 技术总结
└── [其他插件]/                  # 未来的插件项目
```

## 🎓 技术要点

### 1. 上下文隔离

Chrome 插件有三个独立的上下文：

```
┌─────────────────────────────────────┐
│     Background (Service Worker)     │  ← 后台脚本
├─────────────────────────────────────┤
│        Content Script Context       │  ← 内容脚本
├─────────────────────────────────────┤
│         Page Context (Web)          │  ← 页面脚本
└─────────────────────────────────────┘
```

### 2. 通信方式

```javascript
// Content Script → Background
chrome.runtime.sendMessage({ data }, (response) => {});

// Background → Content Script
chrome.tabs.sendMessage(tabId, { data }, (response) => {});

// Content Script → Page Context
// 使用 window.postMessage 或注入脚本
```

### 3. 权限管理

```json
{
  "permissions": [
    "storage",        // 存储 API
    "activeTab",      // 当前标签页
    "tabs"            // 标签页管理
  ],
  "host_permissions": [
    "<all_urls>"      // 访问所有网站
  ]
}
```

## 🔮 未来计划

- [ ] 更多实用插件
- [ ] 插件模板生成器
- [ ] 通用工具库
- [ ] 最佳实践文档

## 🙏 致谢

感谢 Tampermonkey 项目提供的技术灵感和实现思路。

## 📄 许可证

MIT License

---

**开始探索吧！** 🚀
