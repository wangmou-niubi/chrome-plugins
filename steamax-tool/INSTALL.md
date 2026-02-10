# Streamax 工具箱 - 安装说明

## 快速安装

### 1. 准备文件

确保 `src/chrome-plugins/steamax-tool` 目录包含以下文件：

```
steamax-tool/
├── manifest.json
├── background.js
├── content.js
├── injected.js
├── libs/
│   └── rrweb.min.js
├── test/
│   └── player.html
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

### 2. 安装到 Chrome

1. 打开 Chrome 浏览器
2. 在地址栏输入 `chrome://extensions/` 并回车
3. 在右上角开启"开发者模式"
4. 点击左上角的"加载已解压的扩展程序"
5. 选择 `src/chrome-plugins/steamax-tool` 目录
6. 点击"选择文件夹"

### 3. 验证安装

安装成功后，你应该能看到：

- 扩展列表中出现"Streamax 工具箱"
- 扩展图标显示在浏览器工具栏
- 打开任意网页，右下角会出现 🛠️ 悬浮按钮

## 使用前检查

### 检查权限

确保扩展已获得以下权限：

- ✅ 存储（storage）
- ✅ 活动标签页（activeTab）
- ✅ 脚本注入（scripting）
- ✅ 下载文件（downloads）
- ✅ 访问所有网站（<all_urls>）

### 检查 rrweb 库

确保 `libs/rrweb.min.js` 文件存在。如果缺失，可以从以下地址下载：

```
https://cdn.jsdelivr.net/npm/rrweb@latest/dist/rrweb.min.js
```

## 常见问题

### Q: 页面上没有出现悬浮按钮？

**A:** 尝试以下步骤：
1. 刷新页面（F5）
2. 检查浏览器控制台是否有错误
3. 确认扩展已启用
4. 重新加载扩展

### Q: 录制保存后没有下载文件？

**A:** 检查以下内容：
1. 浏览器是否允许下载权限
2. 检查浏览器的下载设置
3. 查看浏览器控制台的错误信息
4. 确认 `downloads` 权限已授予

### Q: API Mock 不生效？

**A:** 确保：
1. 已填写正确的目标 URL 和 Mock URL
2. 已勾选"启用 API 拦截"
3. 已点击"保存配置"
4. 已刷新页面

### Q: 权限控制和样式切换不工作？

**A:** 这些功能需要页面支持相应的全局方法：
- `setDisableAuth(value)` - 权限控制
- `changeGlobalSystemComponentStyle(style)` - 样式风格
- `changeGlobalThemeStyle(theme)` - 主题风格

如果页面没有这些方法，功能将不可用。

## 更新扩展

1. 修改代码后，进入 `chrome://extensions/`
2. 找到"Streamax 工具箱"
3. 点击刷新图标 🔄
4. 刷新正在使用的页面

## 卸载扩展

1. 进入 `chrome://extensions/`
2. 找到"Streamax 工具箱"
3. 点击"移除"按钮
4. 确认删除

## 技术支持

如遇到问题，请检查：

1. **浏览器控制台**（F12 → Console）
   - 查看是否有 JavaScript 错误
   - 查看 `[Streamax Tool]` 开头的日志

2. **扩展后台页面**
   - 进入 `chrome://extensions/`
   - 点击"Streamax 工具箱"下的"service worker"
   - 查看后台日志

3. **网络请求**（F12 → Network）
   - 检查 API 请求是否被正确拦截
   - 查看请求的目标地址

## 开发调试

### 启用详细日志

在 `content.js` 和 `background.js` 中，所有日志都以 `[Streamax Tool]` 或 `[Background]` 开头，方便过滤。

### 测试录制功能

1. 打开任意网页
2. 点击悬浮按钮
3. 点击"💾 保存30秒"
4. 检查是否弹出下载对话框
5. 打开下载的 JSON 文件，检查格式是否正确

### 测试回放功能

1. 点击"📺 打开回放器"
2. 拖放或选择录制的 JSON 文件
3. 检查是否能正常播放

## 版本信息

当前版本：v2.0.0

更新日期：2024

## 许可证

MIT License
