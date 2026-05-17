// Test Watson STT credentials with test_audio.wav
import SpeechToTextV1 from 'ibm-watson/speech-to-text/v1.js';
import { IamAuthenticator } from 'ibm-watson/auth/index.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env.local from root
dotenv.config({ path: resolve(__dirname, '../../../.env.local') });

const apiKey = process.env.IBM_WATSON_STT_API_KEY;
const serviceUrl = process.env.IBM_WATSON_STT_URL;

console.log('[TEST] Watson STT Credentials Test');
console.log('[TEST] API Key:', apiKey ? `${apiKey.substring(0, 10)}...` : 'NOT SET');
console.log('[TEST] Service URL:', serviceUrl || 'NOT SET');

if (!apiKey || !serviceUrl) {
  console.error('[TEST] ❌ Watson credentials not configured in .env.local');
  process.exit(1);
}

const speechToText = new SpeechToTextV1({
  authenticator: new IamAuthenticator({ apikey: apiKey }),
  serviceUrl,
});

// Test 1: Batch recognition with test_audio.wav
console.log('\n[TEST] Test 1: Batch recognition with test_audio.wav');
try {
  const audioFile = readFileSync(resolve(__dirname, '../../../apps/desktop/test_audio.wav'));
  console.log('[TEST] Audio file size:', audioFile.length, 'bytes');
  
  const params = {
    audio: audioFile,
    contentType: 'audio/wav',
    model: 'en-US_BroadbandModel',
  };
  
  console.log('[TEST] Sending to Watson...');
  const response = await speechToText.recognize(params);
  
  console.log('[TEST] ✅ Watson responded!');
  console.log('[TEST] Results:', JSON.stringify(response.result, null, 2));
  
  if (response.result.results && response.result.results.length > 0) {
    const transcript = response.result.results[0].alternatives[0].transcript;
    console.log('[TEST] Transcript:', transcript);
  }
} catch (error) {
  console.error('[TEST] ❌ Batch recognition failed:', error.message);
  console.error('[TEST] Error details:', error);
  process.exit(1);
}

// Test 2: WebSocket streaming with raw PCM16
console.log('\n[TEST] Test 2: WebSocket streaming with raw PCM16');
try {
  const recognizeStream = speechToText.recognizeUsingWebSocket({
    contentType: 'audio/l16;rate=16000;channels=1;endianness=little-endian',
    model: 'en-US_BroadbandModel',
    interimResults: true,
    inactivityTimeout: 5,
  });
  
  let receivedData = false;
  
  recognizeStream.on('data', (data) => {
    receivedData = true;
    console.log('[TEST] ✅ Watson WebSocket data received:', JSON.stringify(data, null, 2));
  });
  
  recognizeStream.on('error', (error) => {
    console.error('[TEST] ❌ Watson WebSocket error:', error);
  });
  
  recognizeStream.on('close', () => {
    console.log('[TEST] Watson WebSocket closed');
    if (!receivedData) {
      console.error('[TEST] ❌ No data received from Watson WebSocket');
      process.exit(1);
    } else {
      console.log('[TEST] ✅ All tests passed!');
      process.exit(0);
    }
  });
  
  // Convert WAV to raw PCM16 and send
  const wavFile = readFileSync(resolve(__dirname, '../../../apps/desktop/test_audio.wav'));
  // Skip WAV header (44 bytes) to get raw PCM data
  const rawPcm = wavFile.slice(44);
  console.log('[TEST] Sending', rawPcm.length, 'bytes of raw PCM16 to Watson...');
  
  // Send in chunks to simulate streaming
  const chunkSize = 3200; // 100ms at 16kHz mono PCM16
  for (let i = 0; i < rawPcm.length; i += chunkSize) {
    const chunk = rawPcm.slice(i, Math.min(i + chunkSize, rawPcm.length));
    recognizeStream.write(chunk);
    await new Promise(resolve => setTimeout(resolve, 100)); // 100ms delay
  }
  
  recognizeStream.end();
  
  // Wait for close event
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  if (!receivedData) {
    console.error('[TEST] ❌ Watson did not respond to WebSocket stream');
    process.exit(1);
  }
} catch (error) {
  console.error('[TEST] ❌ WebSocket test failed:', error.message);
  console.error('[TEST] Error details:', error);
  process.exit(1);
}

// Made with Bob
