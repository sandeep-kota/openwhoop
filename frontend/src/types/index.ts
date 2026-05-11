// ─── Raw HealthKit Sample ────────────────────────────────────────────────────

export interface HKSample {
  value: number
  startDate: Date
  endDate: Date
  sourceName?: string
}

export interface SleepSample {
  startDate: Date
  endDate: Date
  stage: SleepStage
  sourceName?: string
}

export type SleepStage = 'Awake' | 'Core' | 'REM' | 'Deep' | 'InBed'

// ─── HAE JSON Format ─────────────────────────────────────────────────────────

export interface HAEMetricData {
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
  data: HAEMetricData[]
}

export interface HAEPayload {
  data: {
    metrics: HAEMetric[]
  }
}

// ─── Normalized Store ─────────────────────────────────────────────────────────

export interface NormalizedHealthData {
  heartRate: HKSample[]
  hrv: HKSample[]
  restingHeartRate: HKSample[]
  respiratoryRate: HKSample[]
  bloodOxygen: HKSample[]
  wristTemperature: HKSample[]
  vo2Max: HKSample[]
  sleepAnalysis: SleepSample[]
  stepCount: HKSample[]
  activeEnergy: HKSample[]
  basalEnergy: HKSample[]
  leanBodyMass: HKSample[]
  bodyFat: HKSample[]
  bodyMass: HKSample[]
  workouts: Workout[]
}

export interface Workout {
  startDate: Date
  endDate: Date
  activityType: string
  duration: number
  heartRateSamples: HKSample[]
  distance?: number
  energyBurned?: number
}

// ─── Physiological Day ────────────────────────────────────────────────────────

export interface PhysiologicalDay {
  date: string
  wakeTime: Date
  sleepStart: Date
  sleepEnd: Date

  heartRateSamples: HKSample[]
  sleepStages: SleepSample[]
  hrvSamples: HKSample[]
  rrSamples: HKSample[]
  spo2Samples: HKSample[]
  tempSamples: HKSample[]
  workouts: Workout[]
  stepCount: number
  activeEnergy: number
  basalEnergy: number
  leanBodyMass?: number
  bodyFat?: number
  bodyMass?: number
}

// ─── Computed Metrics ─────────────────────────────────────────────────────────

export interface DayMetrics {
  date: string

  hrv: number | null
  hrvBaseline: number | null
  hrvSD: number | null
  hrvZScore: number | null
  hrvDisplay: number | null

  rhr: number | null

  respiratoryRate: number | null

  recovery: number | null
  recoveryZone: 'green' | 'yellow' | 'red' | null

  strain: number | null
  strainZone: 'light' | 'moderate' | 'high' | 'all-out' | null
  zoneMinutes: ZoneMinutes

  sleep: SleepMetrics | null
  spo2: SpO2Summary | null
  skinTempDelta: number | null
  vo2Max: number | null

  stressLevel: number | null
}

export interface ZoneMinutes {
  z1: number
  z2: number
  z3: number
  z4: number
  z5: number
}

export interface SleepMetrics {
  totalMinutes: number
  deepMinutes: number
  remMinutes: number
  lightMinutes: number
  awakeMinutes: number
  restorativePct: number
  efficiency: number
  consistency: number
  debt: number
  needed: number
  performance: number
  sleepStart: Date
  sleepEnd: Date
  stages: SleepSample[]
}

export interface SpO2Summary {
  avgPct: number
  lowPct: number
  below90Events: number
}

// ─── Training Load ────────────────────────────────────────────────────────────

export interface TrainingLoad {
  date: string
  ctl: number
  atl: number
  tsb: number
}

// ─── Healthspan ───────────────────────────────────────────────────────────────

export interface HealthspanContributors {
  sleepDuration: number
  sleepConsistency: number
  dailySteps: number
  moderateMinutes: number
  vigorousMinutes: number
  strengthSessions: number
  vo2Max: number
  rhr: number
  leanBodyMassPct: number
}

export interface HealthspanResult {
  whoopAge: number
  chronologicalAge: number
  ageDelta: number
  paceOfAging: number
  contributors: Record<keyof HealthspanContributors, number>
}

// ─── User Profile ─────────────────────────────────────────────────────────────

export interface UserProfile {
  age: number
  sex: 'male' | 'female'
  maxHR?: number
  baselineSleepHours?: number
}

// ─── App State ────────────────────────────────────────────────────────────────

export interface AppState {
  rawData: NormalizedHealthData | null
  days: PhysiologicalDay[]
  metrics: DayMetrics[]
  trainingLoad: TrainingLoad[]
  healthspan: HealthspanResult | null
  profile: UserProfile
  selectedDate: string
  isLoading: boolean
  error: string | null
}

// ─── Import Source ────────────────────────────────────────────────────────────

export type ImportSource = 'apple-xml' | 'hae-json' | 'sample'

export interface ImportResult {
  source: ImportSource
  recordCount: number
  dateRange: { start: Date; end: Date }
  data: NormalizedHealthData
}
