export type CheckupContext = {
  name: string
  geometry: { type: string; coordinates: unknown }
  metric?: string
  baseline?: { average: number | null; segments: number; weakMetrics: unknown[] }
  createdAt: string
}
const key = 'urbanpulse-analysis-context-v1'
export function saveCheckupContext(context: CheckupContext) {
  const text = JSON.stringify(context)
  if (text.length > 1000000) throw new Error('分析范围过大，请缩小后再进入后续分析。')
  sessionStorage.setItem(key, text)
}
export function readCheckupContext(): CheckupContext | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (value && ['Polygon', 'MultiPolygon'].includes(value.geometry?.type)
      && Date.now() - Date.parse(value.createdAt) < 6 * 60 * 60 * 1000) return value
  } catch {}
}
