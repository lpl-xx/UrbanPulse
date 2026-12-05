<script setup lang="ts">
import {tr as uiText,localizeOptions as uiOptions} from "../i18n"



import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { AimOutlined, AppstoreOutlined, CloseOutlined, CompassOutlined, EnvironmentOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import SiteFilingInfo from './SiteFilingInfo.vue'
import { api } from '../services/api'
import { METRIC_OPTIONS, METRIC_LABELS } from '../constants/metrics'
import type {MapView,SceneOverlays} from './map/sceneTypes'
import {buildSceneOverlays,resizeOverlayLines,type ScenePin} from '../services/sceneOverlays'
import ResultFocusEffects from './map/ResultFocusEffects.vue'
import {resultBeacons,resultRevision,type ScreenResultBeacon} from '../services/resultMapEffects'

const props=withDefaults(defineProps<{embedded?:boolean;view?:MapView;overlays?:SceneOverlays;selectable?:boolean;boxSelect?:boolean}>(),{embedded:false,selectable:false,boxSelect:false})
const emit=defineEmits<{view:[view:MapView];refresh:[view:MapView];pick:[point:{lon:number;lat:number}];doublepick:[point:{lon:number;lat:number}];move:[point:{lon:number;lat:number}];feature:[feature:any]}>()

type Feature = { geometry: any; properties: Record<string, any> }
type Face = { end: number; feature: Feature }
const route = useRoute(), router = useRouter(), stage = ref<HTMLElement>()
const center = ref({ lon: 113.321, lat: 23.1215 }), radius = ref(1800), place = ref('cbd')
const busy = ref(false), error = ref(''), selected = ref<Feature>(), data = ref<Record<string, any>>()
const featureDetails = ref<Record<string,any>>(), detailBusy = ref(false), detailError = ref('')
const selectedKind = computed(()=>selected.value?.properties.kind || 'building')
const environment = computed(()=>selectedKind.value==='building' ? featureDetails.value?.environment : featureDetails.value)
const streetMetrics = METRIC_OPTIONS.filter(m=>['bul','sky','veg','vis'].includes(m.value))
const airMetrics = METRIC_OPTIONS.filter(m=>['co','no2','o3','pm25','pm10','so2'].includes(m.value))
function metricText(v: unknown) { return v!=null && Number.isFinite(Number(v)) ? Number(v).toFixed(2) : '—' }
let detailController: AbortController | undefined, detailSerial=0
let roadTargets: Array<{feature:Feature;a:THREE.Vector3;b:THREE.Vector3}>=[]
let annotationGroup:THREE.Group|undefined,annotationPins:ScenePin[]=[],lastMove=0
const screenPins=ref<Array<{id:string;label:string;color:string;x:number;y:number;arrow?:boolean}>>([]),summaryScreen=ref<{x:number;y:number}>()
const effectTargets=computed(()=>resultBeacons(props.overlays||{}))
const effectRevision=computed(()=>resultRevision(props.overlays||{}))
const screenEffects=ref<ScreenResultBeacon[]>([])
const buildingsVisible = ref(true), contextVisible = ref(true), roadsVisible = ref(true), metric = ref('none'), layersOpen = ref(false)
const presets = [
  { key: 'cbd', name: '广州塔 · 珠江新城', lon: 113.321, lat: 23.1215 },
  { key: 'dongshan', name: '东山口', lon: 113.29547, lat: 23.12576 },
  { key: 'tianhe', name: '天河体育中心', lon: 113.3268, lat: 23.1392 },
  { key: 'yuexiu', name: '越秀公园', lon: 113.2705, lat: 23.1433 },
]
const label = computed(() => presets.find(p => p.key === place.value)?.name || '地图选中位置')
const modelCount = computed(() => data.value?.buildings?.features?.length || 0)
const selectedNames = computed<string[]>(() => selected.value?.properties.names?.length ? selected.value.properties.names : selected.value?.properties.name ? [selected.value.properties.name] : [])
let world: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer | undefined, controls: OrbitControls
let sun: THREE.DirectionalLight
let current: THREE.Group | undefined, buildings: THREE.Mesh | undefined, roadGroup: THREE.Group | undefined, areaGroup: THREE.Group | undefined, selection: THREE.Group
let observer: ResizeObserver | undefined, frame = 0, serial = 0, disposed = false, contextLost = false, controller: AbortController | undefined
let origin = { x: 0, y: 0 }, loadedRadius = 1800, pointer: { x: number; y: number } | undefined
const scale = .02, R = 6378137
function merc(lon: number, lat: number) { return { x: R * lon * Math.PI / 180, y: R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) } }
function toWorld(c: number[]) { const p = merc(c[0]!, c[1]!); return new THREE.Vector2((p.x-origin.x)*scale, (p.y-origin.y)*scale) }
function polygons(g: any): number[][][][] { return g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [] }
function shape(p: number[][][]) { const s = new THREE.Shape(p[0]!.map(toWorld)); for (const hole of p.slice(1)) s.holes.push(new THREE.Path(hole.map(toWorld))); return s }
function dispose(group?: THREE.Group) {
  if (!group) return
  const materials = new Set<THREE.Material>()
  group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(v => materials.add(v)) })
  materials.forEach(m => m.dispose()); group.clear()
}
function render() {
  if (frame || disposed || contextLost || !renderer || document.hidden) return
  frame = requestAnimationFrame(() => { frame = 0; if (!disposed && !contextLost && renderer){renderer.render(world, camera);positionAnnotations()} })
}
function resize() {
  if (!renderer || !stage.value) return
  const w = stage.value.clientWidth, h = stage.value.clientHeight
  if (!w || !h) return
  renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix();if(annotationGroup)resizeOverlayLines(annotationGroup,w,h); render()
}
function positionAnnotations(){
  if(!stage.value || !camera)return
  const w=stage.value.clientWidth,h=stage.value.clientHeight
  screenEffects.value=effectTargets.value.flatMap(p=>{const at=toWorld([p.lon,p.lat]),v=new THREE.Vector3(at.x,p.height*scale/Math.cos(center.value.lat*Math.PI/180),-at.y).project(camera);return v.z<=-1||v.z>=1?[]:[{...p,x:(v.x+1)*w/2,y:(1-v.y)*h/2}]})
  screenPins.value=annotationPins.flatMap(p=>{const v=p.position.clone().project(camera);return v.z<=-1||v.z>=1||Math.abs(v.x)>1.1||Math.abs(v.y)>1.1?[]:[{id:p.id,label:p.label,color:p.color,arrow:p.arrow,x:(v.x+1)*w/2,y:(1-v.y)*h/2}]})
  const point=props.overlays?.summaryPoint
  if(point){const p=toWorld([point.lon,point.lat]),v=new THREE.Vector3(p.x,.35,-p.y).project(camera);summaryScreen.value=v.z>-1&&v.z<1?{x:(v.x+1)*w/2,y:(1-v.y)*h/2}:undefined}else summaryScreen.value=undefined
}
function pixelSize(){return camera.position.distanceTo(controls.target)*2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)/Math.max(1,stage.value?.clientHeight||1)}
function redrawAnnotations(force=false){
  if(busy.value&&!force)return
  if(!annotationGroup || !renderer || !stage.value)return
  dispose(annotationGroup)
  annotationPins=buildSceneOverlays(props.overlays||{},annotationGroup,{toWorld,metres:scale/Math.cos(center.value.lat*Math.PI/180),pixel:Math.max(.001,pixelSize()),width:stage.value.clientWidth,height:stage.value.clientHeight})
  highlightResultBuildings(annotationGroup)
  render()
}
/** Spatial context highlight only: buildings inherit the selected area's display colour, not a building score. */
function highlightResultBuildings(target:THREE.Group){
 const rows=props.overlays?.highlight?.features||[]
 const selectedRows=rows.filter((f:any)=>f.properties?.focused||(rows.length<=3&&f.properties?.scenario_delta))
 if(!selectedRows.length||!buildingsVisible.value)return
 const insideRing=(x:number,y:number,ring:number[][])=>{
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i]!,b=ring[j]!
   if((a[1]!>y)!==(b[1]!>y)&&x<(b[0]!-a[0]!)*(y-a[1]!)/(b[1]!-a[1]!)+a[0]!)inside=!inside
  }
  return inside
 }
 const scopes=selectedRows.flatMap((f:any)=>polygons(f.geometry).map(p=>({polygon:p,color:f.properties?.visual_color||'#d6ac79'})))
 const batches=new Map<string,THREE.BufferGeometry[]>()
 let count=0
 for(const f of data.value?.buildings?.features||[]){
  if(count>=120)break
  const parts=polygons(f.geometry),ring=parts[0]?.[0]
  if(!ring?.length)continue
  const lon=ring.reduce((v,p)=>v+p[0]!,0)/ring.length,lat=ring.reduce((v,p)=>v+p[1]!,0)/ring.length
  const scope=scopes.find((s:any)=>insideRing(lon,lat,s.polygon[0])&&!s.polygon.slice(1).some((hole:number[][])=>insideRing(lon,lat,hole)))
  if(!scope)continue
  const height=Number(f.properties.height_m)*scale/Math.cos(center.value.lat*Math.PI/180)
  if(!Number.isFinite(height)||height<=0)continue
  const geos=batches.get(scope.color)||[]
  for(const p of parts){const geo=new THREE.ExtrudeGeometry(shape(p),{depth:height+.035,bevelEnabled:false});geo.rotateX(-Math.PI/2);geo.translate(0,.105,0);geos.push(geo)}
  batches.set(scope.color,geos);count++
 }
 for(const [color,geos] of batches){
  const merged=mergeGeometries(geos);geos.forEach(g=>g.dispose());if(!merged)continue
  const material=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.12,transparent:true,opacity:.58,roughness:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  const model=new THREE.Mesh(merged,material);model.renderOrder=4;target.add(model)
  const edges=new THREE.LineSegments(new THREE.EdgesGeometry(merged,28),new THREE.LineBasicMaterial({color,transparent:true,opacity:.8,depthWrite:false}));edges.renderOrder=5;target.add(edges)
 }
}
function currentSceneView():MapView{
  if(!camera || !controls)return props.view||{lon:center.value.lon,lat:center.value.lat,zoom:14,bbox:data.value?.bbox||[113.3,23.1,113.34,23.14]}
  const x=origin.x+controls.target.x/scale,y=origin.y-controls.target.z/scale,mpp=pixelSize()/scale
  const lon=x/R*180/Math.PI,lat=(2*Math.atan(Math.exp(y/R))-Math.PI/2)*180/Math.PI
  const zoom=Math.max(8,Math.min(19,Math.log2(2*Math.PI*R/(256*mpp))))
  const dx=mpp*(stage.value?.clientWidth||600)/2,dy=mpp*(stage.value?.clientHeight||600)/2
  const longitude=(v:number)=>v/R*180/Math.PI,latitude=(v:number)=>(2*Math.atan(Math.exp(v/R))-Math.PI/2)*180/Math.PI
  return {lon,lat,zoom,bbox:[longitude(x-dx),latitude(y-dy),longitude(x+dx),latitude(y+dy)]}
}
function applyCameraView(view:MapView){
  if(!controls || !stage.value)return
  const p=toWorld([view.lon,view.lat]),mpp=2*Math.PI*R/(256*2**view.zoom),distance=mpp*scale*stage.value.clientHeight/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2))
  const d=Math.max(5,distance),pitch=THREE.MathUtils.degToRad(55)
  controls.target.set(p.x,0,-p.y);camera.position.copy(controls.target).add(new THREE.Vector3(0,d*Math.sin(pitch),d*Math.cos(pitch)));controls.maxDistance=Math.max(d*3,400);controls.update();render()
}
function controlsEnded(){
  if(!props.embedded)return
  emit('view',currentSceneView())
}
async function focusPoint(point:{lon:number;lat:number}){
 if(!renderer||disposed)return
 const p=merc(point.lon,point.lat),loaded=merc(center.value.lon,center.value.lat)
 const distance=Math.hypot(p.x-loaded.x,p.y-loaded.y)*Math.cos(center.value.lat*Math.PI/180)
 if(current&&distance<loadedRadius*.8){
  const target=toWorld([point.lon,point.lat]),shift=new THREE.Vector3(target.x-controls.target.x,0,-target.y-controls.target.z)
  controls.target.add(shift);camera.position.add(shift);controls.update();render();emit('view',currentSceneView());return
 }
 center.value={...point};place.value='custom';await loadScene()
 if(current&&!error.value){applyCameraView({...currentSceneView(),...point,zoom:16});emit('view',currentSceneView())}
}
// The light is fixed in city coordinates. Rebuild its shadow map only when
// loading a different street block or changing building visibility.
function updateFixedShadows() {
  if (!renderer || !sun || !current) return
  const box = new THREE.Box3()
  if(buildings)box.setFromObject(buildings)
  if(data.value?.bbox){const b=data.value.bbox,a=toWorld([b[0],b[1]]),z=toWorld([b[2],b[3]]);box.expandByPoint(new THREE.Vector3(a.x,0,-a.y));box.expandByPoint(new THREE.Vector3(z.x,0,-z.y))}
  if(box.isEmpty())box.setFromObject(current)
  const focus = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3()), distance = Math.max(40, size.length()*2)
  sun.target.position.copy(focus)
  sun.position.copy(focus).addScaledVector(new THREE.Vector3(-.65,1,.45).normalize(),distance)
  sun.target.updateMatrixWorld();sun.updateMatrixWorld();sun.shadow.updateMatrices(sun)
  const shadowCamera = sun.shadow.camera, inverse = shadowCamera.matrixWorldInverse
  const lightBounds = new THREE.Box3()
  for (const x of [box.min.x,box.max.x]) for (const y of [box.min.y,box.max.y]) for (const z of [box.min.z,box.max.z]) {
    lightBounds.expandByPoint(new THREE.Vector3(x,y,z).applyMatrix4(inverse))
  }
  const padding = Math.max(2,Math.max(size.x,size.z)*.08)
  shadowCamera.left=lightBounds.min.x-padding;shadowCamera.right=lightBounds.max.x+padding
  shadowCamera.bottom=lightBounds.min.y-padding;shadowCamera.top=lightBounds.max.y+padding
  shadowCamera.near=Math.max(.1,-lightBounds.max.z-padding);shadowCamera.far=-lightBounds.min.z+padding
  shadowCamera.updateProjectionMatrix()
  sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;render()
}
function reset(top = false) {
  if (!controls) return
  const width = loadedRadius*2*scale/Math.cos(center.value.lat*Math.PI/180), distance = Math.max(width, width/Math.max(.5,camera.aspect))*1.3
  controls.target.set(0,0,0)
  camera.position.set(top ? 0 : distance*.32, top ? distance : distance*.82, top ? .01 : distance*.78)
  controls.maxDistance = distance*3; controls.update();if(props.embedded){redrawAnnotations();emit('view',currentSceneView())} render()
}
function areaMeshes(features: Feature[], target: THREE.Group) {
  const colors: Record<string, string> = { water: '#27383e', green: '#303c32', urban: '#302c28' }
  const batches = new Map<string, THREE.BufferGeometry[]>()
  for (const f of features) for (const p of polygons(f.geometry)) {
    if (!p[0]?.length) continue
    const kind = f.properties.kind, geo = new THREE.ShapeGeometry(shape(p)); geo.rotateX(-Math.PI/2); geo.translate(0, kind === 'water' ? .035 : kind === 'green' ? .018 : .008, 0)
    const batch = batches.get(kind) || []; batch.push(geo); batches.set(kind, batch)
  }
  for (const [kind, geos] of batches) {
    const merged = mergeGeometries(geos); geos.forEach(g => g.dispose())
    if (merged) target.add(new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ color: colors[kind] || '#302c28', side: THREE.DoubleSide, toneMapped: false })))
  }
}
const palette = ['#bd6b62','#c6a568','#a4bc8d','#6d9977','#326d55']
function scoreColor(value: any, min: number, max: number) {
  if (value == null || !Number.isFinite(Number(value))) return '#a7afaa'
  const ratio = max === min ? .5 : Math.max(0,Math.min(1,(Number(value)-min)/(max-min)))
  return palette[Math.min(4,Math.floor(ratio*5))]!
}
function roadMeshes(features: Feature[], target: THREE.Group, network = false, highlight = false) {
  const batches = new Map<string, number[]>()
  const values = network ? [] : features.map(f=>f.properties.metrics?.[metric.value]).filter(v=>v!=null&&Number.isFinite(Number(v))).map(Number)
  const min = values.length ? Math.min(...values) : 0, max = values.length ? Math.max(...values) : 5
  for (const f of features) {
    const color = highlight ? '#287c59' : !network && metric.value !== 'none' ? scoreColor(f.properties.metrics?.[metric.value],min,max) : '#96918a'
    const vertices = batches.get(color) || [], rank = Number(f.properties.road_rank || 5)
    const half = (highlight ? 6 : network ? 1.5 : rank <= 2 ? 5 : rank <= 4 ? 3.4 : 2.5)*scale/Math.cos(center.value.lat*Math.PI/180)
    const lines = f.geometry?.type === 'MultiLineString' ? f.geometry.coordinates : f.geometry?.type === 'LineString' ? [f.geometry.coordinates] : []
    for (const line of lines) for (let i=1; i<line.length; i++) {
      const a = toWorld(line[i-1]), b = toWorld(line[i]), d = b.clone().sub(a)
      if (d.lengthSq()<1e-12) continue
      const n = new THREE.Vector2(-d.y,d.x).normalize().multiplyScalar(half)
      for (const p of [a.clone().add(n),a.clone().sub(n),b.clone().add(n),a.clone().sub(n),b.clone().sub(n),b.clone().add(n)]) vertices.push(p.x,highlight ? .15 : network ? .05 : .065,-p.y)
    }
    batches.set(color,vertices)
  }
  for (const [color, vertices] of batches) {
    if (!vertices.length) continue
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3))
    const mesh=new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: highlight ? 1 : network ? .36 : metric.value === 'none' ? .72 : 1, depthWrite: false, toneMapped: false }));if(highlight)mesh.renderOrder=3;target.add(mesh)
  }
}
function recolor() {
  if (!roadGroup || !data.value) return
  dispose(roadGroup); roadMeshes(data.value.network?.features || [],roadGroup,true); roadMeshes(data.value.roads?.features || [],roadGroup); render()
}
function clearSelected() { detailSerial++;detailController?.abort();featureDetails.value=undefined;detailBusy.value=false;detailError.value='';selected.value = undefined; if (selection) dispose(selection); render() }
async function loadFeatureDetails(f: Feature) {
  const id=++detailSerial;detailController?.abort();detailController=new AbortController();featureDetails.value=undefined;detailError.value='';detailBusy.value=true
  try {
    const detail=await api.cityFeature(f.properties.kind||'building',f.properties.id,data.value?.source?.id,detailController.signal)
    if(id===detailSerial && !disposed)featureDetails.value=detail
  } catch(e) { if(id===detailSerial && !disposed && (e as Error).name!=='AbortError')detailError.value=(e as Error).message }
  finally{if(id===detailSerial)detailBusy.value=false}
}
function selectFeature(f: Feature) {
  selected.value = f; dispose(selection)
  loadFeatureDetails(f)
  if(f.properties.kind && f.properties.kind!=='building'){roadMeshes([f],selection,f.properties.kind==='network',true);render();return}
  const h = Number(f.properties.height_m)*scale/Math.cos(center.value.lat*Math.PI/180)
  for (const p of polygons(f.geometry)) {
    const geo = new THREE.ExtrudeGeometry(shape(p), { depth: h+.025, bevelEnabled: false }); geo.rotateX(-Math.PI/2); geo.translate(0,.105,0)
    const highlighted=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({ color: '#e8c49c', emissive: '#a3673f', emissiveIntensity: .18, roughness: .65 }));highlighted.receiveShadow=true;selection.add(highlighted)
    const edges = new THREE.EdgesGeometry(geo,25); selection.add(new THREE.LineSegments(edges,new THREE.LineBasicMaterial({ color: '#b87c45',transparent:true,opacity:.9 })))
  }
  render()
}
function markOrigin(target: THREE.Group) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(.65,1,40),new THREE.MeshBasicMaterial({ color: '#b79455', side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))
  ring.rotation.x = -Math.PI/2; ring.position.y = .085; target.add(ring)
}
async function loadScene(preserveCamera=false) {
  if (!renderer) return
  const id=++serial; controller?.abort(); controller=new AbortController(); busy.value=true; error.value='';clearSelected()
  let pending: THREE.Group | undefined, raw: THREE.BufferGeometry[] = []
  const previousOrigin = {...origin}
  try {
    const response = await api.cityScene(center.value.lon,center.value.lat,radius.value,controller.signal)
    if (id!==serial || disposed) return
    const view=preserveCamera?{position:camera.position.clone(),target:controls.target.clone()}:undefined
    const c=response.center; origin=merc(c.lon,c.lat); pending=new THREE.Group()
    for(const [key,kind] of [['buildings','building'],['roads','road'],['network','network']])for(const f of response[key!]?.features||[])f.properties.kind=kind
    const areas=new THREE.Group(),roads=new THREE.Group(),highlights=new THREE.Group(),annotations=new THREE.Group();pending.add(areas,roads,highlights,annotations)
    const sw=toWorld([response.bbox[0],response.bbox[1]]),ne=toWorld([response.bbox[2],response.bbox[3]])
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(ne.x-sw.x,ne.y-sw.y),new THREE.MeshBasicMaterial({ color: '#26231f', side: THREE.DoubleSide, toneMapped: false }));floor.rotation.x=-Math.PI/2;pending.add(floor)
    const shadowFloor=new THREE.Mesh(new THREE.PlaneGeometry(ne.x-sw.x,ne.y-sw.y),new THREE.ShadowMaterial({ color: '#090807', opacity: .38, depthWrite: false, toneMapped: false }))
    shadowFloor.rotation.x=-Math.PI/2;shadowFloor.position.y=.078;shadowFloor.receiveShadow=true;shadowFloor.renderOrder=2;pending.add(shadowFloor)
    areaMeshes(response.areas.features,areas); areas.visible=contextVisible.value
    roadMeshes(response.network.features,roads,true);roadMeshes(response.roads.features,roads);roads.visible=roadsVisible.value
    const faces: Face[]=[];let end=0
    const metresToScene=scale/Math.cos(c.lat*Math.PI/180)
    for (let index=0;index<response.buildings.features.length;index++) {
      const f=response.buildings.features[index] as Feature
      for (const p of polygons(f.geometry)) {
        if (!p[0]?.length) continue
        const geo=new THREE.ExtrudeGeometry(shape(p),{depth:Number(f.properties.height_m)*metresToScene,bevelEnabled:false});geo.rotateX(-Math.PI/2);geo.translate(0,.1,0)
        raw.push(geo);end+=(geo.index?.count || geo.getAttribute('position').count)/3;faces.push({end,feature:f})
      }
      if (index%300===299) {
        await new Promise(resolve=>setTimeout(resolve,0))
        if (id!==serial || disposed) { raw.forEach(g=>g.dispose());dispose(pending);return }
      }
    }
    let model: THREE.Mesh | undefined
    if (raw.length) {
      const merged=mergeGeometries(raw); raw.forEach(g=>g.dispose());raw=[]
      if (!merged) throw new Error('建筑几何合并失败，请重试')
      model=new THREE.Mesh(merged,new THREE.MeshStandardMaterial({ color: '#b8b3a9', roughness: .9, metalness: 0, side: THREE.DoubleSide }))
      model.castShadow=true;model.receiveShadow=true
      model.userData.faces=faces;model.visible=buildingsVisible.value;pending.add(model)
    }
    if (route.query.lon && !props.embedded) markOrigin(pending)
    world.add(pending);if(current){world.remove(current);dispose(current)}
    current=pending;pending=undefined;buildings=model;areaGroup=areas;roadGroup=roads;selection=highlights;annotationGroup=annotations;selected.value=undefined
    data.value=response;center.value=c;loadedRadius=response.radius;indexRoads();updateFixedShadows()
    if(view){const shift=new THREE.Vector3((previousOrigin.x-origin.x)*scale,0,-(previousOrigin.y-origin.y)*scale);camera.position.copy(view.position).add(shift);controls.target.copy(view.target).add(shift);controls.update()}
    else if(props.embedded&&props.view)applyCameraView({...props.view,zoom:Math.max(14,props.view.zoom)})
    else reset()
    redrawAnnotations(true);render()
  } catch (reason) {
    if (id===serial && !disposed && (reason as Error).name!=='AbortError') { origin=previousOrigin;error.value=(reason as Error).message }
  } finally { raw.forEach(g=>g.dispose());dispose(pending);if(id===serial)busy.value=false }
}
function choosePlace() {
  const p=presets.find(p=>p.key===place.value);if(!p)return
  router.replace({ query: {} });center.value={lon:p.lon,lat:p.lat};loadScene()
}
function loadCameraCenter() {
  if (!data.value) return
  const x=origin.x+controls.target.x/scale,y=origin.y-controls.target.z/scale
  const lon=x/R*180/Math.PI,lat=(2*Math.atan(Math.exp(y/R))-Math.PI/2)*180/Math.PI
  if(lon<112.8 || lon>114.3 || lat<22.4 || lat>24.2){error.value='请将视角移回广州范围';return}
  center.value={lon,lat};place.value='custom';if(props.embedded)radius.value=2000
  loadScene(props.embedded);if(props.embedded)emit('refresh',currentSceneView())
}
let boxGesture=false
function pointerDown(e: PointerEvent) { pointer=e.isPrimary && e.button===0 ? {x:e.clientX,y:e.clientY} : undefined;boxGesture=Boolean(pointer&&props.boxSelect);if(boxGesture&&!busy.value){const p=pointFromEvent(e);if(p)emit('pick',p)} }
function pointFromEvent(e:MouseEvent|PointerEvent){
  if(!renderer)return undefined
  const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera)
  const point=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Vector3())
  return point?geoPoint(point):undefined
}
function geoPoint(p:THREE.Vector3){const x=origin.x+p.x/scale,y=origin.y-p.z/scale;return {lon:x/R*180/Math.PI,lat:(2*Math.atan(Math.exp(y/R))-Math.PI/2)*180/Math.PI}}
function pointerMove(e:PointerEvent){if(!props.embedded||!props.selectable||busy.value||(e.buttons&&!props.boxSelect)||performance.now()-lastMove<50)return;lastMove=performance.now();const p=pointFromEvent(e);if(p)emit('move',p)}
function doublePick(e:MouseEvent){if(!props.embedded||!props.selectable)return;const p=pointFromEvent(e);if(p)emit('doublepick',p)}
function indexRoads() {
  roadTargets=[]
  for(const f of [...(data.value?.roads.features||[]),...(data.value?.network.features||[])]){
    const lines=f.geometry.type==='MultiLineString'?f.geometry.coordinates:[f.geometry.coordinates]
    for(const line of lines)for(let i=1;i<line.length;i++){
      const a=toWorld(line[i-1]),b=toWorld(line[i]);roadTargets.push({feature:f,a:new THREE.Vector3(a.x,.065,-a.y),b:new THREE.Vector3(b.x,.065,-b.y)})
    }
  }
}
function pickRoad(e: PointerEvent, ray: THREE.Raycaster, rect: DOMRect) {
  if(!roadsVisible.value)return undefined
  const ground=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.065),new THREE.Vector3())
  if(!ground)return undefined
  const tolerance=e.pointerType==='touch'?13:8,limit=Math.max(40,loadedRadius*.14)*scale/Math.cos(center.value.lat*Math.PI/180)
  const x=e.clientX-rect.left,y=e.clientY-rect.top
  let best:Feature|undefined,bestDistance=tolerance+.6
  for(const item of roadTargets){
    if(ground.x<Math.min(item.a.x,item.b.x)-limit||ground.x>Math.max(item.a.x,item.b.x)+limit||ground.z<Math.min(item.a.z,item.b.z)-limit||ground.z>Math.max(item.a.z,item.b.z)+limit)continue
    const a=item.a.clone().project(camera),b=item.b.clone().project(camera)
    if(a.z<-1||a.z>1||b.z<-1||b.z>1)continue
    const ax=(a.x+1)*rect.width/2,ay=(1-a.y)*rect.height/2,bx=(b.x+1)*rect.width/2,by=(1-b.y)*rect.height/2
    const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)))
    const distance=Math.hypot(x-ax-t*dx,y-ay-t*dy)
    const priority=distance+(item.feature.properties.kind==='network'?.5:0)
    if(distance<=tolerance && priority<bestDistance){best=item.feature;bestDistance=priority}
  }
  return best
}
function pointerUp(e: PointerEvent) {
  const start=pointer;pointer=undefined
  if(boxGesture){boxGesture=false;if(props.boxSelect&&start&&!busy.value&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>6){const p=pointFromEvent(e);if(p)emit('pick',p)}return}
  if(!start || busy.value || Math.hypot(e.clientX-start.x,e.clientY-start.y)>6 || !renderer)return
  const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster()
  ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera)
  const hit=buildings?.visible ? ray.intersectObject(buildings,false)[0] : undefined
  const healthHit=annotationGroup?ray.intersectObjects(annotationGroup.children,true).find(v=>v.object.userData.healthCell):undefined
  if(healthHit&&(!hit||healthHit.distance<=hit.distance)){emit('feature',healthHit.object.userData.healthCell);return}
  if(props.embedded&&props.selectable){if(Number(e.detail||1)>1)return;const point=hit?geoPoint(hit.point):pointFromEvent(e);if(point)emit('pick',point);return}
  if(hit?.faceIndex!=null){
    const faces=buildings!.userData.faces as Face[];let lo=0,hi=faces.length-1
    while(lo<hi){const mid=(lo+hi)>>1;if(hit.faceIndex<faces[mid]!.end)hi=mid;else lo=mid+1}
    if(faces[lo])selectFeature(faces[lo]!.feature)
  }else {const road=pickRoad(e,ray,rect);if(road)selectFeature(road);else clearSelected()}
}
function cancelPointer() { pointer=undefined;boxGesture=false }
function lost(e: Event) { e.preventDefault();contextLost=true;error.value='图形上下文正在恢复';if(frame)cancelAnimationFrame(frame);frame=0 }
function restored() { contextLost=false;error.value='';resize();updateFixedShadows();render() }
function preventMenu(e: Event) { e.preventDefault() }
function fromRoute() {
  const lon=Number(route.query.lon),lat=Number(route.query.lat)
  if(route.query.lon && route.query.lat && Number.isFinite(lon) && Number.isFinite(lat) && lon>=112.8 && lon<=114.3 && lat>=22.4 && lat<=24.2){center.value={lon,lat};place.value='custom'}
}
watch(()=>[route.query.lon,route.query.lat],()=>{if(!props.embedded&&route.query.lon && route.query.lat){fromRoute();loadScene()}})
watch(()=>props.view,view=>{if(!props.embedded||!view||!renderer)return;applyCameraView(view)},{deep:true})
watch(()=>props.overlays,()=>redrawAnnotations(),{deep:true})
watch(()=>props.boxSelect,value=>{if(controls)controls.enabled=!value})
watch(metric,recolor)
watch(buildingsVisible,v=>{if(buildings)buildings.visible=v;if(!v && selectedKind.value==='building')clearSelected();redrawAnnotations();updateFixedShadows();render()})
watch(contextVisible,v=>{if(areaGroup)areaGroup.visible=v;render()})
watch(roadsVisible,v=>{if(roadGroup)roadGroup.visible=v;if(!v && selectedKind.value!=='building')clearSelected();render()})
onMounted(async()=>{
  try {
    await nextTick();if(!stage.value)return
    if(props.embedded&&props.view){center.value={lon:props.view.lon,lat:props.view.lat};radius.value=2000}else fromRoute()
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<768?1.25:1.75));renderer.outputColorSpace=THREE.SRGBColorSpace
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
    stage.value.append(renderer.domElement);world=new THREE.Scene();world.background=new THREE.Color('#1c1916')
    camera=new THREE.PerspectiveCamera(42,1,.1,props.embedded?20000:2500)
    controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.screenSpacePanning=false;controls.minDistance=5;controls.maxPolarAngle=Math.PI*.465
    controls.enabled=!props.boxSelect
    controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.PAN,RIGHT:THREE.MOUSE.PAN};controls.addEventListener('change',render)
    controls.addEventListener('end',controlsEnded)
    world.add(new THREE.HemisphereLight(0xffffff,0xa7b2a8,1.35))
    sun=new THREE.DirectionalLight(0xfff7e9,2.8);sun.castShadow=true
    sun.shadow.mapSize.set(innerWidth<768?1024:2048,innerWidth<768?1024:2048)
    sun.shadow.bias=-.00015;sun.shadow.normalBias=.012;sun.shadow.radius=2;sun.shadow.autoUpdate=false
    world.add(sun,sun.target)
    selection=new THREE.Group()
    const canvas=renderer.domElement
    canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',cancelPointer);canvas.addEventListener('contextmenu',preventMenu)
    canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('dblclick',doublePick)
    canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored)
    observer=new ResizeObserver(resize);observer.observe(stage.value);document.addEventListener('visibilitychange',render);resize();await loadScene()
  } catch(e) { error.value='三维场景未能启动：'+(e as Error).message }
})
onBeforeUnmount(()=>{
  disposed=true;serial++;controller?.abort();detailSerial++;detailController?.abort();roadTargets=[];observer?.disconnect();cancelAnimationFrame(frame);controls?.dispose();dispose(current)
  document.removeEventListener('visibilitychange',render)
  const canvas=renderer?.domElement
  canvas?.removeEventListener('pointerdown',pointerDown);canvas?.removeEventListener('pointerup',pointerUp);canvas?.removeEventListener('pointercancel',cancelPointer);canvas?.removeEventListener('contextmenu',preventMenu)
  canvas?.removeEventListener('webglcontextlost',lost);canvas?.removeEventListener('webglcontextrestored',restored)
  canvas?.removeEventListener('pointermove',pointerMove);canvas?.removeEventListener('dblclick',doublePick)
  sun?.shadow.map?.dispose();renderer?.dispose();renderer?.forceContextLoss();canvas?.remove()
})
defineExpose({getView:currentSceneView,focusPoint})
</script>

<template>
  <section class="city-building-workspace" :class="{'embedded-scene':embedded}" :aria-label='uiText("广州建筑三维工作台")'>
    <div class="city-scene-map">
    <header v-if="!embedded" class="city-scene-toolbar">
      <slot name="mode-control"/>
      <label class="scene-place"><EnvironmentOutlined/><select v-model="place" :aria-label='uiText("场景位置")' :disabled="busy" @change="choosePlace"><option v-if="place==='custom'" value="custom">{{ uiText("地图选中位置") }}</option><option v-for="p in presets" :key="p.key" :value="p.key">{{ uiText(p.name) }}</option></select></label>
      <label class="scene-range"><span>{{ uiText("半径") }}</span><select v-model.number="radius" :aria-label='uiText("场景加载半径")' :disabled="busy" @change="loadScene()"><option :value="500">500 m</option><option :value="1000">1 km</option><option :value="1500">1.5 km</option><option :value="1800">1.8 km</option><option :value="2000">2 km</option></select></label>
      <div class="scene-layer-control">
        <button class="scene-tool" :aria-expanded="layersOpen" aria-controls="scene-layer-options" @click="layersOpen=!layersOpen"><AppstoreOutlined/><span>{{ uiText("底座与图层") }}</span><small>⌄</small></button>
        <div v-if="layersOpen" id="scene-layer-options" class="scene-layers" @keydown.esc="layersOpen=false">
          <header><b>{{ uiText("底座与图层") }}</b><button :aria-label='uiText("关闭图层")' @click="layersOpen=false"><CloseOutlined/></button></header>
          <label><input v-model="buildingsVisible" type="checkbox"/><span>{{ uiText("建筑白膜") }}</span></label><label><input v-model="contextVisible" type="checkbox"/><span>{{ uiText("水系与绿地") }}</span></label><label><input v-model="roadsVisible" type="checkbox"/><span>{{ uiText("道路网络") }}</span></label>
          <label class="metric-control"><span>{{ uiText("主要道路着色") }}</span><select v-model="metric" :disabled="busy" :aria-label='uiText("主要道路着色")'><option value="none">{{ uiText("深灰 · 空间参照") }}</option><option v-for="m in METRIC_OPTIONS" :key="m.value" :value="m.value">{{uiText(m.label)}}</option></select></label>
        </div>
      </div>
      <button class="scene-tool scene-reload" :disabled="busy" @click="loadCameraCenter"><AimOutlined/><span>{{ uiText("加载视野中心") }}</span></button>
    </header>
      <div ref="stage" class="city-render-stage"/>
      <ResultFocusEffects :items="uiOptions(screenEffects)" :revision="effectRevision" :captions="false"/>
      <div v-if="!embedded" class="scene-heading"><span>URBANPULSE / 3D CITY</span><h2>{{uiText(label)}}</h2><p>{{ uiText("点选道路或建筑，查看环境指标") }}</p></div>
      <div class="scene-annotation-labels"><span v-for="pin in screenPins" :key="pin.id" :class="{'scene-poi-arrow':pin.arrow}" :style="{left:pin.x+'px',top:pin.y+'px','--pin-color':pin.color}"><template v-if="pin.arrow"><small>{{uiText(pin.label)}}</small><svg viewBox="0 0 32 42" aria-hidden="true"><path d="M10 3h12v18h8L16 39 2 21h8Z" fill="currentColor" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg></template><template v-else><i/>{{uiText(pin.label)}}</template></span></div>
      <div v-if="summaryScreen" class="scene-analysis-summary" :style="{left:summaryScreen.x+'px',top:summaryScreen.y+'px'}" @pointerdown.stop @click.stop><slot name="region-summary"/></div>
      <div class="scene-camera-tools">
        <button :title='uiText("恢复初始视角")' :aria-label='uiText("恢复初始视角")' @click="reset()"><ReloadOutlined/></button>
        <button :title='uiText("俯视地图")' :aria-label='uiText("俯视地图")' @click="reset(true)"><CompassOutlined/></button>
      </div>
      <div v-if="busy" class="scene-loading" role="status"><i/><span>{{ uiText("正在构建街区场景") }}</span></div>
      <div v-if="error" class="scene-error" role="alert"><span>{{uiText(error)}}</span><button :disabled="busy" @click="loadScene()">{{ uiText("重新加载") }}</button></div>
      <article v-if="selected" class="scene-building-card" aria-live="polite">
        <header><span>{{uiText(selectedKind==='building'?'BUILDING / 建筑详情':'STREET / 道路指标')}}</span><button :aria-label='uiText("关闭空间详情")' @click="clearSelected"><CloseOutlined/></button></header>
        <h3>{{uiText(selectedNames[0]||(selectedKind==='building'?'名称未收录':'未命名道路'))}}</h3>
        <div v-if="selectedNames.length>1" class="building-aliases"><span v-for="name in selectedNames.slice(1)" :key="name">{{uiText(name)}}</span></div>
        <div v-if="selectedKind==='building'" class="feature-facts"><div><span>{{ uiText("模型高度") }}</span><b>{{uiText(Number(selected.properties.height_m).toFixed(1))}}<small>m</small></b></div><div><span>{{ uiText("建筑占地") }}</span><b>{{uiText(featureDetails?.footprint_m2==null?'—':Number(featureDetails.footprint_m2).toFixed(0))}}<small>m²</small></b></div></div>
        <div v-else-if="featureDetails" class="feature-road-length">{{uiText(selectedKind==='road'?'走廊总长度':'路网边长度')}}<b>{{uiText(Number(featureDetails.length_m).toLocaleString())}} m</b></div>
        <div v-if="detailBusy" class="feature-detail-loading" role="status">{{ uiText("正在读取环境指标…") }}</div>
        <div v-else-if="detailError" class="feature-detail-error">{{uiText(detailError)}}<button @click="loadFeatureDetails(selected)">{{ uiText("重新读取") }}</button></div>
        <template v-else-if="featureDetails">
          <div v-if="selectedKind==='building' && environment" class="feature-reference"><b>{{ uiText("邻近街段环境参考") }}</b><span>{{uiText(environment.name)}}{{ uiText(" · 距建筑 ") }}{{uiText(environment.distance_m)}} m</span></div>
          <template v-if="environment">
            <div class="feature-overall"><span>{{ uiText("综合环境评分") }}</span><strong>{{uiText(metricText(environment.overall_score))}}<small>/ 5</small></strong></div>
            <section class="feature-metric-section"><h4>{{ uiText("街道空间") }}</h4><div class="feature-metrics"><div v-for="m in streetMetrics" :key="m.value"><span>{{uiText(m.label)}}</span><b>{{uiText(metricText(environment.metrics?.[m.value]))}}</b></div></div></section>
            <section class="feature-metric-section"><h4>{{ uiText("空气环境") }}</h4><div class="feature-metrics"><div v-for="m in airMetrics" :key="m.value"><span>{{uiText(m.label.replace(' 环境表现',''))}}</span><b>{{uiText(metricText(environment.metrics?.[m.value]))}}</b></div></div></section>
            <div class="feature-basis"><span>{{ uiText("各指标为 0—5 分环境评价，高分表示表现较好。") }}</span></div>
          </template>
          <p v-else class="feature-no-data">{{ uiText("建筑周边 150 m 内暂无已收录的街段评价。") }}</p>
        </template>
      </article>
      <div v-if="data" class="scene-status"><i/><span>{{uiText(modelCount.toLocaleString())}}{{ uiText(" 栋建筑") }}</span><span v-if="data.matched_count>modelCount">{{uiText(embedded?'按视窗选取':'中心优先')}}{{ uiText(" / 共 ") }}{{uiText(data.matched_count.toLocaleString())}}{{ uiText(" 栋") }}</span><span class="scene-gesture">{{ uiText("拖动旋转 · 双指缩放 / 右键平移") }}</span></div>
      <div v-if="metric!=='none' && roadsVisible" class="scene-score-legend"><b>{{uiText(METRIC_LABELS[metric])}}</b><i><span v-for="c in palette" :key="c" :style="{background:c}"/></i><small>{{ uiText("低值 → 高值 · 当前范围相对分级") }}</small></div>
      <SiteFilingInfo v-if="!embedded" class="map-filing-info"/>
      <a class="scene-osm-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
    </div>
  </section>
</template>

<style scoped>
.city-building-workspace{height:100%;min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr);gap:12px;color:var(--ink)}
.city-scene-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:4px 0}
.city-scene-toolbar select{border:0;outline-offset:4px;background:transparent;color:var(--ink);font:inherit;cursor:pointer;min-width:0;max-width:100%}
.scene-place,.scene-range,.scene-tool{display:flex;align-items:center;gap:9px;min-height:44px;padding:9px 14px;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink);font:inherit;font-size:15px}
.scene-place{min-width:240px}.scene-place>.anticon{color:var(--teal)}.scene-place select{flex:1;width:0}.scene-range>span{color:var(--muted);font-size:13px}
.scene-tool{cursor:pointer;transition:background .2s,box-shadow .2s}.scene-tool:hover{background:var(--soft);box-shadow:0 4px 14px #213b2a0c}.scene-tool>.anticon{color:var(--teal);font-size:18px}.scene-tool small{color:var(--muted)}.scene-tool:disabled{opacity:.5;cursor:wait}
.scene-reload{margin-left:auto}.scene-layer-control{position:relative;z-index:15}.scene-layers{position:absolute;top:calc(100% + 8px);right:0;width:260px;padding:16px;display:grid;gap:15px;border:1px solid var(--line);border-radius:20px;background:var(--paper);box-shadow:0 16px 45px #1c372826}
.scene-layers header{display:flex;align-items:center;justify-content:space-between}.scene-layers header button,.scene-building-card header button{border:0;background:var(--soft);color:var(--ink);width:32px;height:32px;border-radius:50%;cursor:pointer}.scene-layers label{display:flex;align-items:center;gap:12px;font-size:15px}.scene-layers input{accent-color:var(--teal);width:17px;height:17px}.scene-layers .metric-control{display:grid;gap:8px;padding-top:12px;border-top:1px solid var(--line)}.metric-control select{padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--soft);width:100%;font-size:14px}
.city-scene-map{position:relative;min-width:0;min-height:0;border:1px solid var(--line);border-radius:26px;overflow:hidden;isolation:isolate;background:#1c1916;box-shadow:var(--map-frame-shadow,0 16px 48px #20382c1f)}
.city-render-stage{position:absolute;inset:0;touch-action:none}.city-render-stage :deep(canvas){display:block;width:100%;height:100%;outline:none}
.scene-heading{position:absolute;left:24px;top:22px;pointer-events:none;max-width:calc(100% - 100px);color:#f5eee5;text-shadow:0 2px 8px #000000b3}.scene-heading>span{font-size:10px;letter-spacing:.16em;font-weight:700;color:#ccad91}.scene-heading h2{font-size:25px;line-height:1.3;letter-spacing:-.04em;margin:7px 0}.scene-heading p{margin:0;color:#c0b5a8;font-size:13px}
.scene-camera-tools{position:absolute;right:18px;top:20px;display:grid;gap:8px}.scene-camera-tools button{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;border:1px solid var(--line);background:var(--paper);color:var(--teal);box-shadow:0 3px 12px #193e2110;font-size:19px;cursor:pointer}.scene-camera-tools button:hover{background:var(--soft)}
.scene-loading{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:12px;padding:16px 22px;border:1px solid var(--line);background:var(--paper);border-radius:20px;box-shadow:0 8px 32px #203c2420;color:var(--ink);font-size:15px;white-space:nowrap;pointer-events:none}.scene-loading i{width:17px;height:17px;border:2px solid #d6e5da;border-top-color:#5c8a6d;border-radius:50%;animation:scene-spin .8s linear infinite}@keyframes scene-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.scene-loading i{animation:none}}
.scene-error{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(360px,calc(100% - 32px));display:grid;gap:12px;padding:20px;background:#fff9f1;border:1px solid #decbb0;border-radius:20px;color:#735435;box-shadow:0 8px 32px #3d2a161a}.scene-error button{border:0;border-radius:10px;background:#e8dbca;padding:9px;cursor:pointer}
.scene-building-card{position:absolute;right:20px;bottom:62px;width:280px;max-height:calc(100% - 140px);overflow:auto;border:1px solid var(--line);border-radius:22px;padding:18px;background:var(--paper);color:var(--ink);box-shadow:0 12px 40px #23442d24}.scene-building-card header{display:flex;align-items:center;justify-content:space-between;gap:10px}.scene-building-card header>span{font-size:10px;letter-spacing:.1em;color:var(--muted);font-weight:650}.scene-building-card h3{font-size:22px;line-height:1.4;margin:10px 0 14px;color:var(--ink);overflow-wrap:anywhere}.building-aliases{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}.building-aliases span{font-size:13px;padding:5px 8px;border-radius:8px;background:var(--soft);color:var(--ink)}.building-height{display:flex;justify-content:space-between;align-items:baseline;padding-top:14px;border-top:1px solid var(--line)}.building-height>span{font-size:14px;color:var(--muted)}.building-height strong{font-size:28px;letter-spacing:-.04em;font-weight:600}.building-height small{font-size:13px;color:var(--muted);margin-left:6px;letter-spacing:0}
.scene-status{position:absolute;left:20px;bottom:49px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;max-width:calc(100% - 40px);padding:8px 12px;border-radius:11px;background:var(--paper);color:var(--muted);font-size:12px;pointer-events:none}.scene-status>i{width:6px;height:6px;border-radius:50%;background:#719d7e}.scene-gesture{color:#869389}.scene-osm-credit{position:absolute;bottom:12px;right:12px;font-size:9px;color:#748479;background:var(--paper);border-radius:5px;padding:3px 5px}
.scene-score-legend{position:absolute;left:20px;bottom:97px;display:grid;gap:7px;padding:12px 14px;min-width:170px;border-radius:16px;background:var(--paper);border:1px solid var(--line);color:var(--muted);font-size:13px}.scene-score-legend i{display:flex;height:6px;overflow:hidden;border-radius:10px}.scene-score-legend i>span{flex:1}.scene-score-legend small{color:var(--muted);font-size:11px}
@media(max-width:1000px){.scene-gesture{display:none}.scene-reload{margin-left:0}.city-scene-toolbar{gap:8px}.scene-place{min-width:220px}}
@media(max-width:767px){.city-building-workspace{gap:8px}.city-scene-toolbar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}.scene-place{grid-column:1;min-width:0;min-height:40px;padding:7px 10px}.scene-range{grid-column:2;grid-row:1;padding:7px 9px;min-height:40px}.scene-range>span{display:none}.scene-layer-control{grid-column:1;grid-row:2}.scene-layer-control>.scene-tool{width:100%;justify-content:center}.scene-reload{grid-column:2;grid-row:2}.scene-tool{min-height:38px;font-size:13px;padding:7px 10px;border-radius:12px}.scene-tool>.anticon{font-size:15px}.scene-layers{left:0;right:auto;width:min(270px,calc(100vw - 42px))}.city-scene-map{border-radius:20px}.scene-heading{left:15px;top:15px}.scene-heading>span{font-size:9px}.scene-heading h2{font-size:20px;margin:5px 0}.scene-heading p{font-size:11px}.scene-camera-tools{right:12px;top:14px;gap:6px}.scene-camera-tools button{width:36px;height:36px;font-size:16px;border-radius:11px}.scene-building-card{right:12px;bottom:70px;width:236px;padding:14px;max-height:calc(100% - 120px)}.scene-building-card h3{font-size:19px;margin:6px 0 10px}.building-height strong{font-size:24px}.scene-status{left:12px;bottom:43px;font-size:10px;padding:6px 8px;gap:6px}.scene-score-legend{left:12px;bottom:82px;min-width:140px;padding:10px}.scene-score-legend:has(+.map-filing-info){max-width:170px}.scene-osm-credit{bottom:41px;font-size:8px}}
@media(max-height:550px){.scene-heading p{display:none}.scene-building-card{bottom:50px;max-height:calc(100% - 70px)}.scene-heading h2{font-size:19px}.scene-gesture{display:none}}

/* All scene controls float inside the map; there is no external toolbar row. */
.city-building-workspace{display:block;min-width:0;container:urbanpulse-city / inline-size}
.city-scene-map{height:100%}
.city-scene-toolbar{position:absolute;z-index:20;left:14px;right:14px;top:14px;padding:0;gap:8px;align-items:start}
.scene-place{min-width:210px;flex:1;max-width:310px}
.scene-place,.scene-range,.scene-tool{box-shadow:0 3px 14px #1b3c2610}
.scene-reload{margin-left:0}
.scene-heading{top:82px}
.scene-camera-tools{top:82px}
@media(min-width:768px) and (max-width:1099px){.city-scene-toolbar{gap:6px}.scene-place{min-width:170px;max-width:240px}.scene-range,.scene-tool{padding:9px 10px;font-size:13px}.scene-reload>span{display:none}.scene-reload{width:44px;justify-content:center}}
@media(max-width:767px){.city-scene-toolbar{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));top:10px;left:10px;right:10px;gap:6px}.scene-place{grid-column:span 3;grid-row:auto;min-width:0;max-width:none;font-size:13px}.scene-range{grid-column:span 2;grid-row:2;justify-content:center}.scene-layer-control{grid-column:span 2;grid-row:2;min-width:0}.scene-reload{grid-column:span 2;grid-row:2;justify-content:center;white-space:nowrap;font-size:11px;gap:5px}.scene-layer-control .scene-tool{font-size:12px;gap:5px;padding-inline:6px}.scene-layers{left:50%;transform:translateX(-50%);width:min(260px,calc(100vw - 50px))}.scene-heading{top:113px}.scene-camera-tools{top:113px}}
.scene-building-card{z-index:12;width:326px;max-height:calc(100% - 150px);overscroll-behavior:contain;scrollbar-width:thin}
.feature-facts{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:12px 0;border-top:1px solid var(--line)}.feature-facts>div{display:grid;gap:5px}.feature-facts span{font-size:12px;color:var(--muted)}.feature-facts b{font-size:23px;font-weight:600;letter-spacing:-.03em}.feature-facts small{font-size:12px;color:var(--muted);margin-left:5px;font-weight:400}.feature-road-length{display:flex;justify-content:space-between;gap:10px;padding-bottom:12px;color:var(--muted);font-size:12px}.feature-road-length b{color:var(--ink)}
.feature-detail-loading,.feature-detail-error,.feature-no-data{padding:15px 0;font-size:13px;color:var(--muted);line-height:1.65}.feature-detail-error button{margin-left:8px;border:0;border-radius:7px;background:#e8eee6;color:#397252;cursor:pointer}
.feature-reference{display:grid;gap:4px;margin:4px 0 12px;padding:10px 12px;border-radius:12px;background:var(--soft);font-size:12px;line-height:1.5;color:var(--muted)}.feature-reference b{font-size:13px;color:var(--teal)}.feature-reference small{font-size:11px;color:var(--muted)}
.feature-overall{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:var(--soft)}.feature-overall>span{font-size:14px;color:var(--muted)}.feature-overall strong{font-size:30px;line-height:1.1;letter-spacing:-.05em;color:var(--teal)}.feature-overall small{font-size:12px;font-weight:400;letter-spacing:0;margin-left:6px;color:var(--muted)}
.feature-metric-section h4{font-size:12px;letter-spacing:.08em;color:var(--muted);margin:15px 0 8px}.feature-metrics{display:grid;grid-template-columns:1fr 1fr;gap:7px}.feature-metrics>div{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:9px 10px;border-radius:10px;background:var(--soft)}.feature-metrics span{font-size:12px;color:var(--muted)}.feature-metrics b{font-size:16px;color:var(--ink);font-weight:600;white-space:nowrap}.feature-basis{display:grid;gap:5px;margin-top:13px;padding-top:11px;border-top:1px solid var(--line);font-size:10px;color:var(--muted);line-height:1.6}
@media(max-width:767px){.scene-building-card{left:12px;right:12px;bottom:65px;width:auto;max-height:min(45dvh,calc(100% - 155px));padding:14px 16px}.scene-building-card h3{font-size:19px;margin-bottom:10px}.feature-metrics{grid-template-columns:1fr 1fr}.feature-metric-section h4{margin-top:12px}.feature-overall strong{font-size:26px}}
.embedded-scene .city-scene-map{border:0;border-radius:inherit;box-shadow:none}
.embedded-scene .scene-camera-tools{top:68px;right:12px}
.embedded-scene .scene-status{bottom:59px;left:12px;max-width:calc(100% - 24px)}
.embedded-scene .scene-gesture{display:none}
.scene-annotation-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:6}
.scene-annotation-labels>span{position:absolute;transform:translate(-50%,-100%);display:flex;align-items:center;gap:6px;max-width:210px;padding:7px 10px;border:1px solid var(--line);border-radius:12px;background:var(--paper);color:var(--ink);font-size:12px;line-height:1.4;box-shadow:0 4px 14px #29422c1a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.scene-annotation-labels i{width:7px;height:7px;flex-shrink:0;border-radius:50%;background:var(--pin-color)}
.scene-annotation-labels>.scene-poi-arrow{display:flex;flex-direction:column;gap:6px;border:0;background:none;box-shadow:none;padding:0;overflow:visible;color:var(--pin-color);max-width:150px}
.scene-poi-arrow small{display:block;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:1px solid var(--line);border-radius:9px;background:var(--paper);padding:5px 8px;color:var(--ink);font-size:11px;box-shadow:0 3px 10px #29422c18}
.scene-poi-arrow svg{width:25px;height:34px;filter:drop-shadow(0 3px 3px #1d553d40);animation:poi-arrow-float 1.7s ease-in-out infinite}
@keyframes poi-arrow-float{0%,100%{transform:translateY(-4px)}50%{transform:translateY(4px)}}
@media(prefers-reduced-motion:reduce){.scene-poi-arrow svg{animation:none}}
.scene-analysis-summary{position:absolute;z-index:8;transform:translate(-50%,-50%);max-width:calc(100% - 24px);width:max-content}
@media(max-width:767px){.embedded-scene .scene-status{bottom:116px;font-size:9px}.embedded-scene .scene-building-card{bottom:124px;max-height:40dvh}.scene-annotation-labels>span{font-size:11px;max-width:160px;padding:5px 8px}}
</style>


<style scoped>
.scene-error{background:var(--paper);border-color:var(--line);color:var(--ink)}.scene-error button{background:var(--soft);color:var(--teal)}.scene-camera-tools button{color:var(--teal)}.scene-loading i{border-color:var(--line);border-top-color:var(--teal)}.feature-detail-error button{background:var(--soft);color:var(--teal)}.scene-annotation-labels>span,.scene-poi-arrow small{border-color:var(--line)}

/* Predictable compact controls: no third row or collision with the place heading. */
@media(min-width:768px) and (max-width:1199px){
 .city-scene-toolbar{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}
 .city-scene-toolbar :deep(.scene-task-return),.city-scene-toolbar :deep(.city-mode-select),.city-scene-toolbar>.scene-place{grid-column:span 2;grid-row:auto;min-width:0;max-width:none;min-height:42px}
 .city-scene-toolbar:not(:has(.scene-task-return)) :deep(.city-mode-select),.city-scene-toolbar:not(:has(.scene-task-return))>.scene-place{grid-column:span 3}
 .city-scene-toolbar>.scene-range,.city-scene-toolbar>.scene-layer-control,.city-scene-toolbar>.scene-reload{grid-column:span 2;grid-row:2;min-width:0;max-width:none;width:100%;min-height:42px;justify-content:center}
 .city-scene-toolbar>.scene-layer-control>.scene-tool{width:100%;min-height:42px;justify-content:center}
 .scene-reload>.anticon{display:inline-flex}.scene-reload>span:not(.anticon){display:inline}
 .scene-heading{display:none}.scene-camera-tools{top:116px}
}
@media(max-width:767px){
 .city-scene-toolbar{grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
 .city-scene-toolbar :deep(.city-mode-select){grid-column:1 / span 3;grid-row:1;min-width:0;min-height:40px}
 .city-scene-toolbar>.scene-place{grid-column:4 / span 3;grid-row:1;min-width:0;max-width:none;min-height:40px}
 .city-scene-toolbar>.scene-range{grid-column:1 / span 2;grid-row:2;width:100%;min-width:0;min-height:42px;justify-content:center}
 .city-scene-toolbar>.scene-layer-control{grid-column:3 / span 2;grid-row:2;min-width:0}
 .city-scene-toolbar>.scene-layer-control>.scene-tool{width:100%;min-height:42px;justify-content:center;padding-inline:5px;font-size:12px;gap:4px}
 .city-scene-toolbar>.scene-reload{grid-column:5 / span 2;grid-row:2;width:100%;min-width:0;min-height:42px;justify-content:center}
 .city-scene-toolbar:has(.scene-task-return)>.scene-reload{grid-column:5;grid-row:2;padding:7px}
 .city-scene-toolbar:has(.scene-task-return)>.scene-reload>span:not(.anticon){display:none}
 .city-scene-toolbar>.scene-reload>.anticon{display:inline-flex}
 .city-scene-toolbar :deep(.scene-task-return){grid-column:6;grid-row:2;min-width:0;min-height:42px;padding:7px;justify-content:center;width:100%}
 .city-scene-toolbar :deep(.scene-task-return .return-label){display:none}
 .scene-heading{display:none}.scene-camera-tools{top:108px}
 .scene-layers{left:50%;width:min(270px,calc(100vw - 44px));transform:translateX(-50%)}
}

/* Size the scene by its own space, including split panes and large tablets. */
@container urbanpulse-city (min-width:600px) and (max-width:1366px){
 .city-scene-toolbar{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;left:12px;right:12px;top:12px}
 .city-scene-toolbar :deep(.city-mode-select),.city-scene-toolbar>.scene-place{grid-column:span 3;grid-row:1;min-width:0;max-width:none;min-height:44px;font-size:15px}
 .city-scene-toolbar:has(.scene-task-return) :deep(.city-mode-select),.city-scene-toolbar:has(.scene-task-return)>.scene-place,.city-scene-toolbar :deep(.scene-task-return){grid-column:span 2;grid-row:1;min-width:0;max-width:none;min-height:44px}
 .city-scene-toolbar :deep(.scene-task-return){justify-content:center;padding:9px 10px;font-size:14px}
 .city-scene-toolbar :deep(.scene-task-return .return-label){display:inline}
 .city-scene-toolbar>.scene-range,.city-scene-toolbar>.scene-layer-control,.city-scene-toolbar>.scene-reload{grid-column:span 2;grid-row:2;min-width:0;max-width:none;width:100%;min-height:44px;justify-content:center;font-size:14px}
 .city-scene-toolbar>.scene-range{padding:9px 10px}
 .scene-range>span{display:inline}
 .city-scene-toolbar>.scene-layer-control>.scene-tool{width:100%;min-height:44px;justify-content:center;font-size:14px;padding:9px 10px}
 .city-scene-toolbar>.scene-reload{gap:7px;padding:9px 10px}
 .scene-reload>.anticon,.scene-reload>span:not(.anticon){display:inline-flex}
 .scene-heading{display:none}
 .scene-camera-tools{top:120px;left:12px;right:auto;gap:8px}
 .scene-camera-tools button{width:44px;height:44px;font-size:19px}
 .scene-layers{left:50%;right:auto;transform:translateX(-50%);width:280px;max-width:calc(100cqw - 32px);max-height:min(420px,60dvh);overflow-y:auto;overscroll-behavior:contain}
 .scene-layers header button,.scene-building-card header button{width:40px;height:40px;flex-shrink:0}
 .scene-layers label{min-height:36px}
 .scene-layers input{width:20px;height:20px}
 .scene-building-card{right:12px;bottom:62px;width:min(310px,43cqw);max-height:calc(100% - 190px);padding:16px;box-sizing:border-box}
 .scene-building-card header{position:sticky;top:-16px;z-index:1;margin:-16px -16px 0;padding:12px 16px;background:var(--paper)}
 .scene-building-card h3{font-size:21px}
 .scene-status{left:12px;bottom:48px;max-width:calc(100% - 24px);font-size:11px}
 .scene-gesture{display:none}
 .embedded-scene .scene-camera-tools{top:68px;left:auto;right:12px}
 .embedded-scene .scene-building-card{bottom:72px;max-height:calc(100% - 148px)}
 .city-scene-map:has(.scene-building-card) .scene-status,.city-scene-map:has(.scene-building-card) .scene-score-legend{display:none}
}
@media(orientation:portrait){
 @container urbanpulse-city (min-width:600px) and (max-width:1100px){
  .scene-building-card{left:12px;right:12px;bottom:62px;width:auto;max-height:40%;border-radius:22px;padding:16px 20px}
  .scene-building-card header{margin-inline:-20px;padding-inline:20px}
  .embedded-scene .scene-building-card{bottom:72px;max-height:38%}
  .feature-metrics{grid-template-columns:repeat(3,minmax(0,1fr))}
 }
}
@media(pointer:coarse){
 .scene-tool,.scene-place,.scene-range,.city-scene-toolbar :deep(.city-mode-select){min-height:44px}
 .scene-camera-tools button{min-width:44px;min-height:44px}
}

</style>
