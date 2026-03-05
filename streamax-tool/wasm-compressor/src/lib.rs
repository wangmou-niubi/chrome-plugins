//! streamax-tool WASM 压缩模块
//!
//! 使用 Rust + WebAssembly 实现高性能数据压缩，替代 LZ-String。
//! 采用 gzip 压缩 + base64 编码，与原有 DataCompressor 接口兼容。

use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use std::io::{Read, Write};
use wasm_bindgen::prelude::*;

/// 压缩 JSON 字符串
///
/// # 参数
/// * `input` - 待压缩的字符串（通常为 JSON.stringify 的结果）
///
/// # 返回
/// * 压缩并 base64 编码后的字符串
#[wasm_bindgen]
pub fn compress(input: &str) -> Result<String, JsError> {
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder
        .write_all(input.as_bytes())
        .map_err(|e| JsError::new(&e.to_string()))?;
    let compressed = encoder
        .finish()
        .map_err(|e| JsError::new(&e.to_string()))?;
    Ok(BASE64.encode(compressed))
}

/// 解压数据
///
/// # 参数
/// * `input` - compress() 输出的 base64 字符串
///
/// # 返回
/// * 解压后的原始字符串
#[wasm_bindgen]
pub fn decompress(input: &str) -> Result<String, JsError> {
    let decoded = BASE64
        .decode(input)
        .map_err(|e| JsError::new(&format!("Base64 decode error: {}", e)))?;
    let mut decoder = GzDecoder::new(decoded.as_slice());
    let mut output = String::new();
    decoder
        .read_to_string(&mut output)
        .map_err(|e| JsError::new(&format!("Decompress error: {}", e)))?;
    Ok(output)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_compress_decompress_roundtrip() {
        let original = r#"{"events":[{"type":1,"data":{}}],"metadata":{}}"#;
        let compressed = compress(original).unwrap();
        assert!(!compressed.is_empty());
        let decompressed = decompress(&compressed).unwrap();
        assert_eq!(original, decompressed);
    }
}
