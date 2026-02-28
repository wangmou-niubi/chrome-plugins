# Streamax-Tool + rrweb 使用 Rust + WebAssembly 优化性能的可行性分析

> 分析日期：2026-02-28  
> 涉及项目：streamax-tool、rrweb-master (D:\CODE\personal_project\rrweb-master)

---

## 一、问题背景

当前 streamax-tool 插件在录制时存在明显的 **CPU 占用过高** 问题，导致：
- 引用插件后页面卡顿
- 录制过程中主线程阻塞
- 复杂页面（如大量 DOM、Canvas、动画）下体验更差

期望通过 **Rust + WebAssembly** 方案来降低 CPU 消耗、提升性能。

---

## 二、性能瓶颈分析

### 2.1 瓶颈分布概览

| 模块 | 位置 | CPU 消耗 | 是否依赖 DOM API | WASM 可替代性 |
|------|------|-----------|------------------|----------------|
| DOM 序列化 | rrweb-snapshot | ⭐⭐⭐⭐⭐ 最高 | 是 | ❌ 不可 |
| Canvas 录制 | rrweb-snapshot | ⭐⭐⭐⭐ 高 | 是 | ❌ 不可 |
| Mutation 处理 | rrweb/mutation.ts | ⭐⭐⭐ 中 | 是 | ⚠️ 部分 |
| 数据压缩 | DataCompressor.js | ⭐⭐ 中 | 否 | ✅ 完全可 |
| JSON 序列化 | 多处 | ⭐⭐ 中 | 否 | ✅ 完全可 |
| 事件缓冲/批量 | content.js | ⭐ 低 | 否 | ⚠️ 可选 |

### 2.2 核心瓶颈详解

#### ① DOM 序列化（最大瓶颈）

**位置**：`rrweb-master/packages/rrweb-snapshot/src/snapshot.ts`

**关键逻辑**：
- `serializeNodeWithId()` 递归遍历整个 DOM 树
- 每个节点需要调用大量 **仅 JS 可用的 DOM API**：
  - `n.attributes`、`n.attributes.length`、`attr.name`、`attr.value`
  - `dom.childNodes(n)`、`dom.textContent(n)`
  - `element.classList`、`element.matches()`、`element.tagName`
  - `n.scrollLeft`、`n.scrollTop`（触发 reflow）
  - `n.getBoundingClientRect()`（触发 layout）
  - `document.styleSheets`、`stylesheet.cssRules`
  - `element.closest()`、`dom.parentNode()`、`dom.shadowRoot()`

**结论**：DOM 遍历和属性读取 **必须** 在 JavaScript 主线程完成，WebAssembly **无法直接访问 DOM**，这是 WASM 方案的根本限制。

#### ② Canvas 录制（高消耗）

**位置**：`rrweb-snapshot/src/snapshot.ts` 第 461-488 行

**关键逻辑**：
```javascript
attributes.rr_dataURL = (n as HTMLCanvasElement).toDataURL(
  dataURLOptions.type,
  dataURLOptions.quality,
);
```

- `toDataURL()` 是 Canvas 2D API，必须在 JS 中调用
- 生成 base64 图片数据，大 Canvas 时非常耗时
- WebAssembly 无法替代

#### ③ 数据压缩（可优化）

**位置**：`streamax-tool/modules/enhanced-recording/data/compression/DataCompressor.js`

**当前实现**：
- `JSON.stringify(data)` → `LZString.compressToUTF16(jsonString)`
- 纯计算逻辑，无 DOM 依赖
- **非常适合用 Rust/WASM 替代**，可选用 `flate2`、`lz4` 等高性能压缩库

#### ④ Mutation 处理

**位置**：`rrweb-master/packages/rrweb/src/record/mutation.ts`

- 依赖 `MutationObserver` 回调（JS 专属）
- 内部有 `serializeNodeWithId` 调用（新增节点需序列化）
- 去重、合并等算法逻辑理论上可迁到 WASM，但需先由 JS 收集 mutation 数据再传入，**收益有限**

---

## 三、WebAssembly 能力边界

### 3.1 WASM 无法做的事

| 能力 | 说明 |
|------|------|
| 直接访问 DOM | 无 `document`、`element` 等 API |
| 使用 MutationObserver | 需在 JS 中注册 |
| 调用 Canvas API | `toDataURL`、`getContext` 等仅 JS 可用 |
| 访问 `window`、`location` | 浏览器对象仅对 JS 开放 |

### 3.2 WASM 可以做的事

| 能力 | 适用场景 |
|------|----------|
| 数据压缩/解压 | 替代 LZ-String，使用 Rust 的 flate2、lz4 |
| JSON 序列化/反序列化 | 使用 serde_json，可能比 `JSON.stringify` 更快 |
| 字符串处理 | URL 转换、正则、编码等 |
| 复杂算法 | 事件去重、diff 计算、批量处理 |
| 数值计算 | 采样、节流等逻辑 |

### 3.3 架构约束

```
┌─────────────────────────────────────────────────────────────┐
│                    主线程 (Main Thread)                       │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────┐   │
│  │ rrweb 录制   │ -> │ 事件数据    │ -> │ WASM 模块       │   │
│  │ (DOM 遍历)   │    │ (JS 对象)   │    │ (压缩/序列化)   │   │
│  └─────────────┘    └─────────────┘    └─────────────────┘   │
│         │                    │                    │         │
│         ▼                    ▼                    ▼         │
│  [必须 JS]            [可传 WASM]           [WASM 处理]      │
└─────────────────────────────────────────────────────────────┘
```

**结论**：DOM 相关逻辑无法迁入 WASM，只能把「数据拿到手之后」的处理迁入 WASM。

---

## 四、可行性评估

### 4.1 高可行性（推荐优先实施）

#### 1）数据压缩模块 WASM 化

| 项目 | 说明 |
|------|------|
| **改造范围** | 仅 `DataCompressor.js`，或新增 `wasm-compressor` |
| **技术方案** | Rust + wasm-pack，使用 `flate2` 或 `lz4` |
| **预期收益** | 压缩速度提升 2–5 倍，减少主线程阻塞时间 |
| **工作量** | 中等（约 2–3 天） |
| **风险** | 低，与现有逻辑解耦，可渐进替换 |

**实现思路**：
```rust
// Rust 侧
#[wasm_bindgen]
pub fn compress(data: &str) -> Vec<u8> { ... }

#[wasm_bindgen]
pub fn decompress(data: &[u8]) -> String { ... }
```

```javascript
// JS 侧
const compressed = wasmModule.compress(JSON.stringify(events));
```

#### 2）压缩移至 Web Worker

| 项目 | 说明 |
|------|------|
| **改造范围** | 在 streamax-tool 中增加 Worker，将压缩逻辑放入 Worker |
| **技术方案** | 主线程只做事件收集，Worker 做 `JSON.stringify` + 压缩 |
| **预期收益** | 压缩不再阻塞主线程，卡顿感明显下降 |
| **工作量** | 小（约 1 天） |
| **与 WASM 关系** | 可与 WASM 压缩结合：Worker 内调用 WASM 压缩 |

### 4.2 中等可行性（需评估投入产出）

#### 3）JSON 序列化 WASM 化

| 项目 | 说明 |
|------|------|
| **改造范围** | 事件对象 → 字符串 的序列化 |
| **技术方案** | Rust serde_json + wasm-bindgen，定义与 rrweb 兼容的 Rust 结构体 |
| **预期收益** | 序列化可能更快，但需处理 rrweb 复杂事件结构 |
| **工作量** | 大（需维护与 rrweb 类型一致的 Rust 模型） |
| **风险** | 中，类型变更需同步更新 Rust |

#### 4）Mutation 数据处理部分 WASM 化

| 项目 | 说明 |
|------|------|
| **改造范围** | mutation 去重、合并、排序等算法 |
| **技术方案** | JS 收集 mutation 数据 → 传入 WASM 处理 → 返回优化后结果 |
| **预期收益** | 算法密集部分可能加速，但 JS↔WASM 传参有开销 |
| **工作量** | 大，需深入理解 rrweb mutation 流程 |
| **风险** | 中，数据格式复杂，边界情况多 |

### 4.3 低可行性（不建议作为主攻方向）

#### 5）DOM 序列化 WASM 化

| 项目 | 说明 |
|------|------|
| **根本限制** | DOM 只能由 JS 访问，WASM 无法替代 |
| **理论上的折中** | JS 遍历 DOM 收集「原始数据」→ 传入 WASM 构建序列化结构 |
| **实际情况** | 耗时主要在 DOM 访问（`attributes`、`childNodes` 等），不在对象构建 |
| **结论** | **不推荐**，收益小、改造成本高 |

#### 6）Canvas 录制 WASM 化

| 项目 | 说明 |
|------|------|
| **根本限制** | `toDataURL` 等 Canvas API 仅 JS 可用 |
| **可选优化** | 在 streamax-tool 中关闭或大幅降低 Canvas 录制频率 |
| **结论** | WASM 无法参与，只能通过配置减轻负担 |

---

## 五、推荐实施路径

### 阶段一：低成本优化（1–2 周）

1. **配置优化**（无需改 rrweb）  
   - 提高 `checkoutEveryNms`（如 30s）减少全量快照频率  
   - 启用 `slimDOMOptions` 精简 DOM  
   - 降低 Canvas 采样：`sampling.canvas: 30` 或关闭 `recordCanvas`  
   - 提高鼠标/滚动采样间隔  

2. **压缩移至 Web Worker**  
   - 在 streamax-tool 中新建 Worker  
   - 主线程只负责收集事件并 postMessage 到 Worker  
   - Worker 负责 `JSON.stringify` + LZ-String 压缩，再回传  

### 阶段二：WASM 压缩（2–3 周）

1. **Rust 压缩模块**  
   - 使用 wasm-pack 创建 WASM 包  
   - 实现 `compress` / `decompress`  
   - 在 Worker 中加载并调用 WASM，替代 LZ-String  

2. **集成与回退**  
   - 检测 WASM 支持，不支持时回退到 LZ-String  
   - 做压缩比与性能对比测试  

### 阶段三：可选深度优化（按需）

1. **Fork rrweb**  
   - 若需更激进优化，可 fork `rrweb-master`  
   - 在 fork 中尝试：更激进的 slimDOM、减少样式表处理、优化 Mutation 批处理等  

2. **JSON 序列化 WASM 化**  
   - 仅当性能分析显示序列化是明显瓶颈时再考虑  
   - 需维护与 rrweb 事件结构一致的 Rust 类型定义  

---

## 六、技术选型建议

### 6.1 Rust + WASM 工具链

| 工具 | 用途 |
|------|------|
| wasm-pack | 构建、发布 WASM 包 |
| wasm-bindgen | JS 与 Rust 互操作 |
| flate2 或 lz4 | 压缩算法 |
| serde_json | 若做 JSON 序列化时使用 |

### 6.2 项目结构建议

```
streamax-tool/
├── wasm-compressor/          # 新建 Rust 子项目
│   ├── Cargo.toml
│   ├── src/
│   │   └── lib.rs
│   └── pkg/                  # wasm-pack 输出
│       ├── wasm_compressor_bg.wasm
│       └── wasm_compressor.js
├── workers/
│   └── compression-worker.js # 压缩 Worker，内部可调用 WASM
└── ...
```

### 6.3 rrweb 改造策略

- **优先**：不修改 rrweb，仅在 streamax-tool 侧做 Worker + WASM 压缩  
- **若必须改 rrweb**：  
  - 在 `rrweb-master` 中增加「可插拔压缩后端」接口  
  - 或通过 emit 前的包装层，在 streamax-tool 中拦截事件并做压缩  

---

## 七、总结

| 维度 | 结论 |
|------|------|
| **WASM 能否解决主要卡顿** | 部分可以。DOM 序列化无法用 WASM 替代，但压缩、Worker 可明显减轻主线程压力 |
| **最值得做的** | ① 压缩迁移到 Worker ② 用 Rust/WASM 替代 LZ-String |
| **不建议做的** | 将 DOM 序列化、Canvas 录制迁入 WASM |
| **预期效果** | 压缩相关 CPU 占用可降 50%+，整体卡顿感减轻约 20–40%（视页面而定） |
| **实施成本** | 阶段一约 1–2 周，阶段二约 2–3 周，总体可控 |

**最终建议**：先完成阶段一（配置 + Worker），快速验证效果；若仍不满足，再推进 Rust/WASM 压缩和可选深度优化。
