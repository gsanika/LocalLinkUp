import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const testDataDir = mkdtempSync(join(tmpdir(), 'locallink-schema-test-'));
process.env.LOCALLINK_DB_PATH = join(testDataDir, 'legacy.db');

const { db, initSchema } = await import('./db.js');

after(() => {
  db.close();
  rmSync(testDataDir, { recursive: true, force: true });
});

test('schema migration preserves legacy rows and adds auth/chat ownership columns', () => {
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'customer',
      language TEXT NOT NULL DEFAULT 'mr',
      phone TEXT DEFAULT '',
      city TEXT DEFAULT 'Pune',
      worker_skill TEXT DEFAULT '',
      worker_rate INTEGER DEFAULT 0,
      worker_bio TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id TEXT NOT NULL,
      sender_type TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO users (name, email) VALUES ('Legacy User', 'legacy@example.test');
    INSERT INTO chat_messages (conversation_id, sender_type, text)
      VALUES ('legacy', 'me', 'Existing message');
  `);

  initSchema();
  initSchema();

  const userColumns = new Set(db.prepare('PRAGMA table_info(users)').all().map((row) => row.name));
  const chatColumns = new Set(
    db.prepare('PRAGMA table_info(chat_messages)').all().map((row) => row.name)
  );
  assert.ok(userColumns.has('password_hash'));
  assert.ok(userColumns.has('email_verified_at'));
  assert.ok(chatColumns.has('user_id'));
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM users').get().count, 1);
  assert.equal(db.prepare('SELECT text FROM chat_messages').get().text, 'Existing message');
  assert.equal(db.prepare('SELECT user_id FROM chat_messages').get().user_id, null);

});
