import { getDb } from './schema.js'
import type { RawSample, SleepRecord, WorkoutRecord, DailyMetricsRow } from '../types.js'

// ── Raw samples ───────────────────────────────────────────────────────────────

export function upsertSamples(samples: RawSample[]): number {
  const db = getDb()
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO raw_samples (metric, value, start_date, end_date, source)
    VALUES (@metric, @value, @start_date, @end_date, @source)
  `)
  const insertMany = db.transaction((rows: RawSample[]) => {
    let count = 0
    for (const row of rows) {
      const result = stmt.run(row)
      count += result.changes
    }
    return count
  })
  return insertMany(samples)
}

export function getSamplesInRange(metric: string, from: string, to: string): RawSample[] {
  return getDb().prepare(`
    SELECT * FROM raw_samples
    WHERE metric = ? AND start_date >= ? AND start_date <= ?
    ORDER BY start_date ASC
  `).all(metric, from, to) as RawSample[]
}

export function getAllSamples(metric: string): RawSample[] {
  return getDb().prepare(`
    SELECT * FROM raw_samples WHERE metric = ? ORDER BY start_date ASC
  `).all(metric) as RawSample[]
}

export function countSamples(): number {
  return (getDb().prepare('SELECT COUNT(*) as n FROM raw_samples').get() as { n: number }).n
}

export function getDistinctDatesWithData(from?: string): string[] {
  const query = from
    ? `SELECT DISTINCT date(start_date) as d FROM raw_samples WHERE start_date >= ? ORDER BY d`
    : `SELECT DISTINCT date(start_date) as d FROM raw_samples ORDER BY d`
  const rows = from
    ? getDb().prepare(query).all(from) as { d: string }[]
    : getDb().prepare(query).all() as { d: string }[]
  return rows.map(r => r.d)
}

// ── Sleep records ─────────────────────────────────────────────────────────────

export function upsertSleepRecords(records: SleepRecord[]): number {
  const db = getDb()
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO sleep_records (stage, start_date, end_date)
    VALUES (@stage, @start_date, @end_date)
  `)
  const insertMany = db.transaction((rows: SleepRecord[]) => {
    let count = 0
    for (const row of rows) count += stmt.run(row).changes
    return count
  })
  return insertMany(records)
}

export function getSleepInRange(from: string, to: string): SleepRecord[] {
  return getDb().prepare(`
    SELECT * FROM sleep_records
    WHERE start_date >= ? AND start_date <= ?
    ORDER BY start_date ASC
  `).all(from, to) as SleepRecord[]
}

export function getAllSleep(): SleepRecord[] {
  return getDb().prepare('SELECT * FROM sleep_records ORDER BY start_date ASC').all() as SleepRecord[]
}

// ── Workouts ──────────────────────────────────────────────────────────────────

export function upsertWorkouts(workouts: WorkoutRecord[]): number {
  const db = getDb()
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO workout_records
      (activity_type, start_date, end_date, duration_min, energy_burned, distance, hr_samples)
    VALUES
      (@activity_type, @start_date, @end_date, @duration_min, @energy_burned, @distance, @hr_samples)
  `)
  const insertMany = db.transaction((rows: WorkoutRecord[]) => {
    let count = 0
    for (const row of rows) count += stmt.run(row).changes
    return count
  })
  return insertMany(workouts)
}

export function getWorkoutsInRange(from: string, to: string): WorkoutRecord[] {
  return getDb().prepare(`
    SELECT * FROM workout_records
    WHERE start_date >= ? AND start_date <= ?
    ORDER BY start_date ASC
  `).all(from, to) as WorkoutRecord[]
}

// ── Daily metrics cache ───────────────────────────────────────────────────────

export function saveDailyMetrics(date: string, metrics: unknown): void {
  getDb().prepare(`
    INSERT OR REPLACE INTO daily_metrics (date, metrics_json, computed_at)
    VALUES (?, ?, datetime('now'))
  `).run(date, JSON.stringify(metrics))
}

export function getDailyMetrics(date: string): unknown | null {
  const row = getDb().prepare('SELECT metrics_json FROM daily_metrics WHERE date = ?').get(date) as { metrics_json: string } | undefined
  return row ? JSON.parse(row.metrics_json) : null
}

export function getMetricsRange(from: string, to: string): Array<{ date: string; metrics: unknown }> {
  const rows = getDb().prepare(`
    SELECT date, metrics_json FROM daily_metrics
    WHERE date >= ? AND date <= ?
    ORDER BY date ASC
  `).all(from, to) as DailyMetricsRow[]
  return rows.map(r => ({ date: r.date, metrics: JSON.parse(r.metrics_json) }))
}

export function getAllMetrics(): Array<{ date: string; metrics: unknown }> {
  const rows = getDb().prepare('SELECT date, metrics_json FROM daily_metrics ORDER BY date ASC').all() as DailyMetricsRow[]
  return rows.map(r => ({ date: r.date, metrics: JSON.parse(r.metrics_json) }))
}

export function countComputedDays(): number {
  return (getDb().prepare('SELECT COUNT(*) as n FROM daily_metrics').get() as { n: number }).n
}

// ── Meta ──────────────────────────────────────────────────────────────────────

export function setMeta(key: string, value: string): void {
  getDb().prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(key, value)
}

export function getMeta(key: string): string | null {
  const row = getDb().prepare('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined
  return row?.value ?? null
}
