// HAE REST API payload (Export Version 2)
export interface HAEMetricDataItem {
  date: string
  qty?: number
  value?: string
  startDate?: string
  endDate?: string
  Min?: number
  Max?: number
  Avg?: number
}

export interface HAEMetric {
  name: string
  units: string
  data: HAEMetricDataItem[]
}

export interface HAEPayload {
  data: {
    metrics?: HAEMetric[]
    workouts?: HAEWorkout[]
  }
}

export interface HAEWorkout {
  name: string
  start: string
  end: string
  duration: number
  activeEnergy?: number
  distance?: number
  heartRateData?: Array<{ date: string; qty: number }>
}

// Normalized sample stored in SQLite (ISO dates as strings)
export interface RawSample {
  id?: number
  metric: string
  value: number
  start_date: string
  end_date: string
  source?: string
  ingested_at?: string
}

export interface SleepRecord {
  id?: number
  stage: string          // Deep | Core | REM | Awake | InBed
  start_date: string
  end_date: string
  ingested_at?: string
}

export interface WorkoutRecord {
  id?: number
  activity_type: string
  start_date: string
  end_date: string
  duration_min: number
  energy_burned?: number
  distance?: number
  hr_samples?: string    // JSON array of {date, bpm}
  ingested_at?: string
}

// Computed daily metrics (stored as JSON blob per date)
export interface DailyMetricsRow {
  date: string           // YYYY-MM-DD
  metrics_json: string   // DayMetrics JSON
  computed_at: string
}

// Response shapes
export interface IngestResponse {
  ok: boolean
  received: number
  sleepRecords: number
  workouts: number
  datesAffected: string[]
  unrecognized?: string[]   // metric names HAE sent that aren't in the map — useful for debugging
}

export interface MetricsResponse {
  date: string
  metrics: Record<string, unknown>
}

export interface HealthCheckResponse {
  status: 'ok'
  uptime: number
  dbSamples: number
  computedDays: number
  lastIngest: string | null
}
