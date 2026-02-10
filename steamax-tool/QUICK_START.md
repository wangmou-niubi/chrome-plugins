# 快速开始指南

## 安装步骤

### 1. 准备文件

确保以下文件存在：
```
steamax-tool/
├── manifest.json
├── background.js
├── content.js
├── injected.js
├── devtools.html
├── devtools.js
├── libs/
│   ├── rrweb.min.js
│   └── lz-string.min.js
├── modules/
│   ├── NativePerformanceMonitor.js
│   ├── ErrorTracker.js
│   ├── BehaviorTracker.js
│   ├── DiagnosticEngine.js
│   └── ChromeStorageManager.js
├── ui/
│   ├── styles.css
│   ├── floating-panel.js
│   └── ui-updates.js
├── test/
│   ├── player.html
│   └── player.js
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

### 2. 加载扩展

1. 打开 Chrome 浏览器
2. 访问 `chrome://extensions/`
3. 开启右上角的"开发者模式"
4. 点击"加载已解压的扩展程序"
5. 选择 `steamax-tool` 目录
6. 扩展加载成功！

### 3. 验证安装

1. 访问任意网页
2. 查看页面右下角是否出现 🛠️ 浮动按钮
3. 点击按钮，查看工具面板是否正常显示
4. 检查浏览器控制台是否有错误

## 基本使用

### 页面录制

#### 滚动录制（自动运行）
- 扩展加载后自动开始
- 持续录制最近 30 秒（可配置）
- 点击"保存滚动录制"保存当前缓冲区
- 保存后继续录制，不中断

#### 完整录制
1. 点击"▶️ 完整录制"按钮
2. 执行需要录制的操作
3. 点击"⏹️ 停止录制"按钮
4. 自动保存并下载录制文件
5. 自动重启滚动录制

### API Mock

1. 在工具面板中找到"API Mock"区域
2. 输入目标 URL（需要拦截的 API）
3. 输入 Mock URL（返回 Mock 数据的 API）
4. 勾选"启用 API 拦截"
5. 点击"保存配置"
6. 刷新页面生效

### 权限控制

- 点击"🔒 启用权限"：恢复页面权限检查
- 点击"🔓 禁用权限"：跳过页面权限检查

### 样式主题

- 点击"国内风格"或"国外风格"切换组件样式
- 点击"暗黑"、"明亮"或"混合"切换主题

## 高级功能

### 查看录制数据

1. 点击"📺 打开回放器"
2. 在回放器页面点击"选择文件"
3. 选择之前保存的录制文件
4. 查看录制回放、网络日志、控制台日志等

### 配置滚动时长

1. 在工具面板中找到"滚动时长"下拉框
2. 选择 30/45/60/90/120 秒
3. 自动保存配置

### 查看增强日志

录制文件中包含：
- **性能指标**：LCP、FID、CLS、FPS、内存等
- **错误追踪**：运行时错误、Promise rejection、资源加载错误
- **用户行为**：点击、滚动、表单输入、路由变化
- **诊断数据**：DOM 变化、事件监听器、定时器、WebSocket

## 故障排除

### 扩展无法加载

**问题**：Chrome 提示"无法加载扩展"

**解决方案**：
1. 检查 manifest.json 是否存在
2. 检查 manifest.json 格式是否正确
3. 检查所有引用的文件是否存在

### 浮动按钮不显示

**问题**：页面上看不到 🛠️ 按钮

**解决方案**：
1. 刷新页面
2. 检查浏览器控制台是否有错误
3. 检查扩展是否已启用
4. 尝试在其他网页上测试

### 录制功能不工作

**问题**：点击录制按钮无反应

**解决方案**：
1. 检查 rrweb.min.js 是否加载
2. 查看控制台错误信息
3. 确认 background.js 正常运行
4. 尝试重新加载扩展

### 网络日志为空

**问题**：保存的录制文件中没有网络日志

**解决方案**：
1. 检查扩展权限是否包含 webRequest
2. 确认 background.js 中的网络监控已启动
3. 在有网络请求的页面测试

### 控制台日志为空

**问题**：保存的录制文件中没有控制台日志

**解决方案**：
1. 检查 devtools.html 和 devtools.js 是否存在
2. 确认页面有控制台输出
3. 尝试使用拦截器模式（设置 useInterceptor: true）

### 扩展上下文失效

**问题**：工具面板显示"扩展已更新，点击刷新页面"

**解决方案**：
1. 点击警告消息刷新页面
2. 或手动刷新页面（F5）
3. 扩展更新后必须刷新页面

## 开发调试

### 查看日志

**Content Script 日志**：
- 打开页面的开发者工具（F12）
- 切换到 Console 标签
- 查看 `[Streamax Tool]` 开头的日志

**Background Script 日志**：
- 访问 `chrome://extensions/`
- 找到 Streamax 工具箱
- 点击"Service Worker"链接
- 查看 background 日志

**Injected Script 日志**：
- 打开页面的开发者工具（F12）
- 切换到 Console 标签
- 查看页面上下文的日志

### 调试技巧

1. **使用 debugger**：
```javascript
// 在代码中添加断点
debugger;
```

2. **查看消息传递**：
```javascript
// 在 sendMessage 前后添加日志
console.log('发送消息:', message);
chrome.runtime.sendMessage(message, response => {
    console.log('收到响应:', response);
});
```

3. **检查存储**：
```javascript
// 查看 chrome.storage 内容
chrome.storage.sync.get(null, data => {
    console.log('存储数据:', data);
});
```

## 性能优化建议

1. **限制日志数量**：
   - 网络日志：最多 10000 条
   - 控制台日志：最多 10000 条
   - 性能指标：最多 1000 条

2. **使用批量发送**：
   - 事件批量大小：50 个
   - 批量发送间隔：1000ms

3. **配置采样率**：
   - 根据需要调整采样率
   - 降低采样率可以减少性能开销

## 更多资源

- [完整文档](./README.md)
- [安装指南](./INSTALL.md)
- [重构说明](./REFACTORING.md)
- [架构设计](./ARCHITECTURE.md)
- [版本对比](./COMPARISON.md)
- [项目结构](./PROJECT_STRUCTURE.md)

## 获取帮助

如果遇到问题：
1. 查看本文档的故障排除部分
2. 检查浏览器控制台错误
3. 查看相关文档
4. 提交 Issue（如果是开源项目）

## 反馈建议

欢迎提供反馈和建议：
- 功能请求
- Bug 报告
- 改进建议
- 文档完善

---

**祝使用愉快！** 🎉
