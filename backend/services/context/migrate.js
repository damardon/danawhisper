import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Crear directorio de base de datos si no existe
const dbPath = join(__dirname, '../../../databases/context/context.db');
mkdirSync(dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
const existingTable = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
  .get('context_entries');

if (existingTable) {
  console.log('✓ Context migration already applied');
  db.close();
  process.exit(0);
}

// Leer y ejecutar el archivo de migración
const migrationPath = join(__dirname, 'drizzle/0000_calm_psynapse.sql');
const migration = readFileSync(migrationPath, 'utf-8');

// Ejecutar las sentencias SQL
const statements = migration.split(';').filter(s => s.trim());
for (const statement of statements) {
  if (statement.trim()) {
    db.exec(statement);
  }
}

console.log('✓ Migration applied successfully');
db.close();

// Made with Bob
