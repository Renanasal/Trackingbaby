import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "baby-tracker.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initializeDb(db);
  }
  return db;
}

function initializeDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS babies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      birth_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS feedings (
      id TEXT PRIMARY KEY,
      baby_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('breast', 'bottle', 'solid')),
      started_at TEXT NOT NULL,
      ended_at TEXT,
      amount_ml INTEGER,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (baby_id) REFERENCES babies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sleep_sessions (
      id TEXT PRIMARY KEY,
      baby_id TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      quality TEXT CHECK(quality IN ('good', 'fair', 'poor')),
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (baby_id) REFERENCES babies(id) ON DELETE CASCADE
    );
  `);
}
