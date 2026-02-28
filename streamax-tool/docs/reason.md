# Streamax-Tool 录制卡顿原因分析

> 分析日期：2026-02-28

---

## 一、卡顿表现

- 启用插件录制后，页面明显变卡
- 复杂页面（大量 DOM、动画、Canvas、频繁网络请求）下更严重
- 主线程被占用，导致交互延迟、滚动不流畅、动画掉帧

---

## 二、根本原因：主线程过载

所有录制逻辑都运行在**页面主线程**，与页面渲染、用户交互、JS 执行**竞争同一线程**。当录制产生的 CPU 工作量超过主线程余量时，就会出现卡顿。

---

## 三、具体卡顿来源（按影响程度排序）

### 1. 全量 DOM 快照（影响最大）

**位置**：rrweb `takeFullSnapshot()` → rrweb-snapshot `serializeNodeWithId()`

**触发频率**：`checkoutEveryNms: 10000` → **每 10 秒一次**

**做了什么**：
- 递归遍历整个 document 的 DOM 树
- 对每个节点调用：`n.attributes`、`dom.childNodes()`、`dom.textContent()`、`element.classList`、`element.matches()` 等
- 对可滚动元素调用 `scrollLeft`、`scrollTop`（触发 reflow）
- 对 blocked 元素调用 `getBoundingClientRect()`（触发 layout）
- 处理 `<link rel="stylesheet">` 时遍历 `document.styleSheets` 并 `stringifyStylesheet`
- 处理 `<style>` 时读取 `sheet.cssRules`
- 处理 `<canvas>` 时调用 `toDataURL()` 生成 base64 图片
- 处理 `<img>` 且 `inlineImages` 时用 canvas 绘制并 `toDataURL()`

**为何卡顿**：
- DOM 节点多时（几千～几万），遍历和序列化耗时可达数百毫秒
- 期间主线程被占满，无法处理渲染和交互
- 每 10 秒一次，形成周期性卡顿

---

### 2. MutationObserver 增量快照（影响大）

**位置**：rrweb `MutationBuffer` + rrweb-snapshot `serializeNodeWithId()`

**触发频率**：**每次 DOM 变化**（增删改属性、增删节点等）

**做了什么**：
- 监听全文档 DOM 变化
- 对新增节点递归调用 `serializeNodeWithId()` 做完整序列化
- 对属性变化、文本变化做记录
- 做去重、合并、批量发送

**为何卡顿**：
- SPA、动态列表、实时数据等场景下 DOM 变化非常频繁
- 每次变化都可能触发 `serializeNodeWithId`，成本接近一次“小快照”
- 变化密集时，Mutation 处理会持续占用主线程

---

### 3. Canvas 录制（影响大）

**当前配置**：
```javascript
recordCanvas: true,
recordCanvasMutations: true,
recordCanvas2D: true,
sampling: { canvas: 30 }  // 每 30 帧采样一次
```

**做了什么**：
- 拦截 Canvas 2D / WebGL 的 draw 调用
- 按帧率采样时，对 canvas 调用 `toDataURL()` 生成 base64
- `toDataURL()` 需要 GPU 读回、编码，大 canvas 非常耗时

**为何卡顿**：
- 每个 canvas 每 30 帧就要做一次 `toDataURL`
- 多个 canvas、高分辨率时，会反复阻塞主线程
- `recordCanvasMutations: true` 还会拦截每次 draw 调用，增加额外开销

---

### 4. 网络请求拦截与响应体读取（影响中高）

**位置**：`injected.js` 中 `captureNetworkLogs()` 对 Fetch 的拦截

**关键代码**：
```javascript
return originalFetch(url, options).then(response => {
    const clonedResponse = response.clone();
    // ...
    clonedResponse.text().then(text => {
        // 将完整 responseBody 存入 responseLog
        responseLog.responseBody = text || null;
        // ...
    });
    return response;
});
```

**做了什么**：
- 拦截所有 XHR 和 Fetch
- 对每个 Fetch 响应：`clone()` + `text()` 读取**完整响应体**
- 将 `responseBody` 存入 `networkLogs`

**为何卡顿**：
- `clone()` 和 `text()` 会复制、解析整个响应
- 大 JSON、大 HTML 等会明显增加内存和 CPU
- 请求多时，累积开销可观
- 所有逻辑都在主线程，会拖慢页面

---

### 5. 鼠标移动采样（影响中）

**当前配置**：`sampling: { mousemove: true }` → 默认 **50ms 采样一次**

**做了什么**：
- 监听 `mousemove`、`touchmove`、`drag`
- 每次采样要调用 `mirror.getId(target)` 做 DOM 节点 ID 映射
- 节流后仍会频繁产生事件

**为何卡顿**：
- 快速移动鼠标时，约每 50ms 一次回调
- 每次都要做 DOM 查询和 ID 映射
- 事件量大时，会加重主线程负担

---

### 6. 控制台拦截与序列化（影响中）

**位置**：`injected.js` 中 `captureConsoleLogs()`

**做了什么**：
- 重写 `console.log/info/warn/error` 等
- 对每个参数做序列化：简单类型转字符串，对象尝试 `JSON.stringify` 或深度遍历

**为何卡顿**：
- 每次 `console.log` 都走拦截逻辑
- 大对象、循环引用、复杂结构会拉长序列化时间
- 日志多的页面（尤其是调试时）会明显变慢

---

### 7. 样式表内联（影响中）

**当前配置**：`inlineStylesheet: true`

**做了什么**：
- 对 `<link rel="stylesheet">` 找到对应 `CSSStyleSheet`
- 调用 `stringifyStylesheet()` 遍历 `cssRules` 并拼接成字符串
- 对 `<style>` 同样处理

**为何卡顿**：
- 样式表多、规则多时，遍历和字符串拼接耗时增加
- 在快照和 Mutation 处理中都会触发

---

### 8. 字体收集（影响较小）

**当前配置**：`collectFonts: true`

**做了什么**：收集页面使用的字体信息

**为何卡顿**：额外遍历和解析，但通常不是主要瓶颈。

---

### 9. 事件缓冲与跨上下文通信（影响较小）

**位置**：`content.js` 中 `addEventToBuffer()`、`flushEventBuffer()`

**做了什么**：
- 每个 rrweb 事件先 push 到 `eventBuffer`
- 满 50 个或每 1 秒通过 `chrome.runtime.sendMessage` 发给 background

**为何卡顿**：
- 事件多时，序列化和 `sendMessage` 有开销
- 相对前面几项，占比通常较小

---

### 10. 其他扩展逻辑（影响较小）

- History 拦截（pushState / replaceState）
- Storage 变化监听
- WebSocket 拦截

这些单次开销不大，但在高频率下也会叠加。

---

## 四、卡顿机制小结

```
┌─────────────────────────────────────────────────────────────────┐
│                        主线程 (单线程)                            │
├─────────────────────────────────────────────────────────────────┤
│  页面渲染  │  用户交互  │  JS 执行  │  rrweb 录制  │  日志拦截   │
│  (60fps)  │  (点击等)  │ (业务逻辑)│ (DOM+Canvas) │ (网络/控制台)│
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │
                    所有任务竞争同一线程
                    录制占用过多 → 渲染/交互被推迟 → 卡顿
```

---

## 五、各场景下的主要瓶颈

| 场景           | 主要瓶颈                         |
|----------------|----------------------------------|
| 大型 SPA       | 全量快照 + Mutation 处理         |
| 含 Canvas 页面 | Canvas 录制 + toDataURL          |
| 接口多的页面   | Fetch 响应体 clone + text        |
| 控制台输出多   | console 拦截与序列化             |
| 动画/滚动多    | mousemove/scroll 采样 + Mutation |

---

## 六、优化方向（简要）

1. **降低快照频率**：如 `checkoutEveryNms: 30000`（30 秒）
2. **精简 DOM**：启用 `slimDOMOptions`，减少序列化节点
3. **关闭或弱化 Canvas**：`recordCanvas: false` 或提高 `sampling.canvas`
4. **限制网络日志**：不记录 `responseBody`，或只记录小响应
5. **提高采样间隔**：`mousemove: 100`、`scroll: 200` 等
6. **压缩/序列化移到 Worker**：减少主线程占用
7. **可选关闭**：`inlineStylesheet`、`collectFonts` 等

---

## 七、结论

卡顿的根本原因是：**录制和日志拦截都在主线程执行，且包含大量 CPU 密集操作**（DOM 遍历、Canvas 编码、网络响应读取、对象序列化等）。  
其中 **DOM 快照、Mutation 处理、Canvas 录制、网络响应体读取** 是影响最大的四类来源。
