# Implementation Plan: Enhanced Chrome Recording

## Overview

本实施计划将增强录制功能分解为离散的编码任务。实现将使用 JavaScript（与现有 steamax-tool 代码库保持一致），采用模块化架构，每个捕获功能独立封装为模块。

实施策略：
1. 首先实现核心基础设施（协调器、模块接口、数据管理）
2. 然后实现核心捕获模块（默认启用）
3. 最后实现扩展捕获模块（可选启用）
4. 测试任务标记为可选（*）

## Tasks

- [x] 1. 设置项目基础设施和核心接口
  - 创建模块目录结构
  - 定义 CaptureModule 基类
  - 实现 RecordingCoordinator 核心框架
  - 更新 manifest.json 添加必要权限（debugger、tabs）
  - _Requirements: 14.1, 14.2_

- [ ] 2. 实现数据管理层
  - [x] 2.1 实现 RingBuffer 环形缓冲区
    - 实现 push、getAll、clear、getSize、getMemoryUsage 方法
    - 实现 FIFO 行为（达到最大限制时丢弃最旧数据）
    - _Requirements: 9.3_
  
  - [x] 2.2 实现 DataCompressor 数据压缩器
    - 集成 LZ-String 库
    - 实现压缩和解压方法
    - 实现自动压缩触发逻辑
    - _Requirements: 9.2, 10.1_
  
  - [ ] 2.3 实现 DataExporter 数据导出器
    - 实现 JSON 导出功能
    - 实现大文件分片逻辑（超过 10MB）
    - 实现校验和生成和验证
    - 实现元数据生成
    - _Requirements: 10.2, 10.3, 10.4, 10.6_
  
  - [ ] 2.4 实现 DataValidator 数据验证器
    - 实现文件格式验证
    - 实现版本兼容性检查
    - 实现校验和验证
    - _Requirements: 11.1_

- [ ] 3. 实现 RecordingCoordinator 录制协调器
  - [ ] 3.1 实现配置管理
    - 实现 loadConfig 从 Chrome Storage 加载配置
    - 实现 updateConfig 更新并保存配置
    - 实现配置验证逻辑
    - _Requirements: 14.1, 14.4_
  
  - [ ] 3.2 实现录制控制
    - 实现 startRecording 启动录制
    - 实现 stopRecording 停止录制
    - 实现 pauseRecording 暂停录制
    - 实现 resumeRecording 恢复录制
    - _Requirements: 1.1, 1.2, 1.3, 1.4_
  
  - [ ] 3.3 实现模块管理
    - 实现 registerModule 注册模块
    - 实现 enableModule 启用模块
    - 实现 disableModule 禁用模块
    - 实现模块生命周期管理
    - _Requirements: 14.2, 14.3_
  
  - [ ] 3.4 实现数据聚合
    - 实现 getRecordingData 聚合所有模块数据
    - 实现 exportRecording 导出录制数据
    - 集成 DataCompressor 和 DataExporter
    - _Requirements: 10.2, 10.5_

- [ ] 4. 实现核心捕获模块 - BrowserEnvironmentCapture
  - [ ] 4.1 实现浏览器信息捕获
    - 捕获 userAgent、browserVersion、platform
    - 捕获 viewport（width、height、devicePixelRatio）
    - 捕获 screen（width、height、colorDepth）
    - _Requirements: 1.1, 1.2_
  
  - [ ] 4.2 实现网络信息捕获
    - 使用 navigator.connection API 捕获网络类型
    - 捕获 effectiveType、downlink、rtt、saveData
    - 监听 online/offline 事件
    - _Requirements: 1.3, 1.7_
  
  - [ ] 4.3 实现语言和时区信息捕获
    - 使用 Intl API 捕获语言和时区
    - 捕获 language、languages、timezone、timezoneOffset
    - _Requirements: 1.4_
  
  - [ ] 4.4 实现权限状态捕获
    - 使用 navigator.permissions.query() 查询权限
    - 捕获 geolocation、notifications、camera、microphone 权限状态
    - _Requirements: 1.4_
  
  - [ ] 4.5 实现环境变化监听
    - 监听 resize 事件捕获视口变化
    - 监听 online/offline 事件捕获网络状态变化
    - _Requirements: 1.6, 1.7_



- [ ] 5. 实现核心捕获模块 - NavigationLifecycleMonitor
  - [ ] 5.1 实现导航时序捕获
    - 使用 PerformanceNavigationTiming API 捕获导航时序
    - 捕获所有标准时序字段（navigationStart、fetchStart、domainLookupStart/End 等）
    - 记录导航类型（navigate、reload、back_forward、prerender）
    - _Requirements: 2.1, 2.2_
  
  - [ ] 5.2 实现页面生命周期监听
    - 监听 visibilitychange 事件
    - 监听 focus 和 blur 事件
    - 使用 Page Lifecycle API 监听生命周期状态变化
    - _Requirements: 2.3, 2.4, 2.5_
  
  - [ ] 5.3 实现页面卸载捕获
    - 监听 beforeunload 和 unload 事件
    - 记录卸载原因和最终状态
    - _Requirements: 2.6_

- [ ] 6. 实现核心捕获模块 - ResourceTimingCapture
  - [ ] 6.1 实现资源时序监听
    - 使用 PerformanceObserver 监听 'resource' 类型条目
    - 捕获资源 URL、类型、大小信息
    - 捕获完整时序（startTime、duration、各阶段时间）
    - _Requirements: 3.1, 3.2_
  
  - [ ] 6.2 实现资源元数据捕获
    - 捕获缓存状态（from-cache、from-network、from-service-worker）
    - 捕获协议类型（http/1.1、h2、h3）
    - 捕获资源优先级（high、medium、low）
    - _Requirements: 3.3, 3.4, 3.6_
  
  - [ ] 6.3 实现 Server Timing 解析
    - 解析 Server-Timing 响应头
    - 记录服务器时序信息
    - _Requirements: 3.7_
  
  - [ ] 6.4 实现资源加载失败处理
    - 捕获资源加载失败事件
    - 记录失败原因和错误信息
    - _Requirements: 3.5_

- [ ] 7. 实现核心捕获模块 - PerformanceMetricsMonitor
  - [ ] 7.1 实现 Long Task 监控
    - 使用 PerformanceObserver 监听 'longtask' 类型
    - 捕获任务开始时间、持续时间和归因信息
    - _Requirements: 4.1_
  
  - [ ] 7.2 实现 Layout Shift 监控
    - 使用 PerformanceObserver 监听 'layout-shift' 类型
    - 捕获偏移值、影响的元素和时间戳
    - 记录 hadRecentInput 标志
    - _Requirements: 4.2_
  
  - [ ] 7.3 实现 Paint Timing 监控
    - 使用 PerformanceObserver 监听 'paint' 和 'largest-contentful-paint' 类型
    - 捕获 First Paint、First Contentful Paint、Largest Contentful Paint
    - _Requirements: 4.3_
  
  - [ ] 7.4 实现 Element Timing 监控
    - 使用 PerformanceObserver 监听 'element' 类型
    - 捕获标记元素的渲染时间
    - _Requirements: 4.4_
  
  - [ ] 7.5 实现 User Timing 监控
    - 使用 PerformanceObserver 监听 'measure' 和 'mark' 类型
    - 捕获用户自定义性能标记
    - _Requirements: 4.5_
  
  - [ ] 7.6 实现 Web Vitals 监控
    - 实现或集成 web-vitals 库
    - 持续监控 LCP、FID、CLS、TTFB、INP
    - _Requirements: 4.6_
  
  - [ ] 7.7 实现内存监控
    - 使用 performance.memory API（如果可用）
    - 定期记录内存使用情况
    - _Requirements: 4.7_

- [ ] 8. 实现核心捕获模块 - NetworkRequestCapture (Injected Context)
  - [ ] 8.1 实现 XMLHttpRequest 拦截
    - 在 injected.js 中拦截 XMLHttpRequest.prototype.open/send
    - 拦截 setRequestHeader 捕获请求头
    - 监听 load 和 error 事件捕获响应
    - 记录请求方法、URL、请求头、请求体、响应状态、响应头、响应体
    - 使用 Performance API 获取时序信息
    - _Requirements: 5.2, 5.3, 5.8_
  
  - [ ] 8.2 实现 Fetch 拦截
    - 在 injected.js 中拦截 window.fetch
    - 捕获请求和响应信息
    - 克隆响应以读取响应体
    - 使用 Performance API 获取时序信息
    - _Requirements: 5.2, 5.3, 5.8_
  
  - [ ] 8.3 实现 WebSocket 拦截
    - 在 injected.js 中拦截 WebSocket 构造函数
    - 拦截 send 方法
    - 监听 open、message、close、error 事件
    - 记录连接 URL、协议、消息内容、方向、时间戳、数据大小
    - _Requirements: 5.4, 5.5, 5.6_
  
  - [ ] 8.4 实现网络请求失败处理
    - 捕获各种失败类型（timeout、abort、network error、CORS error）
    - 记录失败原因和错误信息
    - _Requirements: 5.9_
  
  - [ ] 8.5 实现重定向链捕获
    - 通过 Performance API 或 CDP 捕获重定向信息
    - 记录完整的重定向链
    - _Requirements: 5.11_
  
  - [ ] 8.6 实现缓存信息捕获
    - 通过 Performance API 判断缓存状态
    - 记录缓存命中信息和缓存来源
    - _Requirements: 5.12_

- [ ] 9. 实现核心捕获模块 - NetworkRequestCapture (Background CDP)
  - [ ] 9.1 实现 CDP 连接管理
    - 在 background.js 中使用 chrome.debugger API
    - 实现 CDP 连接和断开逻辑
    - 处理 CDP 权限错误
    - _Requirements: 5.10_
  
  - [ ] 9.2 实现 CDP Network domain 监听
    - 启用 Network domain
    - 监听 Network.requestWillBeSent 事件
    - 监听 Network.responseReceived 事件
    - 监听 Network.loadingFinished 和 Network.loadingFailed 事件
    - _Requirements: 5.10, 5.7_
  
  - [ ] 9.3 实现 CDP 数据聚合
    - 聚合 CDP 捕获的网络请求数据
    - 与 Injected Context 捕获的数据合并去重
    - 确保不遗漏任何请求
    - _Requirements: 5.1, 5.10_

- [ ] 10. 实现核心捕获模块 - ConsoleLogCapture (Injected Context)
  - [ ] 10.1 实现控制台方法拦截
    - 在 injected.js 中拦截所有 console.* 方法
    - 支持所有日志类型（log、info、warn、error、debug、trace、table、dir、dirxml、group、groupCollapsed、groupEnd、assert、count、time、timeEnd）
    - 捕获日志级别、消息内容、时间戳
    - _Requirements: 6.1, 6.2_
  
  - [ ] 10.2 实现堆栈跟踪捕获
    - 捕获完整的堆栈跟踪信息
    - 记录文件名、行号、列号
    - _Requirements: 6.3_
  
  - [ ] 10.3 实现对象深度序列化
    - 实现深度序列化逻辑
    - 处理循环引用（使用 WeakSet 追踪）
    - 序列化 Error 对象（name、message、stack、自定义属性）
    - 序列化 DOM 元素（tagName、id、className、path）
    - _Requirements: 6.5, 6.6, 6.7_
  
  - [ ] 10.4 实现未捕获异常监听
    - 监听 window.onerror 事件
    - 监听 unhandledrejection 事件
    - 记录异常信息
    - _Requirements: 6.9_
  
  - [ ] 10.5 实现多参数保留
    - 保留所有参数的类型和值
    - 序列化每个参数
    - _Requirements: 6.10_

- [ ] 11. 实现核心捕获模块 - ConsoleLogCapture (Background CDP)
  - [ ] 11.1 实现 CDP Runtime domain 监听
    - 启用 Runtime domain
    - 监听 Runtime.consoleAPICalled 事件
    - 监听 Runtime.exceptionThrown 事件
    - _Requirements: 6.8_
  
  - [ ] 11.2 实现源映射解析
    - 检测源映射可用性
    - 解析源映射并记录原始源代码位置
    - _Requirements: 6.4_
  
  - [ ] 11.3 实现 CDP 数据聚合
    - 聚合 CDP 捕获的控制台日志
    - 与 Injected Context 捕获的日志合并去重
    - 确保不丢失任何日志
    - _Requirements: 6.11_

- [ ] 12. 实现核心捕获模块 - SecurityEventMonitor
  - [ ] 12.1 实现 CSP 违规监听
    - 监听 securitypolicyviolation 事件
    - 记录违规类型、被阻止的资源、策略指令
    - _Requirements: 7.1_
  
  - [ ] 12.2 实现混合内容监听
    - 通过 CDP Network domain 监听混合内容警告
    - 记录混合内容的 URL 和类型
    - _Requirements: 7.2_
  
  - [ ] 12.3 实现 CORS 错误监听
    - 通过网络请求失败分析 CORS 错误
    - 记录请求 URL、源和错误原因
    - _Requirements: 7.3_
  
  - [ ] 12.4 实现证书错误监听
    - 通过 CDP Security domain 监听证书错误
    - 记录证书信息和错误类型
    - _Requirements: 7.4_
  
  - [ ] 12.5 实现权限请求监听
    - 监听 navigator.permissions 的权限请求
    - 记录权限类型和授权结果
    - _Requirements: 7.5_

- [ ] 13. 实现核心捕获模块 - PrivacyProtectionFilter
  - [ ] 13.1 实现敏感请求头脱敏
    - 检测 Authorization 头并脱敏
    - 检测 Cookie 头并脱敏
    - _Requirements: 8.1, 8.2_
  
  - [ ] 13.2 实现表单敏感字段脱敏
    - 检测密码字段（type="password"）并脱敏
    - 检测信用卡号字段并脱敏
    - _Requirements: 8.3, 8.4_
  
  - [ ] 13.3 实现存储数据排除
    - 提供配置选项以排除敏感存储键
    - 在捕获 LocalStorage 数据时应用排除规则
    - _Requirements: 8.5_
  
  - [ ] 13.4 实现 PII 检测和脱敏
    - 使用正则表达式检测邮箱、电话号码等
    - 实现脱敏逻辑（替换为占位符）
    - 提供配置选项启用/禁用 PII 检测
    - _Requirements: 8.6_
  
  - [ ] 13.5 实现导出时敏感数据排除
    - 提供选项以完全排除敏感数据类别
    - 在导出时应用排除规则
    - _Requirements: 8.7_

- [ ] 14. 实现核心捕获模块 - WindowSnapshotCapture
  - [ ] 14.1 实现 window 对象遍历
    - 遍历 window 对象的可枚举属性
    - 使用 Object.getOwnPropertyDescriptor() 获取属性描述符
    - 记录全局变量和函数名称
    - _Requirements: 12.1, 12.2_
  
  - [ ] 14.2 实现类型信息记录
    - 记录所有全局对象的类型信息
    - 区分变量、函数、对象
    - _Requirements: 12.3_
  
  - [ ] 14.3 实现循环引用处理
    - 使用 WeakSet 追踪已访问对象
    - 处理不可序列化的对象
    - _Requirements: 12.4_
  
  - [ ] 14.4 实现事件监听器统计
    - 使用 getEventListeners() (CDP) 或自定义追踪
    - 记录全局事件监听器的数量和类型
    - _Requirements: 12.5_
  
  - [ ] 14.5 实现脚本和样式表列表
    - 查询 document.scripts 和 document.styleSheets
    - 记录已加载的脚本和样式表列表
    - _Requirements: 12.6_
  
  - [ ] 14.6 实现快照大小限制
    - 限制快照大小不超过 10MB
    - 提供配置选项以排除特定全局变量
    - _Requirements: 12.7, 12.8_

- [ ] 15. 实现性能优化和资源管理
  - [ ] 15.1 实现内存使用监控
    - 定期检查内存使用情况
    - 限制内存使用不超过配置的最大限制（默认 100MB）
    - _Requirements: 9.1_
  
  - [ ] 15.2 实现大型响应体截断
    - 检测响应体大小
    - 截断超过 1MB 的内容
    - _Requirements: 9.4_
  
  - [ ] 15.3 实现高频事件节流
    - 实现节流函数
    - 对高频事件（如 mousemove）应用节流
    - _Requirements: 9.5_
  
  - [ ] 15.4 实现自适应降级
    - 监控页面性能指标
    - 当性能下降时自动降低捕获详细程度
    - _Requirements: 9.6_
  
  - [ ] 15.5 实现资源清理
    - 在录制停止时释放所有监听器
    - 清空所有缓冲区
    - 断开 CDP 连接
    - _Requirements: 9.7_

- [ ] 16. 实现扩展捕获模块框架
  - [ ] 16.1 实现扩展模块注册机制
    - 扩展 RecordingCoordinator 支持扩展模块
    - 实现模块启用/禁用逻辑
    - _Requirements: 13.1-13.13, 14.3_
  
  - [ ] 16.2 实现性能影响评估
    - 为每个模块定义性能影响级别
    - 在配置界面显示性能影响
    - _Requirements: 14.7_
  
  - [ ] 16.3 实现高性能影响模块警告
    - 检测用户启用高性能影响模块
    - 显示警告提示
    - _Requirements: 14.8_

- [ ] 17. 实现扩展捕获模块 - AsyncTaskTracker (可选)
  - 拦截 setTimeout、setInterval、Promise、requestAnimationFrame
  - 追踪异步任务的创建和执行
  - 记录回调函数名称或源代码
  - _Requirements: 13.4_

- [ ] 18. 实现扩展捕获模块 - UserInteractionSequencer (可选)
  - 监听鼠标事件（mousemove、click、dblclick 等）
  - 监听键盘事件（keydown、keyup、keypress）
  - 监听触摸事件（touchstart、touchmove、touchend）
  - 监听滚动事件（scroll）
  - 记录交互序列和时间间隔
  - _Requirements: 13.5_

- [ ] 19. 实现扩展捕获模块 - DOMChangeTracker (可选)
  - 使用 MutationObserver 监控 DOM 变化
  - 统计 DOM 操作频率
  - 检测大规模 DOM 操作
  - 监控 Shadow DOM 变化
  - _Requirements: 13.6_

- [ ] 20. 实现扩展捕获模块 - SystemResourceMonitor (可选)
  - 定期记录 CPU 使用率（如果 API 可用）
  - 记录内存压力状态
  - 记录电池状态（充电/放电/电量）
  - 记录网络质量（RTT、丢包率）
  - _Requirements: 13.1_

- [ ] 21. 实现扩展捕获模块 - ServiceWorkerMonitor (可选)
  - 监听 Service Worker 注册、更新、激活事件
  - 追踪 Cache Storage 操作
  - 监控 Background Sync 任务
  - 监控 Push Notification 状态
  - _Requirements: 13.11, 5.13_

- [ ] 22. 实现配置界面
  - [ ] 22.1 创建配置面板 UI
    - 在 content.js 的悬浮面板中添加配置入口
    - 创建配置对话框
    - 显示所有核心模块和扩展模块
    - _Requirements: 14.1_
  
  - [ ] 22.2 实现配置选项
    - 为每个模块提供启用/禁用开关
    - 提供性能配置选项（maxBufferSize、compressionEnabled、throttleHighFrequency）
    - 提供隐私配置选项（sanitizeAuthHeaders、sanitizeCookies、excludeStorageKeys、detectPII）
    - 提供 CDP 配置选项（enabled、networkDomain、runtimeDomain）
    - _Requirements: 14.1, 14.2_
  
  - [ ] 22.3 实现配置导入导出
    - 实现配置导出为 JSON 文件
    - 实现配置从 JSON 文件导入
    - 验证导入的配置
    - _Requirements: 14.5, 14.6_

- [ ] 23. 实现回放功能增强
  - [ ] 23.1 实现事件过滤器
    - 实现按事件类型过滤逻辑
    - 在回放器中添加过滤器 UI
    - _Requirements: 11.6_
  
  - [ ] 23.2 集成性能事件标记
    - 在回放时间轴上标记 LCP、FID、CLS 等性能事件
    - 显示控制台日志和错误
    - _Requirements: 11.3, 11.4_

- [ ] 24. Checkpoint - 核心功能验证
  - 验证所有核心模块正常工作
  - 验证数据捕获完整性
  - 验证配置管理功能
  - 验证数据导出和导入
  - 如有问题，请向用户反馈

- [ ] 25. 集成和优化
  - [ ] 25.1 集成到现有录制系统
    - 将新的捕获模块集成到现有的 content.js
    - 确保与 rrweb 录制兼容
    - 更新 background.js 的数据管理逻辑
    - _Requirements: 所有核心需求_
  
  - [ ] 25.2 性能优化
    - 优化内存使用
    - 优化数据压缩性能
    - 优化高频事件处理
    - _Requirements: 9.1, 9.2, 9.5_
  
  - [ ] 25.3 错误处理完善
    - 实现 ErrorHandler 类
    - 为所有模块添加错误处理
    - 实现降级和恢复策略
    - _Requirements: 所有需求的错误处理_

- [ ] 26. 文档和示例
  - 更新 README.md 说明新功能
  - 创建配置指南
  - 创建使用示例
  - 更新 ARCHITECTURE.md

- [ ] 27. Final Checkpoint - 完整功能测试
  - 测试完整的录制流程
  - 测试所有核心模块
  - 测试配置管理
  - 测试数据导出和回放
  - 测试性能和资源管理
  - 如有问题，请向用户反馈

## Optional Testing Tasks

以下测试任务为可选，可以根据项目需求决定是否实施：

- [ ]* 28. 单元测试
  - [ ]* 28.1 为核心模块编写单元测试
  - [ ]* 28.2 为数据管理层编写单元测试
  - [ ]* 28.3 为 RecordingCoordinator 编写单元测试

- [ ]* 29. 属性测试
  - [ ]* 29.1 使用 fast-check 为关键属性编写属性测试
  - [ ]* 29.2 配置每个属性测试运行 100 次迭代
  - [ ]* 29.3 标记每个测试引用的设计属性

- [ ]* 30. 集成测试
  - [ ]* 30.1 测试完整录制流程
  - [ ]* 30.2 测试 CDP 集成
  - [ ]* 30.3 测试模块间协作

## Notes

- 任务标记 `*` 的为可选任务（主要是测试相关）
- 每个任务都引用了对应的需求编号
- Checkpoint 任务用于验证阶段性成果
- 实现顺序：基础设施 → 核心模块 → 扩展模块 → 集成优化
- 使用 JavaScript 实现，与现有代码库保持一致
- 优先使用标准 Web APIs，CDP 作为补充
- 注意性能影响，实现节流和降级机制
- 保护用户隐私，实现数据脱敏

