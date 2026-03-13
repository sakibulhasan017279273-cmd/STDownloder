const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.post('/api/download', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ success: false, message: 'URL required.' });

    const command = `yt-dlp --get-url "${url}"`;
    exec(command, (error, stdout, stderr) => {
        if (error || !stdout.trim()) {
            return res.status(500).json({ success: false, message: 'Could not fetch media. The link may be invalid or private.' });
        }
        const links = stdout.trim().split('\n').filter(Boolean);
        return res.json({ success: true, data: { vids: links, pics: [], thumb: null, title: 'Video', dur: null } });
    });
});

app.listen(PORT, () => { console.log('Server is running on http://localhost:' + PORT); });
