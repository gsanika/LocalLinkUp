import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'data');
const dbPath = process.env.LOCALLINK_DB_PATH
  ? process.env.LOCALLINK_DB_PATH
  : join(dataDir, 'locallink.db');
mkdirSync(dirname(dbPath), { recursive: true });

export { dbPath };
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'worker')),
      language TEXT NOT NULL DEFAULT 'mr' CHECK(language IN ('en', 'hi', 'mr')),
      phone TEXT DEFAULT '',
      city TEXT DEFAULT 'Pune',
      worker_skill TEXT DEFAULT '',
      worker_rate INTEGER DEFAULT 0,
      worker_bio TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      trade TEXT NOT NULL,
      hourly_rate INTEGER NOT NULL,
      rating REAL NOT NULL,
      reviews_count INTEGER NOT NULL,
      eta_minutes INTEGER NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      available_now INTEGER NOT NULL DEFAULT 1,
      image_url TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Pune',
      experience_years INTEGER NOT NULL DEFAULT 5,
      completed_jobs INTEGER NOT NULL DEFAULT 180,
      about TEXT NOT NULL DEFAULT '',
      skills TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      worker_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, worker_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (worker_id) REFERENCES workers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      worker_id INTEGER NOT NULL,
      service_date TEXT NOT NULL,
      service_time TEXT NOT NULL,
      address TEXT NOT NULL,
      notes TEXT DEFAULT '',
      estimated_total INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Confirmed' CHECK(status IN ('Confirmed', 'In Progress', 'Completed', 'Cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (worker_id) REFERENCES workers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id TEXT NOT NULL,
      sender_type TEXT NOT NULL CHECK(sender_type IN ('me', 'them')),
      text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
