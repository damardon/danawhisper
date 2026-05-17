import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, '../../../databases/style-learning/style-learning.db');
mkdirSync(dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
const existingTable = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
  .get('style_profiles');

if (existingTable) {
  console.log('✓ Style learning migration already applied');
  db.close();
  process.exit(0);
}

const migrationPath = join(__dirname, 'drizzle/0000_style_learning.sql');
const migration = readFileSync(migrationPath, 'utf-8');

const statements = migration.split(';').filter((statement) => statement.trim());
for (const statement of statements) {
  if (statement.trim()) {
    db.exec(statement);
  }
}

console.log('✓ Style learning migration applied successfully');
db.close();
