@echo off
REM apply-migrations.bat
REM Script para aplicar migraciones usando sqlite3 CLI en Windows
REM Alternativa cuando better-sqlite3 no compila correctamente

echo.
echo ========================================
echo  Dana Whisper - Database Migrations
echo ========================================
echo.

echo [*] Aplicando migraciones de base de datos...
echo.

REM Crear directorios si no existen
echo [*] Creando directorios...
if not exist "databases\context" mkdir "databases\context"
if not exist "databases\phrases" mkdir "databases\phrases"
if not exist "databases\voice-profile" mkdir "databases\voice-profile"

REM Context Service
echo.
echo [*] Context Service...
if exist "backend\services\context\drizzle\0000_calm_psynapse.sql" (
    sqlite3.exe "databases\context\context.db" < "backend\services\context\drizzle\0000_calm_psynapse.sql" 2>nul
    if errorlevel 1 (
        echo [X] Context migration FAILED
    ) else (
        echo [OK] Context migration applied
    )
) else (
    echo [X] Context migration file not found
)

REM Phrases Service
echo.
echo [*] Phrases Service...
if exist "backend\services\phrases\drizzle\0000_tidy_mariko_yashida.sql" (
    sqlite3.exe "databases\phrases\phrases.db" < "backend\services\phrases\drizzle\0000_tidy_mariko_yashida.sql" 2>nul
    if errorlevel 1 (
        echo [X] Phrases migration FAILED
    ) else (
        echo [OK] Phrases migration applied
    )
) else (
    echo [X] Phrases migration file not found
)

REM Voice Service
echo.
echo [*] Voice Service...
if exist "backend\services\voice\drizzle\0000_huge_martin_li.sql" (
    sqlite3.exe "databases\voice-profile\voice-profile.db" < "backend\services\voice\drizzle\0000_huge_martin_li.sql" 2>nul
    if errorlevel 1 (
        echo [X] Voice migration FAILED
    ) else (
        echo [OK] Voice migration applied
    )
) else (
    echo [X] Voice migration file not found
)

echo.
echo ========================================
echo  Migraciones completadas!
echo ========================================
echo.

echo Verificar bases de datos creadas:
echo   dir databases\context\context.db
echo   dir databases\phrases\phrases.db
echo   dir databases\voice-profile\voice-profile.db

echo.
echo Verificando SQLite...
sqlite3.exe -version 2>nul
if errorlevel 1 (
    echo [X] SQLite no encontrado en PATH
    echo.
    echo Instalar SQLite:
    echo   - Opcion 1: choco install sqlite
    echo   - Opcion 2: Descargar desde https://www.sqlite.org/download.html
    echo              y agregar al PATH
) else (
    echo [OK] SQLite instalado correctamente
)

echo.
pause

REM Made with Bob - Adapted for Windows
