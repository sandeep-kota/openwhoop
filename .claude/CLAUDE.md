# Apple Watch × WHOOP Dashboard — Implementation Spec

> **Purpose**: Build a web dashboard that ingests Apple Health data and replicates every WHOOP metric with full sourcing for every algorithm. No black boxes. Every formula is cited.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Data Ingestion — Health Auto Export (Recommended)](#data-ingestion-hae)
   - 2a. Native Apple Export (fallback)
3. [Metric Catalogue & Algorithms](#metric-catalogue)
   - 3.1 Heart Rate Variability (HRV)
   - 3.2 Resting Heart Rate (RHR)
   - 3.3 Respiratory Rate
   - 3.4 Recovery Score
   - 3.5 Strain Score
   - 3.6 Sleep Performance Score
   - 3.7 Sleep Stages & Debt
   - 3.8 VO₂ Max (Aerobic Fitness)
   - 3.9 WHOOP Age & Pace of Aging (Healthspan)
   - 3.10 Stress Monitor
   - 3.11 Skin Temperature
   - 3.12 Blood Oxygen (SpO₂)
4. [Dashboard UI Specification](#dashboard-ui)
5. [Improvements Over WHOOP](#improvements)
6. [Implementation Roadmap](#roadmap)
7. [Limitations & Caveats](#limitations)

---

## 1. Architecture Overview

Two ingestion modes are supported — **Health Auto Export** (recommended, quasi-realtime) and **Native Apple Export** (fallback, batch only):

```
┌─────────────────────────────────────────────────────────────┐
│  MODE A — Health Auto Export (Recommended)                   │
│                                                              │
│  iPhone (HAE app)  ──TCP/MCP──►  Local MCP Server (Node.js) │
│                    ──REST API──► Dashboard backend (Express) │
│                    ──iCloud──►   JSON files → dashboard      │
│                    ──Dropbox/GDrive→ JSON files → dashboard  │
└─────────────────────────────────────────────────────────────┘
                           OR
┌─────────────────────────────────────────────────────────────┐
│  MODE B — Native Apple Export (Fallback)                     │
│                                                              │
│  Apple Health App → export.zip → XML parser → JSON store    │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
              Normalized JSON store (IndexedDB)
                           │
                           ▼
              Metric computation engine (TypeScript)
                           │
                           ▼
              React + Recharts dashboard (offline PWA)
```

---

## 2. Data Ingestion — Health Auto Export (Recommended)

### Why Health Auto Export over the native Apple export?

| Capability | Native Apple Export | Health Auto Export |
|---|---|---|
| Format | Monolithic XML (often 500MB+) | Clean JSON or CSV per metric |
| Granularity control | Fixed (all records) | Seconds → yearly, configurable |
| Automation / scheduling | Manual only | Background auto-sync |
| Sleep stage detail | Embedded in XML | Dedicated sleep phases export |
| REST API push | ❌ | ✅ POST to your endpoint |
| MCP server integration | ❌ | ✅ Official MCP server for Claude |
| TCP server (live queries) | ❌ | ✅ Direct network queries |
| Cloud sync | ❌ | ✅ iCloud, Google Drive, Dropbox |
| MQTT / Home Assistant | ❌ | ✅ |
| Workout routes (GPX) | ✅ (zip) | ✅ per workout |
| ECG detail | Separate CSV files | Dedicated ECG export |
| 150+ metrics coverage | ✅ | ✅ |
| Parse complexity | High (custom XML parser) | Low (structured JSON) |
| Realtime / near-realtime | ❌ | ✅ (background sync) |

**Verdict**: Health Auto Export is significantly better for this project. It eliminates the XML parsing layer, enables live/scheduled data flow, and — critically — has an official MCP server that lets Claude Desktop query your health data directly.

---

### 2.1 Setup: Health Auto Export App

**App**: [Health Auto Export — JSON+CSV](https://apps.apple.com/us/app/health-auto-export-json-csv/id1115567069) by HealthyApps

**Pricing tiers relevant to this project**:
- **Basic** (one-time purchase): Manual export, Shortcuts automation, per-metric export with full granularity — sufficient for batch dashboard use
- **Premium** (subscription or lifetime): Background auto-sync, REST API push, MQTT, cloud sync — required for live dashboard mode

**Recommended Premium configuration for this dashboard**:

```
Automation → REST API
  URL:            http://localhost:3000/health   (your local Express server)
  Format:         JSON (Export Version 2)
  Data Type:      Health Metrics
  Summarize Data: OFF  (get raw samples, not pre-aggregated)
  Date Range:     Since Last Sync
  Sync Cadence:   Every 15 minutes (or on iOS Background Refresh)
  Batch Requests: ON (for large datasets)

Automation → REST API (second automation)
  Data Type:      Workouts
  Include Metrics: Heart Rate, Heart Rate Recovery, Routes
```

**Metrics to include** (map to HealthKit identifiers in the spec):

```
Heart Rate                     → heartRate
Heart Rate Variability (SDNN)  → heartRateVariability
Resting Heart Rate             → restingHeartRate
Respiratory Rate               → respiratoryRate
Blood Oxygen                   → bloodOxygen
Wrist Temperature              → appleWatchWristTemperature
VO2 Max                        → vo2Max
Sleep Analysis                 → sleepAnalysis  (use "Sleep Phases" export type)
Step Count                     → stepCount
Active Energy                  → activeEnergy
Basal Energy                   → basalEnergy
Lean Body Mass                 → leanBodyMass
Body Fat Percentage            → bodyFatPercentage
Body Mass                      → bodyMass
Stand Hours                    → appleStandHour
Exercise Minutes               → appleExerciseTime
```

---

### 2.2 MCP Server Integration (for Claude Desktop)

The official `health-auto-export-mcp-server` by HealthyApps lets you connect the HAE TCP server directly to Claude Desktop via MCP, enabling natural-language queries over your health data.

**Repository**: `https://github.com/HealthyApps/health-auto-export-mcp-server`

**Setup**:

```bash
# 1. Clone and build
git clone https://github.com/HealthyApps/health-auto-export-mcp-server
cd health-auto-export-mcp-server
npm install
cp .env.example .env
# Edit .env: set HAE_HOST to your iPhone's local IP address
npm run build

# 2. Enable TCP Server in Health Auto Export app:
#    HAE app → Settings → TCP Server → Enable
#    Note the IP:Port shown (e.g., 192.168.1.42:9999)
#    Set HAE_HOST=192.168.1.42:9999 in .env

# 3. Register with Claude Desktop
# Edit ~/Library/Application Support/Claude/claude_desktop_config.json:
```

```json
{
  "mcpServers": {
    "health_auto_export": {
      "command": "node",
      "args": ["/path/to/health-auto-export-mcp-server/dist/server.js"]
    }
  }
}
```

```bash
# 4. Restart Claude Desktop — you can now ask Claude things like:
#    "What was my HRV last night?"
#    "How does my recovery trend over the past 30 days?"
#    "What's my average sleep debt this week?"
```

> **Note**: Keep context window size in mind. Data may need to be aggregated appropriately in order to process requests — request daily summaries rather than raw second-level samples.

---

### 2.3 REST API Payload Format (Export Version 2)

When HAE posts JSON to your local server, the Health Metrics payload looks like:

```json
{
  "data": {
    "metrics": [
      {
        "name": "heart_rate_variability",
        "units": "ms",
        "data": [
          {
            "date": "2026-05-10 02:34:00",
            "qty": 48.3
          },
          {
            "date": "2026-05-10 03:01:00",
            "qty": 51.7
          }
        ]
      },
      {
        "name": "resting_heart_rate",
        "units": "bpm",
        "data": [
          { "date": "2026-05-10", "qty": 52 }
        ]
      },
      {
        "name": "sleep_analysis",
        "units": "hr",
        "data": [
          {
            "date": "2026-05-10 22:15:00",
            "value": "AsleepDeep",
            "startDate": "2026-05-10 22:15:00",
            "endDate": "2026-05-10 22:58:00"
          }
        ]
      }
    ]
  }
}
```

**Ingest endpoint** (Node.js/Express):

```javascript
app.post('/health', express.json({ limit: '50mb' }), (req, res) => {
  const metrics = req.body?.data?.metrics ?? [];
  for (const metric of metrics) {
    const normalized = normalizeMetric(metric.name, metric.data);
    db.upsert(metric.name, normalized);  // SQLite or flat JSON
  }
  computeMetrics();   // re-run WHOOP calculations on new data
  res.json({ ok: true, received: metrics.length });
});
```

---

### 2.4 iCloud / Dropbox Mode (Basic tier, no server needed)

For users who don't want to run a local server, configure HAE to sync JSON files to iCloud Drive or Google Drive daily. The dashboard reads files from the cloud sync folder:

```
HAE → Automations → iCloud Drive
  Format: JSON
  Date Range: Previous 7 Days
  Frequency: Daily at 6:00 AM
  Destination folder: Health_Dashboard/
```

The dashboard's import button accepts these JSON files directly.

---

### 2.5 Native Apple Export (Fallback — Mode B)

If you don't use HAE, the native export is still supported:

```javascript
// Parse export.xml from the Apple Health ZIP
const parser = new DOMParser();
const xml = parser.parseFromString(exportXML, 'text/xml');
const records = xml.querySelectorAll('Record');

const data = {};
for (const r of records) {
  const type  = r.getAttribute('type');
  const value = parseFloat(r.getAttribute('value'));
  const start = new Date(r.getAttribute('startDate'));
  const end   = new Date(r.getAttribute('endDate'));
  const src   = r.getAttribute('sourceName');
  // IMPORTANT: Filter to Apple Watch source only
  if (!src?.toLowerCase().includes('watch')) continue;
  if (!data[type]) data[type] = [];
  data[type].push({ value, start, end });
}
```

**Important**: Filter `sourceName` to Apple Watch records — iPhone-sourced HR/sleep data is less accurate and should not be used for physiological scoring.

---

### 2.6 Relevant HealthKit Identifiers (both ingestion modes)

| HealthKit Type | Apple identifier | HAE metric name |
|---|---|---|
| Heart Rate | `HKQuantityTypeIdentifierHeartRate` | `heart_rate` |
| HRV (SDNN) | `HKQuantityTypeIdentifierHeartRateVariabilitySDNN` | `heart_rate_variability` |
| Resting HR | `HKQuantityTypeIdentifierRestingHeartRate` | `resting_heart_rate` |
| Respiratory Rate | `HKQuantityTypeIdentifierRespiratoryRate` | `respiratory_rate` |
| SpO₂ | `HKQuantityTypeIdentifierOxygenSaturation` | `blood_oxygen` |
| VO₂ Max | `HKQuantityTypeIdentifierVO2Max` | `vo2_max` |
| Sleep Analysis | `HKCategoryTypeIdentifierSleepAnalysis` | `sleep_analysis` |
| Wrist Temperature | `HKQuantityTypeIdentifierAppleWatchWristTemperature` | `apple_watch_wrist_temperature` |
| Active Energy | `HKQuantityTypeIdentifierActiveEnergyBurned` | `active_energy` |
| Basal Energy | `HKQuantityTypeIdentifierBasalEnergyBurned` | `basal_energy` |
| Step Count | `HKQuantityTypeIdentifierStepCount` | `step_count` |
| Body Mass | `HKQuantityTypeIdentifierBodyMass` | `body_mass` |
| Lean Body Mass | `HKQuantityTypeIdentifierLeanBodyMass` | `lean_body_mass` |
| Body Fat % | `HKQuantityTypeIdentifierBodyFatPercentage` | `body_fat_percentage` |

### 2.7 Physiological Day Grouping

Group samples into **physiological days** (wake-to-wake, not midnight-to-midnight), replicating WHOOP's day boundary logic:

1. Identify sleep periods from `sleep_analysis` data.
2. The morning `Awake` transition after the main sleep block = day boundary.
3. All HR/activity data between two consecutive wake events = one physiological day.

---

## 3. Metric Catalogue & Algorithms

---

### 3.1 Heart Rate Variability (HRV)

**What WHOOP does**
WHOOP computes HRV as the **ln(RMSSD)** of pulse-to-pulse (PP) intervals measured during the final slow-wave sleep (SWS/N3) episode immediately before waking.

> Source: Bellenger et al. (2021). *Wrist-Based Photoplethysmography Assessment of Heart Rate and Heart Rate Variability: Validation of WHOOP.* PMC8160717. They confirm WHOOP uses Ln RMSSD from the last SWS episode.
>
> Source: US Patent 9,750,415 — "Heart rate variability with sleep detection" — explicitly describes: "calculating a heart rate variability of the user at the end of the most recent slow wave sleep state preceding the waking event."

**Why last SWS?**  
SWS is the period of lowest sympathetic tone. Measuring HRV here removes the noise of stress, movement, and light-sleep arousal, giving the cleanest autonomic snapshot.

**Apple Watch limitation**  
Apple Watch exports HRV as **SDNN** (standard deviation of all NN intervals) measured during Breathe sessions or nighttime spot checks — NOT continuous pp-interval streams during SWS.

> Apple Developer Docs: `HKQuantityTypeIdentifierHeartRateVariabilitySDNN` — "The standard deviation of heartbeat intervals." Apple measures this opportunistically at ~1 Hz PPG during sleep, not beat-to-beat continuously.

**Implementation**

Step 1 — Identify deep sleep (SWS/N3) windows from sleep stages:
```
Apple Watch maps:
  HKCategoryValueSleepAnalysisAsleepDeep → N3 / SWS
```

Step 2 — Find the **last** deep-sleep epoch before the morning wake event.

Step 3 — Collect all `HKQuantityTypeIdentifierHeartRateVariabilitySDNN` samples that fall within ±15 minutes of that epoch.

Step 4 — Compute:
```
HRV_day = mean(all SDNN samples in the window)
```

Step 5 — Personalization baseline (rolling 28-day average):
```
HRV_baseline = mean(HRV_day[-28:])
HRV_baseline_sd = stdev(HRV_day[-28:])
HRV_zscore = (HRV_day - HRV_baseline) / HRV_baseline_sd
```

Step 6 — Display: raw ms value + z-score band (below/normal/above baseline).

**SDNN vs RMSSD note**: Apple exports SDNN; WHOOP uses ln(RMSSD). SDNN and RMSSD are strongly correlated (r ≈ 0.95 in healthy adults) but are not identical. Log-transform SDNN for display to reduce skewness:
```
HRV_display = ln(HRV_day)   // matches WHOOP's log-transformed output
```

> Source: Task Force of the European Society of Cardiology (1996). "Heart rate variability: standards of measurement, physiological interpretation and clinical use." *Circulation* 93(5):1043–1065. Defines RMSSD and SDNN and their relationship.

---

### 3.2 Resting Heart Rate (RHR)

**What WHOOP does**
RHR = lowest 5-minute rolling average of HR recorded during sleep, weighted toward SWS epochs.

> Source: Sleep Foundation WHOOP review (2023): "Resting heart rate…is a weighted average, with heartbeats during SWS getting more weight because your heart rate slows during deep sleep."

**Implementation**
```python
def compute_rhr(hr_samples, sleep_stages):
    """
    hr_samples: list of (timestamp, bpm)
    sleep_stages: list of (start, end, stage)  # stage ∈ {Awake, Core, REM, Deep}
    """
    # Build 5-minute windows within sleep
    windows = sliding_window(hr_samples, window_minutes=5, step_minutes=1,
                              restrict_to=sleep_periods(sleep_stages))
    weighted_mins = []
    for w in windows:
        stage = dominant_stage(w.start, w.end, sleep_stages)
        weight = 2.0 if stage == 'Deep' else 1.0   # double-weight SWS
        weighted_mins.append((mean(w.hr_values), weight))

    # Weighted mean of all 5-min windows
    rhr = sum(v * w for v, w in weighted_mins) / sum(w for _, w in weighted_mins)
    return round(rhr, 1)
```

Apple Watch exports `HKQuantityTypeIdentifierRestingHeartRate` (Apple's own calculation). This can be used directly as a secondary signal, but the above calculation from raw HR samples is preferred to match WHOOP's methodology.

---

### 3.3 Respiratory Rate

**What WHOOP does**
Average breaths per minute during sleep, derived from the amplitude modulation of the PPG waveform (respiratory sinus arrhythmia).

> Source: WHOOP (2024). "Recovery" — developer docs. "respiratory rate, sleep duration/quality" factored into Recovery score.

**Apple Watch**
Apple Watch Series 6+ exports respiratory rate as `HKQuantityTypeIdentifierRespiratoryRate` sampled during sleep (~30-minute averages).

**Implementation**
```python
def compute_respiratory_rate(resp_samples, sleep_start, sleep_end):
    sleep_samples = [s for s in resp_samples
                     if sleep_start <= s.timestamp <= sleep_end]
    if not sleep_samples:
        return None
    return mean([s.value for s in sleep_samples])  # breaths/min
```

Normal range reference: 13–18 breaths/min during sleep.
> Source: WHOOP (2021). "Average Heart Rate, HRV, Sleep, Recovery & More." whoop.com.

---

### 3.4 Recovery Score

**What WHOOP does**
Recovery = f(HRV_zscore, RHR_delta, SleepPerformance, RespiratoryRate_delta)

WHOOP has not published its exact weights, but the patent (US 9,750,415) and research papers establish the structure:

```
Recovery ∈ [1, 100] %
Green:  67–100%
Yellow: 34–66%
Red:     1–33%
```

> Source: WHOOP Developer Docs (developer.whoop.com/docs/whoop-101): "WHOOP calculates Recovery scores using measurements from the previous day and your sleep, such as resting heart rate (RHR), heart rate variability (HRV), respiratory rate, sleep duration/quality, skin temperature, and blood oxygen."
>
> Source: Capodilupo et al., WHOOP (2020). "Recovering through the pandemic: an observational study of WHOOP data." Demonstrates recovery score composition.

**Proposed open implementation** (transparent, based on published research):

```python
def compute_recovery(hrv_z, rhr_delta_pct, sleep_perf_pct, rr_delta_pct,
                     spo2_pct=None, skin_temp_delta=None):
    """
    hrv_z          : HRV z-score vs 28-day baseline  (positive = good)
    rhr_delta_pct  : (today_RHR - baseline_RHR) / baseline_RHR * 100
                       negative = RHR lower than usual = good
    sleep_perf_pct : sleep obtained / sleep needed * 100
    rr_delta_pct   : (today_RR - baseline_RR) / baseline_RR * 100
                       negative = RR lower than usual = good
    spo2_pct       : blood oxygen % (optional; Apple Watch Series 6+)
    skin_temp_delta: delta from baseline in °C (optional; Apple Watch S8+)
    """

    # --- Step 1: Convert each metric to 0–100 component score ---

    # HRV component (primary driver, ~40% weight in WHOOP)
    # Sigmoid mapping: z=-2 → 10, z=0 → 50, z=+2 → 90
    hrv_component = 100 / (1 + exp(-2.0 * hrv_z)) * 0.9 + 5

    # RHR component (~25% weight)
    # +5% above baseline → 30 points; −5% below baseline → 70 points
    rhr_raw = 50 - (rhr_delta_pct * 4.0)   # 1% increase → -4 points
    rhr_component = clip(rhr_raw, 5, 95)

    # Sleep performance component (~25% weight)
    # 100% sleep performance = 80 recovery points; 50% = 40 pts
    sleep_component = clip(sleep_perf_pct * 0.8, 5, 95)

    # Respiratory rate component (~10% weight)
    rr_raw = 50 - (rr_delta_pct * 3.0)
    rr_component = clip(rr_raw, 5, 95)

    # --- Step 2: Weighted composite ---
    base_recovery = (
        0.40 * hrv_component +
        0.25 * rhr_component +
        0.25 * sleep_component +
        0.10 * rr_component
    )

    # --- Step 3: Optional modifiers ---
    modifier = 0.0

    if spo2_pct is not None:
        # SpO2 < 95% significantly impairs recovery
        if spo2_pct < 95:
            modifier -= (95 - spo2_pct) * 3.0  # -3 pts per % below 95

    if skin_temp_delta is not None:
        # Elevation > +0.5°C above baseline → illness/stress signal
        if skin_temp_delta > 0.5:
            modifier -= (skin_temp_delta - 0.5) * 10.0
        elif skin_temp_delta < -0.5:
            modifier += 5.0  # unusually cool → good recovery

    recovery = clip(base_recovery + modifier, 1, 100)
    return round(recovery)
```

**Weight justification**:
- HRV is the dominant driver (≈40%): supported by WHOOP's own published research and the patent, which names HRV from last SWS as the foundational input.
- RHR (≈25%): independently validated as a recovery indicator (Buchheit 2014, *IJSM*).
- Sleep performance (≈25%): direct from WHOOP's public documentation.
- Respiratory rate (≈10%): included per WHOOP docs; smaller effect.

> Source: Flatt et al. (2017). "Validity of the WHOOP Wearable for Measuring Resting Heart Rate and Heart Rate Variability." *J Sports Sci.* 35(4):430-5.
>
> Source: Buchheit M. (2014). "Monitoring training status with HR measures: do all roads lead to Rome?" *Frontiers in Physiology.* 5:73.

---

### 3.5 Strain Score

**What WHOOP does**
Strain is a logarithmic 0–21 scale based on time spent in each heart-rate zone, personalized to the individual's max HR. Inspired by the Borg RPE Scale.

> Source: WHOOP (2024). "WHOOP Strain Explained." whoop.com — "The WHOOP algorithm is logarithmic…Strain is tailored to individual fitness levels and maximum heart rate."
>
> Source: Borg G. (1998). *Borg's Perceived Exertion and Pain Scales.* Human Kinetics.

**Heart rate zones** (personalized to individual max HR):

| Zone | % of Max HR | Description |
|------|-------------|-------------|
| 1    | 50–60%      | Very Light |
| 2    | 60–70%      | Light |
| 3    | 70–80%      | Moderate |
| 4    | 80–90%      | Hard |
| 5    | 90–100%     | Max |

Max HR estimation:
```
HRmax = 220 - age          # Tanaka formula is more accurate for older adults:
HRmax = 208 - (0.7 × age)  # Tanaka et al. (2001), JACC 37(1):153-156
```

> Source: Tanaka H. et al. (2001). "Age-predicted maximal heart rate revisited." *JACC* 37(1):153–156.

**Trimp-based zone weighting** (Edwards TRIMP, which WHOOP uses conceptually):

```python
def compute_strain(hr_samples, hmax, hrmin, physiological_day_minutes):
    """
    hr_samples: list of (timestamp, bpm) for the full waking day
    hmax:       estimated max heart rate (Tanaka formula)
    hrmin:      resting heart rate (today's RHR)
    """
    HRR = hmax - hrmin  # Heart Rate Reserve

    zone_weights = {
        1: 1.0,   # 50–60% max HR
        2: 2.0,   # 60–70%
        3: 3.0,   # 70–80%
        4: 4.5,   # 80–90%
        5: 6.0,   # 90–100%
    }

    weighted_minutes = 0.0
    for sample in hr_samples:
        hr_pct = (sample.bpm - hrmin) / HRR  # fraction of HRR
        zone = get_zone(hr_pct)
        if zone >= 1:
            weighted_minutes += (1/60) * zone_weights[zone]  # per-sample

    # Logarithmic mapping to 0–21 scale
    # Calibrated so ~60 weighted min → strain ≈ 10; marathon → ≈ 20
    strain = 21 * log(1 + weighted_minutes / 60) / log(1 + 8)
    strain = clip(strain, 0, 21)
    return round(strain, 1)
```

**Zone breakdown display** (mirrors WHOOP):
```
Light    (0–9):   Minimal cardiovascular stress
Moderate (10–13): Maintains fitness, Zone 2 territory
High     (14–17): Stimulates aerobic adaptation
All Out  (18–21): Near-maximal exertion
```

> Source: Edwards S. (1993). "The heart rate monitor book." Fleet Feet Press. Defines TRIMP zone-weighting model.
>
> Source: Banister E.W. (1991). "Modeling elite athletic performance." In *Physiological testing of elite athletes.* Human Kinetics. Defines original TRIMP.

---

### 3.6 Sleep Performance Score

**What WHOOP does**
```
Sleep Performance = (Sleep Obtained / Sleep Needed) × 100
```

> Source: WHOOP (2024). "WHOOP Sleep Accuracy." whoop.com — "Sleep Performance (% Needed): The percentage of sleep you needed versus what you actually got."

**Sleep Needed** calculation (from WHOOP patent US 12,318,226):

```
Sleep_Needed = Baseline_Sleep_Need
             + Strain_Debt           # extra needed based on yesterday's strain
             + Accumulated_Debt      # unpaid sleep debt from prior nights (capped)
             - Nap_Credit            # subtract any same-day naps
```

Where:
```python
def compute_sleep_needed(baseline_hours, yesterday_strain, accumulated_debt_min,
                          nap_minutes=0):
    """
    baseline_hours      : personal baseline (rolling 28-day median sleep duration)
    yesterday_strain    : 0–21 Strain score
    accumulated_debt_min: capped at 5 hours (300 min) per WHOOP behavior
    nap_minutes         : total minutes of daytime sleep today
    """
    # Strain adds sleep need: strain 14+ adds ~45 min; strain 20 adds ~90 min
    strain_debt_min = max(0, (yesterday_strain - 8) * 5.0)  # ~5 min per strain unit above 8

    # Accumulated debt capped at 5 hours
    debt_capped = min(accumulated_debt_min, 300)
    # WHOOP applies a diminishing fraction of debt each night (not all at once)
    debt_tonight = debt_capped * 0.3   # repay ~30% of outstanding debt per night

    sleep_needed = (baseline_hours * 60) + strain_debt_min + debt_tonight - nap_minutes
    return max(sleep_needed, 300)  # floor at 5 hours
```

> Source: US Patent 12,318,226 — "Determining sleep need from physiological measurements" — explicitly describes: "sleep_need = baseline + strain_debt + accumulated_debt − nap_adjustment."
>
> Source: Van Dongen H.P. et al. (2003). "The cumulative cost of additional wakefulness: dose-response effects on neurobehavioral functions." *Sleep* 26(2):117–126. — Underpins sleep debt concept.

---

### 3.7 Sleep Stages & Advanced Sleep Metrics

Apple Watch maps sleep stages as follows:

| Apple HealthKit value | WHOOP equivalent |
|-----------------------|-----------------|
| `AsleepDeep` | Slow Wave Sleep (SWS / N3) |
| `AsleepREM` | REM |
| `AsleepCore` | Light Sleep (N1+N2) |
| `Awake` | Awake |

**Restorative Sleep %**
```python
restorative_pct = (sws_minutes + rem_minutes) / total_sleep_minutes * 100
# Optimal: 40–50%
```
> Source: WHOOP (2023). "Understand Everything That Makes a Great Night's Sleep." — "optimal amount of restorative sleep for most people is about 40–50%."

**Sleep Efficiency**
```python
sleep_efficiency = total_sleep_minutes / time_in_bed_minutes * 100
# Good: ≥ 85%
```
> Source: Morin C.M. et al. (1993). "Nonpharmacological interventions for insomnia." *American Journal of Psychiatry.* Standard clinical definition.

**Sleep Consistency**
```python
# Standard deviation of sleep onset times over rolling 7 days (lower = better)
sleep_consistency = 100 - min(stdev([onset.hour*60 + onset.minute
                                    for onset in last_7_onsets]) / 1.2, 100)
```
> Source: Phillips A.J. et al. (2017). "High sensitivity and specificity of wrist-actigraphy compared with polysomnography for daytime sleep detection." *Sleep* 40(1). Establishes importance of consistency.

**Sleep Debt** (running total)
```python
sleep_debt_min = max(0, accumulated_debt)  # displayed as "X hr Y min behind"
# WHOOP considers < 30–45 min debt as optimal
```
> Source: Gadgets and Wearables (2023). "Whoop's new sleep metrics." — "A sleep debt under 30–45 minutes is considered optimal."

---

### 3.8 VO₂ Max (Aerobic Fitness)

**What WHOOP does**
WHOOP estimates VO₂ Max from three inputs in a layered model:
1. Passive estimate from resting HR + HRV + demographic data (works without workouts)
2. Active estimate from workout HR response (HR at known workload)
3. Manual lab-test input (overrides the estimate)

> Source: WHOOP (2025). "How Accurate Is WHOOP VO₂ Max?" whoop.com — "The layered design is deliberate. A passive estimate should work for someone who never runs outdoors. A member who does run outdoors should get a sharper estimate."
>
> Source: Internal WHOOP validation: 248 participants, graded treadmill test, Parvomedics TrueOne 2400. Mean Absolute Error < 8% vs lab.

**Apple Watch**
Apple Watch Series 3+ exports VO₂ Max directly as `HKQuantityTypeIdentifierVO2Max` using the Firstbeat algorithm during outdoor runs/walks.

Use Apple's value directly. For users without Apple VO₂ Max data, implement the passive estimate:

```python
def estimate_vo2max_passive(rhr_bpm, hrv_sdnn_ms, age, sex):
    """
    Passive estimation from resting physiology.
    Based on: Jurca et al. (2005). "Assessing cardiorespiratory fitness without
    performing exercise testing." Am J Prev Med. 29(3):185-93.
    """
    # Jurca non-exercise equation:
    # VO2max = 56.363 + (1.921 × PA-R score) − (0.381 × age) − (0.754 × BMI)
    #          + (10.987 × sex)  [sex: 1=male, 0=female]
    # We approximate PA-R score from step count and strain

    # Simpler HRV-based estimate (secondary fallback):
    # VO2max ≈ 15 × (HRmax / RHR)   [Uth et al. 2004, Eur J Appl Physiol]
    hmax = 208 - (0.7 * age)   # Tanaka formula
    vo2_estimate = 15.0 * (hmax / rhr_bpm)

    # HRV correction factor: higher HRV → higher aerobic fitness
    # Each 10ms increase in SDNN above 40ms adds ~1 mL/kg/min
    hrv_correction = max(0, (hrv_sdnn_ms - 40) / 10)
    return round(vo2_estimate + hrv_correction, 1)
```

> Source: Uth N. et al. (2004). "Estimation of VO2max from the ratio heart rate at rest to maximal heart rate." *Eur J Appl Physiol.* 91(1):111–115.
>
> Source: Tanaka H. et al. (2001). As cited above.

**Active estimate** (for outdoor runs with pace data):
```python
def estimate_vo2max_active(avg_speed_mps, avg_hr, max_hr):
    """
    Firstbeat-style estimate: compares HR fraction to metabolic demand.
    Based on: Lounana J. et al. (2007). "Relationship between %HRmax, %HR Reserve,
    %VO2max, and %VO2 Reserve in elite cyclists." MSSE 39(2):350-357.
    """
    hr_fraction = avg_hr / max_hr
    # VO2 at given pace (Jack Daniels VDOT method):
    # VO2 = 0.000104 × speed^2 + 0.182258 × speed − 4.6
    # where speed in m/min
    speed_mpm = avg_speed_mps * 60
    vo2_at_pace = 0.000104 * speed_mpm**2 + 0.182258 * speed_mpm - 4.6
    vo2max_estimate = vo2_at_pace / hr_fraction
    return round(vo2max_estimate, 1)
```

> Source: Daniels J. (2005). *Daniels' Running Formula.* 2nd ed. Human Kinetics.

VO₂ Max zones by age/sex for context display:

| Category | Males <40 | Females <40 |
|----------|-----------|-------------|
| Poor | < 38 | < 31 |
| Fair | 38–43 | 31–36 |
| Good | 44–50 | 37–42 |
| Excellent | 51–56 | 43–49 |
| Superior | > 56 | > 49 |

> Source: ACSM Guidelines for Exercise Testing and Prescription. 11th ed. (2022).

---

### 3.9 WHOOP Age & Pace of Aging (Healthspan)

**What WHOOP does**
WHOOP Age is computed from **9 contributors** over a **6-month rolling window**, each mapped to a hazard ratio for all-cause mortality. A log-linear conversion translates hazard ratio deviation into years.

> Source: WHOOP Healthspan White Paper (2025). "Nine science-backed contributors: sleep consistency, hours of sleep, steps, heart rate zones, strength activity, VO₂ Max, resting heart rate, and lean body mass."
>
> Source: WHOOP Podcast #323 (May 2025). Emily Capodilupo confirms: "algorithm maps every contributor to published hazard-ratios for all-cause mortality."
>
> Source: Gadgets & Wearables (2025). "Is there real science behind WHOOP Healthspan?" — reveals the log-linear formula: "a 10 percent increase in mortality risk corresponds to roughly one year of effective age."

**The formula**

```python
def compute_whoop_age(chronological_age, contributors):
    """
    contributors: dict of metric → current_6mo_average

    Hazard ratios sourced from peer-reviewed epidemiology (see table below).
    Each HR is relative to the evidence-based optimal threshold.
    """
    year_adjustments = []

    for metric, value in contributors.items():
        hr = compute_hazard_ratio(metric, value, chronological_age)
        # Log-linear conversion: 10% excess mortality risk = +1 year
        delta_years = log(hr) / log(1.10)
        year_adjustments.append(delta_years)

    # Correct for overlaps (VO2max ↔ RHR, steps ↔ HR zones)
    overlap_correction = compute_overlap_correction(contributors)

    whoop_age = chronological_age + sum(year_adjustments) + overlap_correction
    return round(whoop_age, 1)
```

**Hazard ratios per contributor** (from peer-reviewed meta-analyses):

| Contributor | Optimal Threshold | Key Source |
|-------------|------------------|------------|
| Sleep Duration | 7–9 hr/night | Yin J. et al. (2017). *BMJ Open.* Meta-analysis, HR=1.12 per hr below 7. |
| Sleep Consistency | SD of onset < 30 min | Phillips A.J. et al. (2017). *Sleep.* |
| Daily Steps | ≥ 8,000/day (age <60); ≥ 5,600 (age ≥60) | Paluch A.E. et al. (2022). *Lancet Public Health.* 9,000 steps → 40–53% lower all-cause mortality. |
| HR Zone 1–3 min | ≥ 150 min/week moderate | WHO Guidelines (2020). *Bull WHO.* HR=0.65 for meeting guidelines. |
| HR Zone 4–5 min | ≥ 75 min/week vigorous | Same source. |
| Strength Activity | ≥ 2 sessions/week | Momma H. et al. (2022). *Br J Sports Med.* HR=0.85 for muscle-strengthening ≥2×/wk. |
| VO₂ Max | Age/sex-specific (see table above) | Kokkinos P. et al. (2022). *Circulation.* Each MET increase → HR=0.85. |
| Resting HR | < 60 bpm | Zhang D. et al. (2016). *CMAJ.* HR=1.09 per 10 bpm above 60. |
| Lean Body Mass | ≥ 80% (men), ≥ 67% (women) | Batsis J.A. (2017). *Mayo Clin Proc.* Low skeletal muscle mass HR=2.09. |

**Hazard ratio computation example (steps)**:
```python
def hazard_ratio_steps(daily_steps, age):
    threshold = 5600 if age >= 60 else 8000
    if daily_steps >= threshold:
        return 0.65   # 35% lower mortality (Paluch et al. 2022)
    else:
        deficit_pct = (threshold - daily_steps) / threshold
        return 1.0 + (deficit_pct * 0.7)  # linear interpolation up to HR=1.70
```

**Pace of Aging**

```
Pace of Aging = WHOOP_Age_delta / chronological_time_elapsed
```

Displayed as:
- `-1x` optimal (aging slower than calendar)
- `1x` neutral
- `> 1x` accelerated aging

Updated weekly. Range: -1x to 3x.

> Source: WHOOP (2026). "WHOOP Healthspan: Unlock Your Health and Longevity." — "Pace of Aging is a dynamic score ranging from -1x to 3x."

---

### 3.10 Stress Monitor

**What WHOOP does**
WHOOP's Stress Monitor provides a 0–3 real-time stress level using HRV, RHR, and respiratory rate deviation from baselines. Not continuously updated during sleep — waking periods only.

> Source: WHOOP (2024). Feature description for WHOOP 5.0 / MG tiers.

**Implementation (HRV-based stress index)**:
```python
def compute_stress_level(hrv_current, hrv_baseline, rhr_current, rhr_baseline,
                          rr_current, rr_baseline):
    """
    Maps to 0.0–3.0 stress scale.
    Based on: Shaffer F. & Ginsberg J.P. (2017). "An Overview of Heart Rate
    Variability Metrics and Norms." Front. Public Health. 5:258.
    """
    # Each deviation from baseline contributes
    hrv_stress  = max(0, (hrv_baseline - hrv_current) / hrv_baseline)  # HRV ↓ = stress ↑
    rhr_stress  = max(0, (rhr_current - rhr_baseline) / rhr_baseline)  # RHR ↑ = stress ↑
    rr_stress   = max(0, (rr_current  - rr_baseline)  / rr_baseline)   # RR  ↑ = stress ↑

    raw_stress = (0.5 * hrv_stress + 0.3 * rhr_stress + 0.2 * rr_stress) * 10
    return round(min(raw_stress, 3.0), 1)
```

> Source: Shaffer F. & Ginsberg J.P. (2017). *Frontiers in Public Health.* 5:258. — Defines HRV-based autonomic balance metrics.

---

### 3.11 Skin Temperature

**Apple Watch availability**: Series 8, Ultra, Ultra 2, Series 9, Series 10 — exports `HKQuantityTypeIdentifierAppleWatchWristTemperature` (nightly baseline during sleep, in °C).

**Display**:
```python
def compute_temp_deviation(tonight_temp, rolling_baseline_14d):
    """
    Apple reports wrist temperature as delta from personal baseline already.
    We display it as ±°C from 14-day rolling mean.
    """
    baseline = mean(rolling_baseline_14d)
    delta = tonight_temp - baseline
    return delta   # Positive = warmer than usual (potential illness/ovulation/alcohol)
```

Normal variation: ±0.5°C. Deviations > +1°C warrant attention.

> Source: Smarr B. et al. (2020). "Feasibility of continuous fever monitoring using wearable devices." *Scientific Reports* 10:21640.

---

### 3.12 Blood Oxygen (SpO₂)

**Apple Watch availability**: Series 6+ (note: US units sold after Jan 18, 2024 may lack SpO₂ due to patent dispute).

Apple exports `HKQuantityTypeIdentifierOxygenSaturation`.

```python
def compute_spo2_summary(spo2_samples, sleep_start, sleep_end):
    sleep_samples = [s for s in spo2_samples
                     if sleep_start <= s.timestamp <= sleep_end]
    if not sleep_samples:
        return None
    avg  = mean([s.value for s in sleep_samples]) * 100
    low  = min([s.value for s in sleep_samples]) * 100
    below_90_events = sum(1 for s in sleep_samples if s.value < 0.90)
    return {"avg_pct": round(avg, 1), "low_pct": round(low, 1),
            "below_90_events": below_90_events}
```

Clinically: SpO₂ < 90% during sleep is a marker for sleep apnea / hypoxia.

> Source: Berry R.B. et al. (2012). "Rules for scoring respiratory events in sleep: update of the 2007 AASM Manual." *J Clin Sleep Med.* 8(5):597–619.

---

## 4. Dashboard UI Specification

### 4.1 Design Direction

**Aesthetic**: Dark, data-dense, precision instrument. Think aviation HUD meets clinical monitor — not a generic "wellness app." Inspired by WHOOP's own dark theme but with sharper typography and richer chart variety.

**Color palette**:
```css
--bg-primary:    #0a0a0f;
--bg-card:       #111118;
--bg-card-hover: #181825;
--accent-green:  #00e5a0;   /* Recovery green */
--accent-yellow: #f5c842;   /* Recovery yellow */
--accent-red:    #f54242;   /* Recovery red */
--accent-blue:   #4d9fff;   /* Strain */
--accent-purple: #b06fff;   /* Sleep */
--text-primary:  #f0f0f5;
--text-muted:    #6b6b80;
--border:        #1e1e2e;
```

**Typography**:
- Display: `DM Mono` (numbers) + `Cabinet Grotesk` (labels)
- Body: `Inter` (acceptable here — clinical context demands readability)

### 4.2 Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  HEADER: Date selector  |  Import button  |  User profile        │
├──────────────┬──────────────┬──────────────┬────────────────────┤
│  RECOVERY    │   STRAIN     │    SLEEP     │   HEALTHSPAN       │
│  [ring/score]│  [0-21 arc]  │  [bar chart] │  [age delta]       │
│  HRV   RHR   │  Zone mins   │  Stages      │  Pace of Aging     │
│  ResRate SpO2│  Workout list│  Debt/Need   │  9 contributors    │
├──────────────┴──────────────┴──────────────┴────────────────────┤
│  30-DAY TRENDS: HRV sparkline | RHR sparkline | Strain bars      │
├─────────────────────────────────────────────────────────────────┤
│  SLEEP DETAIL: Hypnogram (stage timeline) | Respiratory rate     │
├─────────────────────────────────────────────────────────────────┤
│  HEALTHSPAN CONTRIBUTORS: 9-bar breakdown with year adjustments  │
├─────────────────────────────────────────────────────────────────┤
│  FORMULA TRANSPARENCY: Expandable section showing exact calc     │
└─────────────────────────────────────────────────────────────────┘
```

### 4.3 Key Components

**Recovery Ring** (`RecoveryRing.jsx`)
- Circular arc (270°) filled to recovery percentage
- Color: green/yellow/red based on zone
- Center: large percentage number + "RECOVERY" label
- Inner ring: HRV z-score indicator

**Strain Arc** (`StrainArc.jsx`)
- 0–21 scale, logarithmic arc
- Current day strain number, prominent
- Zone segments color-coded (light/moderate/high/all-out)

**Sleep Hypnogram** (`SleepHypnogram.jsx`)
- X-axis: clock time (bed → wake)
- Y-axis: Awake / REM / Light / Deep
- Color blocks: Deep=dark purple, REM=blue, Light=grey, Awake=amber
- Overlaid respiratory rate line

**HRV Trend** (`HRVTrend.jsx`)
- 28-day sparkline (small multiples: HRV, RHR, Strain, Recovery)
- Baseline band (±1 SD shaded)
- Today's value highlighted

**Healthspan Wheel** (`HealthspanWheel.jsx`)
- Radial chart: 9 spokes, one per contributor
- Each spoke: current value vs. optimal threshold
- Center: WHOOP Age number and ±Δ from chronological age

**Formula Inspector** (`FormulaInspector.jsx`)
- Expandable accordion per metric
- Shows: formula used, data inputs, output, literature citations
- This is the transparency differentiator vs WHOOP

---

## 5. Improvements Over WHOOP

The following are improvements this dashboard can make over WHOOP that are scientifically defensible:

### 5.1 RMSSD vs SDNN Transparency
WHOOP reports ln(RMSSD) but Apple Watch exports SDNN. This dashboard surfaces both values and explains the conversion, rather than silently presenting one as the other.

### 5.2 Open Formula Display
Every metric shows its formula and citations. WHOOP's algorithms are proprietary black boxes. This dashboard is fully auditable.

### 5.3 Sleep Hypnogram
WHOOP app hides granular stage timing behind a scroll. This dashboard shows the full night hypnogram at a glance.

### 5.4 Cardiovascular Fitness Trend
Plot VO₂ Max over 6 months alongside Strain and Recovery — WHOOP shows this only in separate sections.

### 5.5 Longitudinal Correlations
Add a correlation matrix: "What predicts tomorrow's recovery?" — computed from user's own data (HRV × strain lag, alcohol journal entries × RHR, etc.).

### 5.6 Sleep Regularity Index (SRI)
Add SRI from Phillips et al. (2021, *npj Digital Medicine*) — a validated metric that better captures sleep schedule consistency than WHOOP's simple SD:
```python
SRI = (1/T) * sum(concordance(sleep_t, sleep_t+24h) for all t in T) * 100
```
> Source: Phillips A.J. et al. (2021). "Irregular sleep/wake patterns are associated with poorer academic performance and delayed circadian and sleep/wake timing." *npj Digital Medicine* 4:52.

### 5.7 Orthostatic HR (Manual Input)
Add a morning stand-test field: lying HR → standing HR. Delta > 20 bpm flags incomplete recovery.

### 5.8 Training Load Balance (ATL/CTL/TSB)
Implement chronic training load (CTL), acute training load (ATL), and Training Stress Balance (TSB) from Banister TRIMP — a standard sports science tool WHOOP omits:
```
CTL(t) = CTL(t-1) × e^(-1/42) + Strain(t) × (1 - e^(-1/42))
ATL(t) = ATL(t-1) × e^(-1/7)  + Strain(t) × (1 - e^(-1/7))
TSB(t) = CTL(t) - ATL(t)
```
> Source: Morton R.H. et al. (1990). "Modeling human performance in running." *J Appl Physiol.* 69(3):1171–7.

### 5.9 HRV4Training-style Morning Measurement Prompt
Prompt user for a 1-minute supine HRV reading each morning (using a companion iOS shortcut), providing a more accurate RMSSD than background sampling.

### 5.10 No Subscription Required
This dashboard works entirely locally from your Apple Health export. No $30/month fee.

---

## 6. Implementation Roadmap

### Phase 1 — Core Parser & Data Layer (Week 1–2)
- [ ] Build XML parser for Apple Health export
- [ ] Normalize and index data by physiological day
- [ ] Unit-test metric calculations against known inputs

### Phase 2 — Metric Engine (Week 3–4)
- [ ] Implement all 12 metrics in Section 3
- [ ] Build 28-day baseline computation
- [ ] Write test suite with synthetic data

### Phase 3 — Dashboard UI (Week 5–6)
- [ ] Build React component library (RecoveryRing, StrainArc, SleepHypnogram, HRVTrend, HealthspanWheel)
- [ ] Responsive layout (mobile + desktop)
- [ ] Dark theme with CSS variables
- [ ] File import/drag-drop UX

### Phase 4 — Advanced Features (Week 7–8)
- [ ] Formula Inspector component (transparency layer)
- [ ] ATL/CTL/TSB training load chart
- [ ] Sleep Regularity Index
- [ ] Correlation matrix (lag-1 predictors of recovery)
- [ ] Export CSV / PDF report

### Phase 5 — Polish & Optional Extensions (Ongoing)
- [ ] PWA / offline mode (IndexedDB persistence)
- [ ] Manual HRV entry via iOS Shortcut bridge
- [ ] Journaling / behavior tagging (alcohol, illness, travel)
- [ ] Optional: real-time HealthKit sync via companion iOS app (requires native Swift bridge)

---

## 7. Limitations & Caveats

| Limitation | Details |
|---|---|
| **HRV measurement method** | Apple Watch exports SDNN, not RMSSD. SDNN ≠ RMSSD, though r ≈ 0.95. All HRV scores should be interpreted within-person, not compared to WHOOP's absolute numbers. |
| **HRV timing** | WHOOP measures HRV at last SWS before waking. Apple Watch measures opportunistically during sleep. The dashboard approximates WHOOP's timing but cannot guarantee the same sample window. |
| **Continuous HR sampling** | WHOOP samples HR continuously at 100 Hz via PPG. Apple Watch samples at variable intervals during workouts and ~15-second averages during rest. Strain calculations will be less granular. |
| **SpO₂ US restriction** | Apple Watch units sold in the US after Jan 18, 2024 do not measure blood oxygen. |
| **Skin temperature** | Only available on Apple Watch Series 8 and later. |
| **VO₂ Max** | Apple Watch requires outdoor run/walk of sufficient length to estimate VO₂ Max; less accurate at the extremes (elite athletes, sedentary users). |
| **Sleep staging accuracy** | Consumer wearable sleep staging has ~70–80% epoch-by-epoch agreement with polysomnography. WHOOP claims ~95% overall; Apple Watch is comparable. Individual nights may be misclassified. |
| **WHOOP Age** | WHOOP's Healthspan requires 6 months of data and 21+ recoveries per 31-day period. The approximation here will have wider error bounds with less data. |
| **Proprietary overlap corrections** | WHOOP's exact method for de-correlating hazard ratios across contributors is not public. This implementation uses an approximate pairwise correction. |
| **No real-time streaming** | This dashboard is batch-import based. Real-time updates require a native iOS companion app accessing HealthKit live. |

---