const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.post('/api/download', async (req, res) => {
    const { url, plat } = req.body;
    if (!url) return res.status(400).json({ success: false, message: 'URL required.' });

    const command = `yt-dlp --dump-json --no-playlist "${url}" 2>&1`;

    exec(command, { timeout: 30000 }, (error, stdout, stderr) => {
        if (error || !stdout.trim()) {
            return res.status(500).json({ success: false, message: 'Could not fetch media. The link may be invalid or private.' });
        }
        try {
            const info = JSON.parse(stdout.trim());
            const formats = info.formats || [];
            const vids = [];

            const videoFormats = formats.filter(f => f.vcodec !== 'none' && f.acodec !== 'none' && f.url);
            const audioFormats = formats.filter(f => f.vcodec === 'none' && f.acodec !== 'none' && f.url);

            if (videoFormats.length > 0) {
                videoFormats.sort((a, b) => (b.height || 0) - (a.height || 0));
                const hd = videoFormats[0];
                vids.push({ url: hd.url, quality: `HD ${hd.height || ''}p`.trim(), ext: hd.ext || 'mp4' });
                if (videoFormats.length > 1) {
                    const sd = videoFormats[Math.floor(videoFormats.length / 2)];
                    if (sd.url !== hd.url) {
                        vids.push({ url: sd.url, quality: `SD ${sd.height || ''}p`.trim(), ext: sd.ext || 'mp4' });
                    }
                }
            }

            let audioUrl = null;
            if (audioFormats.length > 0) {
                audioFormats.sort((a, b) => (b.abr || 0) - (a.abr || 0));
                audioUrl = audioFormats[0].url;
            }

            if (vids.length === 0 && !audioUrl) {
                return res.status(500).json({ success: false, message: 'Could not fetch media. The link may be invalid or private.' });
            }

            return res.json({
                success: true,
                data: {
                    vids: vids.map(v => v.url),
                    vidInfos: vids,
                    audio: audioUrl,
                    pics: [],
                    thumb: info.thumbnail || null,
                    title: info.title || 'Video',
                    dur: info.duration_string || null
                }
            });
        } catch (e) {
            return res.status(500).json({ success: false, message: 'Could not parse video info.' });
        }
    });
});

app.listen(PORT, () => { console.log('Server is running on http://localhost:' + PORT); });
