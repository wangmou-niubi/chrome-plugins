/**
 * DataExporter 使用示例
 * 
 * 演示如何使用 DataExporter 导出录制数据
 */

// 示例 1: 基本使用 - 导出小文件
async function example1_basicExport() {
  
  const exporter = new DataExporter();
  
  // 模拟录制数据
  const recordingData = {
    metadata: {
      startTime: Date.now() - 60000, // 1分钟前开始
      endTime: Date.now(),
      mode: 'full',
      enabledModules: ['browserEnvironment', 'network', 'console'],
      config: {
        coreModules: {
          browserEnvironment: true,
          network: true,
          console: true
        }
      }
    },
    browserEnvironment: {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio
      }
    },
    network: {
      requests: [
        {
          id: '1',
          method: 'GET',
          url: 'https://api.example.com/data',
          status: 200,
          timestamp: Date.now() - 30000
        },
        {
          id: '2',
          method: 'POST',
          url: 'https://api.example.com/submit',
          status: 201,
          timestamp: Date.now() - 15000
        }
      ]
    },
    console: {
      logs: [
        {
          level: 'log',
          message: 'Application started',
          timestamp: Date.now() - 50000
        },
        {
          level: 'error',
          message: 'Network timeout',
          timestamp: Date.now() - 20000
        }
      ]
    }
  };
  
  try {
    // 导出数据
    const result = await exporter.exportJSON(recordingData);

    .toFixed(2)} KB)`);

    }`);
    
    // 下载文件
    exporter.downloadExport(result.data, 'my-recording', result.chunked);

  } catch (error) {
    console.error('✗ Export failed:', error);
  }
}

// 示例 2: 大文件分片导出
async function example2_chunkedExport() {
  ===\n');
  
  // 使用较小的分片大小以便演示
  const exporter = new DataExporter({
    chunkSize: 1 * 1024 * 1024 // 1MB chunks
  });
  
  // 生成大量数据
  const largeRequests = [];
  for (let i = 0; i < 10000; i++) {
    largeRequests.push({
      id: `req-${i}`,
      method: 'GET',
      url: `https://api.example.com/item/${i}`,
      status: 200,
      timestamp: Date.now() - (10000 - i) * 100,
      responseBody: 'x'.repeat(100) // 模拟响应数据
    });
  }
  
  const largeRecordingData = {
    metadata: {
      startTime: Date.now() - 1000000,
      endTime: Date.now(),
      mode: 'full',
      enabledModules: ['network']
    },
    network: {
      requests: largeRequests
    }
  };
  
  try {
    const result = await exporter.exportJSON(largeRecordingData);

    .toFixed(2)} MB)`);
    
    if (result.chunked) {
      
      result.data.forEach((blob, index) => {
        const name = index === 0 ? 'Index file' : `Chunk ${index}`;
        .toFixed(2)} KB)`);
      });
    }
    
    // 下载所有分片
    exporter.downloadExport(result.data, 'large-recording', result.chunked);

  } catch (error) {
    console.error('✗ Chunked export failed:', error);
  }
}

// 示例 3: 选择性导出（只导出特定类别）
async function example3_selectiveExport() {
  
  const exporter = new DataExporter();
  
  const recordingData = {
    metadata: {
      startTime: Date.now() - 60000,
      endTime: Date.now(),
      mode: 'full',
      enabledModules: ['browserEnvironment', 'network', 'console', 'performance']
    },
    browserEnvironment: { /* ... */ },
    network: { requests: [/* ... */] },
    console: { logs: [/* ... */] },
    performance: { metrics: [/* ... */] }
  };
  
  try {
    // 只导出网络和控制台数据
    const result = await exporter.exportJSON(recordingData, {
      includeCategories: ['network', 'console']
    });

    }`);

  } catch (error) {
    console.error('✗ Selective export failed:', error);
  }
}

// 示例 4: 校验和验证
async function example4_checksumVerification() {
  
  const exporter = new DataExporter();
  
  const recordingData = {
    metadata: { startTime: Date.now(), endTime: Date.now() },
    data: { test: 'value' }
  };
  
  try {
    // 导出数据
    const result = await exporter.exportJSON(recordingData);
    const checksum = result.metadata.checksum;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target.result;
      
      // 验证校验和
      const isValid = await exporter.verifyChecksum(content, checksum);

      const modifiedContent = content.replace('test', 'modified');
      const isModifiedValid = await exporter.verifyChecksum(modifiedContent, checksum);
      
      '}`);
    };
    
    reader.readAsText(result.data);
  } catch (error) {
    console.error('✗ Checksum verification failed:', error);
  }
}

// 示例 5: 统计信息
async function example5_statistics() {
  
  const exporter = new DataExporter();
  
  // 执行多次导出
  const data1 = { metadata: {}, small: 'data' };
  const data2 = { metadata: {}, medium: 'x'.repeat(1000) };
  const data3 = { metadata: {}, large: 'x'.repeat(10000) };
  
  try {
    await exporter.exportJSON(data1);
    await exporter.exportJSON(data2);
    await exporter.exportJSON(data3);
    
    const stats = exporter.getStats();

    .toFixed(2)} KB)`);
    .toFixed(2)} KB)`);

  } catch (error) {
    console.error('✗ Statistics retrieval failed:', error);
  }
}

// 示例 6: 自定义配置
async function example6_customConfiguration() {
  
  const exporter = new DataExporter({
    chunkSize: 5 * 1024 * 1024,  // 5MB chunks
    version: '2.0.0',             // 自定义版本
    checksumAlgorithm: 'sha256'   // 校验和算法
  });
  
  const recordingData = {
    metadata: {
      startTime: Date.now(),
      endTime: Date.now(),
      customField: 'custom value'
    },
    data: { test: 'value' }
  };
  
  try {
    const result = await exporter.exportJSON(recordingData);

  } catch (error) {
    console.error('✗ Custom configuration export failed:', error);
  }
}

// 运行所有示例
async function runAllExamples() {

  await example1_basicExport();
  await example2_chunkedExport();
  await example3_selectiveExport();
  await example4_checksumVerification();
  await example5_statistics();
  await example6_customConfiguration();

}

// 在浏览器控制台中运行示例
if (typeof window !== 'undefined') {
  
  to execute all examples');
  , example2_chunkedExport(), etc.');
}
