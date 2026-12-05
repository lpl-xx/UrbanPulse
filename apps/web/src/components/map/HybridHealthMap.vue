<script setup lang="ts">
import {tr as uiText} from "../../i18n"



import {computed,defineAsyncComponent,nextTick,ref,watch,h} from 'vue'
import {GlobalOutlined} from '@ant-design/icons-vue'
import HealthMap from './HealthMap.vue'
import type CityBuildingWorkspaceType from '../CityBuildingWorkspace.vue'
import {api} from '../../services/api'
import type {MapSceneProps,MapView,SceneOverlays} from './sceneTypes'
const props=withDefaults(defineProps<MapSceneProps>(),{metric:'overall_score',showPois:false,selectable:false,routes:()=>[],markers:()=>[],draftPoints:()=>[],highlightStyle:'default',showSceneCenter:true})
const emit=defineEmits<{
 feature:[feature:any]
 click:[point:{lon:number;lat:number}];dblclick:[point:{lon:number;lat:number}];move:[point:{lon:number;lat:number}]
 bounds:[bbox:[number,number,number,number]];loaded:[count:number]
 stats:[summary:{average:number|null;deviation:number|null;bins:Array<{label:string;range:string;count:number;percent:number}>}]
}>()
const CityBuildingWorkspace=defineAsyncComponent({
 loader:()=>import('../CityBuildingWorkspace.vue'),delay:150,
 loadingComponent:{render:()=>h('div',{class:'scene-bootstrap',role:'status'},'正在准备三维场景…')},
 errorComponent:{render:()=>h('div',{class:'scene-bootstrap',role:'alert'},'三维场景暂未打开，请切回二维后重试')},
 onError:(_error,retry,fail,attempts)=>attempts<2?retry():fail(),
})
const flat=ref<InstanceType<typeof HealthMap>>(),three=ref<InstanceType<typeof CityBuildingWorkspaceType>>()
const mode=ref<'2d'|'3d'>('2d'),view=ref<MapView>(),scenePois=ref<any>()
const lastPicked=ref<{lon:number;lat:number}>()
function pickPoint(point:{lon:number;lat:number}){
 const endpoint=props.selectionMode==='start'||props.selectionMode==='end'
 if(mode.value==='2d'&&(!endpoint||!lastPicked.value))lastPicked.value={...point}
 if(props.selectable)emit('click',point)
}
const sceneMarkers=computed(()=>{
 const rows=(props.markers||[]).map(m=>({...m})),point=lastPicked.value
 if(!point||!props.showSceneCenter)return rows
 const same=rows.find(m=>Math.abs(m.lon-point.lon)<1e-7&&Math.abs(m.lat-point.lat)<1e-7)
 if(!same)rows.push({...point,label:'',color:'#b59b55'})
 return rows
})
let fromThree=false,poiRequest=0
const boxSelect=computed(()=>props.selectable&&['box','draw'].includes(props.selectionMode||''))
const flatProps=computed(()=>{const {selectionMode,showSceneCenter,scopeStyle,...rest}=props;return {...rest,selectable:true,boxSelect:boxSelect.value,markers:sceneMarkers.value}})
const overlays=computed<SceneOverlays>(()=>({polygon:props.polygon,routes:props.routes,markers:props.markers,draftPoints:props.draftPoints,highlight:props.highlight,highlightStyle:props.highlightStyle,pois:props.pois||scenePois.value,summaryPoint:props.summaryPoint,poiStyle:props.poiStyle,scopeStyle:props.scopeStyle}))
function flatViewChanged(v:MapView){if(mode.value==='3d'&&!fromThree)view.value=v}
function threeViewChanged(v:MapView){fromThree=true;flat.value?.setView(v);fromThree=false}
async function loadScenePois(v:MapView){
 if(!props.showPois||props.pois||mode.value!=='3d')return
 const token=++poiRequest
 try{const result=await api.pois(v.bbox);if(token===poiRequest&&mode.value==='3d')scenePois.value=result}catch{if(token===poiRequest)scenePois.value=undefined}
}
async function changeMode(value:'2d'|'3d'){
 if(value===mode.value)return
 if(value==='3d'){
  const current=flat.value?.getView();if(!current||!lastPicked.value)return
  view.value={...current,...lastPicked.value};mode.value='3d';await nextTick();loadScenePois(view.value)
 }else{
  const current=three.value?.getView()
  if(current){fromThree=true;flat.value?.setView(current);fromThree=false}
  mode.value='2d';poiRequest++
 }
}
watch(()=>props.focus,value=>{if(value&&!lastPicked.value)lastPicked.value={lon:value.lon,lat:value.lat}},{deep:true,immediate:true})
watch(()=>props.showPois,value=>{if(value&&mode.value==='3d'&&view.value)loadScenePois(view.value);if(!value)scenePois.value=undefined})
defineExpose({
 getMode:()=>mode.value,
 selectScenePoint:(point:{lon:number;lat:number})=>{lastPicked.value={...point}},
 showSceneAt:async(point:{lon:number;lat:number})=>{
  lastPicked.value={...point}
  if(mode.value==='3d'){
   if(three.value)await three.value.focusPoint(point)
   else if(view.value)view.value={...view.value,...point,zoom:16}
   return
  }
  flat.value?.setView({...point,zoom:16});await changeMode('3d')
 },
 getBbox:()=>mode.value==='3d'?(three.value?.getView()?.bbox||flat.value?.getBbox()||[112.9,22.5,114.1,23.9]):(flat.value?.getBbox()||[112.9,22.5,114.1,23.9]),
 fitGeometry:(geometry:any)=>flat.value?.fitGeometry(geometry),
 getView:()=>mode.value==='3d'?three.value?.getView():flat.value?.getView()
})
</script>
<template>
 <div class="hybrid-health-map" :class="{'three-active':mode==='3d'}">
  <div class="hybrid-flat-layer" :class="{'inactive-map':mode==='3d'}" :inert="mode==='3d'" :aria-hidden="mode==='3d'">
   <HealthMap ref="flat" v-bind="flatProps" :suspended="mode==='3d'" @feature="emit('feature',$event)" @view="flatViewChanged" @click="pickPoint" @dblclick="emit('dblclick',$event)" @move="emit('move',$event)" @bounds="emit('bounds',$event)" @loaded="emit('loaded',$event)" @stats="emit('stats',$event)">
    <template #region-summary><slot name="region-summary"/></template>
   </HealthMap>
  </div>
  <CityBuildingWorkspace v-if="mode==='3d'&&view" ref="three" embedded :view="view" :overlays="overlays" :selectable="selectable" :box-select="boxSelect" @feature="emit('feature',$event)" @view="threeViewChanged" @pick="pickPoint" @doublepick="emit('dblclick',$event)" @move="emit('move',$event)">
   <template #region-summary><slot name="region-summary"/></template>
  </CityBuildingWorkspace>
  <div class="hybrid-controls" @pointerdown.stop @dblclick.stop @click.stop>
   <div class="hybrid-mode-switch" role="group" :aria-label='uiText("地图二维三维切换")'>
    <button :class="{active:mode==='2d'}" :aria-pressed="mode==='2d'" @click="changeMode('2d')">2D</button>
    <button :class="{active:mode==='3d'}" :aria-pressed="mode==='3d'" :disabled="!lastPicked" :title="uiText(lastPicked?'查看地图选中点的三维模型':'请先在二维地图点击一个位置')" @click="changeMode('3d')"><GlobalOutlined/>3D</button>
   </div>
  </div>
 </div>
</template>
<style scoped>
.hybrid-health-map{position:absolute;inset:0;min-width:0;min-height:0;border-radius:inherit;isolation:isolate}
.hybrid-health-map :deep(.scene-bootstrap){position:absolute;inset:0;display:grid;place-items:center;padding:35px;background:var(--canvas);color:var(--gold);font-size:14px;text-align:center}
.hybrid-flat-layer{position:absolute;inset:0;border-radius:inherit}.inactive-map{visibility:hidden;pointer-events:none}
.hybrid-controls{position:absolute;right:14px;top:14px;z-index:750;display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.hybrid-mode-switch{display:flex;gap:3px;padding:4px;border:1px solid var(--line);border-radius:14px;background:var(--paper);box-shadow:0 4px 16px #1d3c2717}
.hybrid-mode-switch button{display:flex;align-items:center;justify-content:center;gap:5px;min-height:34px;min-width:43px;padding:7px 9px;border:0;border-radius:10px;background:transparent;color:var(--muted);font:inherit;font-size:13px;font-weight:650;cursor:pointer}
.hybrid-mode-switch button.active{color:var(--canvas);background:var(--teal);box-shadow:0 2px 8px #214b2f20}
.hybrid-mode-switch button:disabled{opacity:.45;cursor:not-allowed}
.hybrid-health-map :deep(.map-canvas){height:100%!important}
:global(.map-card:has(>.hybrid-health-map)>.map-context-bar),:global(.map-card:has(>.hybrid-health-map)>.geoai-map-banner){max-width:calc(100% - 138px)}
@media(max-width:767px){.hybrid-controls{right:10px;top:10px;gap:6px}.hybrid-mode-switch{padding:3px;border-radius:12px}.hybrid-mode-switch button{min-height:32px;min-width:39px;padding:6px 8px;font-size:12px}:global(.map-card:has(>.hybrid-health-map)>.map-context-bar),:global(.map-card:has(>.hybrid-health-map)>.geoai-map-banner){max-width:calc(100% - 123px)}}
</style>
