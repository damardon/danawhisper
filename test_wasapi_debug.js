const fs = require('fs');
const path = require('path');

// Leer el archivo raw
const rawPath = path.join(__dirname, 'wasapi_debug.raw');
const rawData = fs.readFileSync(rawPath);

console.log(`📊 WASAPI Debug Audio Analysis:`);
console.log(`   File size: ${rawData.length} bytes`);
console.log(`   Duration: ${(rawData.length / 32000).toFixed(2)}s (at 16kHz mono PCM16)`);

// Analizar primeros 1000 samples (2000 bytes)
const samples = [];
for (let i = 0; i < Math.min(2000, rawData.length); i += 2) {
  const sample = rawData.readInt16LE(i);
  samples.push(sample);
}

// Calcular estadísticas
const max = Math.max(...samples.map(Math.abs));
const avg = samples.reduce((sum, s) => sum + Math.abs(s), 0) / samples.length;
const nonZero = samples.filter(s => s !== 0).length;

console.log(`\n📈 Audio Statistics (first 1000 samples):`);
console.log(`   Max amplitude: ${max} (${(max/32768*100).toFixed(1)}% of max)`);
console.log(`   Avg amplitude: ${avg.toFixed(0)} (${(avg/32768*100).toFixed(1)}% of max)`);
console.log(`   Non-zero samples: ${nonZero}/${samples.length} (${(nonZero/samples.length*100).toFixed(1)}%)`);

if (max < 100) {
  console.log(`\n❌ PROBLEMA: Audio prácticamente en silencio (max < 100)`);
  console.log(`   El audio capturado por WASAPI no tiene señal audible.`);
} else if (max < 1000) {
  console.log(`\n⚠️ ADVERTENCIA: Audio muy bajo (max < 1000)`);
  console.log(`   El audio existe pero es muy débil.`);
} else {
  console.log(`\n✅ Audio parece tener señal válida`);
}

// Crear WAV header para reproducir
function createWavHeader(dataSize) {
  const header = Buffer.alloc(44);
  
  // RIFF header
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  
  // fmt chunk
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20);  // PCM
  header.writeUInt16LE(1, 22);  // mono
  header.writeUInt32LE(16000, 24); // sample rate
  header.writeUInt32LE(32000, 28); // byte rate
  header.writeUInt16LE(2, 32);  // block align
  header.writeUInt16LE(16, 34); // bits per sample
  
  // data chunk
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  
  return header;
}

const wavPath = path.join(__dirname, 'wasapi_debug.wav');
const wavHeader = createWavHeader(rawData.length);
fs.writeFileSync(wavPath, Buffer.concat([wavHeader, rawData]));
console.log(`\n💾 WAV file created: ${wavPath}`);
console.log(`   Puedes reproducirlo para verificar si tiene audio.`);

// Made with Bob
