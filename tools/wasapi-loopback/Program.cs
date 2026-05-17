using System;
using System.IO;
using NAudio.Wave;
using NAudio.CoreAudioApi;

// WASAPI loopback capture: writes raw PCM16LE to stdout.
// Dana Whisper desktop reads stdout and forwards bytes to renderer -> Socket.IO -> STT service.

class Program
{
    static void Main(string[] args)
    {
        try
        {
            var deviceEnumerator = new MMDeviceEnumerator();
            var device = deviceEnumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
            
            Console.Error.WriteLine($"[WASAPI] Device: {device.FriendlyName}");
            Console.Error.WriteLine($"[WASAPI] Device Format: {device.AudioClient.MixFormat.SampleRate}Hz, {device.AudioClient.MixFormat.BitsPerSample}bit, {device.AudioClient.MixFormat.Channels}ch");
            
            using var capture = new WasapiLoopbackCapture(device);
            
            // Convert to PCM16 mono 16kHz for STT
            var targetFormat = new WaveFormat(16000, 16, 1);
            Console.Error.WriteLine($"[WASAPI] Target Format: {targetFormat.SampleRate}Hz, {targetFormat.BitsPerSample}bit, {targetFormat.Channels}ch");
            Console.Error.WriteLine($"[WASAPI] Target Format Encoding: {targetFormat.Encoding}");
            Console.Error.WriteLine($"[WASAPI] Target Block Align: {targetFormat.BlockAlign} bytes");
            Console.Error.WriteLine($"[WASAPI] Target Bytes Per Second: {targetFormat.AverageBytesPerSecond}");
            
            var stdout = Console.OpenStandardOutput();
            long totalBytesWritten = 0;
            int chunkCount = 0;
            
            // Create buffer provider and resampler
            BufferedWaveProvider? bufferProvider = null;
            MediaFoundationResampler? resampler = null;
            
            capture.DataAvailable += (sender, e) =>
            {
                if (e.BytesRecorded == 0) return;
                
                // Initialize on first data
                if (bufferProvider == null)
                {
                    bufferProvider = new BufferedWaveProvider(capture.WaveFormat)
                    {
                        BufferLength = e.BytesRecorded * 10,
                        DiscardOnBufferOverflow = true
                    };
                    resampler = new MediaFoundationResampler(bufferProvider, targetFormat)
                    {
                        ResamplerQuality = 60
                    };
                }
                
                // Add captured data to buffer
                bufferProvider.AddSamples(e.Buffer, 0, e.BytesRecorded);
                
                // Read resampled data
                var buffer = new byte[8192];
                int read;
                while ((read = resampler!.Read(buffer, 0, buffer.Length)) > 0)
                {
                    // Amplify audio by 10x (boost weak signals)
                    for (int i = 0; i < read; i += 2)
                    {
                        short sample = BitConverter.ToInt16(buffer, i);
                        int amplified = sample * 10; // 10x amplification
                        
                        // Clamp to prevent clipping
                        if (amplified > short.MaxValue) amplified = short.MaxValue;
                        if (amplified < short.MinValue) amplified = short.MinValue;
                        
                        byte[] amplifiedBytes = BitConverter.GetBytes((short)amplified);
                        buffer[i] = amplifiedBytes[0];
                        buffer[i + 1] = amplifiedBytes[1];
                    }
                    
                    stdout.Write(buffer, 0, read);
                    stdout.Flush();
                    
                    totalBytesWritten += read;
                    chunkCount++;
                    
                    // Log first 5 chunks for debugging
                    if (chunkCount <= 5)
                    {
                        Console.Error.WriteLine($"[WASAPI] Chunk #{chunkCount}: {read} bytes (total: {totalBytesWritten} bytes, {(totalBytesWritten / 2.0 / 16000.0):F2}s)");
                    }
                }
            };
            
            capture.RecordingStopped += (_, e) =>
            {
                resampler?.Dispose();
                if (e.Exception != null)
                {
                    Console.Error.WriteLine(e.Exception.ToString());
                    Environment.Exit(1);
                }
                Environment.Exit(0);
            };
            
            Console.Error.WriteLine("[WASAPI] Starting recording...");
            capture.StartRecording();
            Console.Error.WriteLine("[WASAPI] Recording started successfully");
            
            // Keep process alive
            while (true)
            {
                System.Threading.Thread.Sleep(1000);
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"WASAPI Error: {ex.Message}");
            Environment.Exit(1);
        }
    }
}

// Made with Bob
