const https = require('https');

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

module.exports = (req, res) => {
  const { url } = req.query;

  if (!url || !url.includes('hdslb.com')) {
    return res.status(400).end('Invalid image URL');
  }

  const targetUrl = url.startsWith('http') ? url : 'https:' + url;

  https.get(targetUrl, {
    headers: { 'User-Agent': UA, 'Referer': 'https://www.bilibili.com/' }
  }, (proxyRes) => {
    res.setHeader('Content-Type', proxyRes.headers['content-type'] || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    proxyRes.pipe(res);
  }).on('error', () => {
    res.status(502).end('Image proxy failed');
  });
};
