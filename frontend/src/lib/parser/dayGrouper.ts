import type { NormalizedHealthData, PhysiologicalDay, HKSample, SleepSample } from '@/types'

function sumInRange(samples: HKSample[], start: Date, end: Date): number {
  return samples
    .filter(s => s.startDate >= start && s.startDate <= end)
    .reduce((acc, s) => acc + s.value, 0)
}

function samplesInRange(samples: HKSample[], start: Date, end: Date): HKSample[] {
  return samples.filter(s => s.startDate >= start && s.startDate <= end)
}

function lastSampleBefore(samples: HKSample[], date: Date): HKSample | null {
  const before = samples.filter(s => s.startDate <= date)
  if (!before.length) return null
  return before[before.length - 1]
}

function findMainSleepBlock(stages: SleepSample[], dayStart: Date, searchHours = 18): SleepSample[] {
  const windowEnd = new Date(dayStart.getTime() + searchHours * 3600000)
  const block = stages.filter(s =>
    s.stage !== 'InBed' && s.startDate >= dayStart && s.startDate <= windowEnd
  )

  if (!block.length) return []

  // Find the largest contiguous sleep block (gap < 90 minutes)
  const sorted = block.sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
  let bestBlock: SleepSample[] = []
  let currentBlock: SleepSample[] = [sorted[0]]

  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i].startDate.getTime() - sorted[i - 1].endDate.getTime()
    if (gap < 90 * 60000) {
      currentBlock.push(sorted[i])
    } else {
      if (currentBlock.length > bestBlock.length) bestBlock = [...currentBlock]
      currentBlock = [sorted[i]]
    }
  }
  if (currentBlock.length > bestBlock.length) bestBlock = currentBlock

  return bestBlock
}

export function groupIntoPhysiologicalDays(data: NormalizedHealthData): PhysiologicalDay[] {
  if (!data.sleepAnalysis.length) return []

  // Find all wake events — transitions from sleep to Awake
  const sleepStages = [...data.sleepAnalysis].sort((a, b) => a.startDate.getTime() - b.startDate.getTime())

  // Identify morning wake events (Awake segments that start after 4 AM)
  const wakeEvents: Date[] = []
  for (const stage of sleepStages) {
    if (stage.stage === 'Awake' || stage.stage === 'InBed') continue
    // Check if this sleep segment is followed by Awake after 4 AM
    const wakeHour = stage.endDate.getHours()
    if (wakeHour >= 4 && wakeHour <= 14) {
      wakeEvents.push(stage.endDate)
    }
  }

  if (!wakeEvents.length) return []

  // Deduplicate wake events that are within 2 hours of each other
  const uniqueWakes: Date[] = [wakeEvents[0]]
  for (let i = 1; i < wakeEvents.length; i++) {
    const gap = wakeEvents[i].getTime() - uniqueWakes[uniqueWakes.length - 1].getTime()
    if (gap > 2 * 3600000) uniqueWakes.push(wakeEvents[i])
  }

  const days: PhysiologicalDay[] = []

  for (let i = 0; i < uniqueWakes.length; i++) {
    const wakeTime = uniqueWakes[i]
    const prevWake = i === 0 ? new Date(wakeTime.getTime() - 24 * 3600000) : uniqueWakes[i - 1]

    // Sleep window: previous wake to this wake
    const sleepStart = prevWake
    const sleepEnd = wakeTime

    // Find main sleep block
    const sleepBlock = findMainSleepBlock(sleepStages, prevWake)
    const actualSleepStart = sleepBlock[0]?.startDate ?? sleepStart
    const actualSleepEnd = sleepBlock[sleepBlock.length - 1]?.endDate ?? sleepEnd

    // Waking day: after this wake until next wake (or now)
    const nextWake = uniqueWakes[i + 1] ?? new Date()
    const dayStart = wakeTime
    const dayEnd = nextWake

    const dateStr = wakeTime.toISOString().slice(0, 10)

    days.push({
      date: dateStr,
      wakeTime,
      sleepStart: actualSleepStart,
      sleepEnd: actualSleepEnd,

      heartRateSamples: samplesInRange(data.heartRate, dayStart, dayEnd),
      sleepStages: sleepBlock,
      hrvSamples: samplesInRange(data.hrv, actualSleepStart, actualSleepEnd),
      rrSamples: samplesInRange(data.respiratoryRate, actualSleepStart, actualSleepEnd),
      spo2Samples: samplesInRange(data.bloodOxygen, actualSleepStart, actualSleepEnd),
      tempSamples: samplesInRange(data.wristTemperature, actualSleepStart, actualSleepEnd),
      workouts: data.workouts.filter(w => w.startDate >= dayStart && w.startDate <= dayEnd),

      stepCount: sumInRange(data.stepCount, dayStart, dayEnd),
      activeEnergy: sumInRange(data.activeEnergy, dayStart, dayEnd),
      basalEnergy: sumInRange(data.basalEnergy, dayStart, dayEnd),

      leanBodyMass: lastSampleBefore(data.leanBodyMass, wakeTime)?.value,
      bodyFat: lastSampleBefore(data.bodyFat, wakeTime)?.value,
      bodyMass: lastSampleBefore(data.bodyMass, wakeTime)?.value,
    })
  }

  return days.sort((a, b) => a.date.localeCompare(b.date))
}
