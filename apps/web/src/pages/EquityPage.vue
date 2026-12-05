<script setup lang="ts">
import {tr as uiText,localizeOptions as uiOptions} from "../i18n"

import RectangleInteraction from '../components/RectangleInteraction.vue'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { computed, onMounted, ref, watch } from 'vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import { useRectangleScope } from '../composables/useRectangleScope'
import { api } from '../services/api'

type Bbox = [number, number, number, number]
const data = ref<Record<string, any>>({ districts: [], candidates: [] })
const loading = ref(false)
const rangeLoading = ref(false)
const gapLoading = ref(false)
const error = ref('')
const mode = ref<'district'|'range'|'gap'>('district')
const workspace=ref<InstanceType<typeof ResponsiveWorkspace>>()
const box=useRectangleScope(()=>workspace.value?.openPanel())
const {drawing:boxDrawing,geometry:boxGeometry}=box
function startBox(){rangeResult.value=undefined;analyzedGeometry.value=undefined;box.begin();workspace.value?.closePanel()}
const mapBbox = ref<Bbox>([112.9, 22.5, 114.1, 23.9])
const analyzedGeometry = ref<any>()
const rangeResult = ref<Record<string, any>>()
const gapData = ref<Record<string, any>>({ candidates: [] })
const siteData = ref<Record<string, any>>({ candidates: [] })
const pmedianData = ref<Record<string, any>>({ candidates: [] })
const markers = computed(() => {
  if (mode.value === 'district') return (data.value.candidates || []).map((item:any) => ({ lon:item.lon,lat:item.lat,label:`人口集中 · ${item.name}`,color:'#f45c7b',labelClass:'equity-marker-label' }))
  if (mode.value === 'gap') return [
    ...(gapData.value.candidates || []).slice(0,5).map((item:any) => ({ lon:item.lon,lat:item.lat,label:`缺口 · ${item.name}`,color:'#ff9f43',labelClass:'equity-marker-label' })),
    ...(siteData.value.candidates || []).map((item:any,index:number) => ({ lon:item.lon,lat:item.lat,label:`候选${index+1} · ${item.name}`,color:'#8c5cff',labelClass:'equity-marker-label' })),
    ...(pmedianData.value.candidates || []).map((item:any,index:number) => ({ lon:item.lon,lat:item.lat,label:`距离方案${index+1} · ${item.name}`,color:'#3887ff',labelClass:'equity-marker-label' })),
  ]
  return []
})
const gapHighlight = computed(() => mode.value === 'gap' ? gapData.value.feature_collection : undefined)
const tenThousands = (value:number) => (Number(value || 0) / 10000).toFixed(2)
const population = (item:any) => Number(item?.worldpop_population?.population || 0)

function bboxGeometry(bbox:Bbox) {
  const [minx,miny,maxx,maxy]=bbox
  return {type:'Polygon',coordinates:[[[minx,miny],[maxx,miny],[maxx,maxy],[minx,maxy],[minx,miny]]]}
}
async function load(){ loading.value=true; error.value=''; try{ data.value=await api.equity() }catch(reason:any){ error.value=reason.message||'人口空间分析失败' }finally{ loading.value=false } }
async function analyzeRange(){
  if(boxDrawing.value||!boxGeometry.value){error.value='请先完成矩形框选';return}
  rangeLoading.value=true; error.value=''; analyzedGeometry.value=boxGeometry.value
  try { rangeResult.value=await api.regionSummary(analyzedGeometry.value) }
  catch(reason:any){ error.value=reason.message||'当前范围人口分析失败' }
  finally{ rangeLoading.value=false }
}
async function loadGaps(){
  if ((gapData.value.candidates || []).length) return
  gapLoading.value=true; error.value=''
  try { [gapData.value,siteData.value,pmedianData.value]=await Promise.all([api.equityGaps(30),api.facilityCandidates(3,3000),api.facilityCandidates(3,3000,'p_median')]) }
  catch(reason:any){ error.value=reason.message||'服务缺口分析失败' }
  finally{ gapLoading.value=false }
}
watch(mode, (value) => { if (value === 'gap') loadGaps() })
onMounted(load)
</script>

<template>
  <ResponsiveWorkspace ref="workspace" :title="uiText('人口与服务供给诊断')" class="decision-page">
    <div class="map-card"><HealthMap :selectable="boxDrawing" :selection-mode="boxDrawing?'box':undefined" scope-style="volume" @click="box.pick" @move="box.move" :markers="markers" :polygon="boxGeometry||analyzedGeometry" :highlight="gapHighlight" @bounds="mapBbox=$event" /><RectangleInteraction v-if="boxDrawing" :has-start="box.corners.value.length>0" @undo="box.undo" @cancel="box.cancel();workspace?.openPanel()"/></div>
    <template #panel>
    <a-card class="panel-card decision-panel" :title="uiText('人口分布与生活服务供给')">
      <a-segmented v-model:value="mode" class="equity-mode" block :options="uiOptions([{label:'行政区比较',value:'district'},{label:'框选范围',value:'range'},{label:'服务缺口',value:'gap'}])" />
      <a-spin :spinning="loading || rangeLoading || gapLoading">
        <template v-if="mode==='district'">
          <div class="equity-facts" v-if="data.city_summary">
            <span>{{ uiText("全市人口") }}<b>{{ uiText(tenThousands(data.city_summary.worldpop_population)) }}{{ uiText(" 万") }}</b><small>{{ uiText("11个行政区汇总") }}</small></span>
            <span>{{ uiText("人口最多") }}<b>{{ uiText(data.city_summary.most_populous || '—') }}</b><small>{{ uiText("行政区比较") }}</small></span>
            <span>{{ uiText("人口最少") }}<b>{{ uiText(data.city_summary.least_populous || '—') }}</b><small>{{ uiText("行政区比较") }}</small></span>
          </div>
          <div class="district-score-list population-list">
            <div v-for="(item,index) in data.districts" :key="item.name">
              <i>{{ uiText(Number(index)+1) }}</i><span><b>{{ uiText(item.name) }}</b><small>{{ uiText("占全市人口 ") }}{{ uiText(item.population_share_pct) }}{{ uiText("% · 人口密度 ") }}{{ uiText(Number(item.worldpop_population?.density_per_km2 || 0).toLocaleString()) }}{{ uiText(" 人/平方千米") }}</small></span><strong>{{ uiText(tenThousands(population(item))) }}{{ uiText(" 万") }}</strong>
            </div>
          </div>
          <h3 class="subheading">{{ uiText("人口集中区域") }}</h3>
          <div class="candidate-list"><p v-for="item in data.candidates" :key="item.name"><b>{{ uiText(item.name) }}</b><span>{{ uiText(item.reason) }}</span></p></div>
        </template>
        <template v-else-if="mode==='range'">
          <a-button block style="margin-bottom:10px" @click="startBox">{{ uiText(boxDrawing?'请在地图拖出矩形':'框选人口分析范围') }}</a-button>
          <p class="range-help">{{ uiText("在地图拖出矩形，或依次点击两个对角，再分析所选范围。二维与三维使用同一份选区，移动地图不会改变它。") }}</p>
          <a-button type="primary" block :loading="rangeLoading" :disabled="boxDrawing||!boxGeometry" @click="analyzeRange">{{ uiText("分析框选范围") }}</a-button>
          <div v-if="rangeResult?.worldpop_population?.status==='ok'" class="range-population">
            <span>{{ uiText("范围人口") }}<b>{{ uiText(Number(rangeResult.worldpop_population.population).toLocaleString()) }}{{ uiText(" 人") }}</b></span>
            <span>{{ uiText("范围面积") }}<b>{{ uiText(rangeResult.worldpop_population.area_km2) }} km²</b></span>
            <span>{{ uiText("人口密度") }}<b>{{ uiText(Number(rangeResult.worldpop_population.density_per_km2).toLocaleString()) }}{{ uiText(" 人/km²") }}</b></span>
          </div>
          <a-empty v-else :description="uiText('完成框选后开始分析')" />
        </template>
        <template v-else>
          <p class="range-help">{{ uiText("按人口规模与健康地点供给识别优先核查片区。地图展示服务压力较高的观察单元，结果用于候选区域筛查。") }}</p>
          <div class="candidate-list gap-list">
            <p v-for="(item,index) in gapData.candidates" :key="item.unit_id"><b>{{ uiText(Number(index)+1) }}. {{ uiText(item.name) }}{{ uiText("周边") }}</b><small>{{ uiText(item.district) }}</small><span>{{ uiText(item.reason) }}</span></p>
          </div>
          <h3 class="subheading">{{ uiText("最大覆盖候选中心") }}</h3>
          <div class="candidate-list gap-list site-list">
            <p v-for="(item,index) in siteData.candidates" :key="item.unit_id"><b>{{ uiText("候选 ") }}{{ uiText(Number(index)+1) }} · {{ uiText(item.name) }}{{ uiText("周边") }}</b><small>{{ uiText(item.district) }}</small><span>{{ uiText(item.reason) }}</span></p>
          </div>
          <h3 class="subheading">{{ uiText("人口加权距离候选中心") }}</h3>
          <div class="candidate-list gap-list site-list">
            <p v-for="(item,index) in pmedianData.candidates" :key="item.unit_id"><b>{{ uiText("距离方案 ") }}{{ uiText(Number(index)+1) }} · {{ uiText(item.name) }}{{ uiText("周边") }}</b><small>{{ uiText(item.district) }}</small><span>{{ uiText(item.reason) }}</span></p>
          </div>
          <div class="coordinate-box"><b>{{ uiText("总体人口加权平均距离") }}</b>{{ uiText(Number(pmedianData.weighted_mean_distance_m || 0).toLocaleString()) }}{{ uiText(" 米") }}</div>
        </template>
      </a-spin>
      <a-alert v-if="error" type="error" :message="uiText(error)" show-icon />
    </a-card>
    </template>
  </ResponsiveWorkspace>
</template>

<style scoped>
.equity-mode :deep(.ant-segmented-item-label){padding-inline:6px;font-size:14px}

.equity-mode{margin:14px 0}.equity-facts{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 12px}.equity-facts span{min-width:0;padding:11px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:linear-gradient(145deg,var(--paper),var(--soft));color:var(--muted);font-size:14px}.equity-facts b{display:block;margin-top:4px;color:var(--ink);font-size:20px;line-height:1.25;font-family:var(--font-display)}.equity-facts small{display:block;margin-top:2px;color:var(--muted)}.population-list strong{min-width:64px;text-align:right}.range-help{margin:4px 0 14px;color:var(--muted);font-size:15px;line-height:1.7}.range-population{display:grid;gap:8px;margin-top:14px}.range-population span{padding:13px;border:1px solid var(--soft);border-radius:var(--radius-sm);color:var(--muted);background:var(--paper)}.range-population b{display:block;margin-top:4px;color:var(--teal);font-size:23px}.gap-list{max-height:420px;overflow:auto}.gap-list p{display:grid;grid-template-columns:1fr auto;gap:2px 8px}.gap-list p span{grid-column:1/-1}.gap-list small{color:var(--muted)}@media(max-width:640px){.equity-facts{grid-template-columns:1fr}}
.population-result span{line-height:1.5}.candidate-list span{line-height:1.6}
</style>
