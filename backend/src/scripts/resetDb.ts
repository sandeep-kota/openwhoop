import { getDb } from '../db/schema.js'

const db = getDb()
db.exec(`
  DELETE FROM raw_samples;
  DELETE FROM sleep_records;
  DELETE FROM workout_records;
  DELETE FROM daily_metrics;
  DELETE FROM meta;
`)
console.info('Database cleared.')
db.close()
