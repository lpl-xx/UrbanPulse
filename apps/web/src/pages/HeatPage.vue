<script setup lang="ts">
import {tr as uiText} from "../i18n"

import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { computed, onMounted, ref } from 'vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import { api } from '../services/api'
import { gcjToWgs, searchAmap } from '../services/amap'

const point = ref({ lon: 113.264, lat: 23.129 })
const hasPoint=ref(false)
const result = ref<Record<string, any>>()
const loading = ref(false)
const searching = ref(false)
const error = ref('')
const keyword = ref('')
const placeResults = ref<any[]>([])
const nearby = ref<any>({type:'FeatureCollection',features:[]})
const history = ref<any>({records:[]})
const focus = ref<{lon:number;lat:number;zoom:number}>()
const markers = computed(() => [
  ...(hasPoint.value?[{ ...point.value, label: '环境查询点', color: '#dc9270' }]:[]),
  ...(nearby.value.features || []).slice(0,8).map((feature:any) => ({ lon:feature.geometry.coordinates[0],lat:feature.geometry.coordinates[1],label:feature.properties.poi_name || '休憩地点候选',color:'#13a88b' })),
])
const trend = computed(() => {
  const rows=(history.value.records || []).slice(-36)
  const values=rows.map((row:any)=>Number(row.apparent_temperature_c)).filter(Number.isFinite)
  if(values.length<2)return ''
  const min=Math.min(...values),max=Math.max(...values),span=Math.max(max-min,1)
  return values.map((value:number,index:number)=>`${(index/(values.length-1)*100).toFixed(1)},${(38-(value-min)/span*32).toFixed(1)}`).join(' ')
})
async function load() { if(!hasPoint.value){error.value='请先搜索或点击地图选择查询位置';return} loading.value=true; error.value=''; try { const [environment,places]=await Promise.all([api.environmentCurrent(point.value.lon,point.value.lat),api.nearbyPois(point.value.lon,point.value.lat,1500)]);result.value=environment;nearby.value=places;history.value=await api.environmentHistory(point.value.lon,point.value.lat,72) } catch(reason:any){ error.value=reason.message||'区域模式数据暂不可用' } finally{ loading.value=false } }
function select(value:{lon:number;lat:number}){ hasPoint.value=true;point.value=value; load() }
async function searchPlace(){const value=keyword.value.trim();if(!value){error.value='请输入地点或地址';return}searching.value=true;error.value='';try{placeResults.value=await searchAmap(value)}catch(reason:any){error.value=reason.message||'地点搜索暂时不可用'}finally{searching.value=false}}
async function choosePlace(place:any){hasPoint.value=true;const converted=gcjToWgs(Number(place.location.lng),Number(place.location.lat));point.value={lon:converted.lng,lat:converted.lat};keyword.value=place.name;placeResults.value=[];focus.value={...point.value,zoom:16};await load()}

</script>

<template>
  <ResponsiveWorkspace :title="uiText('气象与热环境参考')" class="decision-page">
    <div class="map-card"><HealthMap selectable poi-style="arrow" :markers="markers" :focus="focus" @click="select" /></div>
    <template #panel>
    <a-card class="panel-card decision-panel" :title="uiText('气象与热环境参考')">
      <a-alert type="warning" show-icon :message="uiText('区域背景信息')" :description="uiText('查看区域天气、体感与空气质量模式背景，用于辅助环境解读，不等同遥感地表温度或街段热岛诊断。')" />
      <a-input-search v-model:value="keyword" size="large" :placeholder="uiText('搜索要查询的地点或地址')" :enter-button="uiText('定位')" :loading="searching" style="margin-top:14px" @search="searchPlace" />
      <div v-if="placeResults.length" class="heat-place-results"><button v-for="(item,index) in placeResults" :key="item.id || index" @click="choosePlace(item)"><b>{{ uiText(item.name) }}</b><small>{{ uiText(item.address || item.district) }}</small></button></div>
      <a-button style="margin:14px 0" type="primary" block :loading="loading" @click="load">{{ uiText("刷新当前点") }}</a-button>
      <a-alert v-if="error" type="error" :message="uiText(error)" show-icon />
      <template v-if="result">
        <div class="heat-banner" :class="result.heat_color"><small>{{ uiText("当前提示") }}</small><b>{{ uiText(result.heat_level) }}</b><span>{{ uiText(result.observed_at) }}</span></div>
        <div class="decision-kpis">
          <div><small>{{ uiText("温度") }}</small><b>{{ uiText(result.temperature_c) }}℃</b></div><div><small>{{ uiText("体感温度") }}</small><b>{{ uiText(result.apparent_temperature_c) }}℃</b></div>
          <div><small>{{ uiText("相对湿度") }}</small><b>{{ uiText(result.humidity_pct) }}%</b></div><div><small>{{ uiText("UV 日最高") }}</small><b>{{ uiText(result.uv_index_max ?? '—') }}</b></div>
        </div>
        <div class="air-grid"><span>{{ uiText("综合 AQI") }}<b>{{ uiText(result.air?.european_aqi ?? '—') }}</b></span><span>PM2.5<b>{{ uiText(result.air?.pm2_5 ?? '—') }}</b></span><span>PM10<b>{{ uiText(result.air?.pm10 ?? '—') }}</b></span><span>NO₂<b>{{ uiText(result.air?.nitrogen_dioxide ?? '—') }}</b></span><span>O₃<b>{{ uiText(result.air?.ozone ?? '—') }}</b></span><span>SO₂<b>{{ uiText(result.air?.sulphur_dioxide ?? '—') }}</b></span></div>
        <h3 class="subheading">{{ uiText("近72小时区域体感趋势") }}</h3>
        <div v-if="trend" class="trend-card">
          <svg viewBox="0 0 100 42" preserveAspectRatio="none" :aria-label="uiText('体感温度趋势')"><defs><linearGradient id="heatTrend" x1="0" x2="1"><stop stop-color="#12a58e"/><stop offset="1" stop-color="#ff7058"/></linearGradient></defs><polyline :points="trend" fill="none" stroke="url(#heatTrend)" stroke-width="2.4" vector-effect="non-scaling-stroke"/></svg>
          <div><span>{{ uiText("平均体感") }}<b>{{ uiText(history.summary?.mean_apparent_c) }}℃</b></span><span>{{ uiText("最高") }}<b>{{ uiText(history.summary?.max_apparent_c) }}℃</b></span><span>{{ uiText("最低") }}<b>{{ uiText(history.summary?.min_apparent_c) }}℃</b></span><span>{{ uiText("最新异常") }}<b>{{ uiText(history.summary?.latest_anomaly ? '需关注' : '未检出') }}</b></span></div>
        </div>
        <h3 class="subheading">{{ uiText("1.5公里内休憩地点候选") }}</h3>
        <div class="candidate-list"><p v-for="feature in nearby.features?.slice(0,6)" :key="feature.properties.poi_id"><b>{{ uiText(feature.properties.poi_name || '未命名地点') }}</b><span>{{ uiText(feature.properties.class3 || feature.properties.class2 || '休闲地点') }} · {{ uiText(feature.properties.distance_m) }}{{ uiText("米") }}</span></p></div>
        <a-empty v-if="!nearby.features?.length" :description="uiText('POI数据中未检出候选地点')" />
        <p class="analysis-note">{{ uiText("候选地点来自POI数据，仅供休憩探索，不表示官方避暑场所、开放状态或应急设施。") }}</p>
        <p class="analysis-note">{{ uiText("来源：") }}{{ uiText(result.source) }}。{{ uiText(result.limitation) }}</p>
      </template>
    </a-card>
    </template>
  </ResponsiveWorkspace>
</template>

<style scoped>
.heat-place-results{max-height:180px;overflow:auto;padding:0 10px;border:1px solid var(--soft);border-radius:var(--radius-sm)}.heat-place-results button{display:block;width:100%;padding:9px 2px;border:0;border-bottom:1px solid var(--soft);background:#202a2a;text-align:left;cursor:pointer}.heat-place-results b,.heat-place-results small{display:block}.heat-place-results small{color:var(--muted);font-size:13px}
.trend-card{padding:12px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:linear-gradient(145deg,var(--paper),#202a2b)}.trend-card svg{display:block;width:100%;height:90px}.trend-card>div{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.trend-card span{color:var(--muted);font-size:13px}.trend-card b{display:block;color:var(--ink);font-size:16px}@media(max-width:640px){.trend-card>div{grid-template-columns:repeat(2,1fr)}}
.trend-card>div{grid-template-columns:repeat(2,minmax(0,1fr))}
</style>
