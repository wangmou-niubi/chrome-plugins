(function () {
    const exportButton = document.getElementById('export-resources');
    const statusEl = document.getElementById('status');

    function setStatus(text) {
        if (statusEl) {
            statusEl.textContent = text || '';
        }
    }

    function getFilePathFromUrl(rawUrl) {
        try {
            const url = new URL(rawUrl);
            let path = url.pathname || '';
            if (path.startsWith('/')) path = path.slice(1);
            if (!path) path = 'index.html';
            return path;
        } catch (e) {
            // 非法 URL 时退回用完整字符串
            return rawUrl.replace(/^[a-z]+:\/\//i, '');
        }
    }

    // 简单的导出实现：将所有资源合并成一个 JSON 文件
    // 如果后续引入 JSZip，可替换为 zip 打包逻辑
    exportButton.addEventListener('click', () => {
        setStatus('正在扫描资源，请稍候...');

        chrome.devtools.inspectedWindow.getResources((resources) => {
            const exportItems = [];

            const targets = resources.filter((r) => {
                const url = r.url.split('#')[0].split('?')[0];
                return /\.(js|css|html?|json|txt)$/i.test(url);
            });

            if (!targets.length) {
                setStatus('未找到可导出的 JS/CSS/HTML/JSON 资源。');
                return;
            }

            let finished = 0;

            targets.forEach((resource) => {
                resource.getContent((content, encoding) => {
                    finished += 1;

                    if (content) {
                        exportItems.push({
                            url: resource.url,
                            path: getFilePathFromUrl(resource.url),
                            encoding: encoding || 'utf8',
                            content
                        });
                    }

                    setStatus(`正在导出资源 ${finished} / ${targets.length} ...`);

                    if (finished === targets.length) {
                        // 生成一个 JSON 文件下载
                        const blob = new Blob(
                            [JSON.stringify(exportItems, null, 2)],
                            { type: 'application/json;charset=utf-8' }
                        );

                        const a = document.createElement('a');
                        const url = URL.createObjectURL(blob);
                        a.href = url;
                        a.download = 'page-resources.json';
                        a.click();
                        URL.revokeObjectURL(url);

                        setStatus(`导出完成，共 ${exportItems.length} 个资源。`);
                    }
                });
            });
        });
    });
})();

