# OpenWhoop

**Apple Watch × WHOOP Dashboard** — open-source health metrics with full algorithmic transparency.

Every formula is cited. No black boxes. No subscription.

---

## What is this?

OpenWhoop ingests Apple Watch data (via Health Auto Export or native Apple Health export) and replicates every WHOOP metric with sourced algorithms:

- **Recovery Score** — HRV z-score + RHR delta + sleep performance + respiratory rate
- **Strain Score** — Edwards TRIMP logarithmic 0–21 scale, personalized HR zones
- **HRV** — SDNN from last SWS epoch, ln-transformed to match WHOOP's display
- **Sleep Performance** — obtained vs. needed (patent formula), stage breakdown, debt
- **WHOOP Age** — 9 hazard-ratio contributors mapped to biological age delta
- **ATL / CTL / TSB** — Banister training load (not in WHOOP)
- **Sleep Regularity Index** — Phillips et al. (2021) (not in WHOOP)
- **Stress Monitor**, **SpO₂**, **Skin Temperature**, **VO₂ Max**, **Respiratory Rate**

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  MODE A — Health Auto Export (Live, recommended)             │
│                                                              │
│  iPhone (HAE app)  ──REST POST──► Backend (Express :3001)   │
│                                       │                      │
│                                   SQLite DB                  │
│                                       │                      │
│                                   Metric Engine              │
│                                       │                      │
│  Browser  ◄──── GET /metrics ─────────┘                     │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  MODE B — Apple Health XML Export (Batch, offline)           │
│                                                              │
│  Health App → export.zip → Import button → Browser parse    │
│                                   │                          │
│                              IndexedDB (offline PWA)         │
└─────────────────────────────────────────────────────────────┘
```

```
frontend/          React + Vite + TypeScript + Tailwind + Recharts
  src/
    components/    UI: RecoveryRing, StrainArc, SleepHypnogram, HRVTrend,
                       HealthspanWheel, FormulaInspector, TrainingLoadChart
    lib/
      parser/      Apple XML parser, HAE JSON parser, physiological day grouper
      metrics/     HRV, RHR, recovery, strain, sleep, VO₂ Max, healthspan,
                   stress, SpO₂, temp, ATL/CTL/TSB
      storage/     IndexedDB persistence
    types/         Shared TypeScript types

backend/           Express + TypeScript + better-sqlite3
  src/
    db/            SQLite schema (WAL mode) + typed query helpers
    metrics/       HAE normalizer, server-side compute engine
    routes/        /health  /metrics  /upload  /status
    middleware/    Error handler
```

---

## Quick Start

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9
- Apple Watch paired to iPhone (Series 4+ for most metrics; Series 6+ for SpO₂; Series 8+ for skin temp)

### Install

```bash
git clone <repo-url>
cd OpenWhoop
npm run install:all
```

### Run (development)

```bash
# Both frontend + backend in one terminal
npm run dev

# Or separately
npm run backend    # http://localhost:3001
npm run frontend   # http://localhost:5173
```

Open **http://localhost:5173** — demo data loads automatically.

---

## Data Ingestion

### Option A — Health Auto Export (Recommended, quasi-realtime)

This is the **live sync** path. Your Apple Watch data flows to OpenWhoop every 15 minutes while your iPhone and Mac are on the same Wi-Fi network.

**App required**: [Health Auto Export — JSON+CSV](https://apps.apple.com/us/app/health-auto-export-json-csv/id1115567069)
> Basic plan is free. **Premium** ($4.99/yr) is required for automatic background sync. The manual "Export Now" button works on the free tier.

#### Step 1 — Find your Mac's local IP address

Your iPhone needs to reach the backend running on your Mac. They must be on the **same Wi-Fi network**.

- macOS: **System Settings → Wi-Fi → (your network) → Details → IP Address**
- Or run in Terminal: `ipconfig getifaddr en0`

Write it down — you'll need it in Step 3. Example: `192.168.1.42`

#### Step 2 — Start the OpenWhoop backend

```bash
cd OpenWhoop
npm run backend    # starts Express on http://localhost:3001
```

Verify it's reachable from your Mac first:
```bash
curl http://localhost:3001/status
# should return {"status":"ok",...}
```

#### Step 3 — Configure Health Auto Export (Metrics automation)

1. Open **Health Auto Export** on your iPhone
2. Tap **Automations** (bottom tab) → **+** (top right) → **REST API**
3. Set the following:

   | Field | Value |
   |-------|-------|
   | **Name** | OpenWhoop Metrics |
   | **URL** | `http://192.168.1.42:3001/health` ← use your Mac's IP |
   | **Method** | POST |
   | **Format** | JSON — Export Version 2 |
   | **Data Type** | Health Metrics |
   | **Summarize Data** | **OFF** — must be raw samples, not daily summaries |
   | **Date Range** | Since Last Sync |
   | **Sync Cadence** | Every 15 minutes |
   | **Batch Requests** | ON |

4. Under **Metrics**, tap the list and enable all of these:
   - **Heart Rate** (`heart_rate`)
   - **Heart Rate Variability** — SDNN (`heart_rate_variability_sdnn`)
   - **Resting Heart Rate** (`resting_heart_rate`)
   - **Respiratory Rate** (`respiratory_rate`)
   - **Blood Oxygen Saturation** (`oxygen_saturation`) ← Series 6+ / not all US units post-Jan 2024
   - **Wrist Temperature** (`wrist_temperature`) ← Series 8 / Ultra only
   - **VO₂ Max** (`vo2_max`)
   - **Sleep Analysis** — set export type to **Sleep Phases** (not just Sleep/Awake)
   - **Step Count** (`step_count`)
   - **Active Energy Burned** (`active_energy`)
   - **Basal Energy Burned** (`basal_energy_burned`)
   - **Lean Body Mass** (`lean_body_mass`) ← optional, for Healthspan
   - **Body Fat Percentage** (`body_fat_percentage`) ← optional
   - **Body Mass** (`weight_body_mass`) ← optional

5. Tap **Done / Save**
6. Tap **Export Now** to do the first full historical sync (this may take a minute for large histories)

#### Step 4 — Add a Workouts automation (for strain accuracy)

1. In Automations, tap **+** → **REST API** again
2. Configure:

   | Field | Value |
   |-------|-------|
   | **Name** | OpenWhoop Workouts |
   | **URL** | `http://192.168.1.42:3001/health` ← same URL |
   | **Format** | JSON — Export Version 2 |
   | **Data Type** | Workouts |
   | **Include Heart Rate Samples** | **ON** |
   | **Date Range** | Since Last Sync |
   | **Sync Cadence** | Every 15 minutes |

3. Save and tap **Export Now**

> Without workout heart rate samples, strain is computed from passive background heart rate only — accuracy is lower for high-intensity activities.

#### Step 5 — Verify the connection

After tapping Export Now, check the backend received the data:

```bash
curl http://localhost:3001/status
```

```json
{
  "status": "ok",
  "dbSamples": 15420,
  "computedDays": 45,
  "lastIngest": "2026-05-10T14:30:00.000Z"
}
```

`dbSamples > 0` and a recent `lastIngest` confirm it's working. Refresh the dashboard at `http://localhost:5173` — it will automatically pull from the backend if it detects data.

#### Troubleshooting

| Problem | Fix |
|---------|-----|
| Export Now shows error / times out | Check Mac IP is correct; confirm backend is running (`curl localhost:3001/status`) |
| iPhone can't reach Mac | Ensure both are on the same Wi-Fi; check Mac firewall (System Settings → Privacy & Security → Firewall → allow incoming connections for Node) |
| `dbSamples` stays 0 | Check backend logs for parse errors; confirm Format is JSON Export Version 2 |
| Sleep metrics missing | Confirm Sleep Analysis metric is set to **Sleep Phases** not just Sleep |
| HRV shows `—` | Apple Watch needs to have taken SDNN readings — check Apple Health app directly |
| Backend restarts lose data | Data is persisted in SQLite (`backend/data/openwhoop.db`) and survives restarts |

---

### Option B — Native Apple Health Export (Batch)

1. Open **Health** app on iPhone
2. Tap your **profile photo** (top right)
3. Scroll down → **Export All Health Data**
4. Share the `export.zip` to your Mac
5. In the dashboard, click **↑ Import** → drag the `.zip` or `.xml` file

The dashboard parses the XML in-browser (client-side only, no upload to any server).
For large exports (>100 MB), the backend upload route handles it server-side — faster and keeps the browser responsive.

---

## Environment Configuration

```bash
cd backend
cp .env.example .env
```

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Backend listen port |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | CORS allowed origin |
| `DATA_DIR` | `./data` | SQLite database directory |
| `USER_AGE` | `32` | Age used for HRmax (Tanaka formula) |
| `USER_SEX` | `male` | Sex used for VO₂ Max categories and Healthspan |

---

## Backend API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/status` | Health check — uptime, DB row counts, last ingest time |
| `POST` | `/health` | HAE metric push endpoint (JSON, up to 50 MB) |
| `POST` | `/upload` | Apple Health XML upload (raw text, up to 500 MB) |
| `GET` | `/metrics` | All computed daily metrics. Optional: `?from=YYYY-MM-DD&to=YYYY-MM-DD` |
| `GET` | `/metrics/:date` | Single day metrics for `YYYY-MM-DD` |
| `POST` | `/metrics/recompute` | Trigger full recompute from raw samples |
| `GET` | `/metrics/export/csv` | Download all metrics as CSV |

### Example: check backend

```bash
curl http://localhost:3001/status
```

```json
{
  "status": "ok",
  "uptime": 142,
  "dbSamples": 48391,
  "computedDays": 87,
  "lastIngest": "2026-05-10T09:14:22.000Z"
}
```

### Example: manual HAE test push

```bash
curl -X POST http://localhost:3001/health \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "metrics": [{
        "name": "heart_rate_variability",
        "units": "ms",
        "data": [{ "date": "2026-05-10 03:00:00", "qty": 48.3 }]
      }]
    }
  }'
```

---

## Metrics & Algorithms

Every metric cites peer-reviewed sources. Expand the **Formula Transparency** section in the dashboard to see the exact calculation for the selected day.

### Heart Rate Variability (HRV)

Apple Watch exports **SDNN** (`HKQuantityTypeIdentifierHeartRateVariabilitySDNN`). WHOOP uses **ln(RMSSD)** from the last slow-wave sleep episode before waking.

```
1. Identify last Deep (SWS/N3) epoch from sleep stages
2. Collect SDNN samples within ±15 min of that epoch
3. HRV_day = mean(window samples)
4. HRV_display = ln(HRV_day)          ← matches WHOOP's log scale
5. Z-score vs. rolling 28-day baseline
```

> Bellenger et al. (2021) PMC8160717 · US Patent 9,750,415 · ESC Task Force (1996) Circulation 93(5)

SDNN ≠ RMSSD (r ≈ 0.95 in healthy adults). Values are within-person comparable, not directly comparable to WHOOP's absolute numbers.

---

### Resting Heart Rate (RHR)

```
Sliding 5-minute windows across sleep period
Weight = 2.0 for Deep sleep windows, 1.0 otherwise
RHR = weighted_mean(all windows)
```

> Sleep Foundation WHOOP review (2023) · Buchheit (2014) Front Physiology 5:73

---

### Recovery Score

```
hrv_component   = sigmoid(hrv_z, k=2) × 90 + 5        [40% weight]
rhr_component   = 50 − rhr_delta_pct × 4              [25% weight]
sleep_component = sleep_performance_pct × 0.8          [25% weight]
rr_component    = 50 − rr_delta_pct × 3               [10% weight]

base = 0.40×hrv + 0.25×rhr + 0.25×sleep + 0.10×rr

modifier:
  SpO₂ < 95% → −3 pts per % below 95
  skin_temp > +0.5°C → −10 pts per °C above threshold

recovery = clip(base + modifier, 1, 100)
```

Zones: Green ≥67 · Yellow 34–66 · Red ≤33

> WHOOP Developer Docs · US Patent 9,750,415 · Flatt et al. (2017) J Sports Sci 35(4)

---

### Strain Score (0–21)

```
HRmax = 208 − 0.7 × age                    (Tanaka formula)
HRR   = HRmax − RHR

Zone weights: Z1=1.0  Z2=2.0  Z3=3.0  Z4=4.5  Z5=6.0

weighted_mins = Σ(sample_duration_min × zone_weight)

strain = 21 × ln(1 + weighted_mins/60) / ln(9)
```

> WHOOP (2024) "Strain Explained" · Edwards (1993) Heart Rate Monitor Book
> Tanaka et al. (2001) JACC 37(1) · Banister (1991)

---

### Sleep Performance

```
Sleep_Needed = baseline_hours×60
             + max(0, (yesterday_strain − 8) × 5)   ← strain debt
             + min(accumulated_debt, 300) × 0.30     ← 30% of capped debt
             − nap_minutes

Performance = total_sleep / sleep_needed × 100
```

> US Patent 12,318,226 · Van Dongen et al. (2003) Sleep 26(2)

---

### WHOOP Age (Healthspan)

9 contributors → hazard ratios → year adjustments:

```
Δ_years = ln(hazard_ratio) / ln(1.10)    ← 10% excess mortality = +1 year
WHOOP_Age = chronological_age + Σ(Δ_years) + overlap_correction
```

| Contributor | Optimal | Source |
|------------|---------|--------|
| Sleep duration | 7–9 hr | Yin et al. (2017) BMJ Open |
| Sleep consistency | SD onset <30 min | Phillips et al. (2017) Sleep |
| Daily steps | ≥8,000 (<60yr), ≥5,600 (≥60yr) | Paluch et al. (2022) Lancet Public Health |
| Moderate activity | ≥150 min/wk | WHO Guidelines (2020) |
| Vigorous activity | ≥75 min/wk | WHO Guidelines (2020) |
| Strength training | ≥2 sessions/wk | Momma et al. (2022) Br J Sports Med |
| VO₂ Max | Age/sex table | Kokkinos et al. (2022) Circulation |
| Resting HR | <60 bpm | Zhang et al. (2016) CMAJ |
| Lean body mass | ≥80% (M), ≥67% (F) | Batsis (2017) Mayo Clin Proc |

---

### Training Load (ATL / CTL / TSB)

Not in WHOOP — implements Banister TRIMP performance management:

```
CTL(t) = CTL(t-1) × e^(−1/42) + Strain(t) × (1 − e^(−1/42))   ← 42-day fitness
ATL(t) = ATL(t-1) × e^(−1/7)  + Strain(t) × (1 − e^(−1/7))    ← 7-day fatigue
TSB(t) = CTL(t) − ATL(t)                                         ← form

TSB > 0   → fresh (positive form, ready to race/test)
TSB −5–0  → neutral
TSB < −10 → fatigued (high training load, incomplete recovery)
```

> Morton et al. (1990) J Appl Physiol 69(3) · Banister (1991)

---

## Limitations

| Limitation | Detail |
|------------|--------|
| **HRV method** | Apple exports SDNN; WHOOP uses ln(RMSSD). r ≈ 0.95 but not identical. Compare within-person only. |
| **HRV timing** | WHOOP: last SWS episode. Apple Watch: opportunistic background sampling. Dashboard approximates but cannot guarantee the same window. |
| **HR sampling rate** | WHOOP: 100 Hz continuous PPG. Apple Watch: ~15s averages at rest, higher during workouts. Strain less granular. |
| **SpO₂ US restriction** | Apple Watch units sold in the US after Jan 18, 2024 do not measure blood oxygen (patent dispute). |
| **Skin temperature** | Only Series 8, Ultra, Ultra 2, Series 9, Series 10. |
| **Sleep staging accuracy** | Consumer wearables: ~70–80% epoch accuracy vs. PSG. Individual nights may be misclassified. |
| **Healthspan data requirement** | Requires ≥6 weeks of data with VO₂ Max and lean body mass measurements. Accuracy improves with more history. |
| **No realtime streaming** | Batch + HAE scheduled sync only. True realtime requires a native Swift HealthKit bridge. |

---

## Improvements Over WHOOP

| Feature | WHOOP | OpenWhoop |
|---------|-------|-----------|
| Formula transparency | ✗ proprietary | ✓ every formula cited |
| Sleep hypnogram | Hidden behind scroll | Full-night timeline |
| Training load (ATL/CTL/TSB) | ✗ | ✓ Banister TRIMP |
| Sleep Regularity Index | ✗ | ✓ Phillips et al. (2021) |
| Open source | ✗ | ✓ |
| Subscription | $30/month | Free |
| Data ownership | WHOOP servers | Your machine only |
| CSV export | Limited | Full raw + computed |
| Formula inspector | ✗ | ✓ per-metric with citations |

---

## Project Structure

```
OpenWhoop/
├── package.json             Root scripts (dev, build, install:all)
├── frontend/
│   ├── src/
│   │   ├── components/      UI components
│   │   ├── lib/
│   │   │   ├── parser/      xmlParser, jsonParser, dayGrouper
│   │   │   ├── metrics/     engine, hrv, rhr, recovery, strain,
│   │   │   │                sleep, vo2max, healthspan, stress,
│   │   │   │                trainingLoad, utils
│   │   │   ├── storage/     IndexedDB (db.ts)
│   │   │   ├── api.ts       Backend API client
│   │   │   └── sampleData.ts Demo data generator
│   │   ├── types/           index.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts       Dev proxy → backend :3001
│   ├── tailwind.config.js
│   └── package.json
└── backend/
    ├── src/
    │   ├── db/              schema.ts (SQLite WAL), queries.ts
    │   ├── metrics/         normalize.ts, compute.ts
    │   ├── routes/          health.ts, metrics.ts, upload.ts, status.ts
    │   ├── middleware/      errorHandler.ts
    │   ├── scripts/         resetDb.ts
    │   └── server.ts
    ├── .env.example
    └── package.json
```

---

## Database Reset

To wipe all stored health data and start fresh:

```bash
cd backend
npm run db:reset
```

The SQLite file lives at `backend/data/openwhoop.db`. You can also just delete it — the server recreates the schema on next start.

---

## Privacy

All data stays on your machine. The backend binds to `0.0.0.0` for LAN access from your iPhone (HAE push), but nothing is sent to any external service. The frontend is a PWA — it works fully offline after first load.

---

## License

MIT
