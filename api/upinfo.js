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

// 获取用户基本信息：依次尝试多个 API，任一成功则返回
async function fetchUserInfo(mid) {
  // 方案一：旧版 acc/info（无需 WBI，海外可用，频率限制宽松时首选）
  try {
    const r = await biliGet(`https://api.bilibili.com/x/space/acc/info?mid=${mid}`);
    if (r.code === 0) {
      return {
        name:     r.name,
        face:     r.face,
        sign:     r.sign || '',
        level:    r.level,
        official: r.official?.title || r.attestation?.common_info?.title || '',
      };
    }
  } catch (_) {}

  // 方案二：直播平台用户信息（国内可用，海外部分地区可用）
  try {
    const r = await biliGet(`https://api.live.bilibili.com/live_user/v1/Master/info?uid=${mid}`);
    if (r.code === 0 && r.data?.info) {
      const info = r.data.info;
      return {
        name:     info.uname,
        face:     info.face,
        sign:     '',
        level:    null,
        official: info.official_verify?.desc || '',
      };
    }
  } catch (_) {}

  return null; // 两个方案都失败
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const { mid } = req.query;
  if (!mid || !/^\d+$/.test(mid)) {
    return res.status(400).json({ code: -1, message: '无效的 UID' });
  }

  try {
    // 并行拉取统计数据，同时获取用户信息
    const [userInfo, relation, navnum] = await Promise.all([
      fetchUserInfo(mid),
      biliGet(`https://api.bilibili.com/x/relation/stat?vmid=${mid}`).catch(() => null),
      biliGet(`https://api.bilibili.com/x/space/navnum?mid=${mid}`).catch(() => null),
    ]);

    if (!userInfo) {
      return res.status(200).json({ code: -1, message: '用户信息获取失败，请检查 UID 是否正确' });
    }

    const result = { code: 0, data: { ...userInfo } };

    if (relation?.code === 0) {
      result.data.follower  = relation.data.follower  || 0;
      result.data.following = relation.data.following || 0;
    }

    if (navnum?.code === 0) {
      result.data.video_count   = navnum.data.video   || 0;
      result.data.article_count = navnum.data.article || 0;
      result.data.audio_count   = navnum.data.audio   || 0;
    }

    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ code: -1, message: '服务器错误: ' + err.message });
  }
};
