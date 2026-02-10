# Streamax 工具箱 - 项目结构

## 核心文件

```
steamax-tool/
├── manifest.json          # Chrome 扩展配置文件
├── background.js         # 后台服务（录制数据缓冲和下载）
├── content.js            # 内容脚本（录制 + 悬浮面板 + 桥接）
├── injected.js           # 注入脚本（页面上下文，API Mock）
├── libs/
│   └── rrweb.min.js     # rrweb 录制库
├── test/
│   └── player.html      # 回放器页面
├── icons/
│   ├── icon16.png       # 16x16 图标
│   ├── icon48.png       # 48x48 图标
│   └── icon128.png      # 128x128 图标
├── README.md            # 项目说明
└── INSTALL.md           # 安装指南
```

## 文件说明

### manifest.json
- Chrome 扩展的配置文件
- 定义权限、内容脚本、后台服务等

### background.js
- Service Worker，运行在后台
- 管理录制数据缓冲区（滚动录制和完整录制）
- 处理文件下载
- 管理扩展状态

### content.js
- 运行在页面上下文（ISOLATED world）
- 创建悬浮工具按钮和面板
- 管理 rrweb 录制
- 作为桥梁连接 injected.js 和 background.js

### injected.js
- 运行在页面上下文（MAIN world）
- 可以访问页面的全局变量和方法（unsafeWindow）
- 实现 API Mock（拦截 XHR 和 Fetch）
- 提供页面函数调用接口（权限控制、样式切换等）

### libs/rrweb.min.js
- rrweb 录制库
- 用于录制页面交互

### test/player.html
- 录制回放器
- 支持拖放上传和播放录制文件

## 数据流

### 录制流程
```
页面交互 → rrweb (content.js) → background.js (缓冲) → 下载文件
```

### API Mock 流程
```
页面请求 → injected.js (拦截) → Mock 服务器
```

### 页面函数调用流程
```
悬浮面板 (content.js) → CustomEvent → injected.js → 页面方法
```

## 通信机制

### content.js ↔ background.js
- 使用 `chrome.runtime.sendMessage`
- 传递录制事件、保存命令等

### content.js ↔ injected.js
- 使用 `window.dispatchEvent` 和 `CustomEvent`
- 跨越 ISOLATED 和 MAIN world 边界

### 用户 ↔ 悬浮面板
- DOM 事件监听
- 直接操作页面元素

## 权限说明

- **storage**: 保存配置（API Mock URL 等）
- **activeTab**: 访问当前标签页
- **scripting**: 注入脚本
- **downloads**: 下载录制文件
- **<all_urls>**: 在所有网站上运行

## 开发注意事项

1. **不要修改文件名**：manifest.json 中引用了这些文件名
2. **保持 rrweb 库更新**：定期更新 libs/rrweb.min.js
3. **测试跨域**：API Mock 功能需要测试跨域场景
4. **检查权限**：确保所有必要权限都已声明

## 最小化原则

此项目遵循最小化原则：
- 只保留必要的核心文件
- 删除所有旧版本和测试文件
- 代码简洁，功能集中
- 文档清晰，易于维护
