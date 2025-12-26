const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const app = express();
const PORT = 3000;
const VOTES_FILE = path.join(__dirname, 'votes.json');
const IP_FILE = path.join(__dirname, 'voted_ips.json');

// 初始化数据文件
function initializeDataFiles() {
  // 初始化投票数据
  if (!fs.existsSync(VOTES_FILE)) {
    fs.writeFileSync(VOTES_FILE, JSON.stringify({ options: {}, labels: {}, totalVotes: 0 }, null, 2));
  }

  // 初始化IP记录
  if (!fs.existsSync(IP_FILE)) {
    fs.writeFileSync(IP_FILE, JSON.stringify([]));
  }
}

// 读取投票数据
function readVotes() {
  return JSON.parse(fs.readFileSync(VOTES_FILE, 'utf8'));
}

// 保存投票数据
function saveVotes(votes) {
  fs.writeFileSync(VOTES_FILE, JSON.stringify(votes, null, 2));
}

// 读取已投票IP
function readVotedIPs() {
  return JSON.parse(fs.readFileSync(IP_FILE, 'utf8'));
}

// 保存已投票IP
function saveVotedIP(ip) {
  const ips = readVotedIPs();
  if (!ips.includes(ip)) {
    ips.push(ip);
    fs.writeFileSync(IP_FILE, JSON.stringify(ips, null, 2));
  }
}

// 检查IP是否已投票
function hasVoted(ip) {
  return readVotedIPs().includes(ip);
}

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// 设置投票选项
app.post('/api/setup', (req, res) => {
  const { options } = req.body;
  if (!options || typeof options !== 'object') {
    return res.status(400).json({ success: false, message: '无效的投票选项' });
  }

  // 保存选项文本和初始票数
  const initialVotes = { options: {}, labels: {}, totalVotes: 0 };
  Object.entries(options).forEach(([key, label]) => {
    initialVotes.options[key] = 0;
    initialVotes.labels[key] = label;
  });

  saveVotes(initialVotes);
  // 重置已投票IP
  fs.writeFileSync(IP_FILE, JSON.stringify([]));

  res.json({ success: true, message: '投票已设置' });
});

// 投票
app.post('/api/vote', (req, res) => {
  const { option } = req.body;
  const clientIP = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  if (hasVoted(clientIP)) {
    return res.status(403).json({ success: false, message: '你已经投过票了' });
  }

  const votes = readVotes();
  if (!votes.options.hasOwnProperty(option)) {
    return res.status(400).json({ success: false, message: '无效的投票选项' });
  }

  votes.options[option]++;
  votes.totalVotes++;
  saveVotes(votes);
  saveVotedIP(clientIP);

  res.json({ success: true, message: '投票成功' });
});

// 获取投票结果
app.get('/api/results', (req, res) => {
  res.json(readVotes());
});

// 检查是否已投票
app.get('/api/check', (req, res) => {
  const clientIP = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  res.json({ hasVoted: hasVoted(clientIP) });
})

// 清空投票结果
app.post('/api/reset-votes', (req, res) => {
  const votes = readVotes();
  // 保留选项和标签，只重置票数
  const resetVotes = {
    options: {},
    labels: votes.labels || {},
    totalVotes: 0
  };

  // 将所有选项的票数重置为0
  Object.keys(votes.options).forEach(key => {
    resetVotes.options[key] = 0;
  });

  saveVotes(resetVotes);
  // 重置已投票IP
  fs.writeFileSync(IP_FILE, JSON.stringify([]));

  res.json({ success: true, message: '投票结果已清空' });
});

// 首页路由
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// 初始化数据文件
initializeDataFiles();

// 启动服务器
app.listen(PORT, () => {
  console.log(`投票服务器运行在 http://localhost:${PORT}`);
  console.log(`局域网访问地址: http://${getLocalIP()}:${PORT}`);
});

// 获取本地IP地址
function getLocalIP() {
  const interfaces = require('os').networkInterfaces();
  for (const devName in interfaces) {
    const iface = interfaces[devName];
    for (let i = 0; i < iface.length; i++) {
      const alias = iface[i];
      if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) {
        return alias.address;
      }
    }
  }
  return '127.0.0.1';
}