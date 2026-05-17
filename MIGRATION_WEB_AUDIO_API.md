# Migración a Web Audio API

## Resumen de Cambios

Este documento describe la migración de la captura de audio desde `sox` + `node-record-lpcm16` a **Web Audio API** nativa del navegador.

## Motivación

### Problemas con Sox
- ❌ Requiere instalación externa de sox en el sistema operativo
- ❌ Configuración compleja en Windows (waveaudio, wasapi, etc.)
- ❌ Errores frecuentes: "sox has exited with error code 1"
- ❌ Problemas de permisos y compatibilidad entre plataformas

### Ventajas de Web Audio API
- ✅ Nativa del navegador, no requiere dependencias externas
- ✅ Funciona perfectamente en Electron
- ✅ Manejo automático de permisos de micrófono
- ✅ Multiplataforma sin configuración adicional
- ✅ Mejor integración con el renderer process
- ✅ Más moderna y mantenible

## Archivos Modificados

### 1. Nuevo Hook: `apps/desktop/src/renderer/hooks/useAudioCapture.ts`
**Creado**: Hook personalizado para captura de audio usando Web Audio API

**Características**:
- Captura audio en formato PCM Int16 (16kHz, mono)
- Conversión automática de Float32 a Int16
- Manejo de errores y estado
- Control de inicio/parada de captura
- Callback para datos de audio en tiempo real

**API**:
```typescript
const {
  isCapturing,      // Estado de captura
  error,            // Error si existe
  deviceId,         // ID del dispositivo de audio
  startCapture,     // Iniciar captura
  stopCapture,      // Detener captura
  toggleCapture,    // Alternar captura
} = useAudioCapture({
  sampleRate: 16000,
  channelCount: 1,
  onAudioData: (audioData: ArrayBuffer) => { /* ... */ },
  onError: (error: Error) => { /* ... */ },
});
```

### 2. Componente Actualizado: `apps/desktop/src/renderer/components/MeetingView.tsx`
**Modificado**: Integración del nuevo hook de captura de audio

**Cambios principales**:
- Importa y usa `useAudioCapture` en lugar de IPC calls al main process
- Captura de audio ahora ocurre en el renderer process
- Eliminadas llamadas a `window.electronAPI.startAudioCapture()`
- Eliminadas llamadas a `window.electronAPI.stopAudioCapture()`
- Eliminados listeners de `onAudioData` y `onAudioStatus`

### 3. Main Process: `apps/desktop/src/main/index.ts`
**Modificado**: Funciones de captura de audio deshabilitadas

**Cambios principales**:
- Eliminada importación de `node-record-lpcm16`
- Eliminada variable `activeRecording`
- Funciones `startAudioCapture()` y `stopAudioCapture()` convertidas en stubs
- IPC handlers `audio:start` y `audio:stop` devuelven respuestas vacías
- Funciones de voice training comentadas (requieren reimplementación)

### 4. Package.json: `apps/desktop/package.json`
**Modificado**: Dependencias actualizadas

**Cambios**:
- ✅ No se requieren nuevas dependencias (Web Audio API es nativa)

### 5. Documentación: Scripts de diagnóstico
**Mantenido**: `scripts/test-sox-windows.ps1` (para referencia histórica)

## Flujo de Captura de Audio

### Antes (Sox)
```
Renderer Process → IPC → Main Process → sox → node-record-lpcm16 → Audio Chunks → IPC → Renderer → WebSocket
```

### Ahora (Web Audio API)
```
Renderer Process → Web Audio API → Audio Chunks → WebSocket
```

## Formato de Audio

Ambas implementaciones producen el mismo formato:
- **Sample Rate**: 16000 Hz
- **Channels**: 1 (mono)
- **Bit Depth**: 16-bit signed integer (Int16)
- **Endianness**: Little-endian
- **Formato**: PCM raw

## Compatibilidad

### Navegadores Soportados
- ✅ Chrome/Chromium 25+
- ✅ Electron (todas las versiones modernas)
- ✅ Edge 79+
- ✅ Firefox 25+
- ✅ Safari 11+

### Sistemas Operativos
- ✅ Windows 10/11
- ✅ macOS 10.14+
- ✅ Linux (todas las distribuciones modernas)

## Permisos de Micrófono

### Windows
1. Configuración → Privacidad → Micrófono
2. Activar "Permitir que las aplicaciones accedan al micrófono"
3. Activar "Permitir que aplicaciones de escritorio accedan al micrófono"

### macOS
1. System Preferences → Security & Privacy → Privacy → Microphone
2. Permitir acceso a la aplicación Electron

### Linux
- Los permisos se manejan automáticamente por PulseAudio/ALSA

## Migración de Código Existente

Si tienes código que usa las funciones antiguas:

### Antes
```typescript
// Main process
await window.electronAPI.startAudioCapture();
await window.electronAPI.stopAudioCapture();

window.electronAPI.onAudioData((audioData) => {
  // Procesar audio
});
```

### Ahora
```typescript
// Renderer process
import { useAudioCapture } from '../hooks/useAudioCapture';

const { startCapture, stopCapture } = useAudioCapture({
  onAudioData: (audioData) => {
    // Procesar audio
  },
});

// Iniciar
await startCapture();

// Detener
stopCapture();
```

## Limitaciones Conocidas

### Voice Training
⚠️ **Temporalmente Deshabilitado**: La funcionalidad de entrenamiento de voz (`voice-training:start`) está deshabilitada y requiere reimplementación con Web Audio API.

**Solución Futura**: Implementar captura de audio larga usando MediaRecorder API o acumulación de chunks en el renderer.

### Grabación de Archivos
La captura actual está optimizada para streaming en tiempo real. Para guardar archivos de audio, se necesita:
1. Acumular chunks en memoria
2. Construir header WAV
3. Guardar usando File System Access API o IPC al main process

## Testing

### Verificar Funcionamiento
1. Ejecutar `npm run dev`
2. Iniciar grabación en la interfaz
3. Verificar en DevTools Console:
   - "Audio capture started with Web Audio API"
   - No errores de sox
   - Chunks de audio fluyendo al WebSocket

### Debug
```typescript
// En useAudioCapture.ts, línea 95
console.log('Audio capture started with Web Audio API', {
  sampleRate: audioContext.sampleRate,
  channelCount,
  deviceId,
});
```

## Rollback (Si es Necesario)

Si necesitas volver a sox temporalmente:

1. Restaurar `apps/desktop/package.json`:
   ```json
   "node-record-lpcm16": "^1.0.1"
   ```

2. Ejecutar: `pnpm install`

3. Revertir cambios en `apps/desktop/src/main/index.ts`

4. Revertir cambios en `apps/desktop/src/renderer/components/MeetingView.tsx`

## Próximos Pasos

- [ ] Reimplementar voice training con Web Audio API
- [ ] Agregar visualización de forma de onda en tiempo real
- [ ] Implementar detección de silencio automática
- [ ] Agregar soporte para múltiples dispositivos de entrada
- [ ] Implementar grabación de archivos de audio

## Referencias

- [Web Audio API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [MediaDevices.getUserMedia() - MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
- [ScriptProcessorNode - MDN](https://developer.mozilla.org/en-US/docs/Web/API/ScriptProcessorNode)
- [AudioContext - MDN](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext)

---

**Fecha de Migración**: Mayo 16, 2026  
**Autor**: Bob (AI Assistant)  
**Versión**: 1.0.0