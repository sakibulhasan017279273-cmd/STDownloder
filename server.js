const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const https = require('https');
const http = require('http');
const app = express();
const PORT = process.env.PORT || 3000;
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.post('/api/download', (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ success: false, message: 'URL required.' });
    exec(`yt-dlp --dump-json --no-playlist "${url}"`, { timeout: 30000 }, (err, stdout) => {
        if (err || !stdout.trim()) return res.status(500).json({ success: false, message: 'Could not fetch media.' });
        try {
            const info = JSON.parse(stdout.trim());
            const formats = info.formats || [];
            const vidInfos = [];
            const combined = formats.filter(f => f.vcodec && f.vcodec !== 'none' && f.acodec && f.acodec !== 'none' && f.url && f.ext !== 'mhtml').sort((a,b) => (b.height||0)-(a.height||0));
            if (combined.length > 0) {
                vidInfos.push({ url: '/proxy?url=' + encodeURIComponent(combined[0].url), quality: (combined[0].height||'')+'p HD', ext: combined[0].ext||'mp4' });
                for (let i = 1; i < combined.length; i++) {
                    if ((combined[i].height||0) < (combined[0].height||0)) {
                        vidInfos.push({ url: '/proxy?url=' + encodeURIComponent(combined[i].url), quality: (combined[i].height||'')+'p SD', ext: combined[i].ext||'mp4' });
                        break;
                    }
                }
            }
            const audioFormats = formats.filter(f => f.vcodec === 'none' && f.acodec && f.acodec !== 'none' && f.url).sort((a,b) => (b.abr||0)-(a.abr||0));
            const audioUrl = audioFormats.length > 0 ? '/proxy?url=' + encodeURIComponent(audioFormats[0].url) : null;
            res.json({ success: true, data: { vids: vidInfos.map(v => v.url), vidInfos, audio: audioUrl, pics: [], thumb: info.thumbnail||null, title: info.title||'Video', dur: info.duration_string||null } });
        } catch(e) { res.status(500).json({ success: false, message: 'Error parsing video info.' }); }
    });
});
app.get('/proxy', (req, res) => {
    const targetUrl = req.query.url;
    if (!targetUrl) return res.status(400).send('No URL');
    try {
        const parsed = new URL(targetUrl);
        const proto = parsed.protocol === 'https:' ? https : http;
        const proxyReq = proto.get({ hostname: parsed.hostname, path: parsed.pathname + parsed.search, headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.instagram.com/', 'Accept': '*/*', 'Range': req.headers.range||'' } }, (proxyRes) => {
            res.writeHead(proxyRes.statusCode, { 'Content-Type': proxyRes.headers['content-type']||'video/mp4', 'Content-Length': proxyRes.headers['content-length']||'', 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*' });
            proxyRes.pipe(res);
        });
        proxyReq.on('error', () => res.status(500).send('Proxy error'));
    } catch(e) { res.status(400).send('Invalid URL'); }
});
app.listen(PORT, () => console.log('Server running on http://localhost:' + PORT));
