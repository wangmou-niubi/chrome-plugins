# rrweb-player 绝对时间显示 - 项目文档

## 📖 项目概述

本项目为 rrweb-player 添加了绝对时间显示功能，将进度条的时间从相对时间（00:00）改为绝对时间（2022/01/02 10:22:22），并集成到 streamax-tool 中。

## 🎯 核心特性

- ✅ 显示录制的实际时间（年/月/日 时:分:秒）
- ✅ 自动从 events 中检测开始时间
- ✅ 向后兼容，不影响原有功能
- ✅ 最小代码侵入
- ✅ 一键构建和部署

## 🚀 快速开始

### 一键部署

双击运行 `deploy-player.bat`，自动完成构建和部署。

### 测试

打开 `streamax-tool/test/player.html` 上传录制文件测试。

## 📚 文档导航

| 文档 | 说明 |
|------|------|
| [QUICK_START.md](QUICK_START.md) | 快速开始指南 |
| [IMPLEMENTATION_DETAILS.md](IMPLEMENTATION_DETAILS.md) | 技术实现细节 |
| [USAGE_EXAMPLE.md](USAGE_EXAMPLE.md) | 使用示例代码 |
| [CHECKLIST.md](CHECKLIST.md) | 实现检查清单 |
| [SUMMARY.md](SUMMARY.md) | 项目总结 |

## 📁 项目结构

```
.
├── rrweb-custom/                    # rrweb 源码
│   └── packages/rrweb-player/
│       ├── src/
│       │   ├── Controller.svelte    # ✨ 添加了绝对时间显示
│       │   ├── Player.svelte        # ✨ 传递 props
│       │   └── utils.ts             # ✨ 添加格式化函数
│       └── dist/                    # 构建产物
│
├── streamax-tool/                   # 目标项目
│   ├── libs/
│   │   ├── rrweb-player.min.js     # 从 rrweb-custom 复制
│   │   └── rrweb-player.css        # 从 rrweb-custom 复制
│   └── test/
│       ├── player.html              # 测试页面
│       └── player.js                # ✨ 已配置绝对时间
│
├── deploy-player.bat                # 🔧 一键部署脚本
└── *.md                             # 📖 文档文件
```

## 💻 使用方法

```javascript
const player = new rrwebPlayer({
  target: playerDiv,
  props: {
    events: events,
    useAbsoluteTime: true,      // 启用绝对时间
    startTimestamp: events[0].timestamp
  }
});
```

## 🔧 开发流程

1. 修改 `rrweb-custom/packages/rrweb-player/src/` 中的源码
2. 运行 `deploy-player.bat` 构建和部署
3. 刷新 `streamax-tool/test/player.html` 测试

## 📊 时间格式对比

| 模式 | 开始时间 | 结束时间 |
|------|----------|----------|
| 相对时间 | 00:00 | 03:25 |
| 绝对时间 | 2022/01/02 10:22:22 | 2022/01/02 10:25:47 |

## ✨ 技术亮点

- 自动时间戳检测
- 响应式时间格式切换
- 样式自适应
- TypeScript 类型安全
- 完善的错误处理

## 📝 许可证

MIT License

---

**需要帮助？** 查看 [QUICK_START.md](QUICK_START.md) 或 [CHECKLIST.md](CHECKLIST.md)
