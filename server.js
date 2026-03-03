const express = require('express');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Proxy endpoint: get follower count by UID
app.get('/api/follower', async (req, res) => {
  const { uid } = req.query;

  if (!uid || !/^\d+$/.test(uid)) {
    return res.status(400).json({ error: '请输入有效的 UID（纯数字）' });
  }

  try {
    const [statRes, infoRes] = await Promise.all([
      fetch(`https://api.bilibili.com/x/relation/stat?vmid=${uid}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'Referer': 'https://www.bilibili.com'
        }
      }),
      fetch(`https://api.bilibili.com/x/space/acc/info?mid=${uid}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'Referer': 'https://www.bilibili.com'
        }
      })
    ]);

    const [statData, infoData] = await Promise.all([
      statRes.json(),
      infoRes.json()
    ]);

    if (statData.code !== 0) {
      return res.status(404).json({ error: '找不到该用户，请检查 UID 是否正确' });
    }

    res.json({
      uid: parseInt(uid),
      name: infoData.data?.name || '未知',
      face: infoData.data?.face || '',
      follower: statData.data.follower,
      following: statData.data.whisper
    });
  } catch (err) {
    res.status(500).json({ error: '请求 Bilibili API 失败，请稍后再试' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
