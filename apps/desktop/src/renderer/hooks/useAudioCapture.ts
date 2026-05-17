import { useRef, useCallback, useState } from 'react';

interface AudioCaptureOptions {
  sampleRate?: number;
  channelCount?: number;
  deviceId?: string | null;
  source?: 'microphone' | 'system';
  onAudioData?: (audioData: ArrayBuffer) => void;
  onFormat?: (format: { sampleRate: number; channelCount: number; deviceId: string | null; deviceLabel: string | null }) => void;
  onError?: (error: Error) => void;
}

interface AudioCaptureState {
  isCapturing: boolean;
  error: string | null;
  deviceId: string | null;
}

export function useAudioCapture(options: AudioCaptureOptions = {}) {
  const {
    sampleRate = 16000,
    channelCount = 1,
    deviceId: requestedDeviceId,
    source: requestedCaptureSource = 'microphone',
    onAudioData,
    onFormat,
    onError,
  } = options;

  const [state, setState] = useState<AudioCaptureState>({
    isCapturing: false,
    error: null,
    deviceId: null,
  });
  
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const wasapiListenerRef = useRef<((data: ArrayBuffer) => void) | null>(null);

  const startCapture = useCallback(async () => {
    try {
      setState((prev) => ({ ...prev, isCapturing: false, error: null }));

      if (requestedCaptureSource === 'system') {
        // WASAPI Loopback para audio del sistema
        await window.electronAPI.startWasapiCapture();
        
        const listener = (data: ArrayBuffer) => {
          onAudioData?.(data);
        };
        
        wasapiListenerRef.current = listener;
        const cleanup = window.electronAPI.onAudioData(listener);
        
        setState((prev) => ({ ...prev, isCapturing: true, deviceId: 'system' }));
        
        const format = {
          sampleRate: 16000,
          channelCount: 1,
          deviceId: 'system',
          deviceLabel: 'System Audio (WASAPI Loopback)',
        };
        
        onFormat?.(format);

        console.log('WASAPI loopback capture started with format:', format);
        return cleanup;
      }

      // Captura de micrófono con Web Audio API
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount,
          sampleRate,
          ...(requestedDeviceId ? { deviceId: { exact: requestedDeviceId } } : {}),
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      mediaStreamRef.current = stream;

      const audioContext = new AudioContext({ sampleRate });
      audioContextRef.current = audioContext;

      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      const mediaSourceNode = audioContext.createMediaStreamSource(stream);
      sourceRef.current = mediaSourceNode;

      const workletCode = `
        class DanaPcmDownsampler extends AudioWorkletProcessor {
          constructor() {
            super();
            this.targetRate = 16000;
            this.sourceRate = sampleRate;
            this.buffer = new Int16Array(0);
            this.chunkSize = 1600;
          }

          floatTo16BitPCM(sample) {
            const s = Math.max(-1, Math.min(1, sample || 0));
            return s < 0 ? (s * 0x8000) : (s * 0x7fff);
          }

          downsampleToTarget(input) {
            if (!input || input.length === 0) return null;
            if (!this.sourceRate || this.sourceRate === this.targetRate) {
              const out = new Int16Array(input.length);
              for (let i = 0; i < input.length; i++) out[i] = this.floatTo16BitPCM(input[i]);
              return out;
            }

            const ratio = this.sourceRate / this.targetRate;
            const outLength = Math.max(1, Math.floor(input.length / ratio));
            const out = new Int16Array(outLength);
            let offset = 0;
            for (let i = 0; i < outLength; i++) {
              const nextOffset = Math.floor((i + 1) * ratio);
              let sum = 0;
              let count = 0;
              for (let j = offset; j < nextOffset && j < input.length; j++) {
                sum += input[j];
                count++;
              }
              const avg = count ? (sum / count) : 0;
              out[i] = this.floatTo16BitPCM(avg);
              offset = nextOffset;
            }
            return out;
          }

          _appendToBuffer(int16) {
            if (!int16 || int16.length === 0) return;
            const next = new Int16Array(this.buffer.length + int16.length);
            next.set(this.buffer, 0);
            next.set(int16, this.buffer.length);
            this.buffer = next;
          }

          _flushChunks() {
            while (this.buffer.length >= this.chunkSize) {
              const chunk = this.buffer.slice(0, this.chunkSize);
              const rest = this.buffer.slice(this.chunkSize);
              this.buffer = rest;
              const buf = chunk.buffer;
              this.port.postMessage(buf, [buf]);
            }
          }

          process(inputs, outputs) {
            try {
              const input = inputs && inputs[0] && inputs[0][0];
              const pcm16 = this.downsampleToTarget(input);
              if (pcm16) {
                this._appendToBuffer(pcm16);
                this._flushChunks();
              }
              if (outputs && outputs[0] && outputs[0][0]) {
                outputs[0][0].fill(0);
              }
            } catch (e) {
              // Ignorar excepciones en el thread de audio
            }
            return true;
          }
        }

        registerProcessor('dana-pcm-downsampler', DanaPcmDownsampler);
      `;

      const blob = new Blob([workletCode], { type: 'application/javascript' });
      const workletUrl = URL.createObjectURL(blob);
      await audioContext.audioWorklet.addModule(workletUrl);
      URL.revokeObjectURL(workletUrl);

      const workletNode = new AudioWorkletNode(audioContext, 'dana-pcm-downsampler', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        channelCount,
      });
      workletNodeRef.current = workletNode;

      workletNode.port.onmessage = (event) => {
        if (!onAudioData) return;
        onAudioData(event.data as ArrayBuffer);
      };

      mediaSourceNode.connect(workletNode);

      const gain = audioContext.createGain();
      gain.gain.value = 0;
      gainRef.current = gain;
      workletNode.connect(gain);
      gain.connect(audioContext.destination);

      const activeDeviceId = stream.getAudioTracks()[0]?.getSettings().deviceId || null;
      const deviceLabel = stream.getAudioTracks()[0]?.label || null;
      setState((prev) => ({ ...prev, isCapturing: true, deviceId: activeDeviceId }));

      onFormat?.({
        sampleRate: audioContext.sampleRate,
        channelCount,
        deviceId: activeDeviceId,
        deviceLabel,
      });

      console.log('Microphone capture started', {
        sampleRate: audioContext.sampleRate,
        channelCount,
        deviceId: activeDeviceId,
        deviceLabel,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to start audio capture';
      console.error('Audio capture error:', error);
      
      setState((prev) => ({
        ...prev,
        isCapturing: false,
        error: errorMessage,
      }));

      if (onError && error instanceof Error) {
        onError(error);
      }

      stopCapture();
    }
  }, [sampleRate, channelCount, requestedDeviceId, requestedCaptureSource, onAudioData, onError, onFormat]);

  const stopCapture = useCallback(() => {
    try {
      if (requestedCaptureSource === 'system') {
        console.log('Stopping WASAPI capture...');
        window.electronAPI.stopWasapiCapture().then(() => {
          console.log('WASAPI capture stopped successfully');
        }).catch((err) => {
          console.error('Error stopping WASAPI:', err);
        });
        wasapiListenerRef.current = null;
      }

      if (workletNodeRef.current) {
        workletNodeRef.current.port.onmessage = null;
        workletNodeRef.current.disconnect();
        workletNodeRef.current = null;
      }

      if (gainRef.current) {
        gainRef.current.disconnect();
        gainRef.current = null;
      }

      if (sourceRef.current) {
        sourceRef.current.disconnect();
        sourceRef.current = null;
      }

      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }

      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }

      setState((prev) => ({
        ...prev,
        isCapturing: false,
        deviceId: null,
      }));

      console.log('Audio capture stopped');
    } catch (error) {
      console.error('Error stopping audio capture:', error);
    }
  }, [requestedCaptureSource]);

  const toggleCapture = useCallback(() => {
    if (state.isCapturing) {
      stopCapture();
    } else {
      startCapture();
    }
  }, [state.isCapturing, startCapture, stopCapture]);

  return {
    isCapturing: state.isCapturing,
    error: state.error,
    deviceId: state.deviceId,
    startCapture,
    stopCapture,
    toggleCapture,
  };
}

// Made with Bob