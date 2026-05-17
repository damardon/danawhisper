# WASAPI Loopback Helper

This is a small Windows helper used by the Electron main process to capture **system output audio** (what you hear from YouTube/Teams/etc.) via WASAPI loopback and stream it as raw PCM16LE bytes over stdout.

The desktop app expects the published binary at:

`tools/wasapi-loopback/bin/LoopbackCapture.exe`

## Build

From repo root:

```powershell
cd tools/wasapi-loopback
dotnet publish -c Release -o bin
```

Then restart `npm run dev` and switch the in-app audio source to `System`.

