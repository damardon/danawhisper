# Script de diagnóstico de Sox para Windows
# Ejecutar con: powershell -ExecutionPolicy Bypass -File scripts/test-sox-windows.ps1

Write-Host "=== Diagnóstico de Sox para Dana Whisper ===" -ForegroundColor Cyan
Write-Host ""

# 1. Verificar si sox está instalado
Write-Host "1. Verificando instalación de Sox..." -ForegroundColor Yellow
try {
    $soxVersion = & sox --version 2>&1
    Write-Host "   ✓ Sox instalado: $soxVersion" -ForegroundColor Green
} catch {
    Write-Host "   ✗ Sox NO está instalado o no está en el PATH" -ForegroundColor Red
    Write-Host "   Instala Sox con: choco install sox.portable" -ForegroundColor Yellow
    Write-Host "   O descarga desde: https://sourceforge.net/projects/sox/" -ForegroundColor Yellow
    exit 1
}

Write-Host ""

# 2. Listar dispositivos de audio disponibles
Write-Host "2. Listando dispositivos de audio disponibles..." -ForegroundColor Yellow
try {
    Write-Host "   Dispositivos de entrada (grabación):" -ForegroundColor Cyan
    & sox -V -d -n trim 0 0 2>&1 | Select-String "waveaudio" | ForEach-Object {
        Write-Host "   - $_" -ForegroundColor White
    }
} catch {
    Write-Host "   ⚠ No se pudieron listar dispositivos" -ForegroundColor Yellow
}

Write-Host ""

# 3. Probar grabación con waveaudio (dispositivo por defecto)
Write-Host "3. Probando grabación con waveaudio (dispositivo por defecto)..." -ForegroundColor Yellow
Write-Host "   Grabando 3 segundos de audio..." -ForegroundColor Cyan

$testFile = "test-audio-windows.wav"
try {
    & sox -t waveaudio default -r 16000 -c 1 -b 16 $testFile trim 0 3 2>&1 | Out-Null
    
    if (Test-Path $testFile) {
        $fileSize = (Get-Item $testFile).Length
        if ($fileSize -gt 1000) {
            Write-Host "   ✓ Grabación exitosa! Archivo: $testFile ($fileSize bytes)" -ForegroundColor Green
            Write-Host "   Reproduce el archivo para verificar: sox $testFile -d" -ForegroundColor Cyan
        } else {
            Write-Host "   ✗ Archivo creado pero muy pequeño ($fileSize bytes)" -ForegroundColor Red
        }
    } else {
        Write-Host "   ✗ No se pudo crear el archivo de audio" -ForegroundColor Red
    }
} catch {
    Write-Host "   ✗ Error al grabar: $_" -ForegroundColor Red
    Write-Host "   Intenta con: sox -t waveaudio default -r 16000 -c 1 test.wav trim 0 3" -ForegroundColor Yellow
}

Write-Host ""

# 4. Verificar permisos de micrófono
Write-Host "4. Verificando permisos de micrófono..." -ForegroundColor Yellow
Write-Host "   Asegúrate de que:" -ForegroundColor Cyan
Write-Host "   - Configuración → Privacidad → Micrófono → Activado" -ForegroundColor White
Write-Host "   - Permitir que aplicaciones de escritorio accedan al micrófono" -ForegroundColor White

Write-Host ""

# 5. Configuración recomendada
Write-Host "5. Configuración recomendada para .env.local:" -ForegroundColor Yellow
Write-Host "   AUDIODEV=waveaudio" -ForegroundColor Green
Write-Host ""
Write-Host "   Si tienes múltiples dispositivos, prueba:" -ForegroundColor Cyan
Write-Host "   AUDIODEV=waveaudio:0" -ForegroundColor White
Write-Host "   AUDIODEV=waveaudio:1" -ForegroundColor White
Write-Host "   AUDIODEV=wasapi" -ForegroundColor White

Write-Host ""
Write-Host "=== Diagnóstico completado ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Si la grabación funcionó, reinicia la aplicación con: npm run dev" -ForegroundColor Green

# Made with Bob
