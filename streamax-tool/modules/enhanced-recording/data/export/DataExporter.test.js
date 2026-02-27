/**
 * DataExporter 单元测试
 * 
 * 测试数据导出器的核心功能：
 * - JSON 导出
 * - 大文件分片
 * - 校验和生成和验证
 * - 元数据生成
 */

// 在 Node.js 环境中运行测试
const isNode = typeof module !== 'undefined' && module.exports;

if (isNode) {
  // Node.js 环境
  const crypto = require('crypto');
  
  // 模拟浏览器 API
  global.Blob = class Blob {
    constructor(parts, options) {
      this.parts = parts;
      this.type = options?.type || '';
      this.size = parts.reduce((sum, part) => sum + part.length, 0);
    }
  };
  
  global.TextEncoder = require('util').TextEncoder;
  
  // 模拟 Web Crypto API
  global.crypto = {
    subtle: {
      digest: async (algorithm, data) => {
        const hash = crypto.createHash('sha256');
        hash.update(Buffer.from(data));
        return hash.digest();
      }
    }
  };
  
  global.navigator = {
    userAgent: 'Node.js Test Environment',
    platform: 'Node.js',
    language: 'en-US'
  };
  
  // 加载 DataExporter
  const DataExporter = require('./DataExporter.js');
  global.DataExporter = DataExporter;
  
  runTests();
} else {
  // 浏览器环境
  
}

function runTests() {
  
  let passedTests = 0;
  let failedTests = 0;
  
  // 测试辅助函数
  function assert(condition, message) {
    if (condition) {
      
      passedTests++;
    } else {
      console.error(`✗ ${message}`);
      failedTests++;
    }
  }
  
  function assertEquals(actual, expected, message) {
    if (JSON.stringify(actual) === JSON.stringify(expected)) {
      
      passedTests++;
    } else {
      console.error(`✗ ${message}`);
      console.error(`  Expected: ${JSON.stringify(expected)}`);
      console.error(`  Actual: ${JSON.stringify(actual)}`);
      failedTests++;
    }
  }
  
  // 测试数据
  const smallRecordingData = {
    metadata: {
      startTime: Date.now() - 60000,
      endTime: Date.now(),
      mode: 'full',
      enabledModules: ['browserEnvironment', 'network'],
      config: {}
    },
    browserEnvironment: {
      userAgent: 'Test Browser',
      platform: 'Test Platform'
    },
    network: {
      requests: [
        { url: 'https://example.com', method: 'GET', status: 200 }
      ]
    }
  };
  
  // 生成大数据（超过 10MB）
  function generateLargeData() {
    const largeArray = [];
    // 生成约 11MB 的数据
    for (let i = 0; i < 100000; i++) {
      largeArray.push({
        id: i,
        timestamp: Date.now(),
        data: 'x'.repeat(100),
        nested: {
          field1: 'value1',
          field2: 'value2',
          field3: 'value3'
        }
      });
    }
    
    return {
      metadata: {
        startTime: Date.now() - 60000,
        endTime: Date.now(),
        mode: 'full',
        enabledModules: ['network'],
        config: {}
      },
      network: {
        requests: largeArray
      }
    };
  }
  
  // Test 1: 构造函数
  
  try {
    const exporter = new DataExporter();
    assert(exporter.chunkSize === 10 * 1024 * 1024, 'Default chunk size is 10MB');
    assert(exporter.version === '1.0.0', 'Default version is 1.0.0');
    assert(exporter.checksumAlgorithm === 'sha256', 'Default checksum algorithm is sha256');
    
    const customExporter = new DataExporter({
      chunkSize: 5 * 1024 * 1024,
      version: '2.0.0',
      checksumAlgorithm: 'md5'
    });
    assert(customExporter.chunkSize === 5 * 1024 * 1024, 'Custom chunk size is set correctly');
    assert(customExporter.version === '2.0.0', 'Custom version is set correctly');
  } catch (error) {
    console.error(`✗ Constructor test failed: ${error.message}`);
    failedTests++;
  }
  
  // Test 2: 小文件导出（单文件）
  ---');
  (async () => {
    try {
      const exporter = new DataExporter();
      const result = await exporter.exportJSON(smallRecordingData);
      
      assert(result.chunked === false, 'Small file should not be chunked');
      assert(result.data instanceof Blob, 'Result data should be a Blob');
      assert(result.metadata !== undefined, 'Metadata should be present');
      assert(result.metadata.checksum !== undefined, 'Checksum should be generated');
      assert(result.metadata.version === '1.0.0', 'Version should be in metadata');
      assert(result.totalSize > 0, 'Total size should be greater than 0');

    } catch (error) {
      console.error(`✗ Small file export test failed: ${error.message}`);
      failedTests++;
    }
    
    // Test 3: 大文件导出（分片）
    ---');
    try {
      const exporter = new DataExporter({ chunkSize: 1 * 1024 * 1024 }); // 1MB chunks
      const largeData = generateLargeData();
      const result = await exporter.exportJSON(largeData);
      
      assert(result.chunked === true, 'Large file should be chunked');
      assert(Array.isArray(result.data), 'Result data should be an array of Blobs');
      assert(result.data.length > 1, 'Should have multiple chunks');
      assert(result.chunkCount === result.data.length, 'Chunk count should match data array length');
      assert(result.totalSize > 1 * 1024 * 1024, 'Total size should be greater than chunk size');

      .join(', ')} bytes`);
    } catch (error) {
      console.error(`✗ Large file export test failed: ${error.message}`);
      failedTests++;
    }
    
    // Test 4: 元数据生成
    
    try {
      const exporter = new DataExporter();
      const result = await exporter.exportJSON(smallRecordingData);
      const metadata = result.metadata;
      
      assert(metadata.version !== undefined, 'Version should be present');
      assert(metadata.exportTimestamp !== undefined, 'Export timestamp should be present');
      assert(metadata.exportDate !== undefined, 'Export date should be present');
      assert(metadata.duration !== undefined, 'Duration should be present');
      assert(metadata.mode !== undefined, 'Mode should be present');
      assert(metadata.enabledModules !== undefined, 'Enabled modules should be present');
      assert(metadata.browserEnvironment !== undefined, 'Browser environment should be present');
      assert(metadata.categories !== undefined, 'Categories should be present');
      assert(Array.isArray(metadata.categories), 'Categories should be an array');
      
      .join(', ')}`);
    } catch (error) {
      console.error(`✗ Metadata generation test failed: ${error.message}`);
      failedTests++;
    }
    
    // Test 5: 校验和生成和验证
    
    try {
      const exporter = new DataExporter();
      const testData = 'Hello, World!';
      
      const checksum1 = await exporter._generateChecksum(testData);
      const checksum2 = await exporter._generateChecksum(testData);
      
      assert(checksum1 === checksum2, 'Same data should produce same checksum');
      assert(checksum1.length > 0, 'Checksum should not be empty');
      
      const isValid = await exporter.verifyChecksum(testData, checksum1);
      assert(isValid === true, 'Checksum verification should succeed for correct checksum');
      
      const isInvalid = await exporter.verifyChecksum(testData, 'invalid_checksum');
      assert(isInvalid === false, 'Checksum verification should fail for incorrect checksum');

    } catch (error) {
      console.error(`✗ Checksum test failed: ${error.message}`);
      failedTests++;
    }
    
    // Test 6: 类别过滤
    
    try {
      const exporter = new DataExporter();
      const result = await exporter.exportJSON(smallRecordingData, {
        includeCategories: ['network']
      });
      
      // 在 Node.js 环境中，我们需要手动解析 Blob
      const blobContent = result.data.parts.join('');
      const content = JSON.parse(blobContent);
      
      assert(content.data.network !== undefined, 'Network category should be included');
      assert(content.data.browserEnvironment === undefined, 'Browser environment should be excluded');
      assert(content.data.metadata !== undefined, 'Metadata should always be included');
      
      .join(', ')}`);
    } catch (error) {
      console.error(`✗ Category filtering test failed: ${error.message}`);
      failedTests++;
    }
    
    // Test 7: 统计信息
    
    try {
      const exporter = new DataExporter();
      
      // 执行几次导出
      await exporter.exportJSON(smallRecordingData);
      await exporter.exportJSON(smallRecordingData);
      
      const stats = exporter.getStats();
      
      assert(stats.exportCount === 2, 'Export count should be 2');
      assert(stats.totalExportedSize > 0, 'Total exported size should be greater than 0');
      assert(stats.averageExportSize > 0, 'Average export size should be greater than 0');

      exporter.resetStats();
      const resetStats = exporter.getStats();
      assert(resetStats.exportCount === 0, 'Export count should be 0 after reset');
    } catch (error) {
      console.error(`✗ Statistics test failed: ${error.message}`);
      failedTests++;
    }
    
    // Test 8: 错误处理
    
    try {
      const exporter = new DataExporter();
      
      // 测试无效数据
      try {
        const circularData = {};
        circularData.self = circularData; // 创建循环引用
        await exporter.exportJSON(circularData);
        assert(false, 'Should throw error for circular reference');
      } catch (error) {
        assert(true, 'Should throw error for circular reference');
        
      }
    } catch (error) {
      console.error(`✗ Error handling test failed: ${error.message}`);
      failedTests++;
    }
    
    // 测试总结

    if (failedTests === 0) {
      
    } else {
      failed`);
      process.exit(1);
    }
  })();
}
