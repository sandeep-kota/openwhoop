export const clip = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const mean = (arr: number[]): number => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0
export const sum = (arr: number[]): number => arr.reduce((a, b) => a + b, 0)

export function stdev(arr: number[]): number {
  if (arr.length < 2) return 0
  const m = mean(arr)
  return Math.sqrt(arr.reduce((acc, v) => acc + (v - m) ** 2, 0) / (arr.length - 1))
}

export function rolling<T>(arr: T[], n: number, idx: number): T[] {
  return arr.slice(Math.max(0, idx - n + 1), idx + 1)
}

export function rollingValues(arr: number[], n: number, idx: number): number[] {
  return rolling(arr, n, idx)
}

export function tanaka(age: number): number {
  return 208 - 0.7 * age
}

export function sigmoid(x: number, k = 2.0): number {
  return 1 / (1 + Math.exp(-k * x))
}

export function minutesBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / 60000
}
