# Requirements Document

## Introduction

本文档定义了 steamax-tool Chrome 扩展的增强录制功能需求。该功能旨在扩展现有的录制能力，捕获 Chrome 浏览器中所有可用的诊断信息，以便更好地复现和调试偶现问题。

当前 steamax-tool 已实现基础录制功能（DOM 变化、网络请求、控制台日志、存储变化、性能指标、错误追踪、用户行为），本需求将在此基础上增加更全面的浏览器环境信息、高级性能数据、安全信息等。

## Glossary

- **Recording_System**: 录制系统，负责捕获和存储页面活动数据
- **CDP**: Chrome DevTools Protocol，Chrome 开发者工具协议
- **Performance_Observer**: 性能观察器，用于监控页面性能指标的浏览器 API
- **Web_Vitals**: 网页核心性能指标（LCP、FID、CLS 等）
- **Navigation_Timing**: 页面导航时序 API
- **Resource_Timing**: 资源加载时序 API
- **User_Timing**: 用户自定义性能标记 API
- **Long_Task**: 长任务，执行时间超过 50ms 的 JavaScript 任务
- **Layout_Shift**: 布局偏移，页面元素位置的意外移动
- **CSP**: Content Security Policy，内容安全策略
- **CORS**: Cross-Origin Resource Sharing，跨域资源共享
- **Manifest_V3**: Chrome 扩展清单版本 3
- **Service_Worker**: 后台服务工作线程
- **Content_Script**: 内容脚本，运行在页面隔离上下文中
- **Injected_Script**: 注入脚本，运行在页面主上下文（MAIN world）中
- **PII**: Personally Identifiable Information，个人身份信息

## Requirements

### Requirement 1: 浏览器环境信息捕获

**User Story:** 作为开发者，我想要捕获完整的浏览器环境信息，以便在回放时了解问题发生时的浏览器状态。

#### Acceptance Criteria

1. WHEN 录制开始时，THE Recording_System SHALL 捕获浏览器版本和用户代理字符串
2. WHEN 录制开始时，THE Recording_System SHALL 捕获视口尺寸、设备像素比和屏幕分辨率
3. WHEN 录制开始时，THE Recording_System SHALL 捕获网络连接类型和在线状态
4. WHEN 录制开始时，THE Recording_System SHALL 捕获时区、语言设置和地理位置权限状态
5. WHEN 录制开始时，THE Recording_System SHALL 捕获已安装的扩展列表（如果权限允许）
6. WHEN 视口尺寸变化时，THE Recording_System SHALL 记录新的视口尺寸和时间戳
7. WHEN 网络状态变化时（在线/离线），THE Recording_System SHALL 记录状态变化和时间戳

### Requirement 2: 页面导航和生命周期监控

**User Story:** 作为开发者，我想要监控页面的完整生命周期，以便了解页面加载和状态转换的详细过程。

#### Acceptance Criteria

1. WHEN 页面导航发生时，THE Recording_System SHALL 捕获 Navigation Timing API 的所有时序数据
2. WHEN 页面导航发生时，THE Recording_System SHALL 记录导航类型（navigate、reload、back_forward、prerender）
3. WHEN 页面可见性变化时，THE Recording_System SHALL 记录可见性状态和时间戳
4. WHEN 页面焦点变化时，THE Recording_System SHALL 记录焦点状态和时间戳
5. WHEN 页面生命周期状态变化时（active、passive、hidden、frozen、terminated），THE Recording_System SHALL 记录状态和时间戳
6. WHEN 页面卸载时，THE Recording_System SHALL 记录卸载原因和最终状态

### Requirement 3: 资源加载详细监控

**User Story:** 作为开发者，我想要监控所有资源的加载详情，以便分析性能瓶颈和加载失败原因。

#### Acceptance Criteria

1. WHEN 资源加载完成时，THE Recording_System SHALL 捕获 Resource Timing API 的完整时序数据
2. WHEN 资源加载完成时，THE Recording_System SHALL 记录资源类型、大小、传输大小和编码大小
3. WHEN 资源加载完成时，THE Recording_System SHALL 记录缓存状态（from cache、from network）
4. WHEN 资源加载完成时，THE Recording_System SHALL 记录协议类型（http/1.1、h2、h3）
5. WHEN 资源加载失败时，THE Recording_System SHALL 记录失败原因和错误信息
6. WHEN 资源加载时，THE Recording_System SHALL 记录资源优先级（high、medium、low）
7. IF 资源包含 Server Timing 头，THEN THE Recording_System SHALL 解析并记录服务器时序信息

### Requirement 4: 高级性能指标监控

**User Story:** 作为开发者，我想要监控高级性能指标，以便识别性能问题和优化机会。

#### Acceptance Criteria

1. WHEN Long Task 发生时，THE Recording_System SHALL 记录任务开始时间、持续时间和归因信息
2. WHEN Layout Shift 发生时，THE Recording_System SHALL 记录偏移值、影响的元素和时间戳
3. WHEN Paint 事件发生时，THE Recording_System SHALL 记录 First Paint、First Contentful Paint 和 Largest Contentful Paint 时间
4. WHERE Element Timing API 可用，THE Recording_System SHALL 记录标记元素的渲染时间
5. WHEN 用户自定义性能标记时，THE Recording_System SHALL 捕获 User Timing marks 和 measures
6. WHEN 录制期间，THE Recording_System SHALL 持续监控 Web Vitals（LCP、FID、CLS、TTFB、INP）
7. WHEN 录制期间，THE Recording_System SHALL 监控内存使用情况（如果 API 可用）

### Requirement 5: 网络请求完整信息捕获

**User Story:** 作为开发者，我想要捕获所有类型网络请求的完整信息，以便分析 API 调用和网络问题。

#### Acceptance Criteria

1. THE Recording_System SHALL 捕获所有类型的网络请求（XMLHttpRequest、Fetch、WebSocket、Image、Script、CSS、Font、Media、Document）
2. WHEN XMLHttpRequest 或 Fetch 请求发起时，THE Recording_System SHALL 记录请求方法、URL、请求头和请求体
3. WHEN XMLHttpRequest 或 Fetch 响应返回时，THE Recording_System SHALL 记录响应状态码、响应头和响应体
4. WHEN WebSocket 连接建立时，THE Recording_System SHALL 记录连接 URL、协议和握手信息
5. WHEN WebSocket 消息发送或接收时，THE Recording_System SHALL 记录消息内容、方向、时间戳和数据大小
6. WHEN WebSocket 连接关闭时，THE Recording_System SHALL 记录关闭代码、原因和持续时间
7. WHEN 资源请求（Image、Script、CSS 等）发起时，THE Recording_System SHALL 通过 Performance API 或 CDP 捕获请求信息
8. WHEN 网络请求完成时，THE Recording_System SHALL 记录完整的时序信息（DNS、TCP、SSL、请求、响应）
9. WHEN 网络请求失败时，THE Recording_System SHALL 记录失败类型（timeout、abort、network error、CORS error）
10. WHERE Chrome DevTools Protocol 可用，THE Recording_System SHALL 使用 CDP Network domain 捕获所有网络活动
11. WHEN 网络请求包含重定向时，THE Recording_System SHALL 记录完整的重定向链
12. WHEN 网络请求使用缓存时，THE Recording_System SHALL 记录缓存命中信息和缓存来源
13. WHEN Service Worker 拦截请求时，THE Recording_System SHALL 记录拦截信息和处理方式

### Requirement 6: 控制台日志全量捕获

**User Story:** 作为开发者，我想要全量捕获所有控制台日志信息，包括堆栈跟踪和源映射，以便完整调试问题。

#### Acceptance Criteria

1. THE Recording_System SHALL 捕获所有类型的控制台日志（log、info、warn、error、debug、trace、table、dir、dirxml、group、groupCollapsed、groupEnd、assert、count、time、timeEnd）
2. WHEN 控制台日志产生时，THE Recording_System SHALL 捕获日志级别、完整消息内容和精确时间戳
3. WHEN 控制台日志产生时，THE Recording_System SHALL 捕获完整的堆栈跟踪信息（包括文件名、行号、列号）
4. WHERE 源映射可用，THE Recording_System SHALL 解析源映射并记录原始源代码位置
5. WHEN 控制台日志包含对象时，THE Recording_System SHALL 深度序列化对象结构（处理循环引用）
6. WHEN 控制台日志包含错误对象时，THE Recording_System SHALL 记录错误名称、消息、堆栈和所有自定义属性
7. WHEN 控制台日志包含 DOM 元素时，THE Recording_System SHALL 记录元素的标签名、ID、类名和路径
8. WHERE Chrome DevTools Protocol 可用，THE Recording_System SHALL 使用 CDP Runtime.consoleAPICalled 事件捕获所有控制台调用
9. WHEN 页面产生未捕获的异常时，THE Recording_System SHALL 通过 window.onerror 和 unhandledrejection 事件捕获
10. WHEN 控制台日志包含多个参数时，THE Recording_System SHALL 保留所有参数的类型和值
11. THE Recording_System SHALL 确保控制台日志捕获不会丢失任何日志消息（使用拦截和 CDP 双重机制）

### Requirement 7: 安全和隐私信息监控

**User Story:** 作为开发者，我想要监控安全相关的事件和错误，以便识别安全问题。

#### Acceptance Criteria

1. WHEN CSP 违规发生时，THE Recording_System SHALL 记录违规类型、被阻止的资源和策略指令
2. WHEN Mixed Content 警告产生时，THE Recording_System SHALL 记录混合内容的 URL 和类型
3. WHEN CORS 错误发生时，THE Recording_System SHALL 记录请求 URL、源和错误原因
4. WHEN 证书错误发生时，THE Recording_System SHALL 记录证书信息和错误类型
5. WHEN 权限请求发生时，THE Recording_System SHALL 记录权限类型和授权结果
6. WHEN 安全上下文变化时，THE Recording_System SHALL 记录上下文状态（secure、insecure）

### Requirement 8: 数据隐私保护

**User Story:** 作为开发者，我想要保护用户隐私，确保敏感信息不被记录或被适当脱敏。

#### Acceptance Criteria

1. WHEN 捕获网络请求时，THE Recording_System SHALL 检测并脱敏 Authorization 头
2. WHEN 捕获网络请求时，THE Recording_System SHALL 检测并脱敏 Cookie 头
3. WHEN 捕获表单数据时，THE Recording_System SHALL 检测并脱敏密码字段
4. WHEN 捕获表单数据时，THE Recording_System SHALL 检测并脱敏信用卡号字段
5. WHEN 捕获 LocalStorage 数据时，THE Recording_System SHALL 提供配置选项以排除敏感键
6. WHERE PII 检测启用，THE Recording_System SHALL 使用模式匹配检测并脱敏邮箱、电话号码等
7. WHEN 导出录制数据时，THE Recording_System SHALL 提供选项以完全排除敏感数据类别

### Requirement 9: 性能优化和资源管理

**User Story:** 作为开发者，我想要确保录制功能不会显著影响页面性能，并能有效管理内存使用。

#### Acceptance Criteria

1. WHEN 录制运行时，THE Recording_System SHALL 限制内存使用不超过 100MB
2. WHEN 数据缓冲区达到阈值时，THE Recording_System SHALL 自动压缩旧数据
3. WHEN 数据缓冲区达到最大限制时，THE Recording_System SHALL 丢弃最旧的数据
4. WHEN 捕获大型响应体时，THE Recording_System SHALL 截断超过 1MB 的内容
5. WHEN 捕获高频事件时（如 mousemove），THE Recording_System SHALL 使用节流限制捕获频率
6. WHEN 页面性能下降时，THE Recording_System SHALL 自动降低捕获详细程度
7. WHEN 录制停止时，THE Recording_System SHALL 释放所有监听器和缓冲区

### Requirement 10: 数据压缩和导出

**User Story:** 作为开发者，我想要高效地存储和导出录制数据，以便分享和分析。

#### Acceptance Criteria

1. WHEN 保存录制数据时，THE Recording_System SHALL 使用 LZ-String 压缩数据
2. WHEN 导出录制数据时，THE Recording_System SHALL 生成包含所有捕获信息的 JSON 文件
3. WHEN 录制数据超过 10MB 时，THE Recording_System SHALL 分片导出多个文件
4. WHEN 导出录制数据时，THE Recording_System SHALL 包含元数据（版本、时间戳、环境信息）
5. WHEN 导出录制数据时，THE Recording_System SHALL 提供选项以选择导出的数据类别
6. WHEN 导出录制数据时，THE Recording_System SHALL 验证数据完整性并生成校验和

### Requirement 11: 回放和可视化支持

**User Story:** 作为开发者，我想要能够回放录制的数据，并可视化各种性能指标和事件。

#### Acceptance Criteria

1. WHEN 加载录制文件时，THE Recording_System SHALL 验证文件格式和版本兼容性
2. WHEN 回放录制时，THE Recording_System SHALL 同步显示 DOM 变化和网络请求
3. WHEN 回放录制时，THE Recording_System SHALL 在时间轴上标记性能事件（LCP、FID、CLS）
4. WHEN 回放录制时，THE Recording_System SHALL 显示控制台日志和错误
5. WHEN 回放录制时，THE Recording_System SHALL 提供时间轴导航和速度控制
6. WHEN 回放录制时，THE Recording_System SHALL 提供过滤器以显示特定类型的事件

### Requirement 12: 全局状态快照

**User Story:** 作为开发者，我想要在录制保存时捕获全局 window 对象的快照，以便了解页面的完整状态。

#### Acceptance Criteria

1. WHEN 录制保存时，THE Recording_System SHALL 捕获全局 window 对象的可枚举属性
2. WHEN 捕获 window 快照时，THE Recording_System SHALL 序列化全局变量和函数名称
3. WHEN 捕获 window 快照时，THE Recording_System SHALL 记录所有全局对象的类型信息
4. WHEN 捕获 window 快照时，THE Recording_System SHALL 处理循环引用和不可序列化的对象
5. WHEN 捕获 window 快照时，THE Recording_System SHALL 记录全局事件监听器的数量和类型
6. WHEN 捕获 window 快照时，THE Recording_System SHALL 记录已加载的脚本和样式表列表
7. WHEN 捕获 window 快照时，THE Recording_System SHALL 提供配置选项以排除特定的全局变量（如大型库对象）
8. WHEN 捕获 window 快照时，THE Recording_System SHALL 限制快照大小不超过 10MB

### Requirement 13: 扩展监控模块（可选）

**User Story:** 作为开发者，我想要在需要时启用额外的监控模块，以便捕获更深入的系统和浏览器状态信息来复现复杂的偶现 bug。

#### Acceptance Criteria

1. WHERE 系统资源监控启用，THE Recording_System SHALL 定期记录 CPU 使用率、内存压力、电池状态和网络质量
2. WHERE 浏览器标签页监控启用，THE Recording_System SHALL 记录标签页数量、后台标签页状态和内存使用情况
3. WHERE 扩展状态监控启用，THE Recording_System SHALL 记录已安装扩展列表、版本、启用状态和权限
4. WHERE 异步任务追踪启用，THE Recording_System SHALL 追踪 setTimeout、setInterval、Promise、requestAnimationFrame 的创建和执行
5. WHERE 用户交互序列启用，THE Recording_System SHALL 记录鼠标轨迹、键盘序列、触摸事件和滚动行为的详细信息
6. WHERE DOM 变化追踪启用，THE Recording_System SHALL 监控 DOM 操作频率、样式重计算次数和 Shadow DOM 变化
7. WHERE 第三方服务监控启用，THE Recording_System SHALL 追踪 CDN 资源、第三方 API 和外部脚本的加载状态
8. WHERE 浏览器实验性功能监控启用，THE Recording_System SHALL 记录 chrome://flags 设置、Feature Policy 和 Origin Trial 状态
9. WHERE 网络条件监控启用，THE Recording_System SHALL 追踪网络类型切换、质量变化、代理设置和 VPN 状态
10. WHERE 媒体设备监控启用，THE Recording_System SHALL 记录摄像头/麦克风权限、媒体流状态和 WebRTC 连接
11. WHERE Service Worker 监控启用，THE Recording_System SHALL 追踪 Service Worker 生命周期、Cache Storage 操作和 Background Sync 任务
12. WHEN 用户配置扩展监控时，THE Recording_System SHALL 提供清晰的模块分类和性能影响说明
13. WHEN 扩展监控模块启用时，THE Recording_System SHALL 在导出数据中标记哪些模块被启用

### Requirement 14: 配置和可扩展性

**User Story:** 作为开发者，我想要能够配置录制行为，并扩展录制功能以满足特定需求。

#### Acceptance Criteria

1. WHEN 用户配置录制选项时，THE Recording_System SHALL 保存配置到 Chrome Storage
2. WHEN 录制开始时，THE Recording_System SHALL 根据配置启用或禁用特定捕获模块
3. WHERE 自定义捕获模块注册时，THE Recording_System SHALL 集成自定义模块到录制流程
4. WHEN 配置更新时，THE Recording_System SHALL 验证配置有效性并提供错误反馈
5. WHEN 导出配置时，THE Recording_System SHALL 生成可分享的配置文件
6. WHEN 导入配置时，THE Recording_System SHALL 验证并应用配置
7. WHEN 用户查看配置界面时，THE Recording_System SHALL 显示每个模块的性能影响评估
8. WHEN 用户启用高性能影响模块时，THE Recording_System SHALL 显示警告提示

