<script setup lang="ts">
import {tr as uiText,localizeOptions as uiOptions} from "../i18n"

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { api } from '../services/api'
import { BRAND_NAME } from '../constants/brand'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { useMediaQuery } from '../composables/useMediaQuery'

type DistrictView = {
  id: string
  name: string
  score: number
  height: number
  color: string
  level: string
  sampleCount: number
  sampleStatus: string
  actualHeight?: number
  heightSource?: string
  nameMatchDistance?: number
  landmark?: boolean
}

type TerrainLevel = 'district' | 'community' | 'grid5' | 'fishnet2' | 'building'

const SCORE_FLOOR = 3.70
const SCORE_CEILING = 4.20
const MIN_HEIGHT = 2
const MAX_HEIGHT = 14
const COLOR_STOPS = [
  { max: 3.85, color: '#C96356', label: '< 3.85' },
  { max: 3.95, color: '#C7A05C', label: '3.85–3.95' },
  { max: 4.05, color: '#9ABF87', label: '3.95–4.05' },
  { max: 4.15, color: '#689668', label: '4.05–4.15' },
  { max: Infinity, color: '#245D46', label: '≥ 4.15' },
] as const

const stage = ref<HTMLElement>()
const level = ref<TerrainLevel>('building')
const districts = ref<DistrictView[]>([])
const hovered = ref<DistrictView>()
const loading = ref(true)
const error = ref('')
const featureCount = ref(0)
const basemapStatus = ref('')
const northAngle = ref(0)
const landmark = ref<{ name: string; lon: number; lat: number; source_elevation_m: number }>()
const landmarkLabel = ref<HTMLElement>()
const buildingSource = ref('')
const buildingMeshCount = ref(0)
const gpuGeometries = ref(0)
const devMode = import.meta.env.DEV
const touchInput = useMediaQuery('(pointer: coarse)')
const smallScreen = useMediaQuery('(max-width: 767px), (max-width: 1199px) and (max-height: 500px)')
const BUILDING_SCALE = 3000
const BUILDING_METERS_TO_SCENE = BUILDING_SCALE / 111320
const levelLabel = computed(() => ({ district: '行政区', community: '社区尺度', grid5: '片区尺度', fishnet2: '街道周边', building: '建筑模型' }[level.value]))
const rankedItems = computed(() => {
  let candidates = districts.value
  if (level.value === 'building') {
    const names = new Set<string>()
    candidates = [...districts.value].sort((a, b) => Number(b.landmark) - Number(a.landmark) || (b.actualHeight || 0) - (a.actualHeight || 0)).filter(item => { if(item.name === '名称未标注' || names.has(item.name)) return false; names.add(item.name); return true })
  }
  return candidates.slice(0, level.value === 'district' ? 11 : 20)
})
const scoreRange = computed(() => {
  if (!districts.value.length) return '—'
  const values = districts.value.map((item) => item.score)
  return `${Math.min(...values).toFixed(2)}–${Math.max(...values).toFixed(2)}`
})

let renderer: THREE.WebGLRenderer | undefined
let scene: THREE.Scene | undefined
let camera: THREE.PerspectiveCamera | undefined
let controls: OrbitControls | undefined
let frame = 0
let resizeObserver: ResizeObserver | undefined
let districtMeshes: THREE.Mesh[] = []
let terrainGroup: THREE.Group | undefined
let centerLon = 113.55
let centerLat = 23.12
let terrainToken = 0
let destroyed = false
let pointerStart: { x: number; y: number; id: number; time: number } | undefined
const buildingBatches = new Map<string, Array<{ geometry: THREE.BufferGeometry; district: DistrictView }>>()

function rings(geometry: any): number[][][][] {
  if (geometry?.type === 'Polygon') return [geometry.coordinates]
  if (geometry?.type === 'MultiPolygon') return geometry.coordinates
  return []
}

function collectCoordinates(geometry: any, target: number[][]) {
  for (const polygon of rings(geometry)) {
    for (const ring of polygon) target.push(...ring)
  }
}

function setProjection(features: any[]) {
  const coordinates: number[][] = []
  features.forEach((feature) => collectCoordinates(feature.geometry, coordinates))
  if (!coordinates.length) return
  const lons = coordinates.map((value) => value[0])
  const lats = coordinates.map((value) => value[1])
  centerLon = (Math.min(...lons) + Math.max(...lons)) / 2
  centerLat = (Math.min(...lats) + Math.max(...lats)) / 2
}

// Shape Y uses increasing latitude. After rotateX(-90°), north becomes -Z,
// so the fixed camera on +Z presents a conventional north-up map.
function point(value: number[]) {
  const longitudeScale = Math.cos(centerLat * Math.PI / 180)
  const scale = level.value === 'building' ? BUILDING_SCALE : 78
  return new THREE.Vector2(
    (value[0] - centerLon) * scale * longitudeScale,
    (value[1] - centerLat) * scale,
  )
}

function heightFor(score: number) {
  const ratio = THREE.MathUtils.clamp((score - SCORE_FLOOR) / (SCORE_CEILING - SCORE_FLOOR), 0, 1)
  return MIN_HEIGHT + ratio * (MAX_HEIGHT - MIN_HEIGHT)
}

function styleFor(score: number) {
  return COLOR_STOPS.find((stop) => score < stop.max) ?? COLOR_STOPS[COLOR_STOPS.length - 1]
}

function shapeFor(polygon: number[][][]) {
  const shape = new THREE.Shape(polygon[0].map(point))
  for (const hole of polygon.slice(1)) shape.holes.push(new THREE.Path(hole.map(point)))
  return shape
}

function createBase(features: any[]) {
  const material = new THREE.MeshStandardMaterial({ color: 0x3b3128, roughness: .84, metalness: .04, side: THREE.DoubleSide })
  for (const feature of features) {
    for (const polygon of rings(feature.geometry)) {
      if (!polygon[0]?.length) continue
      const geometry = new THREE.ShapeGeometry(shapeFor(polygon))
      geometry.rotateX(-Math.PI / 2)
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.y = level.value === 'building' ? 0 : .08
      terrainGroup!.add(mesh)
    }
  }
}

function createBuildingBasemap(areas: any[], roads: any[]) {
  const areaColors: Record<string, number> = { water: 0xaecfda, green: 0xb8d4a3, urban: 0xe3eadb }
  const batches = new Map<string, THREE.BufferGeometry[]>()
  for (const feature of areas) {
    const kind = String(feature.properties?.feature_class || 'urban')
    for (const polygon of rings(feature.geometry)) {
      if (!polygon[0]?.length) continue
      const geometry = new THREE.ShapeGeometry(shapeFor(polygon))
      geometry.rotateX(-Math.PI / 2)
      geometry.translate(0, kind === 'water' ? .02 : kind === 'green' ? .025 : .015, 0)
      const batch = batches.get(kind) || []
      batch.push(geometry); batches.set(kind, batch)
    }
  }
  for (const [kind, geometries] of batches) {
    const merged = mergeGeometries(geometries)
    geometries.forEach(geometry => geometry.dispose())
    if (!merged) throw new Error('地面背景合并失败')
    terrainGroup!.add(new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ color: areaColors[kind] || areaColors.urban, side: THREE.DoubleSide })))
  }
  const roadVertices: number[][] = [[], []]
  for (const feature of roads) {
    const major = ['motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link'].includes(String(feature.properties?.road_class || ''))
    const lines = feature.geometry?.type === 'LineString' ? [feature.geometry.coordinates]
      : feature.geometry?.type === 'MultiLineString' ? feature.geometry.coordinates : []
    for (const line of lines) {
      for (let index = 1; index < line.length; index++) {
        const a = point(line[index - 1]), b = point(line[index])
        roadVertices[major ? 1 : 0]!.push(a.x, .03, -a.y, b.x, .03, -b.y)
      }
    }
  }
  roadVertices.forEach((vertices, index) => {
    if (!vertices.length) return
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    terrainGroup!.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: index ? 0xa88d43 : 0x8ba584, transparent: true, opacity: index ? .85 : .64 })))
  })
}

function createIsland(feature: any, district: DistrictView) {
  const detailed = level.value === 'district'
  for (const polygon of rings(feature.geometry)) {
    if (!polygon[0]?.length) continue
    const geometry = new THREE.ExtrudeGeometry(shapeFor(polygon), {
      depth: district.height,
      bevelEnabled: detailed,
      bevelSize: detailed ? .055 : 0,
      bevelThickness: detailed ? .08 : 0,
      bevelSegments: detailed ? 2 : 0,
    })
    geometry.rotateX(-Math.PI / 2)
    if (level.value === 'building') {
      geometry.translate(0, .04, 0)
      const batch = buildingBatches.get(district.color) || []
      batch.push({ geometry, district })
      buildingBatches.set(district.color, batch)
      continue
    }
    const material = new THREE.MeshStandardMaterial({
      color: district.color,
      roughness: .48,
      metalness: .08,
      transparent: true,
      opacity: .96,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(district.color).multiplyScalar(.08),
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = .2
    mesh.userData = district
    districtMeshes.push(mesh)
    terrainGroup!.add(mesh)

    if (level.value !== 'fishnet2') {
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry, 20),
        new THREE.LineBasicMaterial({ color: 0x496c4e, transparent: true, opacity: detailed ? .58 : .28 }),
      )
      edges.position.copy(mesh.position)
      terrainGroup!.add(edges)
    }
  }
}

function flushBuildingBatches() {
  for (const [color, items] of buildingBatches) {
    let faceStart = 0
    const faces = items.map(({ geometry, district }) => {
      const faceEnd = faceStart + (geometry.index?.count || geometry.getAttribute('position').count) / 3
      const item = { start: faceStart, end: faceEnd, district }
      faceStart = faceEnd
      return item
    })
    const geometry = mergeGeometries(items.map(item => item.geometry))
    items.forEach(item => item.geometry.dispose())
    if (!geometry) throw new Error('建筑几何合并失败')
    const material = new THREE.MeshStandardMaterial({ color, roughness: .68, metalness: .02, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.userData.buildingFaces = faces
    districtMeshes.push(mesh)
    terrainGroup!.add(mesh)
  }
  buildingBatches.clear()
}

function updateLandmarkLabel() {
  if (!landmarkLabel.value || !landmark.value || !camera || !stage.value || level.value !== 'building') return
  const location = point([landmark.value.lon, landmark.value.lat])
  const projected = new THREE.Vector3(location.x, landmark.value.source_elevation_m * BUILDING_METERS_TO_SCENE + .8, -location.y).project(camera)
  const visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1
  landmarkLabel.value.style.opacity = visible ? '1' : '0'
  landmarkLabel.value.style.left = ((projected.x + 1) * stage.value.clientWidth / 2) + 'px'
  landmarkLabel.value.style.top = ((1 - projected.y) * stage.value.clientHeight / 2) + 'px'
}

function createDistrictBoundaries(features: any[]) {
  const material = new THREE.LineBasicMaterial({ color: 0x78916b, transparent: true, opacity: .82, depthTest: true })
  for (const feature of features) {
    for (const polygon of rings(feature.geometry)) {
      if (!polygon[0]?.length) continue
      const vertices = polygon[0].map((coordinate) => {
        const projected = point(coordinate)
        // Keep administrative outlines on the ground, slightly above the base.
        return new THREE.Vector3(projected.x, .12, -projected.y)
      })
      const geometry = new THREE.BufferGeometry().setFromPoints(vertices)
      terrainGroup!.add(new THREE.Line(geometry, material))
    }
  }
}

function resetView() {
  if (!camera || !controls) return
  // In building mode the contextual OSM basemap can contain long rivers or
  // roads. Fit the camera to the actual building cluster, not those context
  // features, so reset remains centered on the architectural sample.
  const bounds = new THREE.Box3()
  if (level.value === 'building' && districtMeshes.length) {
    for (const mesh of districtMeshes) {
      mesh.updateWorldMatrix(true, false)
      bounds.expandByObject(mesh)
    }
  } else if (terrainGroup) {
    bounds.setFromObject(terrainGroup)
  }
  const size = bounds.isEmpty() ? new THREE.Vector3(52, MAX_HEIGHT, 42) : bounds.getSize(new THREE.Vector3())
  const center = bounds.isEmpty() ? new THREE.Vector3() : bounds.getCenter(new THREE.Vector3())
  const verticalFov = THREE.MathUtils.degToRad(camera.fov)
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * Math.max(camera.aspect, .7))
  const fitDistance = Math.max(
    size.x / (2 * Math.tan(horizontalFov / 2)),
    size.z / (2 * Math.tan(verticalFov / 2)),
  ) * (level.value === 'building' ? 1.42 : 1.62)
  const distance = THREE.MathUtils.clamp(fitDistance, level.value === 'building' ? 75 : 128, level.value === 'building' ? 320 : 285)
  // Move the composition slightly northward and use a high viewing angle so
  // every scale starts with the whole Guangzhou extent in view.
  controls.minDistance = level.value === 'building' ? 35 : 90
  controls.maxDistance = level.value === 'building' ? 350 : 420
  controls.target.set(center.x, level.value === 'building' ? 1.3 : center.y + 5.5, level.value === 'building' ? center.z : center.z - size.z * .16)
  camera.position.set(center.x, controls.target.y + distance * (level.value === 'building' ? .68 : .91), controls.target.z + distance * (level.value === 'building' ? .73 : .48))
  controls.update()
  updateNorthIndicator()
}

function updateNorthIndicator() {
  if (!camera) return
  // The map is north-up in world coordinates: north points along -Z.
  // Project north onto the camera's screen axes as the user rotates the view.
  camera.updateMatrixWorld()
  const north = new THREE.Vector3(0, 0, -1)
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
  northAngle.value = THREE.MathUtils.radToDeg(Math.atan2(north.dot(right), north.dot(up)))
}

function inspect(event: PointerEvent) {
  if (event.type === 'pointermove' && event.pointerType !== 'mouse') return
  if (!renderer || !camera) return
  const rect = renderer.domElement.getBoundingClientRect()
  const mouse = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  )
  const raycaster = new THREE.Raycaster()
  raycaster.setFromCamera(mouse, camera)
  const hit = raycaster.intersectObjects(districtMeshes, false)[0]
  const next = hit?.object as THREE.Mesh | undefined
  hovered.value = level.value === 'building'
    ? next?.userData.buildingFaces?.find((item: any) => hit?.faceIndex != null && hit.faceIndex >= item.start && hit.faceIndex < item.end)?.district
    : next?.userData as DistrictView | undefined
  for (const mesh of level.value === 'building' ? [] : districtMeshes) {
    const material = mesh.material as THREE.MeshStandardMaterial
    material.emissiveIntensity = next && mesh.userData.id === next.userData.id ? .65 : .12
  }
  renderer.domElement.style.cursor = next ? 'pointer' : 'grab'
}

function clearInspect() {
  if (touchInput.value) return
  hovered.value = undefined
  if (level.value !== 'building') for (const mesh of districtMeshes) (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = .12
}

function animate() {
  if (destroyed || document.hidden) return
  frame = requestAnimationFrame(animate)
  controls?.update()
  updateNorthIndicator()
  renderer?.render(scene!, camera!)
  if (devMode && renderer && gpuGeometries.value !== renderer.info.memory.geometries) gpuGeometries.value = renderer.info.memory.geometries
  updateLandmarkLabel()
}

function resize() {
  if (!stage.value || !renderer || !camera) return
  const { clientWidth: width, clientHeight: height } = stage.value
  if (!width || !height) return
  renderer.setPixelRatio(Math.min(devicePixelRatio, smallScreen.value || touchInput.value ? 1.5 : 2))
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
}

function pointerDown(event: PointerEvent) {
  if (!event.isPrimary) { pointerStart = undefined; return }
  pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId, time: performance.now() }
}
function pointerUp(event: PointerEvent) {
  const start = pointerStart
  pointerStart = undefined
  if (event.pointerType !== 'mouse' && start && event.pointerId === start.id && performance.now() - start.time < 500 && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) inspect(event)
}
function pointerCancel() { pointerStart = undefined }
function visibilityChanged() {
  cancelAnimationFrame(frame)
  if (!document.hidden && !destroyed && renderer) animate()
}

function clearTerrain() {
  for (const items of buildingBatches.values()) items.forEach(item => item.geometry.dispose())
  buildingBatches.clear()
  if (terrainGroup && scene) {
    scene.remove(terrainGroup)
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    terrainGroup.traverse((object: any) => {
      if (object.geometry) geometries.add(object.geometry)
      const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : []
      list.forEach((material: THREE.Material) => materials.add(material))
    })
    geometries.forEach(geometry => geometry.dispose())
    materials.forEach(material => material.dispose())
  }
  terrainGroup = undefined
  districtMeshes = []
  buildingMeshCount.value = 0
}

async function loadTerrain() {
  const token = ++terrainToken
  const requestedLevel = level.value
  loading.value = true; error.value = ''; hovered.value = undefined; landmark.value = undefined
  try {
    const [data, boundaries] = await Promise.all([
      api.terrain(requestedLevel),
      requestedLevel === 'community' || requestedLevel === 'grid5' || requestedLevel === 'fishnet2' ? api.districtBoundaries() : Promise.resolve(null),
    ])
    if (destroyed || token !== terrainToken || !scene) return
    const features = data.feature_collection?.features || []
    if (requestedLevel === 'building' && !features.length) throw new Error('请先导入广州塔至六运小区建筑样本')
    districts.value = features.map((feature: any) => {
      const score = Number(feature.properties?.score ?? 0)
      const style = styleFor(score)
      const actualHeight = Number(feature.properties?.source_elevation_m ?? feature.properties?.height_m ?? 0)
      return {
        id: String(feature.properties?.unit_id || feature.properties?.name || '未命名单元'),
        name: String(feature.properties?.name || (requestedLevel === 'building' ? '名称未标注' : '未命名单元')), score,
        height: requestedLevel === 'building' ? actualHeight * BUILDING_METERS_TO_SCENE : heightFor(score),
        color: style.color, level: style.label,
        sampleCount: Number(feature.properties?.segment_count || 0),
        sampleStatus: String(feature.properties?.sample_status || 'sufficient'),
        actualHeight: actualHeight || undefined, heightSource: String(feature.properties?.height_source || ''),
        landmark: Boolean(feature.properties?.landmark),
      }
    }).sort((a: DistrictView, b: DistrictView) => b.score - a.score)
    featureCount.value = Number(data.feature_count || features.length)
    setProjection(features)
    if (requestedLevel === 'building' && data.bounds_wgs84?.length === 4) {
      centerLon = (data.bounds_wgs84[0] + data.bounds_wgs84[2]) / 2
      centerLat = (data.bounds_wgs84[1] + data.bounds_wgs84[3]) / 2
    }
    clearTerrain()
    terrainGroup = new THREE.Group(); scene.add(terrainGroup)
    basemapStatus.value = ''; buildingSource.value = ''
    if (requestedLevel === 'district') createBase(features)
    if (requestedLevel === 'building') {
      createBase(data.context?.land?.features || [])
      createBuildingBasemap(data.context?.areas?.features || [], data.context?.roads?.features || [])
      landmark.value = data.landmark
      buildingSource.value = String(data.source_file || 'Buildings Shapefile')
      basemapStatus.value = '广州塔 → 六运小区 · 局部真实底图'
    }
    const itemMap = new Map(districts.value.map(item => [item.id, item]))
    features.forEach((feature: any) => createIsland(feature, itemMap.get(String(feature.properties?.unit_id || feature.properties?.name))!))
    if (requestedLevel === 'building') { flushBuildingBatches(); buildingMeshCount.value = districtMeshes.length }
    if (boundaries?.features) createDistrictBoundaries(boundaries.features)
    resetView()
  } catch (reason: any) {
    if (token === terrainToken && !destroyed) error.value = reason.message || '三维专题图加载失败'
  } finally {
    if (token === terrainToken && !destroyed) loading.value = false
  }
}

async function build() {
  try {
    await nextTick()
    if (destroyed) return
    scene = new THREE.Scene()
    scene.background = new THREE.Color(0x1c1916)
    scene.fog = new THREE.FogExp2(0x1c1916, .0011)
    camera = new THREE.PerspectiveCamera(38, 1, .1, 600)
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    // Avoid the finite square directional-shadow frustum appearing as a gray
    // rectangle over the extruded map.
    renderer.shadowMap.enabled = false
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    stage.value!.appendChild(renderer.domElement)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableRotate = true
    controls.enableDamping = true
    controls.dampingFactor = .06
    controls.enablePan = true
    controls.touches.ONE = THREE.TOUCH.ROTATE
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN
    controls.autoRotate = false
    controls.minDistance = 90
    controls.maxDistance = 420
    controls.minPolarAngle = .01
    controls.maxPolarAngle = Math.PI - .01
    resetView()

    scene.add(new THREE.HemisphereLight(0xffffff, 0x3b3128, 2.2))
    const keyLight = new THREE.DirectionalLight(0xdcefff, 4.2)
    keyLight.position.set(-38, 62, 45)
    scene.add(keyLight)
    const rimLight = new THREE.DirectionalLight(0xcdb48c, 2.1)
    rimLight.position.set(48, 28, -55)
    scene.add(rimLight)

    renderer.domElement.addEventListener('pointermove', inspect)
    renderer.domElement.addEventListener('pointerleave', clearInspect)
    renderer.domElement.addEventListener('pointerdown', pointerDown)
    renderer.domElement.addEventListener('pointerup', pointerUp)
    renderer.domElement.addEventListener('pointercancel', pointerCancel)
    document.addEventListener('visibilitychange', visibilityChanged)
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(stage.value!)
    resize()
    animate()
    await loadTerrain()
  } catch (reason: any) {
    error.value = reason.message || '三维专题图加载失败'
  } finally {
    loading.value = false
  }
}

onMounted(build)
onBeforeUnmount(() => {
  destroyed = true
  terrainToken += 1
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  controls?.dispose()
  clearTerrain()
  renderer?.domElement.removeEventListener('pointermove', inspect)
  renderer?.domElement.removeEventListener('pointerleave', clearInspect)
  renderer?.domElement.removeEventListener('pointerdown', pointerDown)
  renderer?.domElement.removeEventListener('pointerup', pointerUp)
  renderer?.domElement.removeEventListener('pointercancel', pointerCancel)
  document.removeEventListener('visibilitychange', visibilityChanged)
  renderer?.dispose()
  renderer?.domElement.remove()
  districtMeshes = []
})
</script>

<template>
  <ResponsiveWorkspace class="island-page" :title="uiText('图例与建筑详情')" :data-building-batches="level === 'building' ? buildingMeshCount : undefined" :data-feature-count="featureCount" :data-gpu-geometries="devMode ? gpuGeometries : undefined">
    <section class="island-stage-wrap">
      <div ref="stage" class="island-stage"></div>
      <div class="island-title">
        <span>{{ uiText(BRAND_NAME) }}{{ uiText(" · 空天地多源感知") }}</span>
        <h2>{{ uiText(level === 'building' ? '广州塔CBD区域建筑模型' : '广州三维形态与环境感知') }}</h2>
        <p>{{ uiText(touchInput ? '单指旋转 · 双指缩放与平移 · 轻触查看详情' : '左键自由旋转 · 右键平移 · 滚轮缩放') }}</p>
      </div>
      <a-segmented v-model:value="level" class="island-scale" :options="uiOptions([
        { label: '建筑模型', value: 'building' },
        { label: '行政区', value: 'district' },
        { label: '社区尺度', value: 'community' },
        { label: '片区 · 5 km', value: 'grid5' },
        { label: '网格 · 2 km', value: 'fishnet2' },
      ])" @change="loadTerrain" />
      <button class="island-reset" type="button" @click="resetView">{{ uiText("复位视角") }}</button>
      <div v-if="level === 'building' && landmark" ref="landmarkLabel" class="landmark-label"><b>{{ uiText(landmark.name) }}</b><span>{{ uiText("源高程 ") }}{{ uiText(landmark.source_elevation_m) }}{{ uiText(" 米") }}</span></div>
      <div class="north-arrow"><b>N</b><i :style="{ transform: `rotate(${northAngle}deg)` }">↑</i></div>
      <div v-if="hovered" class="island-tooltip">
        <button v-if="touchInput" type="button" class="island-tooltip-close" :aria-label="uiText('关闭建筑详情')" @click="hovered = undefined">×</button>
        <b>{{ uiText(hovered.name) }}</b>
        <span>{{ uiText(level === 'building' ? '邻近街段评分' : '综合评分') }} {{ uiText(hovered.score.toFixed(2)) }}</span>
        <span v-if="level === 'building'">{{ uiText("源高程 ") }}{{ uiText(hovered.actualHeight?.toFixed(1)) }}{{ uiText("米") }}</span>
        <span v-if="level === 'building'">{{ uiText("依据 ") }}{{ uiText(hovered.heightSource) }}</span>
        <span v-else>{{ uiText("视觉高度 ") }}{{ uiText(hovered.height.toFixed(1)) }}</span>
        <span v-if="level !== 'district'">{{ uiText("样本街段 ") }}{{ uiText(hovered.sampleCount) }}{{ uiText(" 条") }}</span>
      </div>
      <a-spin v-if="loading" class="island-loader" />
      <a-alert v-if="error" class="island-error" type="error" :message="uiText(error)" show-icon />
    </section>
    <template #panel><aside class="island-side">
      <span class="section-kicker">{{ uiText(level === 'building' ? '真实建筑局部成果' : '空间形态与环境评分') }}</span><h3>{{ uiText(level === 'building' ? '广州塔CBD区域建筑模型' : levelLabel + '环境评分') }}</h3>
      <div class="island-facts"><span>{{ uiText("实际分值范围") }}<b>{{ uiText(scoreRange) }}</b></span><span>{{ uiText("空间单元数量") }}<b>{{ uiText(featureCount) }}</b></span></div>
      <div class="island-legend">
        <b>{{ uiText(level === 'building' ? '关联街段环境评分' : '综合评分分级') }}</b>
        <span v-for="item in COLOR_STOPS" :key="item.label"><i :style="{ background: item.color }"></i>{{ uiText(item.label) }}</span>
      </div>
      <b class="rank-title">{{ uiText(level === 'district' ? '全部行政区' : level === 'building' ? '区域主要建筑' : '评分前 20 个街道周边') }}</b>
      <div class="island-rank">
        <div v-for="(item,index) in rankedItems" :key="item.id">
          <i>{{ uiText(String(index+1).padStart(2,'0')) }}</i>
          <b><em :style="{ background: item.color }"></em>{{ uiText(item.name) }}</b>
          <span>{{ uiText(item.score.toFixed(2)) }}<small>{{ uiText(level === 'building' ? `高程 ${item.actualHeight?.toFixed(1)}米` : `高度 ${item.height.toFixed(1)}`) }}</small></span>
        </div>
      </div>
      <a-alert v-if="level !== 'building'" type="info" show-icon :message="uiText('评分数据渲染')" :description="uiText('网格高度和颜色表达街段环境评分聚合结果。')" />
    </aside></template>
  </ResponsiveWorkspace>
</template>

<style scoped>
.island-page{gap:0}.island-tooltip-close{position:absolute;right:3px;top:3px;width:36px;height:36px;border:0;border-radius:50%;background:transparent;color:var(--teal);font-size:24px;pointer-events:auto;cursor:pointer}.island-tooltip:has(.island-tooltip-close){padding-right:38px}
.landmark-label{position:absolute;z-index:3;display:grid;gap:2px;transform:translate(-50%,-115%);padding:7px 10px;border:1px solid #374748;border-radius:var(--radius-sm);color:var(--teal);background:rgba(28, 25, 22, .94);box-shadow:var(--shadow);pointer-events:none;white-space:nowrap}.landmark-label b{font-size:14px}.landmark-label span{font-size:12px;color:var(--gold)}.building-source{margin:12px 0 0;font-size:12px;color:var(--muted);overflow-wrap:anywhere}

.island-scale{position:absolute;z-index:4;left:24px;top:112px;max-width:calc(100% - 48px);border:1px solid var(--line);background:rgba(28, 25, 22, .94);backdrop-filter:blur(16px);overflow-x:auto;white-space:nowrap;flex-shrink:0}.island-scale :deep(.ant-segmented-item){color:var(--muted);font-size:14px}.island-scale :deep(.ant-segmented-item-selected){color:var(--teal);background:#1f292a}
.island-reset{position:absolute;z-index:3;right:22px;bottom:22px;padding:9px 15px;border:1px solid var(--line);border-radius:var(--radius-pill);color:var(--teal);background:rgba(28, 25, 22, .94);cursor:pointer;backdrop-filter:blur(16px);font-size:14px}.island-reset:hover{background:var(--soft)}.north-arrow{position:absolute;z-index:3;right:26px;top:24px;display:grid;justify-items:center;color:var(--teal)}.north-arrow b{font-size:13px}.north-arrow i{font-size:30px;line-height:30px;font-style:normal;color:var(--gold)}
.island-tooltip{position:absolute;z-index:3;left:24px;bottom:24px;display:grid;gap:4px;min-width:150px;padding:14px 16px;border:1px solid var(--line);border-radius:var(--radius-md);background:rgba(28, 25, 22, .94);box-shadow:var(--shadow);pointer-events:none}.island-tooltip b{color:var(--ink)}.island-tooltip span{color:var(--muted);font-size:14px}.island-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:16px 0}.island-facts span{padding:12px;border:1px solid var(--line);border-radius:var(--radius-sm);color:var(--muted);font-size:13px;background:#202a2a}.island-facts b{display:block;margin-top:5px;color:var(--teal);font-size:20px}
.island-legend{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:16px 0;padding:14px;border:1px solid var(--line);border-radius:var(--radius-md);background:#202a2b}.island-legend>b{grid-column:1/-1;margin-bottom:2px;font-size:14px}.island-legend span{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:13px}.island-legend i,.island-rank em{display:inline-block;width:9px;height:9px;border-radius:3px}.rank-title{display:block;margin:15px 0 2px;color:var(--muted);font-size:14px}.island-rank b{display:flex;align-items:center;gap:7px;font-size:15px}.island-rank em{flex:0 0 auto}.island-rank span{text-align:right;font-size:15px}.island-rank small{display:block;color:var(--muted);font-size:12px}.basemap-credit{position:absolute;z-index:3;left:24px;bottom:22px;display:grid;gap:2px;padding:9px 12px;border:1px solid var(--line);border-radius:var(--radius-sm);color:var(--muted);background:rgba(28, 25, 22, .94);pointer-events:auto}.basemap-credit b{font-size:13px;color:var(--teal)}.basemap-credit a{width:max-content;color:var(--muted);font-size:12px;text-decoration:none}.basemap-credit a:hover{text-decoration:underline}.basemap-credit span{font-size:12px}.island-tooltip+.basemap-credit{left:205px}
@media(max-width:720px){.island-title{left:18px;top:18px}.island-title h2{font-size:23px}.island-scale{left:16px;max-width:calc(100% - 32px);top:110px}}

@media(max-width:767px){.island-tooltip{left:12px;bottom:76px;max-width:calc(100% - 24px);font-size:15px}.island-tooltip+.basemap-credit{display:none}.basemap-credit{left:12px;bottom:72px;max-width:calc(100% - 24px)}.basemap-credit span{display:none}.island-reset{right:12px;top:174px;bottom:auto;min-height:44px}.north-arrow{right:16px;top:16px}.island-title{right:42px}.island-title h2{font-size:20px}.island-scale{top:106px;left:12px;max-width:calc(100% - 24px)}.island-scale :deep(.ant-segmented-item-label){min-height:40px;line-height:40px}.island-title p{font-size:13px}}
@media(max-height:500px) and (max-width:1199px){.island-title span,.island-title p{display:none}.island-title h2{font-size:18px;margin:0}.island-scale{top:54px}.basemap-credit{display:none}}
.island-rank div{grid-template-columns:24px minmax(0,1fr) 66px;gap:8px}.island-rank b{line-height:1.5;overflow-wrap:anywhere}.island-rank small{line-height:1.5}.island-legend{gap:10px 7px}.island-side h3{font-size:22px;line-height:1.45}.landmark-label{white-space:normal;max-width:190px}.island-scale :deep(.ant-segmented-item-label){min-height:38px;line-height:38px}.island-title{max-width:calc(100% - 80px)}.island-title p{line-height:1.5}.island-scale{top:124px}@media(max-width:767px){.island-title h2{font-size:20px}.island-scale{top:128px}.island-reset{top:192px}}@media(max-height:500px) and (max-width:1199px){.island-scale{top:54px}}
</style>
