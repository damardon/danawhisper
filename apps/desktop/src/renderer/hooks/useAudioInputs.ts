import { useEffect, useState } from 'react';

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export function useAudioInputs(refreshKey?: unknown) {
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        if (!navigator.mediaDevices?.enumerateDevices) {
          setDevices([]);
          return;
        }

        const list = await navigator.mediaDevices.enumerateDevices();
        if (cancelled) return;

        const inputs = list
          .filter((d) => d.kind === 'audioinput')
          .map((d) => ({
            deviceId: d.deviceId,
            label: d.label || 'Microphone',
          }));

        setDevices(inputs);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return { devices, error };
}

