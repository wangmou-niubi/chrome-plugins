# WASM 压缩模块集成指南

## 构建步骤

1. 安装 [Rust](https://www.rust-lang.org/tools/install)
2. 安装 wasm-pack：`cargo install wasm-pack`
3. 在 `wasm-compressor/` 目录执行：`npm run build:release`

## 已完成的集成

- **manifest.json**：已添加 wasm-compressor 到 `web_accessible_resources`
- **background.js**：录制数据 > 500KB 时自动使用 WASM 压缩保存
- **player.js**：支持加载 `__streamaxCompressed` 格式的压缩文件并解压回放

## 工作流程

1. **保存**：当 JSON 字符串长度 > 500KB 时，background 使用 WASM 压缩，保存格式为 `{ __streamaxCompressed: true, data: "<base64>" }`
2. **加载**：player 检测到 `__streamaxCompressed` 时，动态加载 WASM 并解压后回放
