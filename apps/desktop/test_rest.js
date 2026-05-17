const axios = require('axios');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 8000;
const AUDIO_FILE = 'test_audio.wav';

const server = http.createServer((req, res) => {
    if (req.url === '/' + AUDIO_FILE) {
        const filePath = path.join(__dirname, AUDIO_FILE);
        const stat = fs.statSync(filePath);
        res.writeHead(200, {
            'Content-Type': 'audio/wav',
            'Content-Length': stat.size
        });
        const readStream = fs.createReadStream(filePath);
        readStream.pipe(res);
    } else {
        res.writeHead(404);
        res.end();
    }
});

server.listen(PORT, async () => {
    console.log(`Server serving at http://localhost:${PORT}`);

    const networkInterfaces = os.networkInterfaces();
    let localIp = 'localhost';
    for (const interfaceName in networkInterfaces) {
        for (const iface of networkInterfaces[interfaceName]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                localIp = iface.address;
                break;
            }
        }
    }

    const audioUrl = `http://${localIp}:${PORT}/${AUDIO_FILE}`;
    console.log(`Requesting transcription for: ${audioUrl}`);

    try {
        const response = await axios.post('http://localhost:3003/transcribe', {
            audioUrl: audioUrl
        }, { timeout: 30000 });

        console.log('Response Status:', response.status);
        console.log('Response JSON:', JSON.stringify(response.data, null, 2));
    } catch (error) {
        if (error.response) {
            console.log('Response Status:', error.response.status);
            console.log('Response Data:', error.response.data);
        } else {
            console.error('Error:', error.message);
        }
    } finally {
        server.close();
    }
});
