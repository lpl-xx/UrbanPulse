// Use same-origin paths by default so the application also works through a
// reverse proxy such as Tailscale Serve. Explicit URLs remain available for
// deployments that publish the services independently.
export const BUSINESS_API = import.meta.env.VITE_BUSINESS_API ?? ''

export type GeoJson = {
  type: string
  features?: Array<{ type: string; geometry: unknown; properties: Record<string, unknown> }>
  coordinates?: unknown
}

export type ZhihuSearch = {
  available: boolean
  reason?: string
  items: Array<{ title: string; summary: string; author: string; url: string }>
}

async function json<T>(response: Response): Promise<T> {
  const payload = await response.json()
  if (!response.ok || payload?.error) throw new Error(payload?.error || `请求失败 ${response.status}`)
  return payload as T
}

export const api = {
  zhihuSearch: (query: string, signal?: AbortSignal) =>
    fetch(`${BUSINESS_API}/api/agent/knowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
      signal,
    }).then(response => json<ZhihuSearch>(response)),
  cityFeature: (kind: string, id: number, datasetId?: string, signal?: AbortSignal) => {
    const q = new URLSearchParams({kind,id:String(id)})
    if (datasetId) q.set('dataset_id',datasetId)
    return fetch(`${BUSINESS_API}/api/city-feature?${q}`,{signal}).then(r=>json<Record<string,any>>(r))
  },
  cityScene: (lon: number, lat: number, radius: number, signal?: AbortSignal) => {
    const q = new URLSearchParams({ lon: String(lon), lat: String(lat), radius: String(radius) })
    return fetch(`${BUSINESS_API}/api/city-scene?${q}`, { signal }).then(r => json<Record<string, any>>(r))
  },
  health: () => fetch(`${BUSINESS_API}/health`).then((r) => json<Record<string, unknown>>(r)),
  districtBoundaries: () => fetch(`${BUSINESS_API}/api/district-boundaries`).then((r) => json<GeoJson>(r)),
  loginMap: () => fetch(`${BUSINESS_API}/api/login-map`).then((r) => json<{ boundaries: GeoJson; roads: GeoJson; areas: GeoJson; contextLines: GeoJson }>(r)),
  districtSummaries: (regions: Array<{ name: string; geometry: unknown }>) =>
    fetch(`${BUSINESS_API}/api/district-summaries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ regions }),
    }).then((r) => json<{ regions: Array<Record<string, unknown>> }>(r)),
  regionSummary: (geometry: unknown) =>
    fetch(`${BUSINESS_API}/api/region-summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geometry }),
    }).then((r) => json<Record<string, unknown>>(r)),
  scenario: (geometry: unknown, weights: Record<string, number>, improvements: Record<string, number>) =>
    fetch(`${BUSINESS_API}/api/scenario-evaluate`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geometry, weights, improvements }),
    }).then((r) => json<Record<string, any>>(r)),
  lifeCircle: (lon: number, lat: number, minutes: number) => {
    const q = new URLSearchParams({ lon: String(lon), lat: String(lat), minutes: String(minutes) })
    return fetch(`${BUSINESS_API}/api/life-circle?${q}`).then((r) => json<Record<string, any>>(r))
  },
  environmentCurrent: (lon: number, lat: number) => {
    const q = new URLSearchParams({ lon: String(lon), lat: String(lat) })
    return fetch(`${BUSINESS_API}/api/environment/current?${q}`).then((r) => json<Record<string, any>>(r))
  },
  environmentHistory: (lon: number, lat: number, hours = 72) => {
    const q = new URLSearchParams({ lon: String(lon), lat: String(lat), hours: String(hours) })
    return fetch(`${BUSINESS_API}/api/environment/history?${q}`).then((r) => json<Record<string, any>>(r))
  },
  checkupOverview: () => fetch(`${BUSINESS_API}/api/checkup-overview`).then((r) => json<Record<string, any>>(r)),
  equity: () => fetch(`${BUSINESS_API}/api/equity`).then((r) => json<Record<string, any>>(r)),
  equityGaps: (limit = 30) => fetch(`${BUSINESS_API}/api/equity-gaps?limit=${limit}`).then((r) => json<Record<string, any>>(r)),
  facilityCandidates: (count = 3, radius = 3000, method: 'max_coverage'|'p_median' = 'max_coverage') => fetch(`${BUSINESS_API}/api/facility-candidates?count=${count}&radius=${radius}&method=${method}`).then((r) => json<Record<string, any>>(r)),
  terrain: (level: 'district' | 'community' | 'grid5' | 'fishnet2' | 'building') => {
    const q = new URLSearchParams({ level })
    return fetch(`${BUSINESS_API}/api/terrain?${q}`).then((r) => json<Record<string, any>>(r))
  },
  modelEvidence: (district = '') => fetch(`${BUSINESS_API}/api/model-evidence${district ? `?district=${encodeURIComponent(district)}` : ''}`).then((r) => json<Record<string, any>>(r)),
  modelSensitivity: () => fetch(`${BUSINESS_API}/api/model-sensitivity`).then((r) => json<Record<string, any>>(r)),
  route: (start: [number, number], end: [number, number], mode: string, preference = 65, preferenceMetric = 'overall_score') => {
    const q = new URLSearchParams({
      from_lon: String(start[0]), from_lat: String(start[1]),
      to_lon: String(end[0]), to_lat: String(end[1]), mode, preference: String(preference), preference_metric: preferenceMetric,
    })
    return fetch(`${BUSINESS_API}/api/route-preview?${q}`).then((r) => json<Record<string, any>>(r))
  },
  pois: (bbox: [number, number, number, number]) => {
    const [minx, miny, maxx, maxy] = bbox
    const q = new URLSearchParams({ minx: String(minx), miny: String(miny), maxx: String(maxx), maxy: String(maxy) })
    return fetch(`${BUSINESS_API}/api/pois?${q}`).then((r) => json<GeoJson>(r))
  },
  nearbyPois: (lon: number, lat: number, radius: number) => {
    const q = new URLSearchParams({ lon: String(lon), lat: String(lat), radius: String(radius), limit: '30' })
    return fetch(`${BUSINESS_API}/api/pois-nearby?${q}`).then((r) => json<GeoJson>(r))
  },
  ask: (question: string, bbox: [number, number, number, number], geometry?: unknown, regionName?: string, point?: {lon:number;lat:number}, route?: {start?:{lon:number;lat:number};end?:{lon:number;lat:number}}, options?: { signal?: AbortSignal; scopeMode?: string; toolRequest?: { name: string; parameters: Record<string, unknown> } }) =>
    fetch(`${BUSINESS_API}/api/ask`, {
      method: 'POST',
      signal: options?.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        bbox: { minx: bbox[0], miny: bbox[1], maxx: bbox[2], maxy: bbox[3] },
        geometry,
        region_name: regionName,
        point,
        route,
        scope_mode: options?.scopeMode,
        tool_request: options?.toolRequest,
      }),
    }).then((r) => json<Record<string, any>>(r)),
}

// Keep a small, short-lived viewport cache and merge identical in-flight requests.
const mapCache = new Map<string, { time: number; text: string }>()
const mapPending = new Map<string, Promise<string>>()
let mapCacheSize = 0

export async function mapFeatures(
  datasetName: string,
  filter: Record<string, unknown>,
  geometry: unknown,
  limit = 3000,
  zoom?: number,
): Promise<GeoJson> {
  const body = JSON.stringify({ dataset: datasetName, filter, geometry, limit, zoom })
  const cached = mapCache.get(body)
  if (cached && Date.now() - cached.time < 120000) return JSON.parse(cached.text)
  if (cached) { mapCacheSize -= cached.text.length * 2; mapCache.delete(body) }
  let pending = mapPending.get(body)
  if (!pending) {
    pending = (async () => {
      const response = await fetch(`${BUSINESS_API}/api/map-features`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
      })
      const text = await response.text()
      if (!response.ok) {
        let message = `请求失败 ${response.status}`
        try { message = JSON.parse(text).error || message } catch {}
        throw new Error(message)
      }
      if (text.length * 2 <= 4 * 1024 * 1024) {
        mapCache.set(body, { time: Date.now(), text }); mapCacheSize += text.length * 2
        while (mapCache.size > 16 || mapCacheSize > 8 * 1024 * 1024) {
          const oldest = mapCache.keys().next().value!
          mapCacheSize -= mapCache.get(oldest)!.text.length * 2; mapCache.delete(oldest)
        }
      }
      return text
    })().finally(() => mapPending.delete(body))
    mapPending.set(body, pending)
  }
  return JSON.parse(await pending)
}
