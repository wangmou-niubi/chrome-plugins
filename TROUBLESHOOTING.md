# 故障排除指南

## 常见问题

### 1. pnpm 未安装

**症状**：运行 `deploy-player.bat` 时提示 "未找到 pnpm"

**解决方案**：
```bash
npm install -g pnpm
```

或使用其他包管理器：
```bash
# 使用 npm
npm install -g pnpm

# 使用 yarn
yarn global add pnpm

# 使用 Homebrew (macOS)
brew install pnpm
```

### 2. 构建失败

**症状**：运行 `pnpm run build` 时报错

**可能原因和解决方案**：

#### 原因 1：Node.js 版本过低
```bash
# 检查 Node.js 版本
node --version

# 需要 Node.js >= 16
# 升级 Node.js: https://nodejs.org/
```

#### 原因 2：依赖安装不完整
```bash
cd rrweb-custom/packages/rrweb-player
rm -rf node_modules
pnpm install
pnpm run build
```

#### 原因 3：缓存问题
```bash
# 清除 pnpm 缓存
pnpm store prune

# 重新安装
pnpm install
```

### 3. 时间显示不正确

**症状**：播放器显示的时间格式不对或时间错误

**检查清单**：

1. **确认 useAbsoluteTime 已设置**
   ```javascript
   // 检查 player.js 中的配置
   useAbsoluteTime: true,  // 必须为 true
   ```

2. **确认 events 包含正确的 timestamp**
   ```javascript
   console.log('第一个事件:', events[0]);
   console.log('时间戳:', events[0].timestamp);
   console.log('时间:', new Date(events[0].timestamp));
   ```

3. **检查浏览器控制台**
   - 打开开发者工具（F12）
   - 查看 Console 标签页
   - 查找错误信息


### 4. 文件复制失败

**症状**：`deploy-player.bat` 提示复制文件失败

**可能原因和解决方案**：

#### 原因 1：文件路径不正确
```bash
# 确保在项目根目录运行脚本
cd /path/to/project
deploy-player.bat
```

#### 原因 2：文件被占用
- 关闭所有使用这些文件的程序
- 关闭浏览器中的 player.html
- 重新运行脚本

#### 原因 3：权限不足
- 以管理员身份运行命令提示符
- 右键点击 `deploy-player.bat` → "以管理员身份运行"

#### 手动复制
如果自动复制失败，可以手动复制：
```bash
copy rrweb-custom\packages\rrweb-player\dist\rrweb-player.umd.cjs streamax-tool\libs\rrweb-player.min.js
copy rrweb-custom\packages\rrweb-player\dist\style.css streamax-tool\libs\rrweb-player.css
```

### 5. 播放器无法加载

**症状**：打开 player.html 后播放器不显示或报错

**检查清单**：

1. **检查文件是否存在**
   ```
   streamax-tool/libs/rrweb-player.min.js
   streamax-tool/libs/rrweb-player.css
   ```

2. **检查浏览器控制台**
   - 查看是否有 404 错误（文件未找到）
   - 查看是否有 JavaScript 错误

3. **检查文件大小**
   - `rrweb-player.min.js` 应该有几百 KB
   - 如果文件很小（< 10KB），可能构建失败

4. **清除浏览器缓存**
   - 按 Ctrl+Shift+Delete
   - 清除缓存和 Cookie
   - 刷新页面（Ctrl+F5）

### 6. 时间格式需要自定义

**需求**：想要不同的时间格式（如 YYYY-MM-DD HH:mm:ss）

**解决方案**：

编辑 `rrweb-custom/packages/rrweb-player/src/utils.ts`：

```typescript
export function formatAbsoluteTime(startTimestamp: number, offsetMs: number): string {
  const absoluteTime = startTimestamp + offsetMs;
  const date = new Date(absoluteTime);
  
  const year = date.getFullYear();
  const month = padZero(date.getMonth() + 1);
  const day = padZero(date.getDate());
  const hour = padZero(date.getHours());
  const minute = padZero(date.getMinutes());
  const second = padZero(date.getSeconds());
  
  // 修改这里的格式
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;  // 使用 - 分隔
}
```

然后重新构建：
```bash
deploy-player.bat
```


### 7. 时区问题

**症状**：显示的时间与预期不符（相差几个小时）

**原因**：JavaScript Date 对象使用本地时区

**解决方案**：

如果需要显示 UTC 时间，修改 `formatAbsoluteTime()`：

```typescript
export function formatAbsoluteTime(startTimestamp: number, offsetMs: number): string {
  const absoluteTime = startTimestamp + offsetMs;
  const date = new Date(absoluteTime);
  
  // 使用 UTC 时间
  const year = date.getUTCFullYear();
  const month = padZero(date.getUTCMonth() + 1);
  const day = padZero(date.getUTCDate());
  const hour = padZero(date.getUTCHours());
  const minute = padZero(date.getUTCMinutes());
  const second = padZero(date.getUTCSeconds());
  
  return `${year}/${month}/${day} ${hour}:${minute}:${second} UTC`;
}
```

### 8. 性能问题

**症状**：播放器卡顿或响应慢

**可能原因和解决方案**：

1. **录制文件过大**
   - 检查 events 数组大小
   - 考虑分段录制

2. **浏览器性能**
   - 关闭其他标签页
   - 使用 Chrome 或 Edge 浏览器
   - 更新浏览器到最新版本

3. **开发者工具影响**
   - 关闭浏览器开发者工具
   - 开发者工具会降低性能

## 调试技巧

### 1. 启用详细日志

在 `player.js` 中添加更多日志：

```javascript
console.log('Events:', events);
console.log('Start timestamp:', startTimestamp);
console.log('Start time:', new Date(startTimestamp).toLocaleString());
console.log('Player config:', {
  useAbsoluteTime: true,
  startTimestamp: startTimestamp
});
```

### 2. 检查构建产物

```bash
# 查看构建产物
cd rrweb-custom/packages/rrweb-player/dist
dir

# 应该看到：
# rrweb-player.umd.cjs
# rrweb-player.js
# style.css
```

### 3. 验证文件内容

打开 `streamax-tool/libs/rrweb-player.min.js`，搜索 "useAbsoluteTime"，应该能找到相关代码。

## 获取帮助

如果以上方法都无法解决问题：

1. 查看 [IMPLEMENTATION_DETAILS.md](IMPLEMENTATION_DETAILS.md) 了解技术细节
2. 查看 [CHECKLIST.md](CHECKLIST.md) 确认所有步骤
3. 检查浏览器控制台的完整错误信息
4. 检查 Node.js 和 pnpm 版本

## 常用命令

```bash
# 检查版本
node --version
pnpm --version

# 清理和重建
cd rrweb-custom/packages/rrweb-player
rm -rf node_modules dist
pnpm install
pnpm run build

# 手动复制文件
cd ../../..
copy rrweb-custom\packages\rrweb-player\dist\rrweb-player.umd.cjs streamax-tool\libs\rrweb-player.min.js
copy rrweb-custom\packages\rrweb-player\dist\style.css streamax-tool\libs\rrweb-player.css
```
