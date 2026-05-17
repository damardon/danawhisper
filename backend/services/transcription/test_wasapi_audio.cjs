const SpeechToTextV1 = require('ibm-watson/speech-to-text/v1');
const { IamAuthenticator } = require('ibm-watson/auth');
const fs = require('fs');
const path = require('path');

const speechToText = new SpeechToTextV1({
  authenticator: new IamAuthenticator({ apikey: process.env.WATSON_STT_API_KEY }),
  serviceUrl: process.env.WATSON_STT_URL
});

const audioFile = path.join(__dirname, '../../../wasapi_debug.raw');
console.log(`\n[TEST] Testing WASAPI audio: ${audioFile}`);
console.log(`[TEST] File size: ${fs.statSync(audioFile).size} bytes`);

const params = {
  audio: fs.createReadStream(audioFile),
  contentType: 'audio/l16;rate=16000;channels=1;endianness=little-endian',
  model: 'en-US_BroadbandModel'
};

speechToText.recognize(params)
  .then(response => {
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
  })
  .catch(err => {
    console.error('\n[TEST] ❌ Error:', err);
  });

// Made with Bob
