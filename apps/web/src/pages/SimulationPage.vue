<script setup lang="ts">
import {tr as uiText} from "../i18n"

import RectangleInteraction from '../components/RectangleInteraction.vue'
import { ExperimentOutlined, ArrowRightOutlined, EnvironmentOutlined, ApiOutlined, EyeOutlined, CloudOutlined, ReloadOutlined, SaveOutlined, LoadingOutlined, CheckOutlined } from '@ant-design/icons-vue'
import { useRoute } from 'vue-router'
import { readCheckupContext } from '../services/checkupContext'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { computed, onMounted, ref } from 'vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import { useRectangleScope } from '../composables/useRectangleScope'
import { api } from '../services/api'
import { METRIC_OPTIONS, formatScore } from '../constants/metrics'

const route = useRoute()
const analysisContext = ref<ReturnType<typeof readCheckupContext>>()
const metrics = METRIC_OPTIONS.filter((item) => item.value !== 'overall_score')
const defaultWeights:Record<string,number> = { bul:12,sky:12,veg:12,vis:12,co:7,no2:7,o3:12,pm25:12,pm10:7,so2:7 }
const boundaries = ref<any[]>([])
const district = ref('')
const workspace=ref<InstanceType<typeof ResponsiveWorkspace>>()
const box=useRectangleScope(()=>workspace.value?.openPanel())
const {drawing:boxDrawing,geometry:boxGeometry}=box
function startBox(){district.value='';result.value=undefined;box.begin();workspace.value?.closePanel()}
function selectScope(){box.clear();run()}
const weights = ref<Record<string, number>>({ ...defaultWeights })
const improvements = ref<Record<string, number>>(Object.fromEntries(metrics.map((item) => [item.value, item.value === 'veg' ? .5 : 0])))
const result = ref<Record<string, any>>()
const loading = ref(false)
const error = ref('')
const savedScenarios = ref<any[]>([])
const geometry = computed(() => boxGeometry.value || (district.value==='__roi__'?analysisContext.value?.geometry:boundaries.value.find((item) => item.properties?.name === district.value)?.geometry))
const scenarioScopeLabel = computed(() => boxGeometry.value?'矩形诊断范围':district.value==='__roi__'?analysisContext.value?.name||'诊断范围':district.value)

const presetIcons:Record<string,any> = { '绿视提升':ApiOutlined, '视觉开放':EyeOutlined, '污染表现改善':CloudOutlined }
const weightTotal = computed(() => Object.values(weights.value).reduce((sum,value)=>sum+Number(value),0))
const presets:Record<string,Record<string,number>> = {
  '绿视提升': { veg:.5 },
  '视觉开放': { sky:.4,vis:.4 },
  '污染表现改善': { co:.3,no2:.3,o3:.3,pm25:.3,pm10:.3,so2:.3 },
}
function applyPreset(name:string){Object.keys(improvements.value).forEach((key)=>improvements.value[key]=0);Object.entries(presets[name] || {}).forEach(([key,value])=>improvements.value[key]=value);run()}
function resetScenario(){Object.keys(weights.value).forEach((key)=>weights.value[key]=defaultWeights[key] ?? 0);Object.keys(improvements.value).forEach((key)=>improvements.value[key]=0);run()}
function persistScenarios(){ localStorage.setItem('urbanpulse-scenarios',JSON.stringify(savedScenarios.value)) }
function saveScenario(){
  if(!result.value) return
  const changes=(result.value.changed_metrics || []).map((item:any)=>item.name).join('、') || '仅调整权重'
  savedScenarios.value.unshift({id:Date.now(),name:`${scenarioScopeLabel.value} · ${changes}`,district:district.value==='__roi__'?analysisContext.value?.name:district.value,avg_before:result.value.avg_before,avg_after:result.value.avg_after,score_delta:result.value.score_delta,improved_segment_count:result.value.improved_segment_count,low_score_after:result.value.low_score_after,weights:{...weights.value},improvements:{...improvements.value}})
  savedScenarios.value=savedScenarios.value.slice(0,6);persistScenarios()
}
function removeScenario(id:number){savedScenarios.value=savedScenarios.value.filter((item)=>item.id!==id);persistScenarios()}

function downloadScenario() {
  if(!result.value)return
  const report={project:'遥知脉象',scope:scenarioScopeLabel.value,createdAt:new Date().toISOString(),geometry:geometry.value,weights:weights.value,improvements:improvements.value,result:result.value,interpretation:'规则评分情景，用于决策比较，不是工程实际成效、医学风险或节能减排实测值。'}
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
  const link=document.createElement('a');link.href=url;link.download='遥知脉象_改善情景报告.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
async function run() {
  if (boxDrawing.value || !geometry.value) {error.value='请先选择行政区或完成矩形框选';return}
  loading.value = true; error.value = ''
  try { result.value = await api.scenario(geometry.value, weights.value, improvements.value) }
  catch (reason: any) { error.value = reason.message || '情景计算失败' }
  finally { loading.value = false }
}

onMounted(async () => {
  try { savedScenarios.value=JSON.parse(localStorage.getItem('urbanpulse-scenarios') || '[]') }
  catch { savedScenarios.value=[] }
  boundaries.value = (await api.districtBoundaries()).features || []
  if (route.query.context==='region') {
    analysisContext.value=readCheckupContext()
    if (!analysisContext.value) {error.value='诊断范围已过期，请从区域诊断重新进入。';return}
    district.value='__roi__'
    const metric=String(route.query.metric||analysisContext.value.metric||'veg')
    if(metrics.some(item=>item.value===metric)) improvements.value=Object.fromEntries(metrics.map(item=>[item.value,item.value===metric ? .5 : 0]))
  } else if(typeof route.query.district==='string'&&boundaries.value.some(item=>item.properties.name===route.query.district)) district.value=route.query.district
  if(geometry.value)await run()
})
</script>

<template>
  <ResponsiveWorkspace ref="workspace" :title="uiText('方案设置与分析')" class="decision-page" style="--workspace-panel-width:420px">
    <div class="map-card"><HealthMap :selectable="boxDrawing" :selection-mode="boxDrawing?'box':undefined" scope-style="volume" @click="box.pick" @move="box.move" :polygon="geometry" :highlight="result?.affected_features" highlight-style="simulation" /><RectangleInteraction v-if="boxDrawing" :has-start="box.corners.value.length>0" @undo="box.undo" @cancel="box.cancel();workspace?.openPanel()"/></div>
    <template #panel>
    <a-card class="panel-card decision-panel" :title="uiText('公共空间改善情景')">
      <a-alert v-if="analysisContext && district==='__roi__'" type="info" show-icon :message="uiText('沿用区域诊断范围')" :description="uiText(`${analysisContext.name} · 基线均值 ${analysisContext.baseline?.average ?? '—'}；本页比较规则评分响应。`)" style="margin-bottom:14px" />
      <div class="simulation-intro"><span class="intro-icon"><ExperimentOutlined/></span><div><h2>{{ uiText("从诊断，走向方案比较。") }}</h2><p>{{ uiText("在已诊断范围设定指标变化，比较评分响应与影响街段。") }}</p></div></div>
      <div class="scope-caption"><b><EnvironmentOutlined/>{{ uiText(" 模拟区域") }}</b><span>{{ uiText(district==='__roi__'?'来自区域诊断':'行政区范围') }}</span></div>
      <a-button block style="margin-bottom:12px" :type="boxDrawing?'primary':'default'" @click="startBox"><EnvironmentOutlined/> {{ uiText(boxDrawing?'请在地图拖出矩形':'在地图框选模拟区域') }}</a-button>
      <a-select v-model:value="district" :placeholder="uiText('或选择行政区')" class="district-select" :aria-label="uiText('模拟区域')" :disabled="loading" @change="selectScope">
        <a-select-option v-if="analysisContext" value="__roi__">{{ uiText("诊断范围 · ") }}{{ uiText(analysisContext.name) }}</a-select-option>
        <a-select-option v-for="item in boundaries" :key="item.properties.name" :value="item.properties.name">{{ uiText(item.properties.name) }}</a-select-option>
      </a-select>
      <div class="section-caption"><b>{{ uiText("快速设定") }}</b><span>{{ uiText("选择后自动计算") }}</span></div>
      <div class="preset-grid"><button v-for="(_,name) in presets" :key="name" type="button" :disabled="loading" @click="applyPreset(String(name))"><component :is="presetIcons[name]"/><b>{{ uiText(name) }}</b><small>{{ uiText(name==='绿视提升'?'绿视率 +0.5':name==='视觉开放'?'天空 / 可视 +0.4':'六项污染评分 +0.3') }}</small></button></div>
      <div class="section-caption"><b>{{ uiText("指标参数") }}</b><button type="button" :disabled="loading" @click="resetScenario"><ReloadOutlined/>{{ uiText(" 重置参数") }}</button></div>
      <div class="range-table">
        <div class="range-head"><span>{{ uiText("指标") }}</span><span>{{ uiText("权重比例") }}</span><span>{{ uiText("评分提升") }}</span></div>
        <div v-for="item in metrics" :key="item.value" class="range-row">
          <b>{{ uiText(item.label) }}</b>
          <label><input v-model.number="weights[item.value]" type="range" min="0" max="30" step="1" :disabled="loading" :aria-label="uiText(item.label+'权重')" :style="{'--fill':`${weights[item.value]/30*100}%`}"><small>{{ uiText(weights[item.value]) }}%</small></label>
          <label><input v-model.number="improvements[item.value]" type="range" min="0" max="2" step="0.1" :disabled="loading" :aria-label="uiText(item.label+'评分提升')" :style="{'--fill':`${improvements[item.value]/2*100}%`}"><small>+{{ uiText(improvements[item.value].toFixed(1)) }}</small></label>
        </div>
      </div>
      <p class="weight-note">{{ uiText("当前权重合计 ") }}<b>{{ uiText(weightTotal) }}%</b><span>{{ uiText("计算时按有效指标权重归一化") }}</span></p>
      <div class="scenario-actions"><button type="button" class="calculate-button" :disabled="loading" @click="run"><LoadingOutlined v-if="loading" spin/><ExperimentOutlined v-else/><span>{{ uiText(loading?'正在计算空间情景…':'运行空间情景计算') }}</span><ArrowRightOutlined v-if="!loading"/></button><button type="button" class="save-button" :disabled="!result || loading" @click="saveScenario"><SaveOutlined/>{{ uiText(" 保存方案") }}</button></div>
      <p class="simulation-note">{{ uiText("规则评分情景，用于观察指标与权重变化，不代表工程改造后的真实预测。") }}</p>
      <a-alert v-if="error" style="margin-top:12px" type="error" :message="uiText(error)" show-icon />
      <a-button v-if="result" block style="margin-top:12px" @click="downloadScenario">{{ uiText("导出改善情景报告 ") }}<ArrowRightOutlined /></a-button>
      <template v-if="result">
        <div class="section-caption result-caption"><b><CheckOutlined/>{{ uiText(" 情景计算结果") }}</b><span>{{ uiText("0–5 分") }}</span></div>
        <div class="decision-kpis">
          <div><small>{{ uiText("基线均值") }}</small><b>{{ uiText(formatScore(result.avg_before)) }}</b></div>
          <div><small>{{ uiText("情景均值") }}</small><b>{{ uiText(formatScore(result.avg_after)) }}</b></div>
          <div><small>{{ uiText("评分变化") }}</small><b :class="Number(result.score_delta) >= 0 ? 'positive' : 'negative'">{{ uiText(Number(result.score_delta) >= 0 ? '+' : '') }}{{ uiText(formatScore(result.score_delta)) }}</b></div>
          <div><small>{{ uiText("改善街段") }}</small><b>{{ uiText(Number(result.improved_segment_count).toLocaleString()) }}</b></div>
        </div>
        <div class="coordinate-box"><b>{{ uiText("低分街段变化（低于") }}{{ uiText(Number(result.low_score_threshold).toFixed(1)) }}{{ uiText("分）") }}</b>{{ uiText(Number(result.low_score_before).toLocaleString()) }} → {{ uiText(Number(result.low_score_after).toLocaleString()) }}</div>
        <div class="scenario-change-summary">{{ uiText("本次影响 ") }}{{ uiText(Number(result.changed_segment_count).toLocaleString()) }}{{ uiText(" 条街段，其中改善 ") }}{{ uiText(Number(result.improved_segment_count).toLocaleString()) }}{{ uiText(" 条、下降 ") }}{{ uiText(Number(result.declined_segment_count).toLocaleString()) }}{{ uiText(" 条。") }}</div>
        <div class="category-cloud" style="margin-top:10px"><span v-for="item in result.changed_metrics" :key="item.code">{{ uiText(item.name) }} <b>+{{ uiText(item.delta) }}</b></span></div>
        <a-alert style="margin-top:10px" type="success" show-icon :message="uiText('方案影响街段已高亮')" :description="uiText(result.affected_feature_limitation)" />
        <p class="analysis-note">{{ uiText(result.methodology) }}{{ uiText(" 缺失指标不参与该街段权重分母。") }}</p>
      </template>
      <div v-if="savedScenarios.length" class="section-caption result-caption"><b><SaveOutlined/>{{ uiText(" 已保存方案") }}</b><span>{{ uiText("最多 6 项") }}</span></div>
      <div v-if="savedScenarios.length" class="saved-scenarios">
        <div v-for="item in savedScenarios" :key="item.id" class="saved-scenario">
          <div><b>{{ uiText(item.name) }}</b><small>{{ uiText(item.district) }}{{ uiText(" · 改善街段 ") }}{{ uiText(Number(item.improved_segment_count).toLocaleString()) }}</small></div>
          <span>{{ uiText(formatScore(item.avg_before)) }} → <b>{{ uiText(formatScore(item.avg_after)) }}</b><small>+{{ uiText(formatScore(item.score_delta)) }}</small></span>
          <a-button type="text" danger size="small" @click="removeScenario(item.id)">{{ uiText("移除") }}</a-button>
        </div>
        <small class="muted">{{ uiText("方案仅保存在当前浏览器，用于横向比较，不修改正式评分成果。") }}</small>
      </div>
    </a-card>
    </template>
  </ResponsiveWorkspace>
</template>

<style scoped>
.simulation-intro{display:flex;gap:12px;align-items:center;padding-bottom:18px;margin-bottom:18px;border-bottom:1px solid var(--line)}.intro-icon{display:grid;place-items:center;width:42px;height:42px;flex-shrink:0;border-radius:14px;background:var(--accent-surface);color:#d8a890;font-size:26px}.simulation-intro h2{margin:0 0 5px;font-size:23px;color:var(--ink)}.simulation-intro p{margin:0;color:var(--muted);font-size:14px}.scope-caption,.section-caption{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--ink);font-size:15px}.scope-caption span,.section-caption>span{font-size:13px;color:var(--muted)}.district-select{width:100%;margin:9px 0 20px}.section-caption{margin:16px 0 10px}.section-caption button{border:0;background:transparent;color:var(--muted);font-size:13px;cursor:pointer}.preset-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.preset-grid button{display:grid;justify-items:start;gap:7px;padding:12px 9px;border:1px solid var(--line);border-radius:14px;background:#202a2b;color:var(--teal);cursor:pointer;text-align:left;transition:background .18s,border-color .18s}.preset-grid button:hover:not(:disabled){background:#1f292a;border-color:#364748}.preset-grid .anticon{font-size:20px;color:var(--gold)}.preset-grid b{font-size:14px}.preset-grid small{font-size:12px;color:var(--muted);line-height:1.5}.range-table{border-radius:14px;background:#202a2b;margin-bottom:0}.range-head,.range-row{grid-template-columns:78px minmax(0,1fr) minmax(0,1fr);gap:12px;padding:12px}.range-head{background:#202a2a;font-size:13px}.range-row{border-top:1px solid #3b4e4f}.range-row>b{font-size:14px;color:var(--ink);font-weight:500}.range-row label{display:flex;flex-direction:column;align-items:stretch;gap:7px;min-width:0}.range-row small{align-self:flex-end;min-width:37px;padding:2px 5px;border-radius:6px;background:#202a2a;color:var(--teal);font-size:13px;font-variant-numeric:tabular-nums}.range-row label:last-child small{background:#202a2a;color:#daac95}.range-row input{appearance:none;height:5px;margin:5px 0;border-radius:999px;background:linear-gradient(to right,var(--accent-surface) var(--fill),#1f2828 var(--fill));cursor:pointer}.range-row label:last-child input{background:linear-gradient(to right,var(--gold) var(--fill),#1f2828 var(--fill))}.range-row input::-webkit-slider-thumb{appearance:none;width:14px;height:14px;border:2px solid #3d5051;border-radius:50%;background:var(--accent-surface);box-shadow:0 1px 5px #37484a30}.range-row label:last-child input::-webkit-slider-thumb{background:var(--gold)}.range-row input::-moz-range-thumb{width:11px;height:11px;border:2px solid white;border-radius:50%;background:var(--accent-surface)}.range-row input:focus-visible{outline:2px solid var(--gold);outline-offset:5px}.weight-note{display:flex;flex-wrap:wrap;gap:5px;margin:9px 0 16px;font-size:13px;color:var(--muted)}.weight-note b{color:var(--teal)}.weight-note span{margin-left:auto}.scenario-actions{display:grid;grid-template-columns:1fr;gap:8px}.calculate-button,.save-button{display:flex;align-items:center;justify-content:center;gap:9px;min-height:46px;border:1px solid var(--teal);border-radius:14px;cursor:pointer;font-size:15px;font-weight:600}.calculate-button{padding:12px 14px;background:var(--accent-surface);color:white;box-shadow:0 4px 12px #37484a12}.calculate-button>span:not(.anticon){flex:1;text-align:left}.calculate-button>.anticon{color:#d8a890}.save-button{min-height:39px;border-color:var(--line);background:#202a2b;color:var(--teal);font-size:14px}.scenario-actions button:disabled,.preset-grid button:disabled{opacity:.6;cursor:default}.simulation-note,.analysis-note{font-size:13px;color:var(--muted);line-height:1.8}.simulation-note{margin:10px 0 0}.result-caption{padding-top:18px;margin-top:20px;border-top:1px solid var(--line);color:var(--teal)}.decision-kpis{margin-top:0;gap:8px}.decision-kpis>div{padding:13px;border-radius:14px;background:#202a2a}.decision-kpis small{font-size:13px}.decision-kpis b{font-size:26px;font-variant-numeric:tabular-nums}.coordinate-box{margin-top:12px;border-radius:14px;font-size:15px;color:var(--teal)}.coordinate-box>b{display:block;margin-bottom:8px;font-size:14px;color:var(--muted)}.scenario-change-summary{margin-top:12px;color:var(--muted);font-size:14px;line-height:1.8}.saved-scenarios{display:grid;gap:8px}.saved-scenario{display:grid;grid-template-columns:1fr auto;gap:9px;padding:12px;border:1px solid var(--line);border-radius:14px;background:#202a2b;font-size:14px}.saved-scenario>div{grid-column:1/-1}.saved-scenario small{display:block;margin-top:4px;color:var(--muted);font-size:13px}.saved-scenario>span{color:var(--muted);font-variant-numeric:tabular-nums}.saved-scenario>span b,.saved-scenario>span small{color:var(--teal)}.saved-scenario>.ant-btn{justify-self:end}.saved-scenarios>.muted{font-size:13px;line-height:1.8}.decision-panel :deep(.ant-alert){border-radius:14px;font-size:14px}.decision-panel :deep(.ant-alert-message){font-size:15px}.decision-panel :deep(.ant-alert-description){font-size:14px;line-height:1.7}@media(max-width:767px){.preset-grid button{min-height:92px}.section-caption button{min-height:36px}.range-row{padding-block:14px}.range-row input{height:6px}.range-row input::-webkit-slider-thumb{width:18px;height:18px}.save-button{min-height:44px}.simulation-intro h2{font-size:20px}}
.range-head,.range-row{grid-template-columns:84px minmax(0,1fr) minmax(0,1fr);gap:9px}.preset-grid button{padding:11px 8px}.preset-grid b{line-height:1.5}.preset-grid small{line-height:1.5}.range-row small{min-width:44px}.parameter-row{grid-template-columns:82px minmax(0,1fr)}
</style>
