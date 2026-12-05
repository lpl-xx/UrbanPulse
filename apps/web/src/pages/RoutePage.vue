<script setup lang="ts">
import {tr as uiText} from "../i18n"

import MapContextBar from '../components/map/MapContextBar.vue'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { computed, reactive, ref, useId,watch,onMounted,onBeforeUnmount } from 'vue'
import { ArrowRightOutlined, EnvironmentOutlined, BorderOuterOutlined, BranchesOutlined, CheckOutlined, CloudOutlined, CompassOutlined, EyeOutlined, HeartOutlined, LoadingOutlined, RadarChartOutlined, SlidersOutlined, SwapOutlined, ThunderboltOutlined } from '@ant-design/icons-vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import {useRoute} from 'vue-router'
import { api } from '../services/api'
import {notify,readSession,writeSession} from '../services/uiFeedback'
import { gcjToWgs, reverseAmap, searchAmap } from '../services/amap'

type Point = { lon: number; lat: number; address?: string }
const routeWorkspace = ref<InstanceType<typeof ResponsiveWorkspace>>()
const savedChoices=readSession<any>('urbanpulse-route-choices',{})
const validPoint=(p:any):Point|undefined=>p&&Number.isFinite(p.lon)&&Number.isFinite(p.lat)&&Math.abs(p.lon)<=180&&Math.abs(p.lat)<=90?p:undefined
const start = ref<Point|undefined>(validPoint(savedChoices.start))
const end = ref<Point|undefined>(validPoint(savedChoices.end))
let calculationToken=0,searchToken=0,disposed=false
const picking = ref<'start' | 'end'>()
function selectEndpoint(value:'start'|'end'){picking.value=value;routeWorkspace.value?.closePanel()}
const loading = ref(false)
const searching = ref(false)
const error = ref('')
const results = ref<Record<string, any>[]>([])
const queries = reactive({ start: '', end: '' })
const searchTarget = ref<'start'|'end'>('start')
const placeResults = ref<any[]>([])
const applicationRoute=useRoute()
const focus = ref<{lon:number;lat:number;zoom:number}|undefined>(applicationRoute.query.lon&&applicationRoute.query.lat&&Number.isFinite(Number(applicationRoute.query.lon))&&Number.isFinite(Number(applicationRoute.query.lat))?{lon:Number(applicationRoute.query.lon),lat:Number(applicationRoute.query.lat),zoom:16}:start.value?{...start.value,zoom:15}:undefined)
const healthPreference = ref(Number.isFinite(savedChoices.preference)&&savedChoices.preference>=0&&savedChoices.preference<=100?savedChoices.preference:65)
const preferenceMetric = ref(['veg','sky','vis','bul','overall_score'].includes(savedChoices.metric)?savedChoices.metric:'veg')
const metricGroupId = useId()
const busyMode = ref('')
watch([start,end,healthPreference,preferenceMetric],()=>{calculationToken++;results.value=[];loading.value=false;busyMode.value='';writeSession('urbanpulse-route-choices',{start:start.value,end:end.value,preference:healthPreference.value,metric:preferenceMetric.value})},{flush:'sync'})
watch([()=>start.value?.address,()=>end.value?.address],()=>writeSession('urbanpulse-route-choices',{start:start.value,end:end.value,preference:healthPreference.value,metric:preferenceMetric.value}))
function cancelPick(){picking.value=undefined;routeWorkspace.value?.openPanel()}
function pickerKeydown(event:KeyboardEvent){if(picking.value&&event.key==='Escape'&&!(event.target as HTMLElement)?.closest('input,textarea')){event.preventDefault();cancelPick()}}
onMounted(()=>window.addEventListener('keydown',pickerKeydown))
onBeforeUnmount(()=>{disposed=true;calculationToken++;searchToken++;window.removeEventListener('keydown',pickerKeydown)})
const preferenceOptions = [
  { value:'veg', label:'绿视率', icon:BranchesOutlined }, { value:'sky', label:'天空开阔', icon:CloudOutlined },
  { value:'vis', label:'可视距离', icon:EyeOutlined }, { value:'bul', label:'街道围合度', icon:BorderOuterOutlined },
  { value:'overall_score', label:'综合环境', icon:RadarChartOutlined },
]
const routeOptions = [
  { mode:'distance', label:'最短路线', caption:'以出行距离为先', icon:ThunderboltOutlined },
  { mode:'health', label:'环境优先', caption:'侧重沿线环境评分', icon:HeartOutlined },
  { mode:'balanced', label:'均衡路线', caption:'兼顾距离与环境', icon:CompassOutlined },
  { mode:'personalized', label:'按偏好规划', caption:'使用所选指标与强度', icon:SlidersOutlined },
]
const preferenceName = computed(() => preferenceOptions.find((item) => item.value === preferenceMetric.value)?.label || '综合环境')
const colors: Record<string, string> = { distance: '#5C8197', health: '#245D46', balanced: '#83A96A', personalized: '#B59B55' }
const names: Record<string, string> = { distance: '最短路线', health: '环境优先', balanced: '均衡路线', personalized: '个性偏好路线' }
function scoreLabel(value:unknown){return value == null || !Number.isFinite(Number(value)) ? '—' : Number(value).toFixed(3)}
const shortest = computed(() => results.value.find((item) => item.mode === 'distance'))
const markers = computed(() => [
  ...(start.value ? [{ ...start.value, label: '起点', color: '#5C8197' }] : []),
  ...(end.value ? [{ ...end.value, label: '终点', color: '#A66D69' }] : []),
])
const routes = computed(() => results.value.filter((item) => item.geometry).map((item, index) => ({ geometry: item.geometry, color: colors[item.mode], dashed: index > 0 })))

async function pick(point: Point) {
  if(!picking.value)return
  error.value = ''
  const target = picking.value
  if (target === 'start') { start.value = { ...point, address: '正在解析位置…' }; picking.value = undefined }
  else { end.value = { ...point, address: '正在解析位置…' }; picking.value = undefined }
  results.value = [];routeWorkspace.value?.openPanel()
  try {
    const address = await reverseAmap(point.lon, point.lat)
    if (target === 'start' && start.value?.lon === point.lon && start.value?.lat === point.lat) start.value.address = address
    if (target === 'end' && end.value?.lon === point.lon && end.value?.lat === point.lat) end.value.address = address
  } catch {
    if (target === 'start' && start.value?.lon === point.lon && start.value?.lat === point.lat) start.value.address = '位置名称暂不可用'
    if (target === 'end' && end.value?.lon === point.lon && end.value?.lat === point.lat) end.value.address = '位置名称暂不可用'
  }
}

async function searchPlace(target:'start'|'end') {
  const keyword = queries[target].trim()
  if (!keyword) { error.value = `请输入${target === 'start' ? '起点' : '终点'}地点`; return }
  const token=++searchToken;searching.value = true; error.value = ''; searchTarget.value = target
  try { const data=await searchAmap(keyword);if(token===searchToken&&!disposed){placeResults.value=data;if(!data.length)notify('没有找到匹配地点，请换一个名称','info')} }
  catch (reason:any) { if(token===searchToken)error.value = reason.message || '地点搜索暂时不可用' }
  finally { if(token===searchToken)searching.value = false }
}

function choosePlace(place:any) {
  searchToken++;searching.value=false
  const converted = gcjToWgs(Number(place.location.lng), Number(place.location.lat))
  const point = { lon:converted.lng, lat:converted.lat, address:[place.name,place.address || place.district].filter(Boolean).join(' · ') }
  if (searchTarget.value === 'start') start.value = point
  else end.value = point
  queries[searchTarget.value] = place.name
  picking.value = undefined
  placeResults.value = []; results.value = []
  focus.value = { lon:point.lon,lat:point.lat,zoom:16 }
}

function endpointsReady(){
 if(!start.value||!end.value){notify('请先选择起点和终点','info');return false}
 if(start.value.lon===end.value.lon&&start.value.lat===end.value.lat){notify('起点与终点重合，请重新选择','warning');return false}
 return true
}
async function calculate(mode:string){
 if(loading.value||!endpointsReady())return
 const token=++calculationToken,a={...start.value!},b={...end.value!};loading.value=true;busyMode.value=mode;error.value=''
 try{const data=await api.route([a.lon,a.lat],[b.lon,b.lat],mode,healthPreference.value,preferenceMetric.value);if(token!==calculationToken||disposed)return;results.value=[data];routeWorkspace.value?.closePanel();notify('路线已更新，可切换二维与三维查看')}
 catch(reason:any){if(token===calculationToken){error.value=reason.message||'路线暂时不可用';notify('路线未能生成，请调整端点后重试','warning')}}
 finally{if(token===calculationToken){loading.value=false;busyMode.value=''}}
}
async function compare(){
 if(loading.value||!endpointsReady())return
 const token=++calculationToken,a={...start.value!},b={...end.value!};loading.value=true;busyMode.value='compare';error.value=''
 try{
  const settled=await Promise.allSettled(['distance','balanced','health','personalized'].map(mode=>api.route([a.lon,a.lat],[b.lon,b.lat],mode,healthPreference.value,preferenceMetric.value)))
  if(token!==calculationToken||disposed)return
  results.value=settled.flatMap(item=>item.status==='fulfilled'?[item.value]:[])
  if(!results.value.length)throw new Error('所选端点未能生成可用路线，请将端点移到相邻道路附近')
  routeWorkspace.value?.closePanel();notify(results.value.length===4?'四类路线已生成':`已保留 ${results.value.length} 类可用路线，其余可单独重试`,results.value.length===4?'success':'warning')
 }catch(reason:any){if(token===calculationToken)error.value=reason.message||'路线对比暂时不可用'}
 finally{if(token===calculationToken){loading.value=false;busyMode.value=''}}
}

function coordinate(point?: Point) { return point ? `经纬度 ${point.lon.toFixed(6)}, ${point.lat.toFixed(6)}` : '尚未选择' }
function detour(item:any) {
  const base = Number(shortest.value?.route_length_m || 0)
  return base ? ((Number(item.route_length_m) / base - 1) * 100).toFixed(1) : '—'
}
function healthGain(item:any) {
  const base = Number(shortest.value?.avg_health_score)
  const current = Number(item.avg_health_score)
  return Number.isFinite(base) && Number.isFinite(current) ? (current - base).toFixed(3) : '—'
}
function evidenceCoverage(item:any) { return `${Math.max(0, 100 - Number(item.avg_missing_ratio || 0) * 100).toFixed(1)}%` }
</script>

<template>
  <ResponsiveWorkspace ref="routeWorkspace" :title="uiText('路线规划与结果')">
    <div class="map-card"><HealthMap metric="overall_score" :selectable="Boolean(picking)" :selection-mode="picking" dim-scores-when-routed :markers="markers" :routes="routes" :focus="focus" @click="pick" /><MapContextBar v-if="picking" :title="uiText(`请在地图选择${picking === 'start' ? '起点' : '终点'}`)" detail="点击道路附近的位置 · Esc 取消"><button class="cancel-pick" type="button" @click="cancelPick">{{ uiText("取消选点") }}</button></MapContextBar>
    </div>
    <template #panel>
    <a-card class="panel-card" :title="uiText('环境友好出行参考')">
      <div class="route-search-grid">
        <a-input-search v-model:value="queries.start" :placeholder="uiText('搜索起点')" :enter-button="uiText('起点')" :loading="searching && searchTarget==='start'" @search="searchPlace('start')" />
        <a-input-search v-model:value="queries.end" :placeholder="uiText('搜索终点')" :enter-button="uiText('终点')" :loading="searching && searchTarget==='end'" @search="searchPlace('end')" />
      </div>
      <div v-if="placeResults.length" class="route-place-results">
        <button v-for="(item,index) in placeResults" :key="item.id || index" @click="choosePlace(item)"><b>{{ uiText(item.name) }}</b><small>{{ uiText(item.address || item.district) }}</small></button>
      </div>
      <div style="display:grid;gap:10px;margin:16px 0">
        <button class="coordinate-box endpoint-box" @click="selectEndpoint('start')"><b>{{ uiText("起点") }}</b><strong>{{ uiText(start?.address || '请选择起点') }}</strong><small>{{ uiText(coordinate(start)) }}</small></button>
        <button class="coordinate-box endpoint-box" @click="selectEndpoint('end')"><b>{{ uiText("终点") }}</b><strong>{{ uiText(end?.address || '请选择终点') }}</strong><small>{{ uiText(coordinate(end)) }}</small></button>
      </div>
      <section class="route-preferences" aria-labelledby="preference-heading">
        <header class="route-control-heading"><div><span class="control-step">01</span><h3 id="preference-heading">{{ uiText("环境偏好") }}</h3></div><span class="selection-caption">{{ uiText(preferenceName) }}</span></header>
        <div class="metric-options" role="radiogroup" :aria-label="uiText('选择偏好指标')">
          <label v-for="item in preferenceOptions" :key="item.value" class="metric-option" :class="{ 'is-selected': preferenceMetric === item.value }">
            <input v-model="preferenceMetric" type="radio" :name="uiText(metricGroupId)" :value="item.value" />
            <component :is="item.icon" class="metric-option-icon" /><span>{{ uiText(item.label) }}</span><CheckOutlined v-if="preferenceMetric === item.value" class="metric-option-check" />
          </label>
        </div>
        <div class="preference-strength" role="group" :aria-label="uiText(`${preferenceName}偏好强度`)">
          <div class="strength-heading"><label for="route-preference-strength">{{ uiText("偏好强度") }}</label><output>{{ uiText(healthPreference) }}<small>%</small></output></div>
          <a-slider id="route-preference-strength" v-model:value="healthPreference" class="preference-slider" :min="0" :max="100" :step="5" :aria-label="uiText(`${preferenceName}偏好强度`)" />
          <div class="strength-scale"><span>{{ uiText("距离更优先") }}</span><span>{{ uiText("所选指标更优先") }}</span></div>
        </div>
      </section>
      <section class="route-strategies" aria-labelledby="strategy-heading" :aria-busy="loading">
        <header class="route-control-heading"><div><span class="control-step">02</span><h3 id="strategy-heading">{{ uiText("路线策略") }}</h3></div><span class="strategy-count">{{ uiText("4 种方案") }}</span></header>
        <div class="route-strategy-grid">
          <button v-for="item in routeOptions" :key="item.mode" type="button" class="route-strategy" :style="{ '--route-accent': colors[item.mode] }" :class="{ 'is-selected': results.length === 1 && results[0]?.mode === item.mode, 'is-planning': busyMode === item.mode }" :disabled="!start || !end || loading" @click="calculate(item.mode)">
            <span class="strategy-icon"><LoadingOutlined v-if="busyMode === item.mode" spin /><component :is="item.icon" v-else /></span>
            <span class="strategy-copy"><b>{{ uiText(item.label) }}</b><small>{{ uiText(item.caption) }}</small></span>
            <CheckOutlined v-if="results.length === 1 && results[0]?.mode === item.mode" class="strategy-indicator" />
          </button>
        </div>
        <button class="compare-routes" type="button" :disabled="!start || !end || loading" @click="compare"><LoadingOutlined v-if="busyMode === 'compare'" spin /><SwapOutlined v-else /><span>{{ uiText(busyMode === 'compare' ? '正在比较路线…' : '比较四类路线') }}</span><ArrowRightOutlined class="compare-arrow" /></button>
        <p class="strategy-hint">{{ uiText(!start || !end ? '选好起点和终点，即可规划或比较路线' : '选择一种策略，或一次对比四类方案') }}</p>
      </section>
      <a-alert v-if="error" style="margin-top:12px" type="error" show-icon :message="uiText('路线计算未完成')" :description="uiText(error)" />
      <a-divider />
      <div v-if="results.length" class="result-list">
        <div v-for="item in results" :key="item.mode" class="route-result">
          <b><i class="route-swatch" :style="{background:colors[item.mode]}"></i>{{ uiText(names[item.mode]) }}</b>
          <div style="margin-top:7px">{{ uiText((Number(item.route_length_m) / 1000).toFixed(2)) }}{{ uiText(" km · 约 ") }}{{ uiText(item.estimated_walk_minutes) }}{{ uiText(" 分钟") }}</div>
          <small class="muted">{{ uiText("沿线环境评分 ") }}{{ uiText(item.avg_health_score ?? '—') }}{{ uiText(" · 低分路段 ") }}{{ uiText(item.low_score_length_pct ?? 0) }}%</small>
          <div v-if="shortest" class="route-difference">
            <span>{{ uiText("相对最短路绕行 ") }}<b>{{ uiText(detour(item)) }}%</b></span>
            <span>{{ uiText("环境评分变化 ") }}<b>{{ uiText(Number(healthGain(item)) > 0 ? '+' : '') }}{{ uiText(healthGain(item)) }}</b></span>
            <span>{{ uiText("有效指标覆盖 ") }}<b>{{ uiText(evidenceCoverage(item)) }}</b></span>
          </div>
          <small class="route-explanation">{{ uiText(item.route_explanation) }}</small>
          <small class="muted" style="display:block;margin-top:3px">{{ uiText("路网吸附偏移：起点 ") }}{{ uiText(item.start_snap_m ?? '—') }}{{ uiText(" 米，终点 ") }}{{ uiText(item.end_snap_m ?? '—') }}{{ uiText(" 米") }}</small>
          <small v-if="item.road_names?.length" class="muted" style="display:block;margin-top:3px">{{ uiText("主要途经：") }}{{ uiText(item.road_names.slice(0,6).join(' → ')) }}</small>
          <small v-if="item.low_scoring_roads?.length" class="route-warning">{{ uiText("沿线短板：") }}{{ uiText(item.low_scoring_roads.map((road:any) => `${road.name}（${road.avg_score}分）`).join('、')) }}</small>
        </div>
      </div>
      <a-empty v-else :description="uiText('选择起终点后计算路线')" />
    </a-card>
    </template>
  </ResponsiveWorkspace>
</template>

<style scoped>
.route-search-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0 8px}.route-place-results{max-height:190px;overflow:auto;padding:0 10px;border:1px solid var(--soft);border-radius:var(--radius-sm);box-shadow:0 10px 24px rgba(28, 25, 22,.1)}.route-place-results button{display:block;width:100%;padding:9px 2px;border:0;border-bottom:1px solid var(--soft);background:#202a2a;text-align:left;cursor:pointer}.route-place-results button:last-child{border-bottom:0}.route-place-results button:hover{color:var(--teal)}.route-place-results b,.route-place-results small{display:block}.route-place-results small{margin-top:2px;color:var(--muted);font-size:13px}.endpoint-box{display:grid;gap:3px;width:100%;text-align:left}.endpoint-box>b{color:var(--muted);font-size:13px}.endpoint-box>strong{color:var(--ink);font-size:15px;font-weight:650}.endpoint-box>small{color:var(--muted);font-size:13px}.route-difference{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:9px 0}.route-difference span{padding:7px;border-radius:var(--radius-sm);background:var(--soft);font-size:14px;color:var(--muted)}.route-difference b{display:block;margin-top:2px;color:var(--ink)}.route-explanation{display:block;margin:7px 0;color:var(--teal);line-height:1.5}.route-warning{display:block;margin-top:6px;padding:7px 9px;border-radius:var(--radius-sm);background:#202a2b;color:#daac95;line-height:1.5}@media(max-width:1000px){.route-search-grid{grid-template-columns:1fr}.route-difference{grid-template-columns:1fr}}

.route-preferences{padding:16px;margin:4px 0 22px;border:1px solid #3a4c4e;border-radius:var(--radius-md);background:#202a2b}
.route-search-grid :deep(.ant-input-search-button){min-width:64px;white-space:nowrap;padding-inline:14px}
.route-control-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:13px}.route-control-heading>div{display:flex;align-items:center;gap:8px}.route-control-heading h3{margin:0;font-size:16px;letter-spacing:0}.control-step{display:grid;place-items:center;width:23px;height:23px;border:1px solid #3a4c4d;border-radius:8px;color:var(--gold);background:#202a2a;font-size:13px;font-variant-numeric:tabular-nums}.selection-caption{padding:4px 8px;border-radius:999px;color:var(--teal);background:#1f292a;font-size:13px}.strategy-count{font-size:13px;color:var(--muted)}
.metric-options{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}.metric-option{position:relative;grid-column:span 2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:60px;padding:9px 5px;border:1px solid #3a4c4e;border-radius:12px;color:#adc2be;background:#212b2c;cursor:pointer;transition:background .18s,border-color .18s,box-shadow .18s}.metric-option:nth-last-child(-n+2){grid-column:span 3}.metric-option>input{position:absolute;opacity:0;width:1px;height:1px;margin:0}.metric-option>span:not(.anticon){font-size:14px;line-height:1.4;white-space:nowrap}.metric-option-icon{font-size:20px}.metric-option-check{position:absolute;right:6px;top:6px;font-size:12px;color:#d8a890}.metric-option:hover{border-color:#354647;background:#202a2a}.metric-option.is-selected{border-color:var(--teal);color:#e5ebea;background:var(--accent-surface);box-shadow:0 3px 10px #37484a20}.metric-option.is-selected>span:not(.anticon){font-weight:600}.metric-option:has(input:focus-visible){outline:3px solid #354546;outline-offset:3px}
.preference-strength{padding-top:15px;margin-top:14px;border-top:1px solid #3a4c4e}.strength-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.strength-heading label{color:var(--muted);font-size:14px}.strength-heading output{color:var(--teal);font-size:23px;line-height:1;letter-spacing:-.04em;font-variant-numeric:tabular-nums;font-weight:600}.strength-heading output small{padding-left:2px;color:var(--gold);font-size:13px;letter-spacing:0}.preference-slider{margin:13px 5px 10px}.preference-slider :deep(.ant-slider-rail){background:#1f2828}.preference-slider :deep(.ant-slider-track){background:var(--accent-surface)}.preference-slider :deep(.ant-slider-handle::after){box-shadow:0 0 0 2px var(--teal);background:#212b2c}.strength-scale{display:flex;justify-content:space-between;gap:8px;color:#adc2be;font-size:12px}
.route-strategies{margin-top:0}.route-strategy-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.route-strategy{position:relative;display:flex;align-items:flex-start;gap:9px;min-height:80px;padding:13px 10px;border:1px solid #3a4c4e;border-radius:var(--radius-md);background:#212b2c;color:var(--ink);text-align:left;cursor:pointer;transition:background .18s,border-color .18s,box-shadow .18s,transform .18s}.strategy-icon{display:grid;place-items:center;flex:0 0 auto;width:29px;height:29px;border:1px solid #3a4c4e;border-radius:10px;color:var(--route-accent,#daac95);background:#202a2a;font-size:16px}.strategy-copy{display:grid;gap:5px;min-width:0;padding-top:1px}.strategy-copy b{font-size:15px;font-weight:600;line-height:1.45}.strategy-copy small{color:var(--muted);font-size:12px;line-height:1.55}.strategy-indicator{position:absolute;top:7px;right:7px;font-size:12px;color:#d8a890}.route-strategy:not(:disabled):hover{border-color:#354647;background:#202a2b;box-shadow:0 4px 14px #37484a0a;transform:translateY(-1px)}.route-strategy.is-selected:not(:disabled):hover{background:#131919;border-color:#2c393a}.route-strategy.is-selected,.route-strategy.is-planning{border-color:var(--teal);color:#e5ebea;background:var(--accent-surface)}.route-strategy.is-selected .strategy-icon,.route-strategy.is-planning .strategy-icon{border-color:#3d505126;color:#e1bba8;background:#212b2c12}.route-strategy.is-selected small,.route-strategy.is-planning small{color:#d1dddb}.route-strategy:disabled{cursor:not-allowed}.route-strategy:disabled:not(.is-planning):not(.is-selected){opacity:.9;background:#202a2b}
.compare-routes{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;margin-top:12px;padding:12px 15px;border:1px solid var(--teal);border-radius:var(--radius-md);background:var(--accent-surface);color:#e5ebea;cursor:pointer;box-shadow:0 4px 12px #37484a12;transition:background .18s,box-shadow .18s}.compare-routes>.anticon:first-child{font-size:20px;color:#daac95}.compare-routes>span:not(.anticon){flex:1;text-align:left;font-size:15px;font-weight:600}.compare-arrow{font-size:15px;color:#daac95}.compare-routes:not(:disabled):hover{background:#131919;box-shadow:0 6px 16px #37484a20}.compare-routes:disabled{cursor:not-allowed;border-color:#3a4c4d;color:#adc2be;background:#1f292a;box-shadow:none}.compare-routes:disabled>.anticon{color:#daac95}.strategy-hint{margin:9px 0 0;text-align:center;color:var(--muted);font-size:13px;line-height:1.6}
@media(min-width:768px) and (max-width:1199px) and (orientation:landscape){.route-preferences{padding:12px}.route-strategy{padding:12px 8px;gap:7px}.strategy-icon{width:25px;height:25px;font-size:16px}.strategy-copy b{font-size:14px}}
@media(max-width:767px){.route-preferences{padding:16px}.metric-option{min-height:64px}.metric-option>span:not(.anticon){font-size:15px}.route-strategy{min-height:84px}.strategy-copy b{font-size:15px}.strategy-copy small{font-size:13px}.compare-routes>span:not(.anticon){font-size:15px}}

.metric-option>span:not(.anticon){white-space:normal;text-align:center;line-height:1.4}.metric-option{min-height:76px}.route-strategy{min-height:92px}.strategy-copy b{line-height:1.5}.strategy-copy small{line-height:1.55}.route-difference{grid-template-columns:1fr}.endpoint-box>strong{line-height:1.55;overflow-wrap:anywhere}
.route-search-grid{grid-template-columns:1fr}.route-search-grid :deep(.ant-input){font-size:15px}

</style>

<style scoped>.cancel-pick{border:1px solid var(--line);border-radius:9px;padding:7px 10px;background:var(--soft);color:var(--teal);font-size:12px;cursor:pointer}</style>
