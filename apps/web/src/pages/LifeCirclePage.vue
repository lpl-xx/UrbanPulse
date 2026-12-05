<script setup lang="ts">
import {tr as uiText} from "../i18n"

import MapContextBar from '../components/map/MapContextBar.vue'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { computed, onMounted, ref } from 'vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import {useRoute} from 'vue-router'
import { api } from '../services/api'
import { gcjToWgs, reverseAmap, searchAmap } from '../services/amap'

type CenterPoint = { lon: number; lat: number; address?: string; source?: '默认位置' | '地图选点' | '地点搜索' }

const center = ref<CenterPoint>({ lon: 113.264, lat: 23.129, address: '广州市中心示例点', source: '默认位置' })
const hasCenter=ref(false)
const minutes = ref(15)
const result = ref<Record<string, any>>()
const loading = ref(false)
const searching = ref(false)
const computeError = ref('')
const searchError = ref('')
const keyword = ref('')
const placeResults = ref<any[]>([])
const focus = ref<{ lon: number; lat: number; zoom: number }>()
const markers = computed(() => hasCenter.value?[{ ...center.value, label: center.value.address || '生活圈中心', color: '#B59B55' }]:[])
const visibleFacilityCoverage = computed(() => (result.value?.facility_coverage || []).filter((item: any) => item.code !== 'medical'))
const workflowStage = computed(() => loading.value ? 2 : result.value ? 3 : 1)

async function run() {
  if(!hasCenter.value){computeError.value='请先搜索或点击地图选择生活圈中心';return}
  loading.value = true; computeError.value = ''
  try { result.value = await api.lifeCircle(center.value.lon, center.value.lat, minutes.value) }
  catch (reason: any) { computeError.value = reason.message || '生活圈计算失败' }
  finally { loading.value = false }
}

async function searchPlace() {
  const value = keyword.value.trim()
  if (!value) { placeResults.value = []; searchError.value = '请输入要查找的地点或地址'; return }
  searching.value = true; searchError.value = ''
  try {
    placeResults.value = await searchAmap(value)
    if (!placeResults.value.length) searchError.value = '未在广州市范围内找到匹配地点'
  } catch (reason: any) { searchError.value = reason.message || '地点名称检索暂时不可用' }
  finally { searching.value = false }
}

async function choosePlace(place: any) {
  hasCenter.value=true
  const point = gcjToWgs(Number(place.location.lng), Number(place.location.lat))
  center.value = {
    lon: point.lng,
    lat: point.lat,
    address: [place.name, place.address || place.district].filter(Boolean).join(' · '),
    source: '地点搜索',
  }
  keyword.value = place.name
  searchError.value = ''
  placeResults.value = []
  focus.value = { lon: point.lng, lat: point.lat, zoom: 16 }
  await run()
}

async function select(point: { lon:number; lat:number }) {
  hasCenter.value=true
  center.value = { ...point, address: '正在解析位置…', source: '地图选点' }
  focus.value = undefined
  placeResults.value = []
  const selected = { ...point }
  void reverseAmap(point.lon, point.lat).then((address) => {
    if (center.value.lon === selected.lon && center.value.lat === selected.lat) center.value.address = address
  }).catch(() => {
    if (center.value.lon === selected.lon && center.value.lat === selected.lat) center.value.address = '位置名称暂不可用'
  })
  await run()
}

const sourceRoute=useRoute()
onMounted(()=>{const lon=Number(sourceRoute.query.lon),lat=Number(sourceRoute.query.lat);if(sourceRoute.query.context==='region'&&sourceRoute.query.lon&&sourceRoute.query.lat&&Number.isFinite(lon)&&Number.isFinite(lat)){hasCenter.value=true;center.value={lon,lat,address:'体检单元中心',source:'地图选点'};focus.value={lon,lat,zoom:16};void run()}})
</script>

<template>
  <ResponsiveWorkspace :title="uiText('生活圈设置与分析')" class="decision-page">
    <div class="map-card"><HealthMap selectable :polygon="result?.geometry" :markers="markers" :focus="focus" poi-style="arrow" :pois="result?.poi_features" @click="select" /><MapContextBar :title="uiText(hasCenter?(center.address || '生活圈中心'):'选择生活圈中心')" detail="搜索地址或单击地图更换中心" /></div>
    <template #panel>
    <a-card class="panel-card decision-panel" :title="uiText('步行生活圈与服务可达')">

      <div class="workflow-steps">
        <span :class="{ active: workflowStage === 1, done: workflowStage > 1 }"><i>1</i>{{ uiText("确定中心") }}</span>
        <span :class="{ active: workflowStage === 2, done: workflowStage > 2 }"><i>2</i>{{ uiText("计算路网") }}</span>
        <span :class="{ active: workflowStage === 3 }"><i>3</i>{{ uiText("查看覆盖") }}</span>
      </div>

      <a-input-search
        v-model:value="keyword"
        :placeholder="uiText('搜索地点或地址，如中山大学南校区')"
        :enter-button="uiText('搜索')"
        :loading="searching"
        @search="searchPlace"
      />
      <a-alert v-if="searchError" style="margin-top:8px" type="warning" :message="uiText('地点搜索未完成')" :description="uiText(searchError)" show-icon />
      <div v-if="placeResults.length" class="place-results">
        <button v-for="(item, index) in placeResults" :key="item.id || `${item.name}-${index}`" @click="choosePlace(item)">
          <b>{{ uiText(item.name) }}</b><small>{{ uiText(item.address || item.district || '广州市') }}</small>
        </button>
      </div>

      <a-radio-group v-model:value="minutes" button-style="solid" class="minute-options" style="margin-top:12px" @change="run">
        <a-radio-button :value="10">{{ uiText("10 分钟") }}</a-radio-button><a-radio-button :value="15">{{ uiText("15 分钟") }}</a-radio-button><a-radio-button :value="20">{{ uiText("20 分钟") }}</a-radio-button>
      </a-radio-group>
      <a-button type="primary" block :loading="loading" @click="run">{{ uiText("重新计算") }}</a-button>
      <a-alert v-if="computeError" style="margin-top:12px" type="error" :message="uiText('生活圈计算未完成')" :description="uiText(computeError)" show-icon />
      <template v-if="result">
        <div class="decision-kpis">
          <div><small>{{ uiText("可达道路") }}</small><b>{{ uiText(result.edge_count) }}</b></div><div><small>{{ uiText("道路总长") }}</small><b>{{ uiText(result.reachable_road_km) }} km</b></div>
          <div><small>{{ uiText("生活服务地点") }}</small><b>{{ uiText(result.poi_count) }}</b></div><div><small>{{ uiText("步行预算") }}</small><b>{{ uiText(result.distance_budget_m) }} m</b></div>
        </div>
        <div v-if="result.worldpop_population?.status === 'ok'" class="population-result"><small>{{ uiText("圈内服务人口") }}</small><b>{{ uiText("约 ") }}{{ uiText(Number(result.worldpop_population.population).toLocaleString()) }}{{ uiText(" 人") }}</b><span>{{ uiText("覆盖约 ") }}{{ uiText(result.worldpop_population.area_km2) }}{{ uiText(" 平方千米 · 每万人生活服务地点 ") }}{{ uiText(result.poi_per_10000_population) }}{{ uiText(" 处") }}</span></div>
        <p v-else class="analysis-note">{{ uiText("圈内人口估计暂不可用，不影响路网与地点覆盖计算。") }}</p>
        <h3 class="subheading">{{ uiText("地点构成") }}</h3>
        <div class="category-cloud"><span v-for="item in result.poi_categories?.slice(0,12)" :key="item.name">{{ uiText(item.name) }} <b>{{ uiText(item.count) }}</b></span></div>
        <h3 class="subheading">{{ uiText("基本设施覆盖") }}</h3>
        <div class="coverage-grid"><div v-for="item in visibleFacilityCoverage" :key="item.code"><span>{{ uiText(item.name) }}</span><b>{{ uiText(Number(item.count) ? `${item.count}处` : '未检出') }}</b></div></div>
      </template>
    </a-card>
    </template>
  </ResponsiveWorkspace>
</template>

<style scoped>
.workflow-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:0 0 12px}.workflow-steps span{display:flex;align-items:center;gap:5px;color:var(--muted);font-size:14px}.workflow-steps i{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;font-style:normal;background:var(--soft);color:var(--muted)}.workflow-steps .active{color:var(--teal);font-weight:650}.workflow-steps .active i{color:white;background:var(--accent-surface)}.workflow-steps .done{color:var(--muted)}.workflow-steps .done i{color:var(--teal);background:var(--soft)}.place-results{position:relative;z-index:500;max-height:210px;overflow:auto;margin-top:7px;padding:0 10px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:var(--paper);box-shadow:0 12px 30px rgba(28, 25, 22,.11)}.place-results button{display:block;width:100%;padding:10px 3px;border:0;border-bottom:1px solid var(--soft);background:transparent;text-align:left;cursor:pointer}.place-results button:last-child{border-bottom:0}.place-results button:hover{color:var(--teal)}.place-results b,.place-results small{display:block}.place-results small{margin-top:3px;color:var(--muted);font-size:14px}.selected-center{display:grid;gap:4px;margin:12px 0;padding:12px 14px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:linear-gradient(135deg,var(--paper),var(--soft))}.selected-center span{color:var(--muted);font-size:13px;letter-spacing:.08em}.selected-center b{color:var(--ink);font-size:15px}.selected-center small{color:var(--muted);font-size:13px}.minute-options{display:flex;margin:0 0 14px}.minute-options :deep(.ant-radio-button-wrapper){flex:1;text-align:center}
.coverage-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.coverage-grid div{padding:9px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:var(--paper)}.coverage-grid span,.coverage-grid b{display:block}.coverage-grid span{color:var(--muted);font-size:13px}.coverage-grid b{margin-top:3px;color:var(--teal)}.coverage-grid .missing{background:#202a2b;border-color:#3a4c4e}.coverage-grid .missing b{color:#daac95}
.population-result{display:grid;grid-template-columns:auto 1fr;align-items:end;gap:3px 12px;margin-top:12px;padding:13px 14px;border:1px solid var(--line);border-radius:var(--radius-sm);background:linear-gradient(135deg,var(--paper),var(--paper))}.population-result small{grid-column:1/-1;color:var(--muted);font-size:13px;letter-spacing:.06em}.population-result b{color:var(--teal);font-size:23px}.population-result span{padding-bottom:2px;color:var(--muted);font-size:13px;text-align:right}
.population-result{grid-template-columns:1fr}.population-result span{text-align:left;line-height:1.5}.coverage-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.workflow-steps span{flex-wrap:wrap;line-height:1.4}
</style>
