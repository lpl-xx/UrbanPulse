export const METRIC_LABELS: Record<string, string> = {
  overall_score: '综合环境评分',
  bul: '街道围合度',
  sky: '天空可视因子',
  veg: '绿视率',
  vis: '可视距离',
  co: 'CO 环境表现',
  no2: 'NO₂ 环境表现',
  o3: 'O₃ 环境表现',
  pm25: 'PM2.5 环境表现',
  pm10: 'PM10 环境表现',
  so2: 'SO₂ 环境表现',
}

export const METRIC_OPTIONS = Object.entries(METRIC_LABELS).map(([value, label]) => ({ value, label }))

export function formatScore(value: unknown, digits = 3) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric.toFixed(digits) : '—'
}
