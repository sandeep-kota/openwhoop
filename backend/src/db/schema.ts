import Database from 'better-sqlite3'
import path from 'node:path'
import fs from 'node:fs'

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })

const DB_PATH = path.join(DATA_DIR, 'openwhoop.db')

let _db: Database.Database | null = null

export function getDb(): Database.Database {
  if (_db) return _db
  _db = new Database(DB_PATH)
  _db.pragma('journal_mode = WAL')
  _db.pragma('foreign_keys = ON')
  migrate(_db)
  return _db
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS raw_samples (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      metric      TEXT    NOT NULL,
      value       REAL    NOT NULL,
      start_date  TEXT    NOT NULL,
      end_date    TEXT    NOT NULL,
      source      TEXT,
      ingested_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_samples_metric_date
      ON raw_samples (metric, start_date);

    CREATE TABLE IF NOT EXISTS sleep_records (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      stage       TEXT NOT NULL,
      start_date  TEXT NOT NULL,
      end_date    TEXT NOT NULL,
      ingested_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_sleep_start
      ON sleep_records (start_date);

    CREATE TABLE IF NOT EXISTS workout_records (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      activity_type TEXT NOT NULL,
      start_date    TEXT NOT NULL,
      end_date      TEXT NOT NULL,
      duration_min  REAL NOT NULL,
      energy_burned REAL,
      distance      REAL,
      hr_samples    TEXT,
      ingested_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_workout_start
      ON workout_records (start_date);

    CREATE TABLE IF NOT EXISTS daily_metrics (
      date         TEXT PRIMARY KEY,
      metrics_json TEXT NOT NULL,
      computed_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)
}
