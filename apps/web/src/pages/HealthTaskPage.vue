<script setup lang="ts">
import {tr as uiText} from "../i18n"

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRightOutlined, PlayCircleOutlined, ExperimentOutlined, RobotOutlined, DownloadOutlined, CheckCircleOutlined, InfoCircleOutlined, AreaChartOutlined, AimOutlined, FileSearchOutlined, LoadingOutlined, ClockCircleOutlined, LinkOutlined, ArrowLeftOutlined } from '@ant-design/icons-vue'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import {GlobalOutlined,SlidersOutlined,CloseOutlined,EnvironmentOutlined,ApartmentOutlined,BranchesOutlined,CloudOutlined,CompassOutlined} from '@ant-design/icons-vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import SiteFilingInfo from '../components/SiteFilingInfo.vue'
import { checkupApi, date, exportTask, format, number } from '../services/checkupTasks'
import { readCheckupContext,saveCheckupContext } from '../services/checkupContext'
import {notify,readSession,writeSession} from '../services/uiFeedback'
import {comparisonScale,gainColor,signedChange} from '../services/checkupComparison'
const route=useRoute(),router=useRouter()
const requestedTab=String(route.query.tab||'')
const allowedTabs=['diagnosis','ai','plans','report']
let operationToken=0,restoring=false
const catalog=ref<any>(),run=ref<any>(),recent=ref<any[]>([]),busy=ref(''),error=ref('')
const scene=ref('joint'),scope=ref('越秀区'),taskName=ref(''),threshold=ref(3.5),cellSize=ref(1000),minimum=ref(3)
const context=readCheckupContext(),mapRef=ref<InstanceType<typeof HealthMap>>(),selectedCell=ref<any>(),tab=ref('diagnosis')
const planA=ref<Record<string,number>>({}),planB=ref<Record<string,number>>({}),addedA=ref(3),addedB=ref(6)
const loadedScope=ref<any>(),configOpen=ref(false),panelRoot=ref<HTMLElement>()
const configDraft=ref({scene:'joint',scope:'越秀区',name:'',threshold:3.5,cellSize:1000,minimum:3})
const configDefinition=computed(()=>catalog.value?.scenes?.find((s:any)=>s.id===configDraft.value.scene))
let disposed=false
const definition=computed(()=>catalog.value?.scenes?.find((item:any)=>item.id===scene.value))
const geometry=computed(()=>scope.value==='__loaded__'?loadedScope.value?.geometry:scope.value==='__context__'?context?.geometry:scope.value==='__sample__'?sampleGeometry():catalog.value?.districts?.find((item:any)=>item.name===scope.value)?.geometry)
const scopeName=computed(()=>scope.value==='__loaded__'?loadedScope.value?.name:scope.value==='__context__'?context?.name:scope.value==='__sample__'?'广州塔—六运小区':scope.value)
const comparisonView=ref(-1),allPriorities=ref(false),unitEvidence=ref<any>(),unitBusy=ref(false),unitError=ref('')
const workspace=ref<InstanceType<typeof ResponsiveWorkspace>>()
let unitToken=0
function scrollPanelTop(){void nextTick(()=>{panelRoot.value?.closest('.workspace-panel-content')?.scrollTo({top:0,behavior:'auto'})})}
function openConfig(){
 configDraft.value={scene:scene.value,scope:scope.value,name:run.value?'':taskName.value,threshold:threshold.value,cellSize:cellSize.value,minimum:minimum.value}
 workspace.value?.closePanel();configOpen.value=true
}
watch(()=>configDraft.value.scene,()=>{if(configOpen.value)configDraft.value.threshold=configDraft.value.scene==='services'?1:3.5},{flush:'sync'})
function taskParametersValid(values:{scene:string;scope:string;threshold:number;cellSize:number;minimum:number}){
 const limit=values.scene==='services'?50:5
 if(!Number.isFinite(values.threshold)||values.threshold<0||values.threshold>limit){notify(`关注线应在 0–${limit} 之间`,'warning');return false}
 if(values.scene!=='services'&&(!Number.isInteger(values.minimum)||values.minimum<1||values.minimum>100)){notify('每格街段数应为 1–100 的整数','warning');return false}
 if(values.scene!=='services'&&![500,1000,2000].includes(values.cellSize)){notify('请选择有效的观察尺度','warning');return false}
 return true
}
async function applyConfig(){
 if(busy.value||!taskParametersValid(configDraft.value))return
 const d=configDraft.value
 scene.value=d.scene;scope.value=d.scope;threshold.value=d.threshold;cellSize.value=d.cellSize;minimum.value=d.minimum;taskName.value=d.name.trim()
 if(!geometry.value){notify('请先选择有效的体检范围','warning');return}
 await diagnose()
}
async function copyTaskLink(){try{await navigator.clipboard.writeText(window.location.href);notify('当前任务链接已复制')}catch{notify('复制未成功，可直接复制地址栏链接','warning')}}
function syncTaskLocation(){
 if(!run.value||disposed||restoring||busy.value==='load'||busy.value==='catalog')return
 const query:Record<string,string>={id:run.value.id}
 if(tab.value!=='diagnosis')query.tab=tab.value
 if(selectedCell.value)query.cell=String(selectedCell.value.id)
 if(comparisonView.value>=0)query.plan=String(comparisonView.value)
 if(JSON.stringify(route.query)!==JSON.stringify(query))void router.replace({name:'checkup',query})
}
watch([tab,selectedCell,comparisonView],syncTaskLocation,{flush:'post'})
watch(tab,scrollPanelTop)
const sceneIcons:Record<string,any>={joint:ApartmentOutlined,space:BranchesOutlined,environment:CloudOutlined,services:EnvironmentOutlined}
const sceneLabels:Record<string,string>={joint:'联合体检',space:'公共空间',environment:'空气环境',services:'生活服务'}
const sceneHints:Record<string,string>={joint:'联看空间、空气与人口服务',space:'看绿视、开敞与通透差异',environment:'定位空气评价薄弱片区',services:'核对人口与生活服务供给'}
const loadingLabel=computed(()=>busy.value==='catalog'?'正在准备体检地图':busy.value==='load'?'正在打开体检任务':'正在生成体检结果')
const flagIcons:Record<string,any>={space:BranchesOutlined,air:CloudOutlined,services:EnvironmentOutlined,green:BranchesOutlined,evidence:InfoCircleOutlined}
const shownPriorities=computed(()=>(run.value?.priorities||[]).slice(0,allPriorities.value?20:6))
const priorityIndex=computed(()=>(run.value?.priorities||[]).findIndex((c:any)=>String(c.id)===String(selectedCell.value?.id)))
function stepUnit(delta:number){const cell=run.value?.priorities?.[priorityIndex.value+delta];if(cell)void selectCell(cell)}
const currentAi=computed(()=>selectedCell.value?run.value?.unit_ai?.[selectedCell.value.id]:run.value?.ai_explanation)
const comparisonCellId=ref('')
const deltaScale=computed(()=>comparisonScale(run.value?.comparisons||[]))
const activePlan=computed(()=>run.value?.comparisons?.[comparisonView.value])
const deltaUnit=computed(()=>scene.value==='services'?'处/万人':'分')
const pairGap=computed(()=>{
 const [a,b]=run.value?.comparisons||[]
 if(!a||!b||a.avg_after==null||b.avg_after==null)return undefined
 return {score:Number(b.avg_after)-Number(a.avg_after),low:Number(b.issue_after)-Number(a.issue_after)}
})
const gainRamp=computed(()=>`linear-gradient(90deg,${gainColor(0,deltaScale.value)},${gainColor(deltaScale.value/2,deltaScale.value)},${gainColor(deltaScale.value,deltaScale.value)})`)
const mapCollection=computed(()=>{
 if(activePlan.value){
  const collection=activePlan.value.map_features
  if(!collection)return undefined
  const label='方案 '+String.fromCharCode(65+comparisonView.value)
  return {...collection,features:(collection.features||[]).map((f:any)=>{
   const p=f.properties||{}
   return {...f,properties:{...p,scenario_delta:true,scenario_label:label,delta_scale:deltaScale.value,delta_unit:deltaUnit.value,visual_color:gainColor(p.score_delta,deltaScale.value),focused:String(p.id)===comparisonCellId.value,scene_label:label+' '+signedChange(p.score_delta)+' '+deltaUnit.value}}
  })}
 }
 return selectedCell.value?{type:'FeatureCollection',features:[{type:'Feature',geometry:selectedCell.value.geometry,properties:{...selectedCell.value,focused:true,scene_label:selectedCell.value.name+' · '+format(selectedCell.value.score)}}]}:run.value?.map_features
})
watch(()=>run.value?.id,()=>comparisonCellId.value='')
function clearUnit(){unitToken++;selectedCell.value=undefined;unitEvidence.value=undefined;unitBusy.value=false;unitError.value='';if(mapRef.value?.getMode()!=='3d')void focus()}
function setComparison(index:number){
 const hadSelection=Boolean(selectedCell.value);comparisonView.value=index;unitToken++;selectedCell.value=undefined;unitEvidence.value=undefined;unitBusy.value=false;unitError.value=''
 if(hadSelection&&mapRef.value?.getMode()!=='3d')void focus()
}
function centerOf(geometry:any){const coordinates:number[][]=[];function visit(v:any){if(Array.isArray(v)&&typeof v[0]==='number'){coordinates.push(v);return}if(Array.isArray(v))v.forEach(visit)}visit(geometry?.coordinates);if(!coordinates.length)return undefined;const xs=coordinates.map(v=>v[0]),ys=coordinates.map(v=>v[1]);return {lon:(Math.min(...xs)+Math.max(...xs))/2,lat:(Math.min(...ys)+Math.max(...ys))/2}}
async function showUnit3D(){const point=unitEvidence.value?.context?.center||centerOf(selectedCell.value?.geometry)||run.value?.label_point;if(point){await mapRef.value?.showSceneAt(point);workspace.value?.closePanel()}}
async function continueTo(target:string,metric='veg'){
 if(!run.value||busy.value)return
 const original=run.value,g=unitEvidence.value?.geometry||original.geometry,name=unitEvidence.value?.name||original.scope_name,point=unitEvidence.value?.context?.center||original.label_point
 try{
  if(target==='simulation'){
   if(!unitEvidence.value){tab.value='plans';return}
   busy.value='handoff';const token=++operationToken
   const data=await checkupApi.run({scene:original.scene,geometry:g,scope_name:name,name:name+' · 改善对照',threshold:original.config.threshold,cell_size_m:original.config.cell_size_m,min_samples:original.config.min_samples,parent_id:original.id})
   if(disposed||token!==operationToken)return
   loadedScope.value={name:data.scope_name,geometry:data.geometry};scope.value='__loaded__';run.value=data;comparisonView.value=-1;unitToken++;selectedCell.value=undefined;unitEvidence.value=undefined;unitBusy.value=false;initPlans();tab.value='plans';await router.replace({name:'checkup',query:{id:data.id,tab:'plans'}});notify('已建立所选单元的改善对照任务');void refreshRecent();return
  }
  saveCheckupContext({name,geometry:g,metric,baseline:{average:unitEvidence.value?.statistics.space_score??original.summary.average,segments:unitEvidence.value?.statistics.segment_count||original.summary.sample_count,weakMetrics:[]},createdAt:new Date().toISOString()})
  router.push({name:target,query:{context:'region',metric,...(point?{lon:point.lon,lat:point.lat}:{})}})
 }catch(e:any){error.value=e.message}finally{if(busy.value==='handoff')busy.value=''}
}

const primaryMetric=computed(()=>scene.value==='space'?'veg':scene.value==='environment'?'pm25':'overall_score')
const canCompare=computed(()=>run.value&&run.value.summary.average!=null&&run.value.summary.sample_count>0)
function sampleGeometry(){const b=catalog.value?.sample_bounds;if(!b?.length)return;return {type:'Polygon',coordinates:[[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]],[b[0],b[1]]]]}}
function defaults(){threshold.value=scene.value==='services'?1:3.5;planA.value={};planB.value={}}
watch(scene,defaults,{flush:'sync'})
watch([scene,scope,threshold,cellSize,minimum],()=>{unitToken++;run.value=undefined;selectedCell.value=undefined;unitEvidence.value=undefined;unitBusy.value=false;unitError.value='';comparisonView.value=-1;allPriorities.value=false;tab.value='diagnosis'},{flush:'sync'})
async function refreshRecent(){try{recent.value=(await checkupApi.recent()).runs||[]}catch{}}
function initPlans(){
 const metrics=run.value.metrics||[],saved=readSession<any>('urbanpulse-plan-'+run.value.id,null)
 const changes=(key:string,defaults:Record<string,number>)=>Object.fromEntries(metrics.map((m:any)=>{const v=saved?.[key]?.[m.code];return[m.code,typeof v==='number'&&v>=0&&v<=2?v:defaults[m.code]]}))
 planA.value=changes('a',Object.fromEntries(metrics.map((m:any,i:number)=>[m.code,i===0?.3:0])))
 planB.value=changes('b',Object.fromEntries(metrics.map((m:any,i:number)=>[m.code,i<2?.5:0])))
 addedA.value=Number.isInteger(saved?.addedA)&&saved.addedA>=0&&saved.addedA<=20?saved.addedA:3
 addedB.value=Number.isInteger(saved?.addedB)&&saved.addedB>=0&&saved.addedB<=20?saved.addedB:6
}
watch([planA,planB,addedA,addedB],()=>{if(run.value&&!restoring)writeSession('urbanpulse-plan-'+run.value.id,{a:planA.value,b:planB.value,addedA:addedA.value,addedB:addedB.value})},{deep:true})
async function focus(){await nextTick();if(run.value?.geometry||geometry.value)mapRef.value?.fitGeometry(run.value?.geometry||geometry.value)}
function candidates(data:any){return [...(data.priorities||[]),...(data.validation_candidates||[]),...(data.map_features?.features||[]).map((f:any)=>({...f.properties,geometry:f.geometry}))]}
async function loadRun(id:string){
 const token=++operationToken,requested={tab:String(route.query.tab||''),cell:String(route.query.cell||''),plan:Number(route.query.plan??-1)}
 busy.value='load';error.value='';unitToken++;unitBusy.value=false;restoring=true
 try{
  const data=await checkupApi.get(id);if(disposed||token!==operationToken)return
  scene.value=data.scene;loadedScope.value={name:data.scope_name,geometry:data.geometry};scope.value='__loaded__';threshold.value=data.config.threshold;cellSize.value=data.config.cell_size_m;minimum.value=data.config.min_samples;taskName.value=data.name
  run.value=data;configOpen.value=false;selectedCell.value=undefined;unitEvidence.value=undefined;unitError.value='';unitBusy.value=false;allPriorities.value=false
  initPlans();tab.value=allowedTabs.includes(requested.tab)?requested.tab:'diagnosis';comparisonView.value=Number.isInteger(requested.plan)&&data.comparisons?.[requested.plan]?.map_features?requested.plan:-1
  scrollPanelTop();await focus()
  const cell=candidates(data).find((c:any)=>String(c.id)===requested.cell)
  if(cell)void selectCell(cell)
  if(allowedTabs.includes(requested.tab)||cell||requested.plan>=0)workspace.value?.openPanel()
 }catch(e:any){if(token===operationToken){error.value=e.message;notify('任务未能打开，请重试','error');workspace.value?.openPanel()}}
 finally{if(token===operationToken&&!disposed){busy.value='';restoring=false;syncTaskLocation()}}
}
async function diagnose(){
 if(busy.value||!geometry.value)return
 if(!taskParametersValid({scene:scene.value,scope:scope.value,threshold:threshold.value,cellSize:cellSize.value,minimum:minimum.value}))return
 const token=++operationToken;busy.value='run';error.value=''
 try{
  const data=await checkupApi.run({scene:scene.value,scope_name:scopeName.value,name:taskName.value||undefined,geometry:geometry.value,threshold:threshold.value,cell_size_m:cellSize.value,min_samples:minimum.value})
  if(disposed||token!==operationToken)return
  run.value=data;unitToken++;selectedCell.value=undefined;unitEvidence.value=undefined;unitBusy.value=false;comparisonView.value=-1;configOpen.value=false;allPriorities.value=false
  initPlans();tab.value='diagnosis';scrollPanelTop();await focus();void refreshRecent();syncTaskLocation();workspace.value?.openPanel()
  notify(data.summary.sample_count>0?`体检完成，${number(data.summary.issue_cells)} 个单元需关注`:'范围内暂无可评价样本，请调整区域','info')
 }catch(e:any){if(token===operationToken){error.value=e.message;notify('体检未完成，请查看错误提示后重试','error');workspace.value?.openPanel()}}
 finally{if(!disposed&&token===operationToken)busy.value=''}
}
async function explain(){
 if(!run.value||busy.value||unitBusy.value)return
 const id=run.value.id,cell=selectedCell.value?.id,token=++operationToken
 tab.value='ai';busy.value='explain';error.value=''
 try{const data=await checkupApi.explain(id,cell);if(!disposed&&token===operationToken&&run.value?.id===id){run.value=data;notify('AI解读已保存到当前任务')}}
 catch(e:any){if(token===operationToken){error.value=e.message;notify('AI解读未完成，可在当前任务重试','error')}}
 finally{if(!disposed&&token===operationToken)busy.value=''}
}
async function compare(){
 if(!canCompare.value||busy.value||unitBusy.value)return
 if(scene.value==='services'){
  if(![addedA.value,addedB.value].every(v=>Number.isInteger(v)&&v>=0&&v<=20)){notify('新增地点数应为 0–20 的整数','warning');return}
 }else if(![...Object.values(planA.value),...Object.values(planB.value)].every(v=>Number.isFinite(v)&&v>=0&&v<=2)){notify('各项指标增量应在 0–2 之间','warning');return}
 const id=run.value.id,token=++operationToken;busy.value='compare';error.value=''
 try{
  const alternatives=scene.value==='services'?[{name:'方案A · 增配假设',added_facilities:addedA.value},{name:'方案B · 增配假设',added_facilities:addedB.value}]:[{name:'方案A · 单项改善',changes:planA.value},{name:'方案B · 组合改善',changes:planB.value}]
  const data=await checkupApi.compare(id,alternatives)
  if(!disposed&&token===operationToken&&run.value?.id===id){run.value=data;comparisonView.value=0;clearUnit();void refreshRecent();notify('方案对照已保存，可切换地图上的基线、A、B')}
 }catch(e:any){if(token===operationToken){error.value=e.message;notify('方案计算未完成，已保留输入参数','error')}}
 finally{if(!disposed&&token===operationToken)busy.value=''}
}
async function selectCell(cell:any){
 if(!run.value||(busy.value&&busy.value!=='load'))return;const token=++unitToken,runId=run.value.id;comparisonView.value=-1;selectedCell.value=cell;unitEvidence.value=undefined;unitError.value='';unitBusy.value=true;scrollPanelTop()
 mapRef.value?.fitGeometry(cell.geometry);const approximate=centerOf(cell.geometry);if(approximate){mapRef.value?.selectScenePoint(approximate);if(mapRef.value?.getMode()==='3d')void mapRef.value.showSceneAt(approximate)}
 try{const result=run.value.unit_evidence?.[String(cell.id)]||await checkupApi.unit(runId,String(cell.id));if(token!==unitToken||run.value?.id!==runId)return;unitEvidence.value=result;run.value.unit_evidence={...(run.value.unit_evidence||{}),[String(cell.id)]:result};mapRef.value?.selectScenePoint(result.context.center)}catch(e:any){if(token===unitToken)unitError.value=e.message}finally{if(token===unitToken)unitBusy.value=false}
}
function selectMapFeature(feature:any){
 if(activePlan.value&&feature?.properties?.scenario_delta){
  comparisonCellId.value=String(feature.properties.id)
  const point=centerOf(feature.geometry)
  if(point&&mapRef.value?.getMode()!=='3d')mapRef.value?.selectScenePoint(point)
  return
 }
 if(!run.value||!['Polygon','MultiPolygon'].includes(feature?.geometry?.type))return
 const candidates=[...(run.value.priorities||[]),...(run.value.validation_candidates||[]),...(run.value.map_features?.features||[]).map((f:any)=>({...f.properties,geometry:f.geometry}))]
 const cell=candidates.find((c:any)=>String(c.id)===String(feature.properties?.id))
 if(!cell)return
 tab.value='diagnosis';void selectCell(cell);workspace.value?.openPanel()
}
watch(scope,()=>{if(!run.value)void focus()})
watch(()=>route.query.id,id=>{if(typeof id==='string'&&id!==run.value?.id)void loadRun(id)})
onMounted(async()=>{
 busy.value='catalog'
 try{
  catalog.value=await checkupApi.catalog();if(disposed)return
  if(typeof route.query.scene==='string'&&catalog.value.scenes.some((s:any)=>s.id===route.query.scene))scene.value=route.query.scene
  if(typeof route.query.district==='string'&&catalog.value.districts.some((d:any)=>d.name===route.query.district))scope.value=route.query.district
  if(route.query.context==='region'&&context)scope.value='__context__'
  busy.value=''
  if(typeof route.query.id==='string')await loadRun(route.query.id)
  else if(route.query.execute==='1')await diagnose()
  else{await focus();workspace.value?.openPanel()}
  if(allowedTabs.includes(requestedTab)){tab.value=requestedTab;workspace.value?.openPanel();syncTaskLocation()}
  void refreshRecent()
 }catch(e:any){error.value=e.message;notify('工作台暂未就绪，请稍后重新打开','error');workspace.value?.openPanel()}
 finally{if(!disposed&&busy.value==='catalog')busy.value=''}
})
onBeforeUnmount(()=>{disposed=true;unitToken++;operationToken++})
</script>
<template>
 <div class="health-task">
  <header class="task-topbar"><div class="task-identity"><button class="identity-icon" type="button" :aria-label="uiText('返回城市体检总览')" :title="uiText('返回总览')" @click="router.push('/overview')"><ArrowLeftOutlined/></button><div><small>{{ uiText(run?.scope_name||scopeName) }} · {{ uiText(run?'已保存任务':'新建体检') }}</small><h1>{{ uiText(run?.name||'人居环境体检') }}</h1></div></div><div class="task-top-actions"><button v-if="run" type="button" :aria-label="uiText('复制当前任务链接')" :title="uiText('复制任务链接')" @click="copyTaskLink"><LinkOutlined/></button><button :disabled="Boolean(busy)" @click="openConfig"><SlidersOutlined/>{{ uiText("范围与重点") }}</button><button v-if="run" :aria-label="uiText('复核与成果')" @click="router.push({name:'evaluation',query:{id:run.id}})"><ExperimentOutlined/><span>{{ uiText("复核与成果") }}</span></button></div></header>
  <ResponsiveWorkspace ref="workspace" :title="uiText(run?'体检结果与AI解读':'开始体检')" class="diagnosis-workspace" style="--workspace-panel-width:400px">
   <div class="map-card diagnosis-map"><HealthMap v-if="catalog" ref="mapRef" :metric="primaryMetric" @feature="selectMapFeature" :polygon="selectedCell?.geometry||run?.geometry||geometry" :highlight="mapCollection" highlight-style="checkup" :scope-style="selectedCell?'volume':'flat'" dim-scores-when-highlighted/>
    <div class="map-task-tools" @pointerdown.stop @click.stop><button v-if="run" class="map-ai-button" @click="tab='ai';workspace?.openPanel()"><RobotOutlined/>{{ uiText("AI联合解读 ") }}<ArrowRightOutlined/></button><button v-else class="map-ready-label" :disabled="Boolean(busy)" @click="workspace?.openPanel()"><PlayCircleOutlined/>{{ uiText("选择体检重点 ") }}<ArrowRightOutlined/></button></div>
    <div v-if="['catalog','load','run'].includes(busy)" class="task-computing" role="status" aria-live="polite"><LoadingOutlined spin/><b>{{ uiText(loadingLabel) }}</b><small>{{ uiText(busy==='run'?'正在汇总街段与环境指标':'请稍候') }}</small></div>
    <div v-if="selectedCell" class="map-unit-caption" @pointerdown.stop @click.stop><div><b>{{ uiText(selectedCell.name) }}</b><small>{{ uiText(selectedCell.review?'优先核实评价依据':'已定位体检单元') }}</small></div><button @click="showUnit3D"><GlobalOutlined/>{{ uiText("三维查看") }}</button><button :title="uiText('返回完整范围')" @click="clearUnit"><CloseOutlined/></button></div>
    <section v-if="run?.comparisons?.some((p:any)=>p.map_features)" class="comparison-map-card" :aria-label="uiText('地图方案对照')" @pointerdown.stop @click.stop>
     <nav :aria-label="uiText('切换基线与方案')"><button :class="{active:comparisonView<0}" :aria-pressed="comparisonView<0" @click="setComparison(-1)">{{ uiText("基线") }}</button><button v-for="(p,i) in run.comparisons" :key="p.name" :disabled="!p.map_features" :class="{active:comparisonView===i}" :aria-pressed="comparisonView===i" @click="setComparison(Number(i))">{{ uiText("方案 ") }}{{ uiText(String.fromCharCode(65+Number(i))) }}</button></nav>
     <template v-if="activePlan"><header><span>{{ uiText("完整范围 · 方案 ") }}{{ uiText(String.fromCharCode(65+comparisonView)) }}</span><b>{{ uiText(signedChange(activePlan.delta)) }}<small>{{ uiText(deltaUnit) }}</small></b></header><div class="map-plan-values"><span>{{ uiText("基线") }}<b>{{ uiText(format(activePlan.avg_before,3)) }}</b></span><ArrowRightOutlined/><span>{{ uiText("方案后") }}<b>{{ uiText(format(activePlan.avg_after,3)) }}</b></span><span>{{ uiText(scene==='services'?'低供给单元':'低分街段') }}<b>{{ uiText(number(activePlan.issue_after)) }}<small> / {{ uiText(number(activePlan.issue_before)) }}</small></b></span></div><p v-if="pairGap">B − A <b>{{ uiText(signedChange(pairGap.score)) }} {{ uiText(deltaUnit) }}</b><span>{{ uiText(" · 低分") }}{{ uiText(scene==='services'?'单元':'街段') }} {{ uiText(signedChange(pairGap.low,0)) }}</span></p><div class="gain-legend"><div><span>{{ uiText("地图着色：评分增量") }}</span><span>{{ uiText("统一比例") }}</span></div><i :style="{background:gainRamp}"/><div><span>0</span><span>{{ uiText(signedChange(deltaScale)) }} {{ uiText(deltaUnit) }}</span></div><small>{{ uiText("三维增量柱：柱高表达评分变化") }}</small></div></template>
    </section>
    <div v-if="run&&!activePlan" class="diagnosis-map-key"><span><i style="background:#df8c64"/>{{ uiText("需关注") }}</span><span><i style="background:#88a38c"/>{{ uiText("其他单元") }}</span><small :title="uiText('三维立柱高低表达关注程度，不是实际建筑高度。地图为部分单元预览，统计使用完整范围。')">{{ uiText("三维关注标记 · 体检基线") }}</small></div>
   </div>
   <template #panel><div ref="panelRoot" class="diagnosis-panel">
    <a-alert v-if="error" type="error" show-icon closable :message="uiText(error)" @close="error=''"/>
    <template v-if="!run">
     <div class="new-task-intro"><span class="panel-kicker">{{ uiText("01 / 选择重点") }}</span><h3>{{ uiText("这次，关注什么？") }}</h3><p>{{ uiText(sceneHints[scene]) }}</p></div>
     <div class="task-choice-list"><button v-for="item in catalog?.scenes||[]" :key="item.id" :disabled="Boolean(busy)" :class="{active:scene===item.id}" :aria-pressed="scene===item.id" @click="scene=item.id"><component :is="sceneIcons[item.id]||ApartmentOutlined"/><b>{{ uiText(sceneLabels[item.id]||item.name) }}</b><CheckCircleOutlined v-if="scene===item.id" class="choice-check"/></button></div>
     <div class="setup-scope"><span class="panel-kicker">{{ uiText("02 / 确定范围") }}</span><button class="scope-quick" :disabled="Boolean(busy)" @click="openConfig"><EnvironmentOutlined/><span><small>{{ uiText("体检区域") }}</small><b>{{ uiText(scopeName) }}</b></span><SlidersOutlined/></button></div>
     <button class="task-primary" :disabled="Boolean(busy)||!geometry" @click="diagnose"><LoadingOutlined v-if="busy==='run'" spin/><PlayCircleOutlined v-else/>{{ uiText(busy==='run'?'正在生成体检结果…':'开始体检') }}<ArrowRightOutlined/></button>
     <div class="deliverable-list"><span><AimOutlined/>{{ uiText("空间定位") }}</span><span><RobotOutlined/>{{ uiText("AI解读") }}</span><span><ExperimentOutlined/>{{ uiText("改善对照") }}</span></div>
     <label v-if="recent.length" class="resume-task">{{ uiText("继续已有任务") }}<a-select :placeholder="uiText('选择体检记录')" :disabled="Boolean(busy)" @change="(id:any)=>loadRun(String(id))"><a-select-option v-for="r in recent" :key="r.id" :value="r.id">{{ uiText(r.name) }}</a-select-option></a-select></label>
    </template>
    <template v-else><div class="result-header"><div class="run-summary"><span>{{ uiText(run.scene_name) }} · {{ uiText(run.scope_name) }}</span><div><article><small>{{ uiText(scene==='services'?'服务地点 / 万人':'场景评价') }}</small><b>{{ uiText(format(run.summary.average)) }}<em>{{ uiText(scene==='services'?'处':'/ 5') }}</em></b></article><article><small>{{ uiText("待关注单元") }}</small><b>{{ uiText(number(run.summary.issue_cells)) }}<em>/ {{ uiText(number(run.summary.eligible_cells)) }}</em></b></article></div></div>
     <nav class="diagnosis-tabs" :aria-label="uiText('体检步骤')"><button v-for="t in [{id:'diagnosis',name:'发现',icon:FileSearchOutlined},{id:'ai',name:'AI解读',icon:RobotOutlined},{id:'plans',name:'改善',icon:ExperimentOutlined},{id:'report',name:'输出',icon:DownloadOutlined}]" :key="t.id" :class="{active:tab===t.id}" :aria-pressed="tab===t.id" @click="tab=t.id"><component :is="t.icon"/>{{ uiText(t.name) }}</button></nav><div v-if="selectedCell" class="selected-context"><AimOutlined/><span>{{ uiText(selectedCell.name) }}</span><button :disabled="Boolean(busy)||unitBusy||priorityIndex<=0" :aria-label="uiText('上一个关注单元')" :title="uiText('上一个单元')" @click="stepUnit(-1)">‹</button><button :disabled="Boolean(busy)||unitBusy||priorityIndex<0||priorityIndex>=run.priorities.length-1" :aria-label="uiText('下一个关注单元')" :title="uiText('下一个单元')" @click="stepUnit(1)">›</button><button :disabled="Boolean(busy)" :title="uiText('返回完整任务')" :aria-label="uiText('清除所选单元，查看完整任务')" @click="clearUnit"><CloseOutlined/></button></div></div>
     <div v-if="tab==='diagnosis'" class="panel-section"><section v-if="!selectedCell" class="finding-summary"><h3>{{ uiText("本次发现了什么？") }}</h3><div v-if="run.summary.domain_counts" class="joint-domain-counts"><span>{{ uiText("空间偏弱") }}<b>{{ uiText(run.summary.domain_counts.space) }}</b></span><span>{{ uiText("空气偏弱") }}<b>{{ uiText(run.summary.domain_counts.air) }}</b></span><span>{{ uiText("双维叠加") }}<b>{{ uiText(run.summary.domain_counts.both) }}</b></span></div><details class="finding-detail"><summary>{{ uiText("展开诊断摘要") }}</summary><p>{{ uiText(run.rule_answer) }}</p></details><button class="text-action" @click="tab='ai'"><RobotOutlined/>{{ uiText("联合解读与下一步 ") }}<ArrowRightOutlined/></button></section><div v-if="unitBusy" class="evidence-loading">{{ uiText("正在关联该单元的空间与人居背景…") }}</div><a-alert v-if="unitError" type="warning" :message="uiText(unitError)"><template #action><button class="text-action" @click="selectCell(selectedCell)">{{ uiText("重试") }}</button></template></a-alert>      <section v-if="unitEvidence" class="unit-evidence"><header><b>{{ uiText("所选单元 · 联合画像") }}</b><button @click="showUnit3D"><GlobalOutlined/>{{ uiText("三维") }}</button></header><div class="dimension-pair"><span>{{ uiText("公共空间") }}<b>{{ uiText(format(unitEvidence.statistics.space_score)) }}<small>/ 5</small></b></span><span>{{ uiText("空气环境") }}<b>{{ uiText(format(unitEvidence.statistics.air_score)) }}<small>/ 5</small></b></span></div><div class="background-grid"><span>{{ uiText("估计人口") }}<b>{{ uiText(number(unitEvidence.context.population)) }}<em>{{ uiText("人") }}</em></b></span><span>{{ uiText("本地服务") }}<b>{{ uiText(number(unitEvidence.context.pois)) }}<em>{{ uiText("处") }}</em></b></span><span>{{ uiText("绿地面") }}<b>{{ uiText(format(unitEvidence.context.green_km2,3)) }}<em>km²</em></b></span><span>{{ uiText("建筑参照") }}<b>{{ uiText(number(unitEvidence.context.buildings)) }}<em>{{ uiText("栋") }}</em></b></span></div><p v-if="unitEvidence.statistics.roads?.length" class="street-reference">{{ uiText("街道参照 · ") }}{{ uiText(unitEvidence.statistics.roads.join('、')) }}</p><button class="task-primary" @click="tab='ai'"><RobotOutlined/>{{ uiText("查看此单元的联合解读 ") }}<ArrowRightOutlined/></button></section><div class="section-title"><h3>{{ uiText("优先查看的单元") }}</h3><small>{{ uiText("点选后关联背景证据") }}</small></div><div class="unit-list"><button v-for="(c,i) in shownPriorities" :key="c.id" :disabled="Boolean(busy)" :class="{active:selectedCell?.id===c.id}" @click="selectCell(c)"><span>{{ uiText(String(Number(i)+1).padStart(2,'0')) }}</span><div><b>{{ uiText(c.name) }}</b><small>{{ uiText(c.double_shortfall?'空间与空气双维叠加':c.review?'需核实评价依据':'可继续空间复核') }} · {{ uiText(scene==='services'?'服务供给单元':c.sample_count+' 条街段') }}</small></div><strong>{{ uiText(format(c.score)) }}</strong><ArrowRightOutlined/></button><a-empty v-if="!run.priorities?.length" :description="uiText('当前关注线下未检出低值单元')"/></div><button v-if="run.priorities?.length>6" class="text-action" @click="allPriorities=!allPriorities">{{ uiText(allPriorities?'收起清单':'查看全部 '+run.priorities.length+' 个优先单元') }}</button>

      <details class="metric-details"><summary>{{ uiText("指标差距与场景背景") }}</summary><div class="deficit-list"><div v-for="m in run.metrics||[]" :key="m.code"><span>{{ uiText(m.name) }}</span><i><b :style="{width:(m.score==null?0:Math.max(3,Math.min(100,(5-Number(m.score))/5*100)))+'%'}"/></i><strong>{{ uiText(format(m.score)) }}</strong></div></div><p>{{ uiText("条带显示指标距满分差距，按本场景权重计算整体评价。") }}</p><div class="background-grid"><span>{{ uiText("估计人口") }}<b>{{ uiText(number(run.context.population_estimate)) }}</b></span><span>{{ uiText("已收录建筑") }}<b>{{ uiText(number(run.context.building_samples)) }}</b></span><span>{{ uiText("绿地面") }}<b>{{ uiText(format(run.context.mapped_green_km2,3)) }} km²</b></span><span>{{ uiText("本地地点") }}<b>{{ uiText(number(run.context.mapped_pois)) }}</b></span></div></details>
     </div>
     <div v-else-if="tab==='ai'" class="panel-section"><header class="ai-heading"><span><RobotOutlined/></span><div><h3>{{ uiText("让证据，指向行动。") }}</h3><p>{{ uiText(selectedCell?'当前解读所选单元':'当前解读完整体检任务；可先在发现中选择单元') }}</p></div></header><div v-if="unitEvidence" class="cross-findings"><article v-for="flag in unitEvidence.flags" :key="flag.kind"><component :is="flagIcons[flag.kind]||InfoCircleOutlined"/><div><b>{{ uiText(flag.title) }}</b><p>{{ uiText(flag.detail) }}</p></div></article><p v-if="!unitEvidence.flags.length">{{ uiText("当前未形成明显组合短板，可继续核查实际街道与服务条件。") }}</p></div><button class="task-primary" :disabled="Boolean(busy)||unitBusy" @click="explain"><RobotOutlined/>{{ uiText(busy==='explain'?'AI正在联合解读…':selectedCell?'AI解读这个单元':'AI解读本次任务') }}</button><section v-if="currentAi" class="ai-answer"><header><CheckCircleOutlined/><b>{{ uiText(currentAi.mode==='ai'?'AI联合解读':'空间事实摘要') }}</b></header><p>{{ uiText(currentAi.answer) }}</p></section><section v-if="unitEvidence" class="next-actions"><h3>{{ uiText("下一步可以做什么？") }}</h3><button v-for="a in unitEvidence.actions" :key="a.name" :disabled="Boolean(busy)||unitBusy" @click="continueTo(a.target,a.metric)"><component :is="a.target==='route'?CompassOutlined:a.target==='assistant'?RobotOutlined:ExperimentOutlined"/><span>{{ uiText(a.name) }}</span><ArrowRightOutlined/></button></section><button class="text-action" @click="tab='diagnosis'">{{ uiText(selectedCell?'回到该单元的空间证据':'先选择一个问题单元') }} <ArrowRightOutlined/></button></div>
     <div v-else-if="tab==='plans'" class="panel-section"><div class="section-title"><h3>{{ uiText("A/B 改善对照") }}</h3></div>
      <div v-if="run.comparisons?.length" class="plan-overview"><button v-for="(p,i) in run.comparisons" :key="p.name" :class="{active:comparisonView===i}" :aria-pressed="comparisonView===i" @click="setComparison(Number(i));workspace?.closePanel()"><header><span>{{ uiText("方案 ") }}{{ uiText(String.fromCharCode(65+Number(i))) }}</span><GlobalOutlined/></header><strong>{{ uiText(signedChange(p.delta)) }}<small>{{ uiText(deltaUnit) }}</small></strong><i><b :style="{width:Math.min(100,Math.abs(Number(p.delta)||0)/deltaScale*100)+'%',background:gainColor(p.delta,deltaScale)}"/></i><div>{{ uiText(format(p.avg_before,3)) }} <ArrowRightOutlined/> {{ uiText(format(p.avg_after,3)) }}</div><p>{{ uiText(scene==='services'?'低供给单元':'低分街段') }} {{ uiText(number(p.issue_before)) }} → {{ uiText(number(p.issue_after)) }}</p></button></div>
      <div v-if="pairGap" class="plan-difference"><span>B − A</span><b>{{ uiText(signedChange(pairGap.score)) }} {{ uiText(deltaUnit) }}</b><small>{{ uiText("低分") }}{{ uiText(scene==='services'?'单元':'街段') }} {{ uiText(signedChange(pairGap.low,0)) }}</small></div>
      <details class="plan-parameters" :open="!run.comparisons?.length"><summary><SlidersOutlined/>{{ uiText(run.comparisons?.length?'编辑 A/B 参数':'设置改善参数') }}</summary><div><p class="section-description">{{ uiText(scene==='services'?'分别设定新增地点数。':'输入各指标评分增量，两套方案使用同一范围与基线。') }}</p><div v-if="scene==='services'" class="plan-inputs"><label>{{ uiText("方案A · 新增地点") }}<input v-model.number="addedA" type="number" min="0" max="20"/></label><label>{{ uiText("方案B · 新增地点") }}<input v-model.number="addedB" type="number" min="0" max="20"/></label></div><template v-else><div class="plan-head"><span>{{ uiText("指标增量") }}</span><b>{{ uiText("方案A") }}</b><b>{{ uiText("方案B") }}</b></div><div v-for="m in run.metrics||[]" :key="m.code" class="plan-row"><span>{{ uiText(m.name) }}</span><input v-model.number="planA[m.code]" type="number" min="0" max="2" step=".1" :aria-label="uiText('方案A '+m.name)"/><input v-model.number="planB[m.code]" type="number" min="0" max="2" step=".1" :aria-label="uiText('方案B '+m.name)"/></div></template><button class="task-primary" :disabled="!canCompare||Boolean(busy)||unitBusy" @click="compare"><ExperimentOutlined/>{{ uiText(busy==='compare'?'正在计算并生成地图…':'计算方案并在地图对照') }}</button></div></details>
      <small class="method-caption">{{ uiText("颜色和增量柱使用 A/B 共用比例；统计是评分假设响应。") }}</small>
     </div>
     <div v-else class="panel-section"><div class="section-title"><h3>{{ uiText("把发现、假设和复核一起交付") }}</h3></div><button v-if="run.parent_id" class="text-action" @click="router.push({name:'checkup',query:{id:run.parent_id}})">{{ uiText("返回上级体检：") }}{{ uiText(run.parent_name) }} <ArrowRightOutlined/></button><div class="report-checks"><span><CheckCircleOutlined/>{{ uiText("范围与指标参数已保存") }}</span><span><CheckCircleOutlined/>{{ uiText("问题单元与证据可定位") }}</span><span><component :is="run.ai_explanation||Object.keys(run.unit_ai||{}).length?CheckCircleOutlined:ClockCircleOutlined"/>{{ uiText(run.ai_explanation||Object.keys(run.unit_ai||{}).length?'AI解读已保存':'AI解读尚未生成') }}</span><span><component :is="run.comparisons?.length?CheckCircleOutlined:ClockCircleOutlined"/>{{ uiText(run.comparisons?.length?'改善对照已保存':'改善对照尚未生成') }}</span><span><ExperimentOutlined/>{{ uiText("独立参考与实际工时待录入") }}</span></div><button class="task-primary" @click="router.push({name:'evaluation',query:{id:run.id}})"><ExperimentOutlined/>{{ uiText("进入独立复核与价值记录 ") }}<ArrowRightOutlined/></button><button class="task-secondary" @click="exportTask(run,'html')"><DownloadOutlined/>{{ uiText("导出可打印体检报告") }}</button><button class="task-secondary" @click="exportTask(run,'json')">{{ uiText("完整任务与空间证据 JSON") }}</button><details class="metric-details"><summary>{{ uiText("计算口径与适用范围") }}</summary><p v-for="note in run.limitations" :key="note">{{ uiText(note) }}</p><p>{{ uiText(run.summary.basis) }}</p><p>{{ uiText("本次后端计算 ") }}{{ uiText(format(run.elapsed_ms/1000,2)) }}{{ uiText(" 秒，不代表完整人工任务耗时。") }}</p></details></div>
    </template>
   </div></template>
  </ResponsiveWorkspace>
  <a-drawer v-model:open="configOpen" :title="uiText('体检范围与重点')" placement="right" width="min(420px, 100vw)"><div class="task-config"><label>{{ uiText("体检重点") }}<a-select v-model:value="configDraft.scene" :disabled="Boolean(busy)"><a-select-option v-for="s in catalog?.scenes||[]" :key="s.id" :value="s.id">{{ uiText(s.name) }}</a-select-option></a-select></label><p>{{ uiText(sceneHints[configDraft.scene]) }}</p><label>{{ uiText("体检范围") }}<a-select v-model:value="configDraft.scope" :disabled="Boolean(busy)"><a-select-option v-if="loadedScope" value="__loaded__">{{ uiText(loadedScope.name) }}{{ uiText(" · 已保存范围") }}</a-select-option><a-select-option v-if="context" value="__context__">{{ uiText(context.name) }}{{ uiText(" · 来自区域分析") }}</a-select-option><a-select-option v-if="catalog?.sample_bounds" value="__sample__">{{ uiText("广州塔—六运小区") }}</a-select-option><a-select-option v-for="d in catalog?.districts||[]" :key="d.name" :value="d.name">{{ uiText(d.name) }}</a-select-option></a-select></label><button class="task-secondary" @click="router.push('/region')"><AreaChartOutlined/>{{ uiText("在地图框选自定义范围") }}</button><details class="advanced-config"><summary><SlidersOutlined/>{{ uiText("高级参数与评价口径") }}</summary><div><label>{{ uiText("关注线 / ") }}{{ uiText(configDefinition?.unit) }}<input v-model.number="configDraft.threshold" type="number" min="0" :max="configDraft.scene==='services'?50:5" step=".1"/></label><label v-if="configDraft.scene!=='services'">{{ uiText("观察单元尺度") }}<select v-model.number="configDraft.cellSize"><option :value="500">{{ uiText("500米") }}</option><option :value="1000">{{ uiText("1公里") }}</option><option :value="2000">{{ uiText("2公里") }}</option></select></label><label v-if="configDraft.scene!=='services'">{{ uiText("每格最少街段") }}<input v-model.number="configDraft.minimum" type="number" min="1" max="100"/></label><label>{{ uiText("任务名称") }}<input v-model="configDraft.name" maxlength="100" :placeholder="uiText('可留空自动生成')"/></label><small>{{ uiText(configDefinition?.method) }}</small></div></details><button class="task-primary" :disabled="Boolean(busy)" @click="applyConfig"><PlayCircleOutlined/>{{ uiText("应用并开始体检") }}</button><label v-if="recent.length">{{ uiText("继续已有任务") }}<a-select :placeholder="uiText('选择已保存任务')" :disabled="Boolean(busy)" @change="(id:any)=>loadRun(String(id))"><a-select-option v-for="r in recent" :key="r.id" :value="r.id">{{ uiText(r.name) }}</a-select-option></a-select></label></div></a-drawer>
 </div>
</template>
<style scoped>
.health-task{height:100%;min-height:0;display:flex;flex-direction:column;gap:13px;color:var(--ink)}.task-topbar{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-shrink:0}.task-topbar small{font-size:11px;color:var(--gold)}.task-topbar h2{font-size:23px;margin:4px 0;font-weight:500}.task-top-actions{display:flex;gap:9px}.task-top-actions button,.task-secondary{display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--paper);color:var(--ink);font:inherit;font-size:13px;cursor:pointer}.diagnosis-workspace{flex:1;min-height:0}.diagnosis-map{height:100%;min-height:0;overflow:hidden}.diagnosis-panel{display:grid;align-content:start;gap:17px;min-height:100%;padding:22px;border:1px solid var(--line);border-radius:23px;background:var(--paper);font-size:14px}.panel-kicker{font-size:11px;color:var(--gold)}.new-task-intro h3{font-size:25px;line-height:1.5;margin:10px 0}.new-task-intro p,.finding-summary p,.section-description{font-size:14px;color:var(--muted);line-height:1.85;margin:0}.task-choice-list{display:grid;gap:8px}.task-choice-list button{display:flex;align-items:center;gap:10px;min-height:49px;padding:12px;border:1px solid var(--line);border-radius:13px;background:var(--canvas);color:var(--muted);font:inherit;text-align:left;cursor:pointer}.task-choice-list button>span:nth-child(2){flex:1}.task-choice-list button.active{border-color:var(--teal);color:var(--ink);background:var(--soft)}.task-choice-list .anticon{color:var(--teal);font-size:18px}.scope-quick{display:flex;align-items:center;gap:12px;padding:13px;border:1px solid var(--line);border-radius:13px;background:var(--canvas);color:var(--gold);cursor:pointer;text-align:left}.scope-quick>span:nth-child(2){flex:1}.scope-quick small{display:block;font-size:11px;color:var(--muted);margin-bottom:4px}.scope-quick b{font-size:15px;color:var(--ink)}.task-primary{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:45px;padding:12px;border:0;border-radius:13px;background:var(--teal);color:var(--canvas);font:inherit;font-size:14px;font-weight:600;cursor:pointer}.task-secondary{width:100%}button:disabled{opacity:.5;cursor:not-allowed}.deliverable-list{display:grid;gap:13px;padding-top:6px;color:var(--muted);font-size:13px}.deliverable-list>span{display:flex;align-items:center;gap:9px}.deliverable-list .anticon{color:var(--gold)}.run-summary>span{font-size:11px;color:var(--gold)}.run-summary>div{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.run-summary article{padding:14px;background:var(--canvas);border-radius:15px}.run-summary small{font-size:12px;color:var(--muted)}.run-summary b{display:block;font-size:31px;font-weight:500;margin-top:6px;letter-spacing:-.04em}.run-summary em{font-size:12px;font-style:normal;font-weight:400;letter-spacing:0;margin-left:5px;color:var(--gold)}.diagnosis-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;border-radius:13px;background:var(--canvas)}.diagnosis-tabs button{padding:10px 4px;border:0;border-radius:10px;background:none;color:var(--muted);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}.diagnosis-tabs .active{background:var(--teal);color:var(--canvas);font-weight:600}.panel-section{display:grid;gap:17px;min-width:0}.finding-summary h3,.section-title h3,.next-actions h3{font-size:17px;margin:0 0 10px;font-weight:500}.text-action{display:flex;align-items:center;gap:7px;padding:0;border:0;background:none;color:var(--teal);font:inherit;font-size:13px;cursor:pointer}.finding-summary .text-action{margin-top:13px}.section-title{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.section-title h3{margin:0}.section-title small{font-size:10px;color:var(--muted)}.unit-list{display:grid;gap:5px}.unit-list>button{display:flex;align-items:center;gap:10px;width:100%;min-height:68px;padding:11px 8px;border:1px solid transparent;border-bottom-color:var(--line);border-radius:12px;background:none;color:var(--ink);text-align:left;cursor:pointer}.unit-list>button.active{background:var(--soft);border-color:var(--line)}.unit-list>button>span{display:grid;place-items:center;min-width:24px;height:25px;background:var(--canvas);border-radius:8px;color:var(--gold);font-size:11px}.unit-list>button>div{flex:1;min-width:0}.unit-list b{font-size:13px;font-weight:500;overflow-wrap:anywhere}.unit-list small{display:block;font-size:10px;color:var(--muted);margin-top:6px}.unit-list strong{font-size:18px;color:var(--teal);font-weight:500}.unit-list .anticon{font-size:11px;color:var(--muted)}.unit-evidence{padding:16px;border:1px solid var(--gold);border-radius:18px;background:var(--canvas);display:grid;gap:14px}.unit-evidence header{display:flex;align-items:center;justify-content:space-between;font-size:13px}.unit-evidence button:not(.task-primary){border:0;background:none;color:var(--teal);cursor:pointer;font-size:12px}.dimension-pair,.background-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.dimension-pair>span{color:var(--muted);font-size:11px}.dimension-pair b{display:block;font-size:25px;color:var(--ink);margin-top:6px;font-weight:500}.dimension-pair small{font-size:11px;color:var(--gold);margin-left:5px}.background-grid>span{display:grid;gap:6px;padding:9px;border-radius:10px;background:var(--paper);color:var(--muted);font-size:10px}.background-grid b{color:var(--ink);font-size:16px;font-weight:500}.background-grid em{font-size:10px;font-style:normal;color:var(--muted);margin-left:4px}.street-reference{font-size:11px;color:var(--muted);line-height:1.7;margin:0}.metric-details{padding-top:14px;border-top:1px solid var(--line);color:var(--muted);font-size:12px}.metric-details summary{cursor:pointer;font-size:13px}.metric-details p{font-size:11px;line-height:1.8}.deficit-list{display:grid;gap:11px;margin-top:15px}.deficit-list>div{display:grid;grid-template-columns:95px 1fr 34px;align-items:center;gap:9px;font-size:11px}.deficit-list i{height:5px;border-radius:6px;background:var(--soft);overflow:hidden}.deficit-list i b{display:block;height:100%;background:var(--teal);border-radius:6px}.deficit-list strong{font-size:12px;color:var(--ink);text-align:right}.evidence-loading{padding:13px;border-radius:12px;background:var(--soft);font-size:13px;color:var(--gold)}.ai-heading{display:flex;align-items:center;gap:12px}.ai-heading>span{display:grid;place-items:center;width:42px;height:42px;background:var(--soft);border-radius:14px;font-size:25px;color:var(--teal)}.ai-heading>div{flex:1}.ai-heading h3{font-size:21px;font-weight:500;margin:0 0 6px}.ai-heading p{font-size:11px;color:var(--muted);margin:0;line-height:1.6}.cross-findings{display:grid;gap:10px}.cross-findings article{display:flex;align-items:flex-start;gap:11px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--canvas)}.cross-findings article>.anticon{font-size:20px;color:var(--gold);margin-top:2px}.cross-findings b{font-size:13px;font-weight:500}.cross-findings p{font-size:12px;line-height:1.75;color:var(--muted);margin:7px 0 0}.ai-answer{padding:16px;border:1px solid var(--line);border-radius:16px;background:var(--canvas)}.ai-answer header{display:flex;gap:8px;color:var(--teal);font-size:13px}.ai-answer p{font-size:14px;line-height:1.9;white-space:pre-wrap;margin-bottom:0}.next-actions{display:grid;gap:9px}.next-actions button{display:flex;align-items:center;gap:9px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--soft);color:var(--ink);text-align:left;cursor:pointer}.next-actions button>span:nth-child(2){flex:1}.next-actions .anticon{color:var(--teal)}.plan-head,.plan-row{display:grid;grid-template-columns:minmax(0,1fr) 65px 65px;gap:9px;align-items:center;font-size:12px}.plan-head{color:var(--muted);font-size:11px}.plan-head b{font-weight:400;text-align:center}.plan-row{padding:9px 0;border-bottom:1px solid var(--line)}.plan-row input,.plan-inputs input,.task-config input,.task-config select{width:100%;padding:9px 8px;border:1px solid var(--line);border-radius:9px;background:var(--canvas);color:var(--ink);font:inherit;box-sizing:border-box}.plan-inputs{display:grid;grid-template-columns:1fr 1fr;gap:12px}.plan-inputs label{font-size:12px;color:var(--muted);display:grid;gap:8px}.plan-result-list{display:grid;gap:12px}.plan-result-list article{padding:15px;border:1px solid var(--line);border-radius:16px;background:var(--canvas)}.plan-result-list header{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:14px}.plan-result-list header>button{border:0;background:none;color:var(--teal);font-size:11px;cursor:pointer}.plan-result-list article>div{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:15px;color:var(--muted);font-size:11px}.plan-result-list article>div b{display:block;font-size:24px;font-weight:500;color:var(--ink);margin-top:5px}.plan-result-list strong{font-size:18px;color:var(--teal);font-weight:500}.plan-result-list p{color:var(--muted);font-size:11px;line-height:1.6;margin-bottom:0}.method-caption{font-size:11px;line-height:1.8;color:var(--muted)}.report-checks{display:grid;gap:12px;color:var(--muted);font-size:13px}.report-checks>span{display:flex;align-items:center;gap:8px}.report-checks .anticon{color:var(--gold)}.map-task-tools{position:absolute;left:15px;top:15px;z-index:720;max-width:calc(100% - 140px)}.map-ai-button,.map-ready-label{display:flex;align-items:center;gap:9px;padding:12px 14px;background:var(--paper);border:1px solid var(--line);border-radius:14px;box-shadow:0 6px 25px #0002;color:var(--teal);font-size:14px}.map-ai-button{cursor:pointer}.map-ai-button>.anticon:first-child{font-size:21px}.map-ready-label{font-size:12px;color:var(--muted)}.map-unit-caption{position:absolute;left:15px;top:78px;z-index:710;display:flex;align-items:center;gap:10px;max-width:calc(100% - 30px);padding:12px 14px;background:var(--paper);border:1px solid var(--line);border-radius:14px;box-shadow:0 6px 25px #0002}.map-unit-caption>div{flex:1;min-width:0}.map-unit-caption b{font-size:13px;overflow-wrap:anywhere}.map-unit-caption small{display:block;color:var(--muted);font-size:10px;margin-top:4px}.map-unit-caption button{display:flex;align-items:center;gap:5px;border:0;background:var(--soft);color:var(--teal);padding:8px;border-radius:9px;font-size:11px;cursor:pointer;white-space:nowrap}.map-comparison-switch{position:absolute;left:15px;bottom:80px;z-index:700;display:flex;gap:4px;padding:5px;border:1px solid var(--line);border-radius:14px;background:var(--paper);box-shadow:0 5px 22px #0002}.map-comparison-switch button{padding:9px 13px;border:0;border-radius:10px;background:none;color:var(--muted);font-size:12px;cursor:pointer}.map-comparison-switch .active{background:var(--teal);color:var(--canvas)}.diagnosis-map-key{position:absolute;right:15px;bottom:44px;z-index:500;display:flex;align-items:center;gap:10px;padding:8px 11px;border-radius:10px;background:var(--paper);color:var(--muted);font-size:10px;pointer-events:none}.diagnosis-map-key>span{display:flex;align-items:center;gap:5px}.diagnosis-map-key i{width:7px;height:7px;border-radius:50%}.diagnosis-map-key small{font-size:9px;color:var(--gold)}.task-config{display:grid;gap:17px;color:var(--ink);font-size:14px}.task-config label{display:grid;gap:8px}.task-config p{font-size:13px;color:var(--muted);line-height:1.8;margin:0}.task-config small{font-size:11px;color:var(--muted);line-height:1.8}
@media(max-width:767px){.health-task{gap:8px}.task-topbar h2{font-size:18px;max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.task-topbar small{display:none}.task-topbar{gap:7px}.task-top-actions{gap:6px}.task-top-actions button{padding:8px;font-size:12px}.task-top-actions button>span:not(.anticon){display:none}.diagnosis-panel{border:0;padding:18px;border-radius:0}.map-task-tools{left:10px;top:10px;max-width:calc(100% - 125px)}.map-ai-button{font-size:12px;padding:9px 10px;gap:6px}.map-ai-button>.anticon:first-child{font-size:18px}.map-unit-caption{top:62px;left:10px;padding:10px;max-width:calc(100% - 20px)}.map-comparison-switch{left:10px;bottom:107px}.map-comparison-switch button{padding:8px 11px}.diagnosis-map-key{bottom:74px;right:10px;gap:7px;padding:6px 8px}.diagnosis-map-key small{display:none}.new-task-intro h3{font-size:23px}.run-summary b{font-size:29px}}
</style>

<style scoped>.diagnosis-workspace :deep(.workspace-panel-content){overflow:auto;overscroll-behavior:contain}.diagnosis-map-key small{pointer-events:auto}</style>
<style scoped>
.unit-list b{font-size:14px}.unit-list small{font-size:12px;line-height:1.6}.diagnosis-tabs button{font-size:14px;min-height:43px}.background-grid>span{font-size:12px}.background-grid b{font-size:18px}.dimension-pair>span{font-size:13px}.cross-findings b{font-size:14px}.cross-findings p{font-size:13px}.section-title small{font-size:12px}.plan-head,.plan-row{font-size:13px}.ai-heading p{font-size:12px}.map-unit-caption small{font-size:12px}.method-caption{font-size:12px}
@media(max-width:767px){.diagnosis-tabs button{font-size:13px}.map-unit-caption small{font-size:11px}.unit-list>button{min-height:75px}}
</style>

<style scoped>.joint-domain-counts{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px}.joint-domain-counts>span{display:grid;gap:8px;padding:11px;border:1px solid var(--line);border-radius:12px;background:var(--canvas);font-size:11px;color:var(--muted)}.joint-domain-counts b{font-size:23px;font-weight:500;color:var(--teal)}.joint-domain-counts>span:last-child{border-color:var(--gold)}</style>

<style scoped>
.task-identity{display:flex;align-items:center;gap:12px;min-width:0}.identity-icon{display:grid;place-items:center;width:43px;height:43px;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--teal);font-size:23px;flex-shrink:0}.task-identity>div{min-width:0}.task-topbar h1{font-size:23px;line-height:1.4;font-weight:500;margin:2px 0;letter-spacing:-.04em}.task-topbar small{display:block;line-height:1.6;font-size:12px}.task-topbar{min-height:57px}.task-top-actions button{min-height:42px}.map-ready-label{cursor:pointer;color:var(--teal)}.map-ready-label>.anticon:first-child{font-size:19px}.map-ready-label>.anticon:last-child{font-size:12px;margin-left:6px}.new-task-intro h3{font-size:27px;line-height:1.4;margin:9px 0}.new-task-intro p{font-size:13px}.task-choice-list{grid-template-columns:1fr 1fr;gap:10px}.task-choice-list button{position:relative;flex-direction:column;align-items:flex-start;gap:12px;padding:16px;min-height:100px;border-radius:17px}.task-choice-list button>.anticon:first-child{display:grid;place-items:center;width:32px;height:32px;font-size:22px;color:var(--gold)}.task-choice-list b{font-size:15px;font-weight:500}.task-choice-list .choice-check{position:absolute;right:12px;top:13px;font-size:15px}.task-choice-list button.active{background:linear-gradient(130deg,#4d3527,var(--soft));border-color:#bb855f}.setup-scope{display:grid;gap:10px}.scope-quick{width:100%;min-height:64px}.scope-quick small{font-size:12px}.scope-quick>.anticon:first-child{font-size:21px}.scope-quick>.anticon:last-child{font-size:17px}.deliverable-list{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;padding:1px 0}.deliverable-list>span{gap:6px}.resume-task{display:grid;gap:10px;padding-top:16px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)}.resume-task :deep(.ant-select){width:100%}.result-header{position:sticky;top:-22px;z-index:5;display:grid;gap:13px;margin:-22px -22px 0;padding:22px 22px 14px;background:var(--paper);border-bottom:1px solid var(--line);box-shadow:0 10px 18px #1c191610}.diagnosis-tabs button{display:flex;align-items:center;justify-content:center;gap:6px;min-height:43px;font-size:13px}.diagnosis-tabs button>.anticon{font-size:15px}.selected-context{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:10px;background:var(--canvas);padding:8px 10px;color:var(--gold);font-size:12px}.selected-context>span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.selected-context button{display:grid;place-items:center;width:29px;height:27px;padding:0;border:0;border-radius:7px;background:var(--soft);color:var(--muted);cursor:pointer}.finding-detail{margin:12px 0 0}.finding-detail summary{font-size:12px;color:var(--muted);cursor:pointer}.finding-detail p{margin-top:10px;font-size:13px;line-height:1.85}.unit-evidence{scroll-margin-top:180px}.advanced-config{border:1px solid var(--line);border-radius:14px;padding:13px;background:var(--canvas)}.advanced-config summary{display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;color:var(--gold)}.advanced-config>div{display:grid;gap:16px;padding-top:18px}.task-computing{position:absolute;inset:0;z-index:810;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;background:#1c1916b8;backdrop-filter:blur(3px);color:var(--ink);font-size:15px}.task-computing>.anticon{font-size:28px;color:var(--teal)}.task-computing small{color:var(--muted);font-size:12px}.health-task button:focus-visible{outline:2px solid var(--teal);outline-offset:3px}
.diagnosis-workspace :deep(.workspace-panel-trigger){background:var(--paper);border-color:var(--line)}
:global(.app-layout:has(.health-task)){--shell-height:90px}
:global(.app-layout:has(.health-task) .page-toolbar){display:none}
@media(max-width:767px){:global(.app-layout:has(.health-task)){--shell-height:calc(60px + env(safe-area-inset-top))}.task-topbar{min-height:51px;gap:9px}.task-identity{gap:9px;flex:1}.identity-icon{width:36px;height:36px;font-size:20px;border-radius:12px}.task-topbar h1{font-size:18px;max-width:245px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.task-topbar small{font-size:10px;line-height:1.5;max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.task-top-actions button{min-height:40px;min-width:40px;padding:8px;font-size:11px}.result-header{top:-18px;margin:-18px -18px 0;padding:18px 18px 12px;gap:11px}.new-task-intro h3{font-size:26px}.task-choice-list button{min-height:91px;padding:13px;gap:8px}.diagnosis-panel{gap:16px}.task-choice-list b{font-size:14px}.deliverable-list{font-size:12px}.run-summary article{padding:12px}.run-summary>div{margin-top:9px}.run-summary b{font-size:27px;margin-top:5px}.diagnosis-map-key{bottom:113px;left:10px;right:auto}.diagnosis-workspace :deep(.map-status){display:none}.map-ready-label{padding:10px;font-size:12px;gap:6px}.map-unit-caption b{font-size:13px}.map-unit-caption small{font-size:11px}.task-config{font-size:14px}}
@media(max-height:500px) and (max-width:1199px){:global(.app-layout:has(.health-task)){--shell-height:calc(52px + env(safe-area-inset-top))}.identity-icon{display:none}.task-topbar{min-height:40px}.task-topbar small{display:none}}
</style>

<style scoped>
.identity-icon{font:inherit;cursor:pointer}.task-top-actions{flex-shrink:0}.selected-context button{font-size:18px}.selected-context button:last-child{font-size:12px}.task-primary:active:not(:disabled),.scope-quick:active:not(:disabled){transform:translateY(1px)}
</style>

<style scoped>
.comparison-map-card{position:absolute;z-index:715;left:15px;top:78px;width:294px;max-width:calc(100% - 30px);padding:11px;border:1px solid var(--line);border-radius:17px;background:var(--paper);box-shadow:0 8px 28px #0003}.comparison-map-card nav{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:3px;border-radius:11px;background:var(--canvas)}.comparison-map-card nav button{padding:8px 5px;border:0;border-radius:8px;background:none;color:var(--muted);font-size:12px;cursor:pointer}.comparison-map-card nav button.active{background:var(--teal);color:var(--canvas);font-weight:600}.comparison-map-card>header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:12px 2px 9px}.comparison-map-card>header>span{font-size:11px;color:var(--muted)}.comparison-map-card>header>b{font-size:24px;letter-spacing:-.04em;font-weight:550;color:var(--teal)}.comparison-map-card>header small{font-size:10px;font-weight:400;letter-spacing:0;margin-left:4px;color:var(--gold)}.map-plan-values{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px;border-radius:11px;background:var(--canvas);font-size:10px;color:var(--muted)}.map-plan-values b{display:block;font-size:16px;font-weight:500;color:var(--ink);margin-top:5px}.map-plan-values small{font-size:10px;color:var(--muted)}.map-plan-values>.anticon{font-size:10px;color:var(--gold)}.comparison-map-card>p{margin:10px 2px;font-size:10px;color:var(--muted);line-height:1.7}.comparison-map-card>p>b{margin-left:8px;font-size:12px;color:var(--gold);font-weight:500}.gain-legend{display:grid;gap:6px;padding:9px 2px 1px;border-top:1px solid var(--line)}.gain-legend>div{display:flex;justify-content:space-between;gap:8px;font-size:10px;color:var(--muted)}.gain-legend>i{height:6px;border-radius:5px}.gain-legend>small{font-size:9px;color:var(--gold);line-height:1.7}.plan-overview{display:grid;grid-template-columns:1fr 1fr;gap:10px}.plan-overview>button{min-width:0;padding:14px;text-align:left;border:1px solid var(--line);border-radius:16px;background:var(--canvas);color:var(--ink);cursor:pointer}.plan-overview>button.active{border-color:var(--teal);background:var(--soft)}.plan-overview header{display:flex;align-items:center;justify-content:space-between;color:var(--gold);font-size:13px}.plan-overview strong{display:block;font-size:27px;letter-spacing:-.045em;font-weight:500;color:var(--teal);margin:14px 0 10px}.plan-overview strong>small{font-size:10px;letter-spacing:0;margin-left:4px;color:var(--muted)}.plan-overview i{display:block;height:6px;border-radius:6px;background:var(--soft);overflow:hidden;margin-bottom:12px}.plan-overview i>b{display:block;height:100%;border-radius:6px}.plan-overview button>div{display:flex;align-items:center;gap:7px;font-size:12px}.plan-overview p{font-size:11px;color:var(--muted);line-height:1.7;margin:9px 0 0}.plan-difference{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px;border:1px solid var(--line);border-radius:13px;font-size:12px;color:var(--muted)}.plan-difference b{font-size:17px;color:var(--gold);font-weight:500}.plan-difference small{font-size:11px}.plan-parameters{border-top:1px solid var(--line);padding-top:14px}.plan-parameters summary{display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--gold);font-size:13px}.plan-parameters>div{display:grid;gap:14px;padding-top:15px}
@media(max-width:767px){.comparison-map-card{left:10px;top:63px;width:257px;padding:10px}.comparison-map-card>header>b{font-size:22px}.comparison-map-card>header{margin-top:9px}.plan-overview strong{font-size:27px}.plan-overview button{padding:13px}.plan-difference{gap:9px}}
</style>

<style scoped>
/* Long unit names must shrink inside the panel instead of enlarging grid tracks. */
.diagnosis-workspace :deep(.workspace-panel-content){overflow-x:hidden;overflow-y:auto}
.diagnosis-panel{width:100%;min-width:0;max-width:100%;grid-template-columns:minmax(0,1fr)}
.result-header,.panel-section,.cross-findings{min-width:0;grid-template-columns:minmax(0,1fr)}
.result-header>*,.panel-section>*{min-width:0}
.run-summary>div{grid-template-columns:repeat(2,minmax(0,1fr))}
.run-summary article{min-width:0}
.run-summary>span{display:block;overflow-wrap:anywhere}
.diagnosis-tabs{min-width:0;grid-template-columns:repeat(4,minmax(0,1fr))}
.diagnosis-tabs button{min-width:0;gap:5px}
.diagnosis-tabs button>.anticon{flex:0 0 auto}
.selected-context{min-width:0}
.selected-context>.anticon{flex:0 0 16px;font-size:15px}
.selected-context>span:not(.anticon){flex:1 1 0;min-width:0}
.selected-context>button{flex:0 0 29px}
.ai-heading>span{flex:0 0 42px}
.ai-heading>div{min-width:0}
.ai-heading h3,.ai-heading p,.cross-findings b,.cross-findings p,.ai-answer p{overflow-wrap:anywhere}
.cross-findings article{min-width:0}
.cross-findings article>.anticon{flex:0 0 20px}
.cross-findings article>div{flex:1;min-width:0}
.next-actions button{min-width:0;white-space:normal}
.next-actions button>span:nth-child(2){min-width:0;overflow-wrap:anywhere}
.next-actions button>.anticon{flex:0 0 auto}
.dimension-pair,.background-grid,.plan-overview{grid-template-columns:repeat(2,minmax(0,1fr))}
.task-primary,.task-secondary{min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere}

@media(min-width:768px) and (max-width:1199px){
 .diagnosis-tabs button{font-size:12px;gap:4px;padding-inline:2px}
 .diagnosis-tabs button>.anticon{font-size:13px}
}

</style>
