const { io } = require("socket.io-client");
const fs = require("fs");

const socket = io("http://localhost:3000");

const CHUNK_SIZE = 3200;
const PAUSE_MS = 100;
const AUDIO_FILE = "test_audio.raw";

socket.on("connect", () => {
    console.log("Connected to Socket.IO server");
    socket.emit("start-transcription", { language: "en-US" });

    const audioData = fs.readFileSync(AUDIO_FILE);
    let offset = 0;

    const interval = setInterval(() => {
        if (offset < audioData.length) {
            const chunk = audioData.slice(offset, offset + CHUNK_SIZE);
            socket.emit("audio-data", chunk);
            offset += CHUNK_SIZE;
        } else {
            clearInterval(interval);
            console.log("Finished sending audio chunks");
            setTimeout(() => {
                console.log("Emitting stop-transcription");
                socket.emit("stop-transcription");
                setTimeout(() => {
                    console.log("Closing connection");
                    socket.disconnect();
                    process.exit(0);
                }, 2000);
            }, 4000);
        }
    }, PAUSE_MS);
});

let transcriptionCount = 0;
let fullText = "";

socket.on("transcription", (data) => {
    transcriptionCount++;
    if (data && data.text) {
        fullText += data.text + " ";
    }
    console.log("Transcription received:", data);
});

socket.on("connect_error", (err) => {
    console.error("Connection error:", err.message);
    process.exit(1);
});

process.on("exit", () => {
    console.log("--- RESULTS ---");
    console.log("Transcription Events:", transcriptionCount);
    console.log("Full Text:", fullText.trim());
});
