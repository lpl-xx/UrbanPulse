<script setup lang="ts">
import {tr as uiText,localizeOptions as uiOptions,locale,trHtml} from "../../i18n"

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import type {MapView} from './sceneTypes'
import { api, mapFeatures, type GeoJson } from '../../services/api'
import { formatScore, METRIC_LABELS } from '../../constants/metrics'
import ResultFocusEffects from './ResultFocusEffects.vue'
import {resultBeacons,resultRevision,type ScreenResultBeacon} from '../../services/resultMapEffects'

type RouteOverlay = { geometry: any; color: string; dashed?: boolean; active?: boolean }
type PointMarker = { lon: number; lat: number; label: string; color?: string; labelClass?: string; permanent?: boolean }
type MapFocus = { lon: number; lat: number; zoom?: number }
const props = withDefaults(defineProps<{
  metric?: string
  showPois?: boolean
  selectable?: boolean
  polygon?: any
  routes?: RouteOverlay[]
  markers?: PointMarker[]
  draftPoints?: Array<{ lon: number; lat: number }>
  highlight?: any
  highlightStyle?: 'default' | 'query' | 'simulation' | 'checkup'
  dimScoresWhenHighlighted?: boolean
  dimScoresWhenRouted?: boolean
  focus?: MapFocus
  pois?: any
  summaryPoint?: { lon: number; lat: number }
  suspended?: boolean
  boxSelect?: boolean
  poiStyle?:'point'|'arrow'
}>(), { metric: 'overall_score', showPois: false, selectable: false, routes: () => [], markers: () => [], draftPoints: () => [], highlightStyle: 'default', dimScoresWhenHighlighted: false, dimScoresWhenRouted: false })

const emit = defineEmits<{
  feature: [feature:any]
  click: [point: { lon: number; lat: number }]
  dblclick: [point: { lon: number; lat: number }]
  move: [point: { lon: number; lat: number }]
  view: [view: MapView]
  bounds: [bbox: [number, number, number, number]]
  loaded: [count: number]
  stats: [summary: { average: number | null; deviation: number | null; bins: Array<{ label: string; range: string; count: number; percent: number }> }]
}>()

const root = ref<HTMLElement>()
const status = ref('正在连接空间数据服务…')
const summaryPosition = ref<{ x: number; y: number }>()
const effectTargets=computed(()=>resultBeacons(props))
const effectRevision=computed(()=>resultRevision(props))
const screenEffects=ref<ScreenResultBeacon[]>([])
let resultRenderer:L.SVG|undefined,routeRenderer:L.SVG|undefined
function positionResultEffects(){
 if(!map)return
 screenEffects.value=effectTargets.value.map(p=>{const at=map!.latLngToContainerPoint([p.lat,p.lon]);return {...p,x:at.x,y:at.y}})
}
let map: L.Map | undefined
let scoreLayer: L.GeoJSON | undefined
let poiLayer: L.GeoJSON | undefined
let overlayPoiLayer: L.GeoJSON | undefined
let districtLayer: L.GeoJSON | undefined
let basemapAreaLayer: L.GeoJSON | undefined
let basemapLineLayer: L.GeoJSON | undefined
let basemapPlaceLayer: L.GeoJSON | undefined
let polygonLayer: L.GeoJSON | undefined
let routeGroup: L.LayerGroup | undefined
let highlightLayer: L.LayerGroup | undefined
let markerGroup: L.LayerGroup | undefined
let draftLayer: L.Polyline | undefined
let timer: number | undefined
let loadToken = 0
let basemapToken = 0
let basemapRetryCount = 0
let features: any[] = []
let resizeObserver: ResizeObserver | undefined
let resizeFrame = 0
const ranges = new Map<string, { min: number; max: number }>()

function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>'"]/g, (character) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[character] || character))
}

function lowerProperties(feature: any) {
  feature.properties = Object.fromEntries(Object.entries(feature.properties || {}).map(([key, value]) => [key.toLowerCase(), value]))
  return feature
}

function parseObject(value: unknown): Record<string, any> {
  if (typeof value === 'string') { try { return JSON.parse(value) } catch { return {} } }
  return value && typeof value === 'object' ? value as Record<string, any> : {}
}

function valueOf(feature: any, metric = props.metric) {
  const p = feature.properties || {}
  if (metric === 'overall_score') return Number(p.overall_score_exact ?? p.overall_score ?? p.score)
  return Number(parseObject(p.metric_scores)[metric])
}

function rebuildRanges() {
  ranges.clear()
  Object.keys(METRIC_LABELS).forEach((metric) => {
    const values = features.map((feature) => valueOf(feature, metric)).filter(Number.isFinite)
    if (values.length) ranges.set(metric, { min: Math.min(...values), max: Math.max(...values) })
  })
}

function color(value: number, metric = props.metric) {
  if (!Number.isFinite(value)) return '#879783'
  const range = ranges.get(metric) || { min: 0, max: 5 }
  const ratio = range.max === range.min ? .5 : Math.max(0, Math.min(1, (value - range.min) / (range.max - range.min)))
  return `hsl(${Math.round(ratio * 125)}, 46%, 43%)`
}

function roadClasses(zoom: number) {
  if (zoom <= 10) return ['motorway', 'motorway_link', 'trunk', 'trunk_link']
  if (zoom <= 11) return ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link']
  if (zoom <= 12) return ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link']
  if (zoom <= 14) return ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link']
  return ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'service', 'living_street', 'pedestrian', 'cycleway', 'footway', 'path']
}

function viewportPolygon() {
  const bounds = map!.getBounds()
  return { type: 'Polygon', coordinates: [[[bounds.getWest(), bounds.getSouth()], [bounds.getEast(), bounds.getSouth()], [bounds.getEast(), bounds.getNorth()], [bounds.getWest(), bounds.getNorth()], [bounds.getWest(), bounds.getSouth()]]] }
}

function currentBbox(): [number, number, number, number] {
  const bounds = map!.getBounds()
  return [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
}

function popup(feature: any) {
  const p = feature.properties || {}
  const scores = parseObject(p.metric_scores)
  const metricValue = props.metric === 'overall_score' ? valueOf(feature) : Number(scores[props.metric])
  const missing = Number(p.missing_ratio)
  const complete = Number.isFinite(missing) ? `${Math.round(Math.max(0, 1 - missing) * 100)}%` : '—'
  return `<div class="popup-grid"><b>${escapeHtml(p.road_name || '未命名街段')}</b><div><span>${METRIC_LABELS[props.metric]}</span><strong>${formatScore(metricValue)}</strong></div>${props.metric !== 'overall_score' ? `<div><span>综合评分</span><strong>${formatScore(valueOf(feature, 'overall_score'))}</strong></div>` : ''}<div><span>指标完整度</span><strong>${complete}</strong></div></div>`
}

function scoreStyle(feature?: any): L.PathOptions {
  const routed = props.dimScoresWhenRouted && props.routes.some(item => Boolean(item.geometry))
  const highlighted = props.dimScoresWhenHighlighted && Boolean(props.highlight?.features?.length)
  const zoom = map?.getZoom() || 12
  return {
    color: routed ? '#aeb3b8' : highlighted ? '#a3afa0' : color(valueOf(feature)),
    weight: routed ? (zoom <= 14 ? 2 : 1.6) : zoom <= 14 ? 3.1 : 2.3,
    opacity: routed ? .65 : highlighted ? .22 : .87,
    lineCap: 'round', lineJoin: 'round',
  }
}

function renderScores() {
  if (!map) return
  scoreLayer?.remove()
  scoreLayer = L.geoJSON({ type: 'FeatureCollection', features } as any, {
    pane: 'scorePane',
    style: scoreStyle,
    onEachFeature: (feature, layer) => {
      layer.bindTooltip(`${(feature.properties as any)?.road_name || '街段'} · ${METRIC_LABELS[props.metric]} ${formatScore(valueOf(feature), 2)}`, { sticky: true })
      layer.bindPopup(() => popup(feature))
      bindRoadSelection(layer)
    },
  }).addTo(map!)
  const values = features.map((feature) => valueOf(feature)).filter(Number.isFinite)
  const average = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
  const deviation = average == null ? null : Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length)
  const cuts = average == null || deviation == null ? [] : [-1.5, -.5, .5, 1.5].map(z => average + z * deviation)
  const counts = [0, 0, 0, 0, 0]
  for (const value of values) {
    const index = deviation != null && deviation < 1e-9 ? 2 : cuts.findIndex(cut => value < cut)
    counts[index < 0 ? 4 : index]! += 1
  }
  const labels = ['低值', '较低', '中等', '较高', '高值']
  const bins = labels.map((label, index) => {
    const range = !cuts.length ? '暂无有效评分' : deviation != null && deviation < 1e-9
      ? '评分相同，全部归入中等'
      : index === 0 ? `评分 < ${cuts[0]!.toFixed(3)}` : index === 4 ? `评分 ≥ ${cuts[3]!.toFixed(3)}`
        : `${cuts[index - 1]!.toFixed(3)} ≤ 评分 < ${cuts[index]!.toFixed(3)}`
    return { label, range, count: counts[index]!, percent: values.length ? counts[index]! / values.length * 100 : 0 }
  })
  emit('stats', { average, deviation, bins })
}

function bindRoadSelection(layer:L.Layer){
 layer.on('click',(event:L.LeafletMouseEvent)=>{
  if(props.boxSelect||performance.now()<boxClickUntil)return
  if(!props.selectable||Number((event.originalEvent as MouseEvent)?.detail||1)>1)return
  L.DomEvent.stopPropagation(event as any)
  emit('click',{lon:event.latlng.lng,lat:event.latlng.lat})
 })
}

function basemapAreaFilter(zoom: number) {
  if (zoom <= 10) return { minNonBuildingArea: 200000 }
  if (zoom === 11) return { minNonBuildingArea: 50000 }
  if (zoom === 12) return { minNonBuildingArea: 10000 }
  if (zoom === 13) return { minNonBuildingArea: 2500 }
  if (zoom === 14) return { minNonBuildingArea: 500 }
  if (zoom === 15) return { minNonBuildingArea: 300, minBuildingArea: 250 }
  return { minNonBuildingArea: 100, minBuildingArea: 50 }
}

function basemapAreaStyle(feature?: any): L.PathOptions {
  const kind = String(feature?.properties?.feature_class || '')
  if (kind === 'water') return { color: '#465052', weight: .5, opacity: .28, fillColor: '#2d3738', fillOpacity: .86 }
  if (kind === 'green') return { color: '#414737', weight: .3, opacity: .2, fillColor: '#30362b', fillOpacity: .58 }
  if (kind === 'building') return { color: '#484139', weight: .25, opacity: .22, fillColor: '#3b352f', fillOpacity: .55 }
  return { color: '#3a362f', weight: .25, opacity: .15, fillColor: '#2b2823', fillOpacity: .7 }
}

async function loadBasemap() {
  if (!map || props.suspended) return
  const token = ++basemapToken
  const zoom = map.getZoom()
  try {
    const lineFilter = zoom <= 11
      ? { classes: ['waterway'], subclasses: ['river', 'canal'] }
      : zoom <= 13 ? { classes: ['waterway'] } : { classes: ['waterway', 'railway'] }
    const placeFilter = zoom <= 12
      ? { classes: ['city', 'town'] }
      : zoom === 13 ? { classes: ['city', 'town', 'suburb'] }
        : zoom === 14 ? { classes: ['city', 'town', 'suburb', 'quarter'] } : {}
    const geometry = viewportPolygon()
    const areaRequest = mapFeatures('base.osm_basemap_polygon', basemapAreaFilter(zoom), geometry, zoom >= 15 ? 7000 : 5000, zoom)
    const lineRequest = mapFeatures('base.osm_basemap_line', lineFilter, geometry, 3000, zoom)
    const placeRequest = mapFeatures('base.osm_basemap_place', placeFilter, geometry, 1200, zoom)
    // Start independent layers together instead of paying three network round trips.
    const results = await Promise.allSettled([areaRequest, lineRequest, placeRequest])
    const take = (index: number) => {
      const result = results[index]!
      if (result.status === 'rejected') throw result.reason
      return result.value
    }
    const areaCollection = take(0)
    if (token !== basemapToken || !map) return
    const nextArea = L.geoJSON({ type: 'FeatureCollection', features: (areaCollection.features || []).map(lowerProperties) } as any, {
      pane: 'basemapAreaPane', interactive: false, style: basemapAreaStyle,
    }).addTo(map)
    basemapAreaLayer?.remove(); basemapAreaLayer = nextArea

    const lineCollection = take(1)
    if (token !== basemapToken || !map) return
    const nextLine = L.geoJSON({ type: 'FeatureCollection', features: (lineCollection.features || []).map(lowerProperties) } as any, {
      pane: 'basemapLinePane', interactive: false,
      style: (feature) => String((feature?.properties as any)?.feature_class) === 'waterway'
        ? { color: '#536568', weight: zoom <= 12 ? .8 : 1, opacity: .32 }
        : { color: '#625b50', weight: .6, opacity: .24, dashArray: '5 4' },
    }).addTo(map)
    basemapLineLayer?.remove(); basemapLineLayer = nextLine

    const placeCollection = take(2)
    if (token !== basemapToken || !map) return
    const labelCells = new Set<string>()
    const labelNames = new Set<string>()
    const priority:Record<string,number> = { city:0, town:1, suburb:2, quarter:3 }
    const places = (placeCollection.features || []).map(lowerProperties).sort((a:any,b:any)=>(priority[a.properties?.place_class]??4)-(priority[b.properties?.place_class]??4))
    const nextPlace = L.geoJSON({ type: 'FeatureCollection', features: places } as any, {
      pane: 'basemapLabelPane', interactive: false,
      pointToLayer: (_, latlng) => L.circleMarker(latlng, { radius: 0, opacity: 0, fillOpacity: 0 }),
      onEachFeature: (feature, layer) => {
        const p = feature.properties as any
        if (p?.name && feature.geometry.type==='Point') {
          const coordinates = feature.geometry.coordinates
          const point = map!.latLngToContainerPoint([coordinates[1],coordinates[0]])
          const cell = `${Math.floor(point.x / 120)}:${Math.floor(point.y / 44)}`
          if (labelCells.has(cell) || labelNames.has(p.name) || (zoom<=13 && p.name.endsWith('区'))) return
          labelCells.add(cell); labelNames.add(p.name)
          layer.bindTooltip(p.name, { permanent:true, direction:'center', className:`place-map-label ${p.place_class || ''}` })
        }
      },
    }).addTo(map)
    basemapPlaceLayer?.remove(); basemapPlaceLayer = nextPlace
    basemapRetryCount = 0
  } catch (error) {
    if (token !== basemapToken || !map) return
    if (basemapRetryCount < 1) {
      basemapRetryCount += 1
      window.setTimeout(() => { if (map) loadBasemap() }, 800)
    } else console.warn('Local PostGIS basemap load failed', error)
  }
}

async function loadScores() {
  if (!map || props.suspended) return
  const token = ++loadToken
  const zoom = map!.getZoom()
  const classes = roadClasses(zoom)
  const corridor = zoom <= 14
  const dataset = corridor ? 'app.major_road_health_corridor' : 'app.segment_health_score'
  const filter = corridor || zoom >= 16 ? { roadClasses: classes } : { roadClasses: classes, sourceBatch: 'source_2025_03' }
  status.value = '正在读取当前地图范围…'
  try {
    const collection = await mapFeatures(dataset, filter, viewportPolygon(), corridor ? 4000 : 3000, zoom)
    if (token !== loadToken || !map) return
    features = (collection.features || []).map(lowerProperties)
    rebuildRanges()
    renderScores()
    status.value = `PostGIS · LOD ${zoom} · ${corridor ? '连续主干道路廊道' : '详细街段'} · ${features.length} 条`
    emit('loaded', features.length)
  } catch (error: any) {
    status.value = `地图服务查询失败：${error.message}`
  }
}

async function loadPois() {
  poiLayer?.remove()
  if (!props.showPois || !map || props.suspended) return
  try {
    const collection = await api.pois(currentBbox())
    if (!map) return
    poiLayer = L.geoJSON(collection as any, {
      pane: 'poiPane',
      pointToLayer: (_, latlng) => L.circleMarker(latlng, { radius: 7, color: '#fff7df', weight: 2.5, fillColor: '#B59B55', fillOpacity: 1, bubblingMouseEvents: false }),
      onEachFeature: (feature, layer) => {
        const p = feature.properties as any
        const name = escapeHtml(p.poi_name || '健康地点')
        const category = escapeHtml(p.class3 || p.class2 || p.poi_class || '其他')
        const location = escapeHtml(p.location_text || p.district || '')
        layer.bindTooltip(`${name} · ${category}`, { sticky: true, direction: 'top', className: 'poi-detail-tooltip' })
        layer.bindPopup(`<div class="popup-grid"><b>${name}</b><div><span>类别</span><strong>${category}</strong></div><small>${location}</small></div>`)
        layer.on('click', (event) => { L.DomEvent.stopPropagation(event); layer.openPopup() })
      },
    }).addTo(map)
    poiLayer.bringToFront()
  } catch (error) { console.warn('POI load failed', error) }
}

function renderOverlayPois() {
  overlayPoiLayer?.remove()
  if (!map || !props.pois?.features?.length) return
  overlayPoiLayer = L.geoJSON(props.pois, {
    pane: 'poiPane',
    pointToLayer: (_, latlng) => L.circleMarker(latlng, { radius: 5, color: '#fff8e8', weight: 1.5, fillColor: '#B59B55', fillOpacity: .95 }),
    onEachFeature: (feature, layer) => {
      const p = feature.properties as any
      const name = p?.poi_name || '健康地点'
      const category = p?.class3 || p?.class2 || p?.poi_class || '其他'
      const location = p?.location_text || p?.district || ''
      const detail = `<div class="poi-hover-detail"><b>${escapeHtml(name)}</b><span>${escapeHtml(category)}</span>${location ? `<small>${escapeHtml(location)}</small>` : ''}</div>`
      layer.bindTooltip(detail, { sticky: true, direction: 'top', className: 'poi-detail-tooltip' })
      layer.bindPopup(`<div class="popup-grid"><b>${escapeHtml(name)}</b><div><span>类别</span><strong>${escapeHtml(category)}</strong></div>${location ? `<small>${escapeHtml(location)}</small>` : ''}</div>`)
    },
  }).addTo(map)
}

async function loadDistricts() {
  try {
    let collection: GeoJson
    try {
      collection = await mapFeatures('base.admin_boundary', {}, viewportPolygon(), 100)
    } catch {
      collection = await api.districtBoundaries()
    }
    if (!map) return
    districtLayer = L.geoJSON(collection as any, {
      pane: 'adminPane', interactive: false,
      style: { color: '#86715b', weight: .8, opacity: .3, fill: false, dashArray: '7 5' },
      onEachFeature: (feature, layer) => {
        const p = feature.properties as any
        const name = p?.name || p?.NAME || p?.Name
        if (name) layer.bindTooltip(name, { permanent: true, direction: 'center', className: 'district-map-label' })
      },
    }).addTo(map!)
  } catch (error) { console.warn('District load failed', error) }
}

function renderPolygon() {
  polygonLayer?.remove()
  if (!props.polygon || !map) return
  polygonLayer = L.geoJSON(props.polygon, { pane: 'roiPane', style: { color: '#B59B55', weight: 3, fillColor: '#D9C898', fillOpacity: .16, dashArray: '8 5' } }).addTo(map)
}

function renderRoutes() {
  routeGroup?.clearLayers()
  if (!map) return
  // Restyle the existing background without duplicating road geometry.
  scoreLayer?.setStyle(scoreStyle)
  routeGroup ||= L.layerGroup().addTo(map)
  const routeBounds = L.latLngBounds([])
  const focused = props.routes.some(item => item.active === true)
  const orderedRoutes = [...props.routes].sort((a,b) => Number(a.active === true) - Number(b.active === true))
  orderedRoutes.forEach((item) => {
    const muted = focused && item.active !== true
    L.geoJSON(item.geometry, { pane: 'routePane', interactive: false, style: { color: '#ffffff', weight: item.active ? 13 : muted ? 6 : 10, opacity: muted ? .2 : .7, lineCap: 'round', lineJoin: 'round' } }).addTo(routeGroup!)
    const routeLayer = L.geoJSON(item.geometry, { pane: 'routePane', interactive: false, style: { renderer:routeRenderer,className:muted?'':'result-road-reveal',color: muted ? '#90989f' : item.color, weight: item.active ? 8 : muted ? 3 : 5, opacity: muted ? .35 : 1, dashArray: item.dashed ? '9 6' : undefined, lineCap: 'round', lineJoin: 'round' } }).addTo(routeGroup!)
    routeBounds.extend(routeLayer.getBounds())
  })
  if (props.routes.length && routeBounds.isValid()) map.fitBounds(routeBounds.pad(.15), { maxZoom: 16 })
}

function renderHighlight() {
  highlightLayer?.remove()
  if (!props.highlight?.features?.length || !map) { if (features.length) renderScores(); return }
  highlightLayer = L.layerGroup().addTo(map)
  if (props.highlightStyle === 'checkup') {
    L.geoJSON(props.highlight, {
      pane:'highlightPane',
      style:(feature:any)=>{
        const p=feature?.properties||{},color=p.focused?'#cdb48c':p.double_shortfall?'#dc725f':p.predicted_issue?'#df8c64':'#88a38c'
        const effect={renderer:resultRenderer,className:'result-cell-reveal'+(p.focused?' result-cell-focused':'')}
        if(p.scenario_delta)return {...effect,color:p.visual_color||'#b89364',weight:p.focused?4:2.5,opacity:1,fillColor:p.visual_color||'#b89364',fillOpacity:p.focused?.72:.58}
        return {...effect,color,weight:p.focused?3:1.7,opacity:.95,fillColor:color,fillOpacity:p.focused ? .24 : p.predicted_issue ? .23 : .09}
      },
      onEachFeature:(feature,layer)=>{
        const p=feature.properties as any
        layer.on('click',()=>emit('feature',feature))
        if(p.scenario_delta){
          const delta=p.score_delta==null?'—':`${Number(p.score_delta)>0?'+':''}${formatScore(p.score_delta,3)}`,before=p.score_before==null?'—':formatScore(p.score_before,3),after=p.score==null?'—':formatScore(p.score,3)
          layer.bindTooltip(`${escapeHtml(p.scenario_label)} · ${before} → ${after}（${delta}${escapeHtml(p.delta_unit||'分')}）`,{sticky:true})
          layer.bindPopup(`<div class="popup-grid"><b>${escapeHtml(p.scenario_label)}</b><div><span>基线</span><strong>${before}</strong></div><div><span>方案</span><strong>${after}</strong></div><div><span>变化</span><strong>${delta} ${escapeHtml(p.delta_unit||'分')}</strong></div>${p.added_facilities!=null?`<div><span>配置地点</span><strong>+${Number(p.added_facilities)} 处</strong></div>`:''}</div>`)
          return
        }
        layer.bindTooltip(`${escapeHtml(p?.name)} · 场景值 ${formatScore(Number(p?.score),3)} · ${p?.predicted_issue?'低于关注线':'其他展示单元'}`,{sticky:true})
        layer.bindPopup(`<div class="popup-grid"><b>${escapeHtml(p?.name)}</b><div><span>场景值</span><strong>${formatScore(Number(p?.score),3)}</strong></div><div><span>样本数量</span><strong>${Number(p?.sample_count)||0}</strong></div><div><span>复核提示</span><strong>${p?.review?'需优先核实':'满足样本规则'}</strong></div></div>`)
      },
    }).addTo(highlightLayer)
    if(features.length)renderScores()
    return
  }
  const palette = props.highlightStyle === 'query'
    ? { glow:'#ffffff', line:'#1a6945', glowWeight:11, lineWeight:6 }
    : props.highlightStyle === 'simulation'
      ? { glow:'#e4d49d', line:'#9f7f27', glowWeight:13, lineWeight:6 }
      : { glow:'#ffffff', line:'#a46548', glowWeight:11, lineWeight:6 }
  const scenarioColor = (feature:any, glow=false) => {
    const delta=Number(feature?.properties?.score_delta ?? 0)
    if (delta < -0.001) return glow ? '#174b79' : '#507c9d'
    return glow ? '#8a5600' : '#9f7f27'
  }
  L.geoJSON(props.highlight, { pane: 'highlightPane', interactive:false, style: (feature:any) => ({ color:props.highlightStyle==='simulation'?scenarioColor(feature,true):palette.glow, weight:palette.glowWeight, opacity:.4, lineCap:'round', lineJoin:'round' }) }).addTo(highlightLayer)
  const foreground = L.geoJSON(props.highlight, {
    pane: 'highlightPane',
    style: (feature:any) => ({ renderer:resultRenderer,className:'result-road-reveal',color:props.highlightStyle==='simulation'?scenarioColor(feature):palette.line, weight:palette.lineWeight, opacity:1, lineCap:'round', lineJoin:'round' }),
    onEachFeature: (feature, layer) => {
      const p = feature.properties as any
      bindRoadSelection(layer)
      if (props.highlightStyle === 'simulation') {
        const delta=Number(p?.score_delta ?? 0)
        const direction=delta < -0.001 ? '下降' : '改善'
        const amount=`${delta>0?'+':''}${formatScore(delta,3)}`
        const name=escapeHtml(p?.road_name || '未命名街段')
        layer.bindTooltip(`${name} · ${formatScore(Number(p?.score_before),3)} → ${formatScore(Number(p?.score_after),3)}（${direction} ${amount}）`, { sticky:true, direction:'top', className:'query-road-tooltip' })
        layer.bindPopup(`<div class="popup-grid"><b>${name}</b><div><span>基线评分</span><strong>${formatScore(Number(p?.score_before),3)}</strong></div><div><span>情景评分</span><strong>${formatScore(Number(p?.score_after),3)}</strong></div><div><span>评分变化</span><strong>${amount}</strong></div></div>`)
        return
      }
      const metricName = p?.metric_name || METRIC_LABELS[props.metric] || '环境评分'
      const metricValue = Number(p?.metric_value ?? p?.overall_score)
      const roadName = p?.road_name || p?.name || '未命名街段'
      layer.bindTooltip(`${escapeHtml(roadName)} · ${escapeHtml(metricName)} ${formatScore(metricValue, 3)}`, { sticky:true, direction:'top', className:'query-road-tooltip' })
      layer.bindPopup(`<div class="popup-grid"><b>${escapeHtml(roadName)}</b><div><span>${escapeHtml(metricName)}</span><strong>${formatScore(metricValue, 3)}</strong></div>${metricName !== METRIC_LABELS.overall_score && metricName !== '综合评分' && Number.isFinite(Number(p?.overall_score)) ? `<div><span>综合评分</span><strong>${formatScore(Number(p.overall_score), 3)}</strong></div>` : ''}</div>`)
    },
  }).addTo(highlightLayer)
  if (features.length) renderScores()
  const bounds = foreground.getBounds()
  if (bounds.isValid()) map.fitBounds(bounds.pad(.15), { maxZoom: 16 })
}

function renderMarkers() {
  markerGroup?.clearLayers()
  if (!map) return
  markerGroup ||= L.layerGroup().addTo(map)
  props.markers.forEach((point) => {
    const marker=L.circleMarker([point.lat, point.lon], { pane: 'highlightPane', radius: 8, color: '#fff', weight: 3, fillColor: point.color || '#A66D69', fillOpacity: 1 })
    if(point.label)marker.bindTooltip(escapeHtml(point.label), { permanent: point.permanent ?? true, direction: 'top', offset: [0, -13], className: `map-point-label ${point.labelClass || ''}` })
    marker.addTo(markerGroup!)
  })
}

function renderDraft() {
  draftLayer?.remove()
  if (!map || !props.draftPoints.length) return
  draftLayer = L.polyline(props.draftPoints.map((point) => [point.lat, point.lon]), { pane: 'roiPane', color: '#B59B55', weight: 3, opacity: .95, dashArray: '7 5' }).addTo(map)
}

function positionSummary() {
  const point = props.summaryPoint
  if (!map || !point || !Number.isFinite(point.lon) || !Number.isFinite(point.lat)) {
    summaryPosition.value = undefined
    return
  }
  const projected = map.latLngToContainerPoint([point.lat, point.lon])
  const size = map.getSize()
  summaryPosition.value = projected.x >= 0 && projected.y >= 0 && projected.x <= size.x && projected.y <= size.y
    ? { x: projected.x, y: projected.y } : undefined
}

function scheduleReload() {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    if(props.suspended)return
    emit('bounds', currentBbox())
    loadBasemap()
    loadScores()
    loadPois()
  }, 350)
}

function currentView():MapView {
  const p=map?.getCenter()
  return {lon:p?.lng??113.355,lat:p?.lat??23.135,zoom:map?.getZoom()??12,bbox:map?currentBbox():[112.9,22.5,114.1,23.9]}
}
// Translate Leaflet-owned content without rebuilding geometry or re-fetching data.
const localizedContent=new WeakSet<Function>()
let languageQueued=false
function localizeMap(force=false){
 map?.eachLayer(layer=>{
  for(const overlay of [layer.getTooltip?.(),layer.getPopup?.()]){
   if(!overlay)continue
   const content=overlay.getContent()
   if(typeof content!=='string'&&typeof content!=='function')continue
   if(typeof content==='function'&&localizedContent.has(content)){if(force)overlay.setContent(content);continue}
   const translated=(...args:any[])=>trHtml(String(typeof content==='function'?(content as any)(...args):content))
   localizedContent.add(translated);overlay.setContent(translated)
  }
 })
}
function queueMapLanguage(){if(languageQueued)return;languageQueued=true;queueMicrotask(()=>{languageQueued=false;localizeMap()})}
let boxPointer:{x:number;y:number}|undefined,boxClickUntil=0
function boxInput(){if(!map)return;if(props.boxSelect)map.dragging.disable();else map.dragging.enable();if(root.value)root.value.style.touchAction=props.boxSelect?'none':''}
function boxDown(e:PointerEvent){
 if(!props.boxSelect||!map||!e.isPrimary||e.button!==0||(e.target as HTMLElement)?.closest('.leaflet-control,.leaflet-popup,button,a,input'))return
 boxPointer={x:e.clientX,y:e.clientY};boxClickUntil=performance.now()+500
 const p=map.mouseEventToLatLng(e);emit('click',{lon:p.lng,lat:p.lat})
}
function boxMove(e:PointerEvent){if(!props.boxSelect||!map)return;const p=map.mouseEventToLatLng(e);emit('move',{lon:p.lng,lat:p.lat})}
function boxUp(e:PointerEvent){
 const start=boxPointer;boxPointer=undefined;if(!start)return
 boxClickUntil=performance.now()+400
 if(!props.boxSelect||!map||Math.hypot(e.clientX-start.x,e.clientY-start.y)<8)return
 const p=map.mouseEventToLatLng(e);emit('click',{lon:p.lng,lat:p.lat})
}
function cancelBoxPointer(){boxPointer=undefined}

onMounted(async () => {
  const initialFocus = props.focus
  map = L.map(root.value!, { preferCanvas: true, zoomControl: false, doubleClickZoom: false, attributionControl: false })
    .setView(initialFocus ? [initialFocus.lat, initialFocus.lon] : [23.135, 113.355], initialFocus?.zoom || 12)
  L.control.zoom({ position: 'bottomright' }).addTo(map)
  L.control.attribution({
    position: 'bottomright',
    prefix: '<strong>PostGIS</strong> · OSM',
  }).addTo(map)
  for (const [name, index] of Object.entries({ basemapAreaPane: 200, basemapLinePane: 220, adminPane: 260, basemapLabelPane: 300, scorePane: 430, poiPane: 480, roiPane: 620, routePane: 650, highlightPane: 680 })) map.createPane(name).style.zIndex = String(index)
  resultRenderer=L.svg({pane:'highlightPane'});routeRenderer=L.svg({pane:'routePane'})
  map.on('moveend', scheduleReload)
  map.on('layeradd',queueMapLanguage)
  map.on('moveend',()=>emit('view',currentView()))
  map.on('popupopen',()=>{if(props.boxSelect||performance.now()<boxClickUntil)map?.closePopup()})
  root.value!.addEventListener('pointerdown',boxDown,true);root.value!.addEventListener('pointermove',boxMove);window.addEventListener('pointerup',boxUp);window.addEventListener('pointercancel',cancelBoxPointer);boxInput()
  map.on('move zoom viewreset resize', positionSummary)
  map.on('move zoom viewreset resize',positionResultEffects)
  map.on('click', (event: L.LeafletMouseEvent) => { if (!props.boxSelect && performance.now()>=boxClickUntil && props.selectable && Number((event.originalEvent as MouseEvent)?.detail || 1) <= 1) emit('click', { lon: event.latlng.lng, lat: event.latlng.lat }) })
  map.on('dblclick', (event: L.LeafletMouseEvent) => { if (props.selectable) emit('dblclick', { lon: event.latlng.lng, lat: event.latlng.lat }) })
  map.on('mousemove', (event: L.LeafletMouseEvent) => { if (props.selectable) emit('move', { lon: event.latlng.lng, lat: event.latlng.lat }) })
  resizeObserver = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => { map?.invalidateSize({ pan: false }) })
  })
  resizeObserver.observe(root.value!)
  emit('bounds', currentBbox())
  await Promise.all([loadDistricts(), loadBasemap(), loadScores(), loadPois()])
  if (!map) return
  renderPolygon(); renderRoutes(); renderHighlight(); renderMarkers(); renderDraft(); renderOverlayPois(); positionSummary();positionResultEffects()
})

watch(()=>props.boxSelect,boxInput)
watch(effectTargets,positionResultEffects)
watch(()=>props.suspended,value=>{if(value){window.clearTimeout(timer);loadToken++;basemapToken++}else{map?.invalidateSize({pan:false});scheduleReload()}})
watch(() => props.metric, () => { if (features.length) renderScores() })
watch(() => props.showPois, loadPois)
watch(() => props.polygon, renderPolygon, { deep: true })
watch(() => props.routes, renderRoutes, { deep: true })
watch(() => props.markers, renderMarkers, { deep: true })
watch(() => props.draftPoints, renderDraft, { deep: true })
watch(() => props.highlight, renderHighlight, { deep: true })
watch(() => props.highlightStyle, renderHighlight)
watch(locale,()=>localizeMap(true))
watch(() => props.dimScoresWhenHighlighted, renderHighlight)
watch(() => props.dimScoresWhenRouted, () => scoreLayer?.setStyle(scoreStyle))
watch(() => props.pois, renderOverlayPois, { deep: true })
watch(() => props.summaryPoint, positionSummary, { deep: true })
watch(() => props.focus, (focus) => {
  if (map && focus && Number.isFinite(focus.lon) && Number.isFinite(focus.lat)) {
    map.flyTo([focus.lat, focus.lon], focus.zoom || Math.max(map.getZoom(), 15), { duration: .65 })
  }
}, { deep: true })

onBeforeUnmount(() => {
  root.value?.removeEventListener('pointerdown',boxDown,true);root.value?.removeEventListener('pointermove',boxMove);window.removeEventListener('pointerup',boxUp);window.removeEventListener('pointercancel',cancelBoxPointer)
  resizeObserver?.disconnect()
  cancelAnimationFrame(resizeFrame)
  window.clearTimeout(timer)
  loadToken += 1
  basemapToken += 1
  map?.remove()
  map = undefined
})

defineExpose({
  getView:currentView,
  setView:(view:{lon:number;lat:number;zoom:number})=>map?.setView([view.lat,view.lon],view.zoom,{animate:false}),
  getBbox: () => map ? currentBbox() : [112.9, 22.5, 114.1, 23.9],
  fitGeometry: (geometry:any) => {
    if (!map || !geometry) return
    const layer = L.geoJSON(geometry)
    const bounds = layer.getBounds()
    if (bounds.isValid()) map.fitBounds(bounds.pad(.12), { maxZoom: 16 })
  },
})
</script>

<template>
  <div ref="root" class="map-canvas"></div>
  <ResultFocusEffects v-if="!suspended" :items="uiOptions(screenEffects)" :revision="effectRevision"/>
  <div class="map-status">{{ uiText(status) }}</div>
  <div v-if="summaryPosition" class="map-region-summary" :style="{ left: `${summaryPosition.x}px`, top: `${summaryPosition.y}px` }" @click.stop @dblclick.stop @pointerdown.stop>
    <slot name="region-summary" />
  </div>
</template>

<style scoped>
.map-canvas{background:#25231f}
.map-canvas :deep(.result-cell-reveal){animation:result-area-reveal .7s ease both;transition:fill .3s,fill-opacity .25s,stroke .3s,stroke-width .2s;cursor:pointer}
.map-canvas :deep(.result-cell-reveal:hover){stroke-width:3.5;filter:drop-shadow(0 0 4px #e7a17f70)}
.map-canvas :deep(.result-cell-focused){filter:drop-shadow(0 0 5px #cdb48c95)}
.map-canvas :deep(.result-road-reveal){animation:result-road-reveal 1.8s ease-out backwards;transition:stroke-width .2s,stroke .3s;filter:drop-shadow(0 0 3px #cdb48c60)}
.map-canvas :deep(.result-road-reveal:hover){stroke-width:9;filter:drop-shadow(0 0 5px #e7a17fa0)}
:global(.workspace-map[inert] .result-cell-reveal),:global(.workspace-map[inert] .result-road-reveal){animation-play-state:paused!important}
@keyframes result-area-reveal{from{opacity:.2}to{opacity:1}}
@keyframes result-road-reveal{0%{stroke-opacity:.1;stroke-dasharray:2 14}45%{stroke-opacity:1;stroke-dasharray:12 6}100%{stroke-opacity:1;stroke-dasharray:none}}
@media(prefers-reduced-motion:reduce){.map-canvas :deep(.result-cell-reveal),.map-canvas :deep(.result-road-reveal){animation:none;transition:none}}

.map-region-summary{position:absolute;z-index:740;transform:translate(-50%,-50%);width:max-content;max-width:calc(100% - 24px);pointer-events:auto}
</style>
