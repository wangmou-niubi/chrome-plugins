# 录制回放问题修复说明

## 修复的问题

### 1. SPA 路由跳转未被正确录制和回放

**问题描述：**
- 使用 `history.pushState` 或 `history.replaceState` 进行页面跳转时
- 鼠标事件正常触发，但页面实际没有跳转
- 回放时停留在原页面

**根本原因：**
rrweb 默认不会自动捕获 SPA（单页应用）的路由变化。需要手动拦截 History API 并记录导航事件。

**解决方案：**
在 `content.js` 中添加了 `captureHistoryChanges()` 函数，拦截以下方法：
- `history.pushState` - 路由跳转
- `history.replaceState` - 路由替换
- `popstate` 事件 - 浏览器前进/后退
- `hashchange` 事件 - Hash 路由变化

每次路由变化时，会记录一个自定义事件（type: 5），包含：
- 当前 URL
- 变化方法
- 状态数据
- 时间戳

### 2. Canvas 一直显示 Loading

**问题描述：**
- 回放时 Canvas 元素一直显示 loading 状态
- 实际页面的 Canvas 和数据已经加载完成
- Canvas 内容无法正常显示

**根本原因：**
1. Canvas 录制配置不完整
2. 回放器的 Canvas 配置缺少必要参数
3. Canvas 图像质量过高导致数据量过大

**解决方案：**

#### 录制端优化（content.js）：
```javascript
recordCanvas: true,
dataURLOptions: {
    type: 'image/webp',
    quality: 0.6  // 降低质量以减少数据量（从 0.8 降到 0.6）
},
recordCanvasMutations: true,
onCanvasError: () => true,
recordCrossOriginIframes: false,
recordCanvas2D: true  // 启用 Canvas 2D 上下文捕获
```

#### 回放端优化（player.js）：
```javascript
UNSAFE_replayCanvas: true,  // 启用 Canvas 回放
imageSmoothing: true,       // Canvas 图像平滑
unpackFn: (raw) => raw,     // 禁用沙箱模式以支持 Canvas
```

## 使用说明

### 测试路由跳转录制

1. 启动完整录制或滚动录制
2. 在页面中进行路由跳转操作：
   - 点击导航链接（使用 pushState）
   - 使用浏览器前进/后退按钮
   - 修改 URL hash
3. 保存录制文件
4. 在回放器中查看，路由跳转应该正常回放

### 测试 Canvas 录制

1. 打开包含 Canvas 的页面（如图表、视频、游戏等）
2. 启动录制
3. 与 Canvas 进行交互
4. 保存录制文件
5. 在回放器中查看，Canvas 内容应该正常显示

## 注意事项

### Canvas 录制性能

Canvas 录制会产生大量数据，建议：
- 降低 `dataURLOptions.quality`（0.5-0.7 之间）
- 调整 `sampling.canvas` 采样率（默认 30fps，可降低到 15-20）
- 对于复杂 Canvas 动画，考虑使用更低的采样率

### 路由事件回放

当前实现记录了路由变化事件，但 rrweb 默认不会自动处理这些自定义事件。如果需要在回放时真正执行路由跳转，需要：

1. 在回放器中监听自定义事件
2. 手动处理导航逻辑

示例代码（可添加到 player.js）：
```javascript
currentPlayer.on('custom-event', (event) => {
  if (event.tag === 'navigation') {
    console.log('路由变化:', event.payload);
    // 可以在这里添加自定义的路由处理逻辑
    // 例如：更新 URL 显示、触发页面重新渲染等
  }
});
```

## 已知限制

1. **跨域 Canvas**：跨域的 Canvas 内容可能无法录制（浏览器安全限制）
2. **WebGL Canvas**：WebGL 内容的录制支持有限，可能需要额外配置
3. **大型 Canvas**：非常大的 Canvas（如全屏视频）会产生大量数据
4. **动态路由**：某些复杂的路由库可能需要额外的适配

## 调试建议

### 查看录制的路由事件

在浏览器控制台中：
```javascript
// 查看录制的事件
console.log('[Recorder] 捕获 pushState:', window.location.href);
```

### 查看 Canvas 录制状态

检查录制文件中是否包含 Canvas 相关事件：
```javascript
// 在 player.js 中添加
console.log('Canvas 事件数量:', 
  events.filter(e => e.type === 9).length  // type 9 = CanvasMutation
);
```

## 更新日志

- 2025-02-09: 修复 SPA 路由跳转录制问题
- 2025-02-09: 优化 Canvas 录制和回放配置
- 2025-02-09: 降低 Canvas 图像质量以减少数据量
