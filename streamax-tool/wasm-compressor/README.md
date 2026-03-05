# streamax-wasm-compressor

使用 Rust + WebAssembly 实现的高性能数据压缩模块，用于 streamax-tool 录制数据压缩。

## 前置要求

1. 安装 [Rust](https://www.rust-lang.org/tools/install)
2. 安装 wasm-pack：`cargo install wasm-pack`

## 若遇到 `kernel32.lib` 或 `LNK1181` 错误

Windows 上 MSVC 工具链依赖 Visual Studio + Windows SDK。若安装异常，可改用 **GNU 工具链**（无需 VS）：

1. 安装 [MSYS2](https://www.msys2.org/)
2. 在 MSYS2 终端执行：
   ```bash
   pacman -Syu
   pacman -S mingw-w64-x86_64-toolchain
   ```
3. 将 `C:\msys64\mingw64\bin` 加入系统 PATH
4. 切换 Rust 到 GNU 工具链：
   ```bash
   rustup default stable-x86_64-pc-windows-gnu
   ```
5. 重新打开终端，执行 `npm run build:release`

## 构建

```bash
# 开发构建
npm run build

# 生产构建（优化体积与性能）
npm run build:release
```

构建产物输出到 `streamax-tool/libs/wasm-compressor/`：
- `streamax_wasm_compressor_bg.wasm` - WASM 二进制
- `streamax_wasm_compressor.js` - JS 胶水代码

## 使用

```javascript
import init, { compress, decompress } from '../libs/wasm-compressor/streamax_wasm_compressor.js';

await init();
const compressed = compress(JSON.stringify(data));
const restored = JSON.parse(decompress(compressed));
```

## 与 DataCompressor 的兼容性

- 输出格式：gzip + base64（与 LZ-String 的 `compressToBase64` 不同）
- 需使用 `DataCompressorWasm` 包装类，或通过 `compressionMethod: 'wasm-gzip'` 选择 WASM 实现
