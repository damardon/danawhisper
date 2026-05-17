// Test WASAPI audio with Watson STT
import SpeechToTextV1 from 'ibm-watson/speech-to-text/v1.js';
import { IamAuthenticator } from 'ibm-watson/auth/index.js';
import { readFileSync, statSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env.local from root
dotenv.config({ path: resolve(__dirname, '../../../.env.local') });

const apiKey = process.env.IBM_WATSON_STT_API_KEY;
const serviceUrl = process.env.IBM_WATSON_STT_URL;

console.log('[TEST] Watson STT - WASAPI Audio Test');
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

// Test WASAPI audio file
const audioFile = resolve(__dirname, '../../../wasapi_debug.raw');
console.log(`\n[TEST] Testing WASAPI audio: ${audioFile}`);
console.log(`[TEST] File size: ${statSync(audioFile).size} bytes`);

try {
  const audioData = readFileSync(audioFile);
  
  const params = {
    audio: audioData,
    contentType: 'audio/l16;rate=16000;channels=1;endianness=little-endian',
    model: 'en-US_BroadbandModel',
  };
  
  console.log('[TEST] Sending to Watson...');
  const response = await speechToText.recognize(params);
  
  console.log('\n[TEST] ✅ Watson STT Response:');
  console.log(JSON.stringify(response.result, null, 2));
  
  if (response.result.results && response.result.results.length > 0) {
    console.log('\n[TEST] ✅ TRANSCRIPTION SUCCESS!');
    response.result.results.forEach((result, i) => {
      console.log(`  [${i+1}] ${result.alternatives[0].transcript}`);
    });
  } else {
    console.log('\n[TEST] ❌ No transcription results (audio may be silent or invalid)');
  }
} catch (error) {
  console.error('\n[TEST] ❌ Error:', error.message);
  console.error('[TEST] Error details:', error);
  process.exit(1);
}

// Made with Bob
