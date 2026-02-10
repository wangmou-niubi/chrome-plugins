/**
 * 清除 modules 目录下所有 JavaScript 文件中的 console.log 语句
 * 使用方法：node remove-console-logs.js
 */

const fs = require('fs');
const path = require('path');

// 配置
const TARGET_DIR = path.join(__dirname, 'modules');
const DRY_RUN = false; // 设置为 true 时只显示会修改的内容，不实际修改文件

// 统计信息
let stats = {
    filesScanned: 0,
    filesModified: 0,
    logsRemoved: 0
};

/**
 * 递归获取目录下所有 JavaScript 文件
 */
function getAllJsFiles(dir, fileList = []) {
    const files = fs.readdirSync(dir);
    
    files.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        
        if (stat.isDirectory()) {
            getAllJsFiles(filePath, fileList);
        } else if (file.endsWith('.js')) {
            fileList.push(filePath);
        }
    });
    
    return fileList;
}

/**
 * 移除文件中的 console.log 语句
 * 支持以下格式：
 * - console.log(...)
 * - console.log(...) // 注释
 * - 多行 console.log
 */
function removeConsoleLogs(content) {
    let modified = content;
    let removedCount = 0;
    
    // 正则表达式匹配 console.log 语句
    // 匹配从 console.log 开始到分号或行尾
    const patterns = [
        // 单行 console.log，可能有注释
        /console\.log\s*\([^)]*\)\s*;?\s*(\/\/.*)?$/gm,
        // 多行 console.log（简单情况）
        /console\.log\s*\([^)]*\)\s*;?/g
    ];
    
    patterns.forEach(pattern => {
        const matches = modified.match(pattern);
        if (matches) {
            removedCount += matches.length;
            modified = modified.replace(pattern, '');
        }
    });
    
    // 清理空行（连续超过 2 个空行的情况）
    modified = modified.replace(/\n\s*\n\s*\n/g, '\n\n');
    
    return {
        content: modified,
        removed: removedCount
    };
}

/**
 * 处理单个文件
 */
function processFile(filePath) {
    stats.filesScanned++;
    
    try {
        const content = fs.readFileSync(filePath, 'utf8');
        const result = removeConsoleLogs(content);
        
        if (result.removed > 0) {
            stats.filesModified++;
            stats.logsRemoved += result.removed;
            
            const relativePath = path.relative(__dirname, filePath);
            console.log(`✓ ${relativePath}: 移除 ${result.removed} 个 console.log`);
            
            if (!DRY_RUN) {
                fs.writeFileSync(filePath, result.content, 'utf8');
            }
        }
    } catch (error) {
        console.error(`✗ 处理文件失败: ${filePath}`);
        console.error(`  错误: ${error.message}`);
    }
}

/**
 * 主函数
 */
function main() {
    console.log('========================================');
    console.log('清除 console.log 脚本');
    console.log('========================================');
    console.log(`目标目录: ${TARGET_DIR}`);
    console.log(`模式: ${DRY_RUN ? '预览模式（不修改文件）' : '执行模式'}`);
    console.log('========================================\n');
    
    // 检查目录是否存在
    if (!fs.existsSync(TARGET_DIR)) {
        console.error(`错误: 目录不存在: ${TARGET_DIR}`);
        process.exit(1);
    }
    
    // 获取所有 JavaScript 文件
    const jsFiles = getAllJsFiles(TARGET_DIR);
    console.log(`找到 ${jsFiles.length} 个 JavaScript 文件\n`);
    
    // 处理每个文件
    jsFiles.forEach(processFile);
    
    // 显示统计信息
    console.log('\n========================================');
    console.log('统计信息');
    console.log('========================================');
    console.log(`扫描文件数: ${stats.filesScanned}`);
    console.log(`修改文件数: ${stats.filesModified}`);
    console.log(`移除 console.log 数: ${stats.logsRemoved}`);
    console.log('========================================');
    
    if (DRY_RUN) {
        console.log('\n⚠️  这是预览模式，文件未被修改');
        console.log('   要实际执行，请将脚本中的 DRY_RUN 设置为 false');
    } else {
        console.log('\n✓ 完成！');
    }
}

// 执行
main();
