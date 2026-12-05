<script setup lang="ts">
import {tr as uiText} from "../i18n"

import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../services/api'
import HealthMap from '../components/map/HealthMap.vue'
import { METRIC_OPTIONS } from '../constants/metrics'

const route = useRoute(), router=useRouter()
const selectedPoint=ref<{lon:number;lat:number}>()
const initialFocus=route.query.lon&&route.query.lat&&Number.isFinite(Number(route.query.lon))&&Number.isFinite(Number(route.query.lat))?{lon:Number(route.query.lon),lat:Number(route.query.lat),zoom:15}:undefined
function enterScene(){if(selectedPoint.value)router.push({name:'island3d',query:{lon:selectedPoint.value.lon.toFixed(6),lat:selectedPoint.value.lat.toFixed(6)}})}
const mapRef = ref<InstanceType<typeof HealthMap>>()
const initialMetric = String(route.query.metric || 'overall_score')
const metric = ref(METRIC_OPTIONS.some(item=>item.value===initialMetric)?initialMetric:'overall_score')
const showPois = ref(false)
const count = ref(0)
const stats = ref<{average:number|null;deviation:number|null;bins:Array<{label:string;range:string;count:number;percent:number}>}>({ average:null, deviation:null, bins:[] })
onMounted(async()=>{
  if(typeof route.query.district!=='string')return
  try{const boundaries=await api.districtBoundaries();const feature=boundaries.features?.find((item:any)=>item.properties?.name===route.query.district);await nextTick();if(feature)mapRef.value?.fitGeometry(feature.geometry)}catch{}
})
</script>

<template>
  <ResponsiveWorkspace :title="uiText('指标与图例')" variant="floating">
    <div class="map-card">
    <HealthMap ref="mapRef" selectable :focus="initialFocus" :markers="selectedPoint?[{...selectedPoint,label:'',color:'#cda36e'}]:[]" @click="selectedPoint=$event" :metric="metric" :show-pois="showPois" @loaded="count = $event" @stats="stats = $event" />
    <button class="scene-entry" :disabled="!selectedPoint" @click="enterScene"><span>3D</span>{{ uiText(selectedPoint?'进入此处建筑三维':'点选位置查看建筑三维') }}<b v-if="selectedPoint">↗</b></button>
    </div>
    <template #panel>
    <div class="map-floating">
      <span class="section-kicker">MAP EXPLORER</span>
      <h3 style="margin:6px 0 4px">{{ uiText("公共空间品质指标") }}</h3>
      <p class="muted" style="margin:0 0 14px">{{ uiText("切换指标查看街段差异，点击道路查看评分和数据完整度。") }}</p>
      <router-link class="map-discussions-link" :to="{ name: 'zhihu', query: { district: route.query.district } }">
        查看{{ typeof route.query.district === 'string' ? route.query.district : '广州' }}的知乎讨论 ↗
      </router-link>
      <a-select v-model:value="metric" style="width:100%" size="large">
        <a-select-option v-for="item in METRIC_OPTIONS" :key="item.value" :value="item.value">{{ uiText(item.label) }}</a-select-option>
      </a-select>
      <a-checkbox v-model:checked="showPois" style="margin-top:13px">{{ uiText("显示生活服务地点") }}</a-checkbox>
      <div class="metric-legend"><i v-for="n in 5" :key="n"></i></div>
      <div style="display:flex;justify-content:space-between;margin-top:6px;color:var(--muted);font-size:14px"><span>{{ uiText("相对低值") }}</span><span>{{ uiText("当前视图 ") }}{{ uiText(count) }}{{ uiText(" 条") }}</span><span>{{ uiText("相对高值") }}</span></div>
      <div class="map-chart">
        <div class="map-chart-title"><span>{{ uiText("当前视图评分分布") }}</span><b>{{ uiText("均值 ") }}{{ uiText(stats.average == null ? '—' : stats.average.toFixed(2)) }}</b></div>
        <div v-for="item in stats.bins" :key="item.label" class="map-chart-row" :title="uiText(`${item.range} · ${item.percent.toFixed(1)}%`)"><small>{{ uiText(item.label) }}</small><i><span :style="{ width:`${item.percent}%` }"></span></i><b>{{ uiText(item.count) }}</b></div>
        <small class="map-chart-method">{{ uiText("按当前视图均值与标准差分五档（μ ± 0.5σ、± 1.5σ），展示真实数量。") }}</small>
      </div>
    </div>
    </template>
  </ResponsiveWorkspace>
</template>

<style scoped>
.map-discussions-link { display: inline-block; margin-bottom: 13px; color: var(--teal); text-underline-offset: 3px; }
.map-chart{display:grid;gap:6px;margin-top:15px;padding-top:12px;border-top:1px solid var(--soft)}.map-chart-title{display:flex;justify-content:space-between;align-items:center;color:var(--muted);font-size:14px}.map-chart-title b{color:var(--teal)}.map-chart-row{display:grid;grid-template-columns:40px 1fr 42px;align-items:center;gap:7px}.map-chart-row small{color:var(--muted)}.map-chart-row>i{height:7px;overflow:hidden;border-radius:var(--radius-sm);background:var(--soft)}.map-chart-row>i span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--accent-surface),var(--accent-surface));box-shadow:0 0 8px rgba(19,159,137,.24)}.map-chart-row>b{text-align:right;color:var(--teal);font-size:13px}
.map-chart-method{font-size:12px;line-height:1.6;color:var(--muted);margin-top:4px}
</style>

<style scoped>
.scene-entry{position:absolute;right:16px;top:16px;z-index:710;display:flex;align-items:center;gap:10px;padding:12px 16px;border:1px solid var(--line);border-radius:16px;background:var(--paper);color:var(--ink);font:inherit;font-size:14px;box-shadow:0 8px 28px #0003;cursor:pointer}.scene-entry>span{padding:4px 7px;border-radius:8px;color:var(--canvas);background:var(--teal);font-size:12px;font-weight:700}.scene-entry:disabled{color:var(--muted);cursor:default}.scene-entry b{color:var(--teal)}
@media(max-width:767px){.scene-entry{top:10px;right:10px;padding:9px 11px;font-size:12px;gap:7px}}
</style>
