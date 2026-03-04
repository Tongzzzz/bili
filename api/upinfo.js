const https = require('https');

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function biliGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: { 'User-Agent': UA, 'Referer': 'https://www.bilibili.com/' }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { reject(new Error('非 JSON 响应')); }
      });
    }).on('error', reject);
  });
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const { mid } = req.query;
  if (!mid || !/^\d+$/.test(mid)) {
    return res.status(400).json({ code: -1, message: '无效的 UID' });
  }

  try {
    const [liveUser, relation, navnum] = await Promise.allSettled([
      biliGet(`https://api.live.bilibili.com/live_user/v1/Master/info?uid=${mid}`),
      biliGet(`https://api.bilibili.com/x/relation/stat?vmid=${mid}`),
      biliGet(`https://api.bilibili.com/x/space/navnum?mid=${mid}`),
    ]);

    const result = { code: 0, data: {} };

    if (liveUser.status === 'fulfilled' && liveUser.value.code === 0) {
      const info = liveUser.value.data.info || {};
      result.data.name = info.uname || '';
      result.data.face = info.face || '';
      result.data.gender = info.gender;
      result.data.official = info.official_verify || {};
      result.data.follower_num = liveUser.value.data.follower_num || 0;
    } else {
      return res.status(200).json({ code: -1, message: '用户信息获取失败，请检查 UID 是否正确' });
    }

    if (relation.status === 'fulfilled' && relation.value.code === 0) {
      result.data.follower = relation.value.data.follower || 0;
      result.data.following = relation.value.data.following || 0;
    }

    if (navnum.status === 'fulfilled' && navnum.value.code === 0) {
      const nav = navnum.value.data;
      result.data.video_count = nav.video || 0;
      result.data.article_count = nav.article || 0;
      result.data.audio_count = nav.audio || 0;
    }

    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ code: -1, message: '服务器错误: ' + err.message });
  }
};
