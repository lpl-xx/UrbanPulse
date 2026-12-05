<script setup lang="ts">
import {tr as uiText} from "../i18n"

import { useRoute, useRouter } from 'vue-router'
import { saveCheckupContext } from '../services/checkupContext'
import {notify} from '../services/uiFeedback'
import {download} from '../services/checkupTasks'
import MapContextBar from '../components/map/MapContextBar.vue'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { DownOutlined, UpOutlined, AreaChartOutlined, TeamOutlined, BorderOutlined, CheckOutlined, DeleteOutlined, ArrowRightOutlined, DownloadOutlined, CopyOutlined } from '@ant-design/icons-vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import { useRectangleScope } from '../composables/useRectangleScope'
import { api } from '../services/api'
import { formatScore, METRIC_OPTIONS } from '../constants/metrics'

const route = useRoute(), router = useRouter()
type Point = { lon: number; lat: number }
const workspace = ref<InstanceType<typeof ResponsiveWorkspace>>()
const mapRef = ref<InstanceType<typeof HealthMap>>()
const boundaries = ref<any[]>([])
const district = ref('')
const box=useRectangleScope(()=>workspace.value?.openPanel())
const {drawing,geometry:rectangleGeometry}=box
const points=computed(()=>rectangleGeometry.value?.coordinates[0].slice(0,-1).map(c=>({lon:c[0],lat:c[1]}))||[])
const importedGeometry = ref<any>()
const geoJsonText = ref('')
const resultRef = ref<HTMLElement>()
const summary = ref<Record<string, any>>()
const analyzedGeometry = ref<any>()
const analyzedScope = ref('')
const mapSummaryExpanded = ref(true)
let analysisToken = 0
const loading = ref(false)
const error = ref('')
const selectedGeometry = computed(() => {
  if (importedGeometry.value) return importedGeometry.value
  if (rectangleGeometry.value) return rectangleGeometry.value
  return boundaries.value.find((item) => item.properties?.name === district.value)?.geometry
})
const draftPoints = computed(() => [])
const metricRows = computed(() => METRIC_OPTIONS
  .filter((item) => item.value !== 'overall_score')
  .map((item) => ({ ...item, score: Number(summary.value?.metric_averages?.[item.value]) }))
  .filter((item) => Number.isFinite(item.score)))
const scopeName = computed(() => district.value || (importedGeometry.value ? '导入 GeoJSON' : points.value.length >= 3 ? '自定义 ROI' : '当前地图范围'))
const completeness = computed(() => {
  if (summary.value?.avg_missing_ratio == null) return '—'
  const missing = Number(summary.value?.avg_missing_ratio)
  return Number.isFinite(missing) ? `${Math.round(Math.max(0, Math.min(1, 1 - missing)) * 100)}%` : '—'
})
const avgScoreText = computed(() => summary.value?.avg_score == null ? '—' : formatScore(summary.value.avg_score))
const middleScoreText = computed(() => summary.value?.p25_score == null || summary.value?.p75_score == null ? '—' : `${formatScore(summary.value.p25_score, 2)}–${formatScore(summary.value.p75_score, 2)}`)
const areaText = computed(() => {
  const value = summary.value?.worldpop_population?.status === 'ok' ? summary.value.worldpop_population.area_km2 : summary.value?.area_km2
  return value == null || !Number.isFinite(Number(value)) ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: 3 })
})

function invalidateAnalysis() {
  analysisToken += 1
  summary.value = undefined; analyzedGeometry.value = undefined; analyzedScope.value = ''
  loading.value = false; error.value = ''
}
watch(selectedGeometry, invalidateAnalysis, { deep: true, flush: 'sync' })
onBeforeUnmount(() => { analysisToken += 1 })

function addPoint(point:Point){box.pick(point)}
function finish(){if(drawing.value&&rectangleGeometry.value){drawing.value=false;workspace.value?.openPanel()}}
function startDraw(){invalidateAnalysis();district.value='';importedGeometry.value=undefined;box.begin();workspace.value?.closePanel()}
function clear(){invalidateAnalysis();district.value='';importedGeometry.value=undefined;geoJsonText.value='';box.clear()}
function selectDistrict(){invalidateAnalysis();importedGeometry.value=undefined;box.clear()}

function extractPolygon(payload:any):any {
  if (payload?.type === 'Polygon' || payload?.type === 'MultiPolygon') return payload
  if (payload?.type === 'Feature') return extractPolygon(payload.geometry)
  if (payload?.type === 'FeatureCollection') {
    const feature = payload.features?.find((item:any) => ['Polygon','MultiPolygon'].includes(item?.geometry?.type))
    return feature ? feature.geometry : undefined
  }
  return undefined
}

async function applyGeoJson() {
  error.value = ''
  try {
    const geometry = extractPolygon(JSON.parse(geoJsonText.value.trim()))
    if (!geometry) throw new Error('请输入 Polygon、MultiPolygon、Feature 或包含面要素的 FeatureCollection')
    invalidateAnalysis()
    box.clear(); importedGeometry.value = geometry; district.value = ''; summary.value = undefined
    await nextTick(); mapRef.value?.fitGeometry(geometry)
  } catch (reason:any) { error.value = reason.message || 'GeoJSON格式无效' }
}

async function analyze() {
  if(loading.value)return
  const token = ++analysisToken
  const name = scopeName.value
  summary.value = undefined; analyzedGeometry.value = undefined
  loading.value = true; error.value = ''
  try {
    let geometry = selectedGeometry.value
    if (!geometry) {
      const bbox = mapRef.value?.getBbox() as [number, number, number, number]
      if(!bbox)throw new Error('地图尚未就绪，请稍后重试')
      geometry = { type: 'Polygon', coordinates: [[[bbox[0],bbox[1]],[bbox[2],bbox[1]],[bbox[2],bbox[3]],[bbox[0],bbox[3]],[bbox[0],bbox[1]]]] }
    }
    if(!geometry)throw new Error('地图尚未就绪，请稍后选择分析范围')
    const result = await api.regionSummary(geometry)
    if (token !== analysisToken) return
    analyzedGeometry.value = geometry; analyzedScope.value = name
    summary.value = result; mapSummaryExpanded.value = true;notify(`已分析${analyzedScope.value}，匹配 ${Number(result.segment_count||0).toLocaleString()} 条街段`,'info')
    mapRef.value?.fitGeometry(geometry)
    await nextTick()
    resultRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  } catch (reason: any) {
    if (token === analysisToken) error.value = reason.message || '区域统计暂时不可用'
  } finally { if (token === analysisToken) loading.value = false }
}

async function copyGeoJson(){if(!selectedGeometry.value)return;try{await navigator.clipboard.writeText(JSON.stringify(selectedGeometry.value));notify('范围已复制，可粘贴到其他分析中')}catch{notify('复制未成功，请使用下载范围','warning')}}
function downloadGeoJson() {
  if (!selectedGeometry.value) return
  download('遥知脉象_ROI.geojson',JSON.stringify(selectedGeometry.value,null,2),'application/geo+json')
}

onMounted(async () => {
  try {
    boundaries.value = (await api.districtBoundaries()).features || []
    const requested = String(route.query.district || '')
    if (requested && boundaries.value.some(item=>item.properties?.name===requested)) {
      district.value=requested
      await nextTick(); if (selectedGeometry.value) mapRef.value?.fitGeometry(selectedGeometry.value)
    }
  } catch { error.value='行政区暂不可用，仍可绘制或导入范围开展诊断。' }
})
function continueAnalysis(page: 'assistant' | 'simulation' | 'checkup') {
  if (!summary.value || !analyzedGeometry.value) return
  const weak = [...metricRows.value].sort((a,b)=>a.score-b.score)[0]
  try {
    saveCheckupContext({name:analyzedScope.value,geometry:analyzedGeometry.value,metric:weak?.value,
      baseline:{average:summary.value.avg_score??null,segments:Number(summary.value.segment_count||0),weakMetrics:summary.value.weak_metrics||[]},createdAt:new Date().toISOString()})
    router.push({name:page,query:{context:'region',...(page==='checkup'&&['joint','space','environment','services'].includes(String(route.query.scene))?{scene:String(route.query.scene)}:{}),...(page==='assistant'?{question:'概括所选诊断范围的公共空间环境优势与短板，并说明数据限制'}:{metric:weak?.value})}})
  } catch { error.value='无法保留诊断范围，请缩小范围或检查浏览器存储权限。' }
}
function downloadReport() {
  if (!summary.value) return
  const report={project:'遥知脉象',scene:'公共空间品质与区域环境体检',scope:analyzedScope.value,createdAt:new Date().toISOString(),geometry:analyzedGeometry.value,
    statistics:summary.value,interpretation:'相对环境评价；原始成果与邻近估算共同参与统计，不是医学风险、建筑安全鉴定或工程改造成效预测。'}
  download('遥知脉象_区域体检报告.json',JSON.stringify(report,null,2),'application/json')
}

</script>

<template>
  <ResponsiveWorkspace ref="workspace" :title="uiText('区域筛选与分析')" style="--workspace-panel-width:390px">
    <div class="map-card"><HealthMap ref="mapRef" :selectable="drawing" :selection-mode="drawing ? 'box' : undefined" scope-style="volume" :polygon="selectedGeometry || analyzedGeometry" :summary-point="summary?.label_point" :draft-points="draftPoints" @click="addPoint" @move="box.move">
      <template #region-summary>
        <section v-if="summary" class="region-map-card" :class="{ 'is-collapsed': !mapSummaryExpanded }" :aria-label="uiText(`${analyzedScope}区域分析摘要`)" aria-live="polite">
          <header><div><span class="map-summary-kicker"><AreaChartOutlined />{{ uiText(" 区域体检摘要") }}</span><h3>{{ uiText(analyzedScope) }}</h3></div><span v-if="!mapSummaryExpanded" class="collapsed-score">{{ uiText(avgScoreText) }}</span><button type="button" :aria-label="uiText(mapSummaryExpanded ? '收起区域摘要' : '展开区域摘要')" :aria-expanded="mapSummaryExpanded" aria-controls="region-map-summary-body" @click="mapSummaryExpanded = !mapSummaryExpanded"><UpOutlined v-if="mapSummaryExpanded" /><DownOutlined v-else /></button></header>
          <div v-if="mapSummaryExpanded" id="region-map-summary-body" class="map-summary-body">
            <div class="map-summary-score"><div><small>{{ uiText("综合均值") }}</small><strong>{{ uiText(avgScoreText) }}<span>/ 5</span></strong></div><span class="map-score-caption">{{ uiText("相对环境评价") }}</span></div>
            <div class="map-summary-stats"><div><small>{{ uiText("评分街段") }}</small><b>{{ uiText(Number(summary.segment_count || 0).toLocaleString()) }}<span>{{ uiText(" 条") }}</span></b></div><div><small>{{ uiText("指标完整度") }}</small><b>{{ uiText(completeness) }}</b></div></div>
            <div class="map-summary-area"><span>{{ uiText("范围面积 ") }}<b>{{ uiText(areaText) }}</b> km²</span><span v-if="summary.worldpop_population?.status === 'ok'"><TeamOutlined />{{ uiText(" 估算人口 ") }}<b>{{ uiText(Number(summary.worldpop_population.population).toLocaleString()) }}</b>{{ uiText(" 人") }}</span></div>
            <div v-if="summary.strong_metrics?.length || summary.weak_metrics?.length" class="map-summary-insights"><span v-if="summary.strong_metrics?.length"><i>{{ uiText("相对优势") }}</i>{{ uiText(summary.strong_metrics[0].name) }}</span><span v-if="summary.weak_metrics?.length"><i>{{ uiText("需要关注") }}</i>{{ uiText(summary.weak_metrics[0].name) }}</span></div>
            <p v-if="!summary.segment_count" class="map-summary-empty">{{ uiText("所选范围未匹配评分街段") }}</p>
          </div>
        </section>
      </template>
    </HealthMap><MapContextBar :title="uiText(drawing ? '正在框选区域' : scopeName)" :detail="drawing ? '选择两个对角 · Esc取消 · 退格撤回起点' : '选择行政区或框选自定义范围'" ><button v-if="drawing" type="button" class="map-finish" @click="box.cancel()">{{ uiText("取消") }}</button><button v-if="drawing" type="button" class="map-finish" :disabled="points.length<3" @click="finish()">{{ uiText("完成") }}</button></MapContextBar></div>
    <template #panel>
    <a-card class="panel-card region-panel" :title="uiText('区域体检分析')">
      <div class="region-intro"><span><AreaChartOutlined/></span><div><h2>{{ uiText("诊断一片公共空间。") }}</h2><p>{{ uiText("圈选范围，识别空间品质与环境指标的相对薄弱项。") }}</p></div></div>
      <div class="region-control-title"><b>{{ uiText("研究范围") }}</b><small>{{ uiText(scopeName) }}</small></div>
      <a-select v-model:value="district" allow-clear :placeholder="uiText('选择行政区')" style="width:100%" :aria-label="uiText('选择分析行政区')" @change="selectDistrict">
        <a-select-option v-for="item in boundaries" :key="item.properties.name" :value="item.properties.name">{{ uiText(item.properties.name) }}</a-select-option>
      </a-select>
      <div class="region-draw-actions"><button type="button" :class="{active:drawing}" @click="startDraw"><BorderOutlined/>{{ uiText(" 矩形框选") }}</button><button type="button" :disabled="!drawing || points.length<3" @click="finish()"><CheckOutlined/>{{ uiText(" 完成") }}</button><button type="button" @click="clear"><DeleteOutlined/>{{ uiText(" 清除") }}</button></div>
      <details class="geometry-tools"><summary>{{ uiText("导入与导出范围 ") }}<span>GeoJSON</span></summary><div class="geojson-input"><a-textarea v-model:value="geoJsonText" :rows="3" :placeholder="uiText('粘贴 Polygon 或 MultiPolygon GeoJSON')" :aria-label="uiText('导入区域 GeoJSON')"/><a-button :disabled="!geoJsonText.trim()" @click="applyGeoJson">{{ uiText("应用到地图") }}</a-button></div><div class="geometry-export"><a-button :disabled="!selectedGeometry" @click="copyGeoJson"><CopyOutlined/>{{ uiText(" 复制范围") }}</a-button><a-button :disabled="!selectedGeometry" @click="downloadGeoJson"><DownloadOutlined/>{{ uiText(" 下载") }}</a-button></div></details>
      <button class="region-analyze" type="button" :disabled="drawing || loading" @click="analyze"><AreaChartOutlined/><span>{{ uiText(loading?'正在分析区域…':'分析所选范围') }}</span><ArrowRightOutlined/></button>
      <a-alert v-if="error" style="margin-top:12px" type="error" show-icon :message="uiText('分析未完成')" :description="uiText(error)" />
      <section v-if="summary" ref="resultRef" class="region-results">
        <div class="analysis-heading"><div><small>{{ uiText("分析范围") }}</small><b>{{ uiText(analyzedScope) }}</b></div><a-tag color="green">{{ uiText("0–5 分相对评价") }}</a-tag></div>
        <div class="region-stat-grid">
          <div class="region-stat"><small>{{ uiText("街段数量") }}</small><b>{{ uiText(Number(summary.segment_count || 0).toLocaleString()) }}</b></div>
          <div class="region-stat"><small>{{ uiText("综合均值") }}</small><b>{{ uiText(avgScoreText) }}</b></div>
          <div class="region-stat"><small>{{ uiText("中间 50% 区间") }}</small><b>{{ uiText(middleScoreText) }}</b></div>
          <div class="region-stat"><small>{{ uiText("平均指标完整度") }}</small><b>{{ uiText(completeness) }}</b></div>
        </div>
        <div v-if="summary.worldpop_population?.status === 'ok'" class="population-result"><small>{{ uiText("细尺度人口估计") }}</small><b>{{ uiText("约 ") }}{{ uiText(Number(summary.worldpop_population.population).toLocaleString()) }}{{ uiText(" 人") }}</b><span>{{ uiText("面积约 ") }}{{ uiText(summary.worldpop_population.area_km2) }}{{ uiText(" 平方千米 · 人口密度约 ") }}{{ uiText(Number(summary.worldpop_population.density_per_km2).toLocaleString()) }}{{ uiText(" 人/平方千米") }}</span></div>
        <p v-else class="analysis-note">{{ uiText("细尺度人口估计暂不可用；下方环境统计不受影响。") }}</p>
        <div class="metric-result-list">
          <div v-for="item in metricRows" :key="item.value" class="metric-result-row">
            <span>{{ uiText(item.label) }}</span><a-progress :percent="Math.max(0,Math.min(100,item.score*20))" :show-info="false" stroke-color="#CDB48C" trail-color="#3B3128" /><b>{{ uiText(formatScore(item.score)) }}</b>
          </div>
        </div>
        <div class="insight-grid">
          <div><small>{{ uiText("相对优势指标") }}</small><p>{{ uiText(summary.strong_metrics?.map((item:any) => `${item.name} ${formatScore(item.score, 2)}`).join('、') || '—') }}</p></div>
          <div><small>{{ uiText("需要关注指标") }}</small><p>{{ uiText(summary.weak_metrics?.map((item:any) => `${item.name} ${formatScore(item.score, 2)}`).join('、') || '—') }}</p></div>
        </div>
        <div class="diagnosis-next"><b>{{ uiText("延续本次诊断范围") }}</b><div><a-button type="primary" @click="continueAnalysis('checkup')">{{ uiText("建立诊断任务 ") }}<ArrowRightOutlined /></a-button><a-button @click="continueAnalysis('assistant')">{{ uiText("GeoAI 解读 ") }}<ArrowRightOutlined /></a-button><a-button @click="continueAnalysis('simulation')">{{ uiText("改善情景 ") }}<ArrowRightOutlined /></a-button></div><a-button block @click="downloadReport"><DownloadOutlined />{{ uiText(" 导出区域体检报告") }}</a-button></div>
      </section>
      <div v-else class="region-ready"><AreaChartOutlined/><b>{{ uiText("从一个区域开始体检") }}</b><p>{{ uiText("选择行政区、矩形框选，或直接分析当前地图。") }}</p></div>
    </a-card>
    </template>
  </ResponsiveWorkspace>
</template>

<style scoped>
.region-intro{display:flex;gap:12px;align-items:center;padding-bottom:17px;margin-bottom:17px;border-bottom:1px solid var(--line)}.region-intro>span{display:grid;place-items:center;flex-shrink:0;width:42px;height:42px;border-radius:14px;background:var(--accent-surface);color:#d8a890;font-size:24px}.region-intro h2{margin:0 0 5px;font-size:23px}.region-intro p{margin:0;color:var(--muted);font-size:14px}.region-control-title{display:flex;justify-content:space-between;gap:8px;margin-bottom:9px;font-size:15px}.region-control-title small{color:var(--muted);font-size:13px}.region-draw-actions{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:7px;margin:11px 0 15px}.region-draw-actions button{display:flex;align-items:center;justify-content:center;gap:5px;min-height:40px;padding:8px 5px;border:1px solid var(--line);border-radius:12px;background:#202a2b;color:var(--teal);font-size:14px;cursor:pointer}.region-draw-actions button.active{background:var(--accent-surface);color:white}.region-draw-actions button:disabled{opacity:.45;cursor:default}.geometry-tools{padding:11px 12px;margin-bottom:16px;border:1px solid var(--line);border-radius:14px;background:#202a2b}.geometry-tools summary{color:var(--muted);font-size:14px;cursor:pointer}.geometry-tools summary span{float:right;font-size:13px;color:var(--gold)}.geometry-export{display:flex;gap:8px}.region-analyze{display:flex;align-items:center;gap:10px;width:100%;min-height:46px;padding:12px 14px;border:1px solid var(--teal);border-radius:14px;background:var(--accent-surface);color:white;cursor:pointer}.region-analyze>span:not(.anticon){flex:1;text-align:left;font-size:15px;font-weight:600}.region-analyze>.anticon{color:#d8a890}.region-analyze:disabled{opacity:.6;cursor:default}.region-ready{display:grid;justify-items:center;gap:10px;margin-top:22px;padding:22px 12px;border:1px dashed #3a4c4d;border-radius:14px;color:var(--teal);text-align:center}.region-ready>.anticon{font-size:25px;color:#adc2be}.region-ready b{font-size:15px}.region-ready p{margin:0;color:var(--muted);font-size:14px;line-height:1.8}.map-finish{padding:6px 10px;border:1px solid var(--line);border-radius:999px;background:var(--accent-surface);color:white;font-size:14px;cursor:pointer}.map-finish:disabled{opacity:.5}.region-results{margin-top:24px;padding-top:18px;border-top:1px solid var(--line)}.region-stat{border-radius:14px}.insight-grid>div{border-radius:14px}.region-panel :deep(.ant-tag){font-size:13px;border-radius:8px}.region-panel :deep(.ant-alert){border-radius:14px}@media(max-width:767px){.region-draw-actions button{min-height:44px}.geometry-tools summary{padding:5px 0}}

.region-map-card{width:274px;max-width:100%;padding:15px;border:1px solid #3a4c4d;border-top:2px solid #334344;border-radius:var(--radius-md);background:#212b2cf5;box-shadow:0 8px 30px #28343526;backdrop-filter:blur(16px);color:var(--ink)}.region-map-card header{display:flex;align-items:center;gap:10px}.region-map-card header>div{flex:1;min-width:0}.map-summary-kicker{display:flex;align-items:center;gap:5px;color:var(--gold);font-size:12px}.region-map-card h3{margin:5px 0 0;font-size:16px;overflow-wrap:anywhere}.region-map-card header button{display:grid;place-items:center;flex:0 0 auto;width:32px;height:32px;border:0;border-radius:50%;color:var(--teal);background:var(--soft);cursor:pointer;font-size:14px}.map-summary-score{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 0 12px;margin-top:10px;border-top:1px solid var(--line)}.map-summary-score small{display:block;color:var(--muted);font-size:13px}.map-summary-score strong{display:block;margin-top:4px;color:var(--teal);font-size:31px;line-height:1.1;letter-spacing:-.05em;font-variant-numeric:tabular-nums}.map-summary-score strong span{margin-left:5px;color:var(--muted);font-size:13px;letter-spacing:0;font-weight:400}.map-score-caption{padding:5px 7px;border-radius:8px;color:var(--gold);background:#202a2a;font-size:12px;white-space:nowrap}.map-summary-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}.map-summary-stats>div{padding:9px 10px;border-radius:11px;background:#202a2a}.map-summary-stats small{display:block;color:var(--muted);font-size:12px}.map-summary-stats b{display:block;margin-top:4px;color:var(--teal);font-size:17px;font-variant-numeric:tabular-nums}.map-summary-stats b span{font-size:12px;font-weight:400}.map-summary-area{display:grid;gap:5px;margin-top:11px;color:var(--muted);font-size:13px}.map-summary-area b{color:var(--ink);font-weight:500}.map-summary-insights{display:grid;gap:6px;padding-top:10px;margin-top:11px;border-top:1px solid var(--line);font-size:13px;color:var(--teal)}.map-summary-insights span{display:flex;align-items:center;gap:8px}.map-summary-insights i{font-size:12px;color:var(--muted);font-style:normal}.map-summary-insights span:last-child i{color:var(--gold)}.collapsed-score{color:var(--teal);font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}.map-summary-empty{margin:10px 0 0;color:var(--muted);font-size:13px}.region-map-card.is-collapsed{width:250px;padding:12px}
@media(pointer:coarse){.region-map-card header button{width:40px;height:40px}}
.region-map-card{max-height:min(380px,calc(100dvh - 220px));overflow:auto;overscroll-behavior:contain}
.geojson-input{display:grid;gap:8px;margin:0 0 14px;padding:12px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:var(--paper)}.geojson-input>b{color:var(--teal);font-size:14px}.geojson-input :deep(.ant-btn){justify-self:end}.region-results{scroll-margin-top:18px}.population-result{display:grid;grid-template-columns:auto 1fr;align-items:end;gap:3px 12px;margin:12px 0;padding:13px 14px;border:1px solid var(--line);border-radius:var(--radius-sm);background:linear-gradient(135deg,var(--paper),var(--paper))}.population-result small{grid-column:1/-1;color:var(--muted);font-size:13px;letter-spacing:.06em}.population-result b{color:var(--teal);font-size:23px}.population-result span{padding-bottom:2px;color:var(--muted);font-size:13px;text-align:right}
.region-control-title{flex-wrap:wrap}.map-summary-stats b{font-size:22px}.map-summary-stats small{font-size:13px}.map-summary-insights span{flex-wrap:wrap}.region-map-card{width:292px}.region-draw-actions button{line-height:1.4}.map-summary-area{line-height:1.5}.population-result{grid-template-columns:1fr}.population-result span{text-align:left;line-height:1.5}
.diagnosis-next{display:grid;gap:10px;margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}.diagnosis-next>b{font-size:14px;color:var(--gold)}.diagnosis-next>div{display:grid;grid-template-columns:1fr 1fr;gap:8px}.diagnosis-next :deep(.ant-btn){min-height:42px;font-size:13px}
</style>
