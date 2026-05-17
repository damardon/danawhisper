#!/bin/bash

# Script para aplicar migraciones usando sqlite3 CLI
# Alternativa cuando better-sqlite3 no compila correctamente

echo "🔧 Aplicando migraciones de base de datos..."

# Crear directorios si no existen
mkdir -p databases/context
mkdir -p databases/phrases
mkdir -p databases/voice-profile

# Context Service
echo "📦 Context Service..."
if [ -f "backend/services/context/drizzle/0000_calm_psynapse.sql" ]; then
    sqlite3 databases/context/context.db < backend/services/context/drizzle/0000_calm_psynapse.sql
    echo "✅ Context migration applied"
else
    echo "❌ Context migration file not found"
fi

# Phrases Service
echo "📦 Phrases Service..."
if [ -f "backend/services/phrases/drizzle/0000_tidy_mariko_yashida.sql" ]; then
    sqlite3 databases/phrases/phrases.db < backend/services/phrases/drizzle/0000_tidy_mariko_yashida.sql
    echo "✅ Phrases migration applied"
else
    echo "❌ Phrases migration file not found"
fi

# Voice Service
echo "📦 Voice Service..."
if [ -f "backend/services/voice/drizzle/0000_huge_martin_li.sql" ]; then
    sqlite3 databases/voice-profile/voice-profile.db < backend/services/voice/drizzle/0000_huge_martin_li.sql
    echo "✅ Voice migration applied"
else
    echo "❌ Voice migration file not found"
fi

echo ""
echo "🎉 Migraciones completadas!"
echo ""
echo "Verificar bases de datos creadas:"
echo "  ls -lh databases/context/context.db"
echo "  ls -lh databases/phrases/phrases.db"
echo "  ls -lh databases/voice-profile/voice-profile.db"

# Made with Bob
