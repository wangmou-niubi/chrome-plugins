# 使用示例

## 基本使用

### 1. 启用绝对时间显示

```javascript
// 从录制数据中获取开始时间戳
const startTimestamp = events[0].timestamp;

// 创建播放器
const player = new rrwebPlayer({
  target: document.getElementById('player'),
  props: {
    events: events,
    useAbsoluteTime: true,        // 启用绝对时间
    startTimestamp: startTimestamp // 可选，会自动检测
  }
});
```

### 2. 使用相对时间显示（默认）

```javascript
const player = new rrwebPlayer({
  target: document.getElementById('player'),
  props: {
    events: events,
    // useAbsoluteTime 默认为 false
  }
});
```

## 完整示例

### HTML

```html
<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="libs/rrweb-player.css" />
</head>
<body>
  <div id="player"></div>
  
  <script type="module">
    import rrwebPlayer from './libs/rrweb-player.min.js';
    
    // 加载录制数据
    fetch('recording.json')
      .then(res => res.json())
      .then(data => {
        const Player = rrwebPlayer.default || rrwebPlayer;
        
        new Player({
          target: document.getElementById('player'),
          props: {
            events: data.events,
            width: 1200,
            height: 800,
            autoPlay: false,
            showController: true,
            speedOption: [0.5, 1, 2, 4, 8],
            skipInactive: true,
            // 启用绝对时间显示
            useAbsoluteTime: true,
            startTimestamp: data.events[0].timestamp
          }
        });
      });
  </script>
</body>
</html>
```

