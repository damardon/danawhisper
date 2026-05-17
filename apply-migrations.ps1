# apply-migrations.ps1
Write-Host "Aplicando migraciones de base de datos..." -ForegroundColor Cyan

New-Item -ItemType Directory -Force -Path "databases\context" | Out-Null
New-Item -ItemType Directory -Force -Path "databases\phrases" | Out-Null
New-Item -ItemType Directory -Force -Path "databases\voice-profile" | Out-Null

Write-Host "Context Service..." -ForegroundColor Yellow
$contextMigration = "backend\services\context\drizzle\0000_calm_psynapse.sql"
if (Test-Path $contextMigration) {
    Get-Content $contextMigration | sqlite3.exe "databases\context\context.db"
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Context migration applied" -ForegroundColor Green
    }
} else {
    Write-Host "Context migration file not found" -ForegroundColor Red
}

Write-Host "Phrases Service..." -ForegroundColor Yellow
$phrasesMigration = "backend\services\phrases\drizzle\0000_tidy_mariko_yashida.sql"
if (Test-Path $phrasesMigration) {
    Get-Content $phrasesMigration | sqlite3.exe "databases\phrases\phrases.db"
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Phrases migration applied" -ForegroundColor Green
    }
} else {
    Write-Host "Phrases migration file not found" -ForegroundColor Red
}

Write-Host "Voice Service..." -ForegroundColor Yellow
$voiceMigration = "backend\services\voice\drizzle\0000_huge_martin_li.sql"
if (Test-Path $voiceMigration) {
    Get-Content $voiceMigration | sqlite3.exe "databases\voice-profile\voice-profile.db"
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Voice migration applied" -ForegroundColor Green
    }
} else {
    Write-Host "Voice migration file not found" -ForegroundColor Red
}

Write-Host ""
Write-Host "Migraciones completadas!" -ForegroundColor Green
