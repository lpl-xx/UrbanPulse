<script setup lang="ts">
import {tr as uiText} from "../i18n"

import RectangleInteraction from '../components/RectangleInteraction.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { readCheckupContext } from '../services/checkupContext'
import { useRoute } from 'vue-router'
import { ArrowRightOutlined, AreaChartOutlined, CheckOutlined, ClockCircleOutlined, EnvironmentOutlined, LoadingOutlined, RobotOutlined, SearchOutlined, SendOutlined, StopOutlined } from '@ant-design/icons-vue'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import { reverseAmap } from '../services/amap'
import { useRectangleScope } from '../composables/useRectangleScope'
import { api } from '../services/api'
type Point = { lon:number; lat:number; address?:string }
type Task = 'query'|'summary'|'life_circle'|'nearby_pois'
const route=useRoute()
const analysisContext=ref(route.query.context==='region'?readCheckupContext():undefined)
const workspace=ref<InstanceType<typeof ResponsiveWorkspace>>()
const mapRef=ref<InstanceType<typeof HealthMap>>()
const resultElement=ref<HTMLElement>()
const task=ref<Task>(route.query.context==='region'?'summary':'query')
const tasks=[{id:'query' as Task,label:'街道筛选',icon:SearchOutlined},{id:'summary' as Task,label:'区域诊断',icon:AreaChartOutlined},{id:'life_circle' as Task,label:'步行生活圈',icon:ClockCircleOutlined},{id:'nearby_pois' as Task,label:'附近地点',icon:EnvironmentOutlined}]
const question=ref(typeof route.query.question==='string'?route.query.question:'哪些街道绿视率最高？')
// Localize suggested copy while retaining the original query and user edits.
const questionDisplay=computed({get:()=>['哪些街道绿视率最高？','概括所选区域的环境优势与短板',...examples].includes(question.value)?uiText(question.value):question.value,set:(value:string)=>{question.value=value}})
const examples=['天河区天空最开阔的10条街道','当前范围围合度大于3的街段','广州市各行政区综合评分排名']
const scope=ref('auto'), boundaries=ref<any[]>([]), boundaryError=ref(false)
const center=ref<Point>()
const box=useRectangleScope(()=>{const b=boxGeometry.value?.coordinates[0];if(b){const p={lon:(b[0][0]+b[2][0])/2,lat:(b[0][1]+b[2][1])/2};center.value={...p,address:'所选区域中心'}}workspace.value?.openPanel()})
const {drawing:boxDrawing,geometry:boxGeometry}=box
function startBox(){resetResult();box.begin();picking.value=undefined;workspace.value?.closePanel()}
const picking=ref<'center'>()
const minutes=ref(15),radius=ref(1500)
const loading=ref(false),elapsed=ref(0),error=ref(''),submittedQuestion=ref(''),moduleLink=ref<{path:string;label:string}>()
const result=ref<Record<string,any>>(),selectedIndex=ref<number>(),showAll=ref(false),recent=ref<string[]>([])
let requestToken=0,controller:AbortController|undefined,timer:ReturnType<typeof setInterval>|undefined
const taskLabel=computed(()=>tasks.find(item=>item.id===task.value)?.label||'空间分析')
const namedDistrict=computed(()=>boundaries.value.find(item=>question.value.includes(item.properties.name)))
const scopePreview=computed(()=>boxGeometry.value?'矩形诊断范围':analysisContext.value&&!needsCenter.value?`${analysisContext.value.name} · 来自区域诊断`: ['query','summary'].includes(task.value)&&namedDistrict.value?`${namedDistrict.value.properties.name} · 问题指定`:['query','summary'].includes(task.value)&&/全市|广州市|全广州|广州全域|各行政区|各区/.test(question.value)?'广州全市 · 问题指定':scope.value==='auto'?'当前地图范围 · 提交时':scope.value==='city'?'广州市全域':scope.value)
const needsCenter=computed(()=>['life_circle','nearby_pois'].includes(task.value)||(task.value==='query'&&(/生活圈|可达圈/.test(question.value)||(/附近|周边/.test(question.value)&&/地点|设施|公园|医院|运动|poi/i.test(question.value)))))
const toolQuestion=computed(()=>task.value==='life_circle'?`计算所选中心的${minutes.value}分钟步行生活圈`:`查找所选中心周边${radius.value}米的生活服务地点候选`)
const features=computed<any[]>(()=>result.value?.map_features?.features||[])
const displayedFeatures=computed(()=>selectedIndex.value==null?features.value:features.value.filter((_,index)=>index===selectedIndex.value))
const highlight=computed(()=>({type:'FeatureCollection',features:displayedFeatures.value.filter(item=>item.geometry?.type!=='Point').map(item=>({...item,properties:{...item.properties,scene_label:selectedIndex.value!=null?(item.properties?.road_name||item.properties?.name):undefined}}))}))
const markers=computed(()=>[
 ...(center.value&&needsCenter.value?[{...center.value,label:center.value.address || '分析中心',color:'#B59B55'}]:[]),
 ...features.value.flatMap((item,index)=>item.geometry?.type==='Point'?[{lon:item.geometry.coordinates[0],lat:item.geometry.coordinates[1],label:item.properties?.poi_name||item.properties?.name||'候选地点',color:'#A66D69',permanent:index===selectedIndex.value}]:[]),
])
const scopeGeometry=computed(()=>boxGeometry.value||result.value?.query_scope?.geometry||analysisContext.value?.geometry)
const rows=computed(()=>{
 if(result.value?.tool_call?.name==='life_circle')return []
 return features.value.map((feature,index)=>{const p=feature.properties||{};return {index,name:p.road_name||p.poi_name||p.name||`空间结果 ${index+1}`,value:p.metric_value??p.avg_score??p.overall_score,distance:p.distance_m,category:p.class3||p.poi_class,segments:p.segment_count}})
})
const visibleRows=computed(()=>showAll.value?rows.value:rows.value.slice(0,8))
const engineLabel=computed(()=>result.value?.degraded?'统计摘要 · 模型暂不可用':String(result.value?.model||'').startsWith('controlled')?'空间事实分析':String(result.value?.model||'').startsWith('deepseek')?'DeepSeek AI 解释':'本地 AI 解释')
function num(value:unknown,digits=3){return value==null||!Number.isFinite(Number(value))?'—':Number(value).toFixed(digits)}
const stats=computed(()=>{
 const data=result.value?.facts||{},query=result.value?.spatial_query
 if(query)return [{label:'匹配数量',value:Number(query.matched_count||0).toLocaleString(),unit:query.result_unit==='district'?'区':query.result_unit==='road'?'条道路':'条街段'},{label:'地图展示',value:String(features.value.length),unit:'项结果'}]
 if(result.value?.tool_call?.name==='life_circle')return [{label:'步行时间',value:String(data.walk_minutes??'—'),unit:'分钟'},{label:'可达道路',value:num(data.reachable_road_km,2),unit:'km'},{label:'地点检出',value:String(data.poi_count??'—'),unit:'处'}]
 if(result.value?.tool_call?.name==='nearby_pois')return [{label:'搜索半径',value:String(data.radius_m??'—'),unit:'米'},{label:'候选地点',value:String(data.poi_count??'—'),unit:'处'}]
 return [{label:'统计街段',value:Number(data.segment_count||0).toLocaleString(),unit:'条'},{label:'综合均值',value:num(data.avg_score),unit:'分'},{label:'指标完整度',value:data.avg_missing_ratio==null?'—':String(Math.round((1-Number(data.avg_missing_ratio))*100)),unit:'%'}]
})
const executionSteps=computed(()=>{
 if(!result.value)return []
 const r=result.value
 return [
  {label:'确定分析范围', detail:r.query_scope?.name||'当前分析范围'},
  {label:'调用空间分析', detail:r.tool_call?.display_name||r.spatial_query?.metric_name||'区域统计'},
  {label:'组织结果', detail:r.degraded?'模型不可用，已返回统计摘要':String(r.model||'').startsWith('controlled')?'依据空间事实生成':'已返回分析结果'},
 ]
})
function followUp(value:string){
 const current=result.value?.query_scope?.name
 if(current && current!=='地图选点周边' && current!=='当前地图范围' && boundaries.value.some(item=>item.properties.name===current))scope.value=current
 task.value='query';question.value=value;resetResult();window.scrollTo({top:0,behavior:'smooth'})
}
const metricCaption=computed(()=>result.value?.spatial_query?`${result.value.spatial_query.metric_name}${result.value.spatial_query.metric_name==='生活服务地点数量'?'':' · 0–5 分'}`:result.value?.tool_call?.display_name||result.value?.query_scope?.name)
const shortAnswer=computed(()=>{const q=result.value?.spatial_query;return q?`${q.scope_name||result.value?.query_scope?.name} · ${q.metric_name}。匹配 ${q.matched_count??0} 项，地图展示 ${features.value.length} 项；点击清单可定位。`:result.value?.answer||''})
function coords(point?:Point){return point?`${point.lon.toFixed(5)}, ${point.lat.toFixed(5)}`:'尚未选取'}
function stopQuery(){requestToken++;controller?.abort();controller=undefined;if(timer)clearInterval(timer);timer=undefined;loading.value=false}
function resetResult(){stopQuery();result.value=undefined;selectedIndex.value=undefined;error.value='';moduleLink.value=undefined;showAll.value=false}
function chooseTask(value:Task){if(task.value===value)return;resetResult();picking.value=undefined;task.value=value;if(value==='summary')question.value='概括所选区域的环境优势与短板';else if(value==='query')question.value='哪些街道绿视率最高？'}
function startPicking(value:'center'){picking.value=value;workspace.value?.closePanel()}
function pick(point:Point){
 if(boxDrawing.value){box.pick(point);return}
 if(!picking.value)return
 resetResult();center.value={...point,address:'正在解析位置…'};picking.value=undefined;workspace.value?.openPanel()
 const selected=center.value
 void reverseAmap(point.lon,point.lat).then(name=>{if(center.value===selected)selected.address=name}).catch(()=>{if(center.value===selected)selected.address='地图选点 · 名称暂不可用'})
}
function selectRow(index:number){selectedIndex.value=index;const geometry=features.value[index]?.geometry;if(geometry)mapRef.value?.fitGeometry(geometry);workspace.value?.closePanel()}
function locateAll(){selectedIndex.value=undefined;if(features.value.length)mapRef.value?.fitGeometry({type:'FeatureCollection',features:features.value});else if(scopeGeometry.value)mapRef.value?.fitGeometry(scopeGeometry.value);workspace.value?.closePanel()}
async function ask(){
 if(loading.value)return
 error.value='';moduleLink.value=undefined
 const text=['query','summary'].includes(task.value)?question.value.trim():toolQuestion.value
 if(/路线|路径/.test(text)&&/比较|对比|计算|生成|哪条|规划/.test(text)){resetResult();error.value='路线规划与对比请在环境友好出行页面完成。';moduleLink.value={path:'/route',label:'前往环境出行'};return}
 if(/模拟|情景/.test(text)&&/提升|提高|改善|权重|方案/.test(text)){resetResult();error.value='方案评估请在改善情景与方案对比完成。';moduleLink.value={path:'/simulation',label:'前往方案模拟'};return}
 if(!text){error.value='请输入要分析的问题';return}
 if(needsCenter.value&&!center.value){error.value='这项分析需要中心点，请点击“在地图选中心”';return}
 if(boxDrawing.value){error.value='请先完成地图框选';return}
 const bbox=mapRef.value?.getBbox() as [number,number,number,number]
 if(!bbox){error.value='地图尚未就绪，请稍后重试';return}
 resetResult();const token=++requestToken,began=performance.now();loading.value=true;elapsed.value=0;submittedQuestion.value=text;controller=new AbortController()
 timer=setInterval(()=>{elapsed.value=Math.floor((performance.now()-began)/1000)},1000)
 const tool=['query','summary'].includes(task.value)?undefined:{name:task.value,parameters:{minutes:minutes.value,radius:radius.value}}
 try{
  const response=await api.ask(text,bbox,!needsCenter.value?(boxGeometry.value||analysisContext.value?.geometry):undefined,boxGeometry.value&&!needsCenter.value?'矩形诊断范围':analysisContext.value&&!needsCenter.value?analysisContext.value.name:needsCenter.value||scope.value==='auto'||scope.value==='city'?undefined:scope.value,center.value,undefined,{signal:controller.signal,scopeMode:boxGeometry.value&&!needsCenter.value?'map':analysisContext.value&&!needsCenter.value?'analysis':needsCenter.value?'map':scope.value==='auto'?'auto':scope.value==='city'?'city':'district',toolRequest:tool})
  if(token!==requestToken)return
  result.value=response;loading.value=false;recent.value=[text,...recent.value.filter(item=>item!==text)].slice(0,4)
  await nextTick();if(token!==requestToken)return;resultElement.value?.scrollIntoView({behavior:'smooth',block:'start'})
  if(features.value.length&&features.value.every(item=>item.geometry?.type==='Point'))mapRef.value?.fitGeometry({type:'FeatureCollection',features:features.value});else if(!features.value.length&&scopeGeometry.value)mapRef.value?.fitGeometry(scopeGeometry.value)
 }catch(reason:any){if(token===requestToken&&reason.name!=='AbortError')error.value=reason.message||'空间分析暂时不可用，请调整参数重试'}
 finally{if(token===requestToken){if(timer)clearInterval(timer);timer=undefined;loading.value=false;controller=undefined}}
}
watch(scope,()=>{analysisContext.value=undefined;resetResult()})
watch(()=>route.query.question,value=>{if(typeof value==='string'){resetResult();task.value=route.query.context==='region'?'summary':'query';question.value=value}})
onMounted(async()=>{try{boundaries.value=(await api.districtBoundaries()).features||[];await nextTick();if(analysisContext.value)mapRef.value?.fitGeometry(analysisContext.value.geometry)}catch{boundaryError.value=true}})
onBeforeUnmount(stopQuery)
</script>
<template>
 <ResponsiveWorkspace ref="workspace" :title="uiText('城市健康 Agent')" class="geoai-workspace" style="--workspace-panel-width:420px">
  <div class="map-card">
   <HealthMap ref="mapRef" :selectable="Boolean(picking)||boxDrawing" :selection-mode="boxDrawing?'box':picking" scope-style="volume" :metric="result?.spatial_query?.metric || 'overall_score'" :polygon="scopeGeometry" :highlight="highlight" highlight-style="query" dim-scores-when-highlighted :markers="markers" @click="pick" @move="box.move" />
   <RectangleInteraction v-if="boxDrawing" :has-start="box.corners.value.length>0" @undo="box.undo" @cancel="box.cancel();workspace?.openPanel()"/>
   <div v-if="picking || result" class="geoai-map-banner"><span class="banner-icon"><EnvironmentOutlined v-if="picking"/><CheckOutlined v-else/></span><div><b>{{ uiText(picking?'请点击地图选取分析中心':selectedIndex!=null?rows[selectedIndex]?.name||'已定位结果':`${result?.query_scope?.name||'查询结果'} · ${features.length?features.length+' 项空间结果':'区域统计'}`) }}</b><small>{{ uiText(picking?'地图仅在选点模式下接收参数':'当前显示本次分析结果，拖动地图不会清除回答') }}</small></div><button v-if="picking" type="button" @click="picking=undefined">{{ uiText("取消") }}</button><button v-else-if="selectedIndex!=null" type="button" @click="locateAll">{{ uiText("全部") }}</button></div>
  </div>
  <template #panel>
   <a-card class="panel-card geoai-panel" :title="uiText('UrbanPulse · 城市健康 Agent')">
    <div class="copilot-intro"><span class="copilot-icon"><RobotOutlined/></span><div><h2>{{ uiText("把城市问题，交给 Agent。") }}</h2><p>{{ uiText("提出问题，结合空间数据定位、分析并解释。") }}</p></div></div>
    <div class="agent-intro"><span>01 提出问题</span><span>02 空间分析</span><span>03 地图与依据</span></div><div class="task-grid" :aria-label="uiText('分析任务')"><button v-for="item in tasks" :key="item.id" type="button" :class="{active:task===item.id}" :aria-pressed="task===item.id" :disabled="loading" @click="chooseTask(item.id)"><component :is="item.icon"/><span>{{ uiText(item.label) }}</span></button></div>
    <a-button block style="margin-bottom:12px" :type="boxDrawing?'primary':'default'" @click="startBox"><AreaChartOutlined/> {{ uiText(boxDrawing?'请在地图拖出矩形':'在地图框选诊断范围') }}</a-button>
    <a-button v-if="boxGeometry" size="small" style="margin-bottom:10px" @click="box.clear();resetResult()">{{ uiText("清除矩形范围") }}</a-button>
    <div v-if="!needsCenter" class="scope-control"><div class="control-caption"><b>{{ uiText("研究范围") }}</b><span>{{ uiText(boxGeometry?'使用矩形诊断范围':analysisContext?'沿用已诊断范围':'问题中的区名优先') }}</span></div><a-select v-model:value="scope" :aria-label="uiText('选择研究范围')" :disabled="loading||Boolean(boxGeometry)" style="width:100%"><a-select-option value="auto">{{ uiText("跟随当前地图") }}</a-select-option><a-select-option value="city">{{ uiText("广州全市") }}</a-select-option><a-select-option v-for="item in boundaries" :key="item.properties.name" :value="item.properties.name">{{ uiText(item.properties.name) }}</a-select-option></a-select><small>{{ uiText(scopePreview) }}</small><small v-if="boundaryError">{{ uiText("区列表暂不可用，可在问题中直接写区名。") }}</small></div>
    <div v-if="task==='query' || task==='summary'" class="question-composer"><a-textarea v-model:value="questionDisplay" :rows="3" :maxlength="500" :disabled="loading" :aria-label="uiText('城市空间问题')" :placeholder="uiText('例如：天河区绿视率最高的10条街道')" @keydown.ctrl.enter.prevent="ask" @keydown.meta.enter.prevent="ask"/><div class="composer-foot"><span>{{ uiText("Ctrl / ⌘ + Enter 提交") }}</span><span>{{ uiText(question.length) }}/500</span></div></div>
    <div v-if="task==='query'" class="question-examples"><button v-for="item in examples" :key="item" type="button" :disabled="loading" @click="question=item">{{ uiText(item) }}<ArrowRightOutlined/></button></div>
    <div v-if="needsCenter" class="task-parameters"><div v-if="task==='life_circle'" class="parameter-row"><label>{{ uiText("步行时间") }}</label><a-select v-model:value="minutes" :aria-label="uiText('步行时间')" :disabled="loading"><a-select-option v-for="value in [5,10,15,20,30]" :key="value" :value="value">{{ uiText(value) }}{{ uiText(" 分钟") }}</a-select-option></a-select></div><div v-if="task==='nearby_pois'" class="parameter-row"><label>{{ uiText("搜索半径") }}</label><a-select v-model:value="radius" :aria-label="uiText('搜索半径')" :disabled="loading"><a-select-option v-for="value in [500,1500,3000,5000]" :key="value" :value="value">{{ uiText(value) }}{{ uiText(" 米") }}</a-select-option></a-select></div><button class="point-picker" type="button" :disabled="loading" @click="startPicking('center')"><EnvironmentOutlined/><span><b>{{ uiText(center?'重新选择中心':'在地图选中心') }}</b><small class="center-name" :title="uiText(center?.address)">{{ uiText(center?.address || '尚未选择中心') }}</small><small>{{ uiText(coords(center)) }}</small></span><ArrowRightOutlined/></button></div>
    <button class="ask-button" type="button" :disabled="loading" @click="ask"><LoadingOutlined v-if="loading" spin/><SendOutlined v-else/><span>{{ uiText(loading?'正在分析…':`开始${taskLabel}`) }}</span><ArrowRightOutlined v-if="!loading"/></button>
    <p v-if="error" class="query-error" role="alert">{{ uiText(error) }}<router-link v-if="moduleLink" :to="moduleLink.path" class="module-link">{{ uiText(moduleLink.label) }} →</router-link></p>
    <div v-if="loading" class="query-progress" role="status"><LoadingOutlined spin/><div><b>{{ uiText("正在查询空间事实并组织结果") }}</b><span>{{ uiText("已等待 ") }}{{ uiText(elapsed) }}{{ uiText(" 秒") }}</span></div><button type="button" @click="stopQuery"><StopOutlined/>{{ uiText(" 停止等待") }}</button></div>
    <section v-if="result" ref="resultElement" class="geoai-result" aria-live="polite"><header class="result-heading"><span class="result-label"><CheckOutlined/>{{ uiText(" 分析结果") }}</span><span class="engine-label">{{ uiText(engineLabel) }}</span></header><p class="submitted-question">{{ uiText(submittedQuestion) }}</p><div class="result-stats"><div v-for="item in stats" :key="item.label"><small>{{ uiText(item.label) }}</small><b>{{ uiText(item.value) }}<span>{{ uiText(item.unit) }}</span></b></div></div><p class="result-conclusion">{{ uiText(shortAnswer) }}</p><div class="result-map-action"><span>{{ uiText(metricCaption) }}</span><button type="button" @click="locateAll"><EnvironmentOutlined/>{{ uiText(" 查看地图") }}</button></div>
     <div class="agent-trace"><div class="trace-title">本次分析路径 <small>依据实际返回结果</small></div><div v-for="(step,index) in executionSteps" :key="step.label" class="trace-step"><span>{{ String(index+1).padStart(2,'0') }}</span><div><b>{{ step.label }}</b><small>{{ step.detail }}</small></div></div><p>想核对当地经验？<router-link :to="{ name: 'zhihu' }">查看知乎讨论 ↗</router-link></p></div>
     <div v-if="result.facts?.facility_coverage" class="facility-answer"><span v-for="item in result.facts.facility_coverage" :key="item.name">{{ uiText(item.name) }}<b>{{ uiText(item.count) }}</b></span></div>
     <div v-if="rows.length" class="spatial-result-list"><div class="list-caption"><b>{{ uiText(result.spatial_query?.result_unit==='district'?'行政区排名':result.tool_call?.name==='nearby_pois'?'候选地点清单':'空间结果清单') }}</b><span>{{ uiText("点击定位") }}</span></div><button v-for="(item,index) in visibleRows" :key="item.index" type="button" :class="{active:selectedIndex===item.index}" @click="selectRow(item.index)"><span class="row-rank">{{ uiText(String(index+1).padStart(2,'0')) }}</span><span class="row-copy"><b>{{ uiText(item.name) }}</b><small>{{ uiText(item.distance!=null?`${num(item.distance,0)} 米 · ${item.category||'候选地点'}`:item.segments?`${item.segments} 条街段参与统计`:result.spatial_query?.metric_name||'评分结果') }}</small></span><strong v-if="item.value!=null">{{ uiText(num(item.value,result.spatial_query?.metric_name==='生活服务地点数量'?0:3)) }}</strong><ArrowRightOutlined v-else/></button><button v-if="rows.length>8" type="button" class="show-more" @click="showAll=!showAll">{{ uiText(showAll?'收起清单':`展开全部 ${rows.length} 项`) }}</button></div>
     <p v-else-if="result.spatial_query && !features.length" class="empty-results">{{ uiText("该范围未匹配到符合条件的结果，可以调整指标、阈值或范围。") }}</p>
     <div class="follow-up"><b>继续探索</b><button type="button" @click="followUp('当前范围哪些街道绿视率最低？')">查看绿视率较低的街道 →</button><button type="button" @click="followUp('概括当前范围的环境优势与短板')">概括区域环境 →</button><small>沿用已选区域或框选；跟随地图时使用提交时的地图范围。</small></div><details class="answer-details"><summary>{{ uiText("完整回答与数据依据") }}</summary><p>{{ uiText(result.answer) }}</p><ol v-if="result.citations?.length"><li v-for="(item,index) in result.citations" :key="index">{{ uiText(item.title) }}<small v-if="item.heading"> · {{ uiText(item.heading) }}</small></li></ol><small v-if="!result.citations?.length">{{ uiText("本次依据为空间工具返回的计算事实。") }}</small></details>
    </section>
    <div v-else-if="!loading" class="geoai-ready"><span><RobotOutlined/></span><b>{{ uiText("选好任务，提出一个空间问题。") }}</b><p>{{ uiText("普通问图可直接提交；生活圈和地点检索需先在地图选择中心。") }}</p></div>
    <details v-if="recent.length" class="recent-questions"><summary>{{ uiText("最近提问") }}</summary><button v-for="item in recent" :key="item" type="button" :disabled="loading" @click="chooseTask('query');question=item">{{ uiText(item) }}</button></details>
   </a-card>
  </template>
 </ResponsiveWorkspace>
</template>

<style scoped>
.agent-intro{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 16px}.agent-intro span{padding:5px 8px;border:1px solid #425654;border-radius:6px;color:#b8cbc4;font-size:11px;letter-spacing:.02em}.agent-trace{margin:16px 0;padding:14px;border:1px solid #3c5551;border-radius:12px;background:#1b2928}.trace-title{display:flex;justify-content:space-between;color:#d8e8df;font-weight:600}.trace-title small{color:#9bacaa;font-size:11px;font-weight:400}.trace-step{display:flex;gap:10px;margin-top:12px}.trace-step>span{color:#d4ad82;font-size:11px}.trace-step b,.trace-step small{display:block}.trace-step b{font-size:13px;color:#d8e8df}.trace-step small,.agent-trace p,.follow-up small{color:#aebfba;font-size:12px;line-height:1.6}.agent-trace p{margin:12px 0 0}.follow-up{display:grid;gap:6px;margin-top:18px}.follow-up b{font-size:14px}.follow-up button{padding:9px;text-align:left;background:#202e2d;color:#d2e3db;border:1px solid #405450;border-radius:8px;cursor:pointer}.follow-up button:hover{border-color:#b59b72}

.copilot-intro{display:flex;align-items:center;gap:12px;padding-bottom:18px;margin-bottom:16px;border-bottom:1px solid var(--line)}.copilot-icon{display:grid;place-items:center;flex:0 0 auto;width:42px;height:42px;border-radius:14px;color:#daac95;background:var(--accent-surface);font-size:26px}.copilot-intro h2{margin:0 0 4px;font-size:24px}.copilot-intro p{margin:0;color:var(--muted);font-size:14px;line-height:1.6}
.task-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:20px}.task-grid button{display:flex;flex-direction:column;align-items:center;gap:7px;min-height:66px;padding:11px 3px;border:1px solid var(--line);border-radius:12px;color:var(--muted);background:#202a2b;cursor:pointer;font-size:14px;transition:background .18s,border-color .18s}.task-grid button>.anticon{font-size:20px}.task-grid button.active{border-color:var(--teal);color:#e5ebea;background:var(--accent-surface)}.task-grid button.active>.anticon{color:#daac95}.task-grid button:not(:disabled):not(.active):hover{border-color:#364748;background:var(--soft)}.task-grid button:disabled{cursor:wait}
.scope-control{margin-bottom:16px}.control-caption{display:flex;justify-content:space-between;gap:8px;margin-bottom:8px}.control-caption b{font-size:15px}.control-caption span{color:var(--muted);font-size:12px}.scope-control>small{display:block;margin-top:6px;color:var(--muted);font-size:13px}.question-composer{padding:12px;border:1px solid #3a4c4d;border-radius:var(--radius-md);background:#202a2b}.question-composer:focus-within{border-color:#344344;box-shadow:0 0 0 3px #e5eceb}.question-composer :deep(textarea){padding:0;border:0!important;box-shadow:none!important;background:transparent;font-size:15px;line-height:1.8;resize:none}.composer-foot{display:flex;justify-content:space-between;margin-top:8px;color:#adc2be;font-size:12px}.question-examples{display:grid;gap:5px;margin:10px 0 16px}.question-examples button{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border:0;border-radius:8px;background:#202a2a;color:#adc2be;font-size:13px;text-align:left;cursor:pointer}.question-examples button>.anticon{flex:0 0 auto;font-size:12px}
.task-parameters{display:grid;gap:10px;margin:12px 0 16px;padding:13px;border:1px solid var(--line);border-radius:var(--radius-md);background:#202a2b}.parameter-row{display:grid;grid-template-columns:72px minmax(0,1fr);gap:10px;align-items:center}.parameter-row label{color:var(--muted);font-size:14px}.parameter-note{font-size:13px;color:var(--muted)}.point-picker{display:flex;align-items:center;gap:10px;width:100%;min-height:62px;padding:10px;border:1px solid #3a4c4d;border-radius:12px;background:#212b2c;color:var(--teal);text-align:left;cursor:pointer}.point-picker>span:not(.anticon):not(.point-dot){flex:1;min-width:0}.center-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px}.point-picker b,.point-picker small{display:block}.point-picker b{font-size:15px}.point-picker small{margin-top:4px;color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums}.point-picker>.anticon:first-child{font-size:20px;color:var(--gold)}.point-picker>.anticon:last-child{font-size:13px}
.ask-button{display:flex;align-items:center;gap:10px;width:100%;min-height:46px;padding:12px 15px;margin:12px 0 0;border:1px solid var(--teal);border-radius:14px;color:#e5ebea;background:var(--accent-surface);cursor:pointer;box-shadow:0 4px 12px #37484a12}.ask-button>.anticon{color:#d8a890;font-size:17px}.ask-button>span:not(.anticon){flex:1;text-align:left;font-size:15px;font-weight:600}.ask-button>.anticon:last-child{font-size:15px}.ask-button:disabled{opacity:.75;cursor:wait}.query-error{margin:12px 0;padding:12px;border:1px solid #3a4c4d;border-radius:12px;color:#daac95;background:#202a2b;font-size:15px}.module-link{display:block;margin-top:8px;color:var(--teal);font-weight:600}.query-progress{display:flex;align-items:center;gap:10px;margin-top:16px;padding:13px;border-radius:12px;background:var(--soft);color:var(--teal)}.query-progress>div{flex:1}.query-progress b,.query-progress span{display:block;font-size:14px}.query-progress>div>span{margin-top:4px;color:var(--muted);font-size:13px}.query-progress button{display:flex;gap:5px;align-items:center;border:0;background:transparent;color:var(--muted);font-size:13px;cursor:pointer}
.geoai-result{margin-top:22px;padding-top:18px;border-top:1px solid var(--line);scroll-margin-top:12px}.result-heading{display:flex;justify-content:space-between;align-items:center;gap:8px}.result-label{display:flex;align-items:center;gap:6px;color:var(--teal);font-size:15px;font-weight:600}.engine-label{font-size:12px;color:var(--muted)}.submitted-question{margin:9px 0 14px;font-size:15px;color:var(--ink);line-height:1.7}.result-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(85px,1fr));gap:8px}.result-stats>div{padding:12px 10px;border:1px solid #3a4c4e;border-radius:12px;background:#202a2a;min-width:0}.result-stats small{display:block;color:var(--muted);font-size:12px}.result-stats b{display:block;margin-top:6px;color:var(--teal);font-size:23px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.result-stats b span{display:block;margin-top:3px;font-size:12px;color:var(--muted);font-weight:400}.result-conclusion{margin:14px 0;color:var(--ink);font-size:15px;line-height:1.85;white-space:pre-wrap}.result-map-action{display:flex;justify-content:space-between;align-items:center;gap:8px;padding-bottom:12px;border-bottom:1px solid var(--line);color:var(--gold);font-size:13px}.result-map-action button{display:flex;gap:5px;align-items:center;min-height:32px;padding:7px 10px;border:1px solid var(--line);border-radius:999px;background:#202a2a;color:var(--teal);font-size:13px;cursor:pointer}
.list-caption{display:flex;justify-content:space-between;margin:15px 0 5px;font-size:14px}.list-caption>span{color:var(--muted);font-size:12px}.spatial-result-list>button:not(.show-more){display:flex;align-items:center;gap:10px;width:100%;min-height:62px;padding:10px 6px;border:0;border-bottom:1px solid #3b4e4f;border-radius:8px;background:transparent;text-align:left;cursor:pointer;color:var(--ink)}.spatial-result-list>button:hover,.spatial-result-list>button.active{background:#1f292a}.row-rank{display:grid;place-items:center;flex:0 0 auto;width:25px;height:25px;border-radius:8px;color:var(--gold);background:#202a2a;font-size:13px;font-variant-numeric:tabular-nums}.row-copy{flex:1;min-width:0}.row-copy b{display:block;font-size:15px;overflow-wrap:anywhere}.row-copy small{display:block;margin-top:4px;color:var(--muted);font-size:12px}.spatial-result-list strong{font-size:15px;color:var(--teal);font-variant-numeric:tabular-nums}.show-more{display:block;width:100%;min-height:38px;margin-top:8px;border:1px solid var(--line);border-radius:12px;color:var(--teal);background:#202a2b;cursor:pointer;font-size:14px}.empty-results{color:var(--muted);font-size:15px}
.answer-details,.recent-questions{margin-top:16px;color:var(--muted);font-size:13px}.answer-details summary,.recent-questions summary{padding:10px 0;cursor:pointer;color:var(--muted);font-size:14px}.answer-details p{color:var(--muted);white-space:pre-wrap;line-height:1.9;overflow-wrap:anywhere;font-size:14px}.answer-details ol{padding-left:18px;line-height:1.8}.recent-questions button{display:block;width:100%;padding:9px 0;border:0;border-bottom:1px solid var(--line);background:transparent;text-align:left;color:var(--muted);font-size:13px;cursor:pointer}.geoai-ready{display:grid;justify-items:center;gap:9px;margin:22px 0 10px;padding:22px 14px;border:1px dashed #3a4c4d;border-radius:var(--radius-md);text-align:center}.geoai-ready>span{display:grid;place-items:center;width:36px;height:36px;border-radius:12px;background:var(--soft);color:#adc2be;font-size:24px}.geoai-ready b{font-size:15px;color:var(--teal)}.geoai-ready p{margin:0;font-size:14px;color:var(--muted);line-height:1.7}
.geoai-map-banner{position:absolute;z-index:710;left:14px;top:14px;display:flex;align-items:center;gap:10px;max-width:calc(100% - 28px);padding:11px 13px;border:1px solid #3a4c4d;border-radius:14px;background:#212b2cf2;box-shadow:var(--shadow);backdrop-filter:blur(16px)}.banner-icon{display:grid;place-items:center;flex:0 0 auto;width:28px;height:28px;border-radius:9px;background:var(--soft);color:var(--teal)}.geoai-map-banner>div{min-width:0}.geoai-map-banner b{display:block;font-size:15px;color:var(--teal);overflow-wrap:anywhere}.geoai-map-banner small{display:block;margin-top:3px;font-size:12px;color:var(--muted)}.geoai-map-banner button{flex:0 0 auto;min-height:32px;padding:7px 9px;border:1px solid var(--line);border-radius:999px;color:var(--teal);background:#202a2a;cursor:pointer;font-size:13px}
.facility-answer{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}.facility-answer span{display:flex;justify-content:space-between;padding:9px;border-radius:9px;background:var(--soft);font-size:14px;color:var(--muted)}.facility-answer b{color:var(--teal)}
@media(max-width:767px){.task-grid button{min-height:70px;font-size:15px}.question-examples button{min-height:42px;font-size:14px}.geoai-map-banner{left:10px;top:10px;max-width:calc(100% - 20px)}.result-map-action button{min-height:40px}.copilot-intro h2{font-size:24px}.task-grid{gap:8px}}
.result-stats{grid-template-columns:repeat(auto-fit,minmax(100px,1fr))}.question-examples button{line-height:1.5;min-height:38px}.control-caption{flex-wrap:wrap}.parameter-row{grid-template-columns:82px minmax(0,1fr)}.spatial-result-list>button:not(.show-more){min-height:72px}.row-copy small{line-height:1.5}.row-copy b{line-height:1.45}.query-progress{flex-wrap:wrap}.query-progress b,.query-progress span{line-height:1.5}.copilot-intro p{line-height:1.6}
</style>
