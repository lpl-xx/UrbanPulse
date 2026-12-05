<script setup lang="ts">
import {tr as uiText} from "../i18n"



import { computed,onMounted,ref,watch } from 'vue'
import {useRoute,useRouter} from 'vue-router'
import { GlobalOutlined,ArrowLeftOutlined } from '@ant-design/icons-vue'
import CityBuildingWorkspace from '../components/CityBuildingWorkspace.vue'
import CityTerrainPage from './CityTerrainPage.vue'
import {checkupApi} from '../services/checkupTasks'
const route=useRoute(),router=useRouter(),mode=ref('buildings'),taskRun=ref<any>()
const taskOverlays=computed(()=>taskRun.value?{polygon:taskRun.value.geometry,highlight:taskRun.value.map_features,highlightStyle:'checkup' as const,scopeStyle:'flat' as const}:undefined)
onMounted(async()=>{if(typeof route.query.task==='string')try{taskRun.value=await checkupApi.get(route.query.task)}catch{}})
watch(() => [route.query.lon, route.query.lat], () => { if (route.query.lon && route.query.lat) mode.value = 'buildings' })
</script>
<template>
  <section class="city-space-page">
    <CityBuildingWorkspace v-if="mode==='buildings'" :overlays="taskOverlays">
      <template #mode-control><button v-if="taskRun" class="scene-task-return" :aria-label="uiText('返回体检解读')" :title="uiText('返回体检解读')" @click="router.push({name:'checkup',query:{id:taskRun.id}})"><ArrowLeftOutlined/><span class="return-label">{{ uiText("返回体检解读") }}</span></button><label class="city-mode-select"><GlobalOutlined/><select v-model="mode" :aria-label='uiText("三维展示模式")'><option value="buildings">{{ uiText("建筑实景") }}</option><option value="terrain">{{ uiText("多尺度专题") }}</option></select></label></template>
    </CityBuildingWorkspace>
    <CityTerrainPage v-else>
      <template #mode-control><button v-if="taskRun" class="scene-task-return" :aria-label="uiText('返回体检解读')" :title="uiText('返回体检解读')" @click="router.push({name:'checkup',query:{id:taskRun.id}})"><ArrowLeftOutlined/><span class="return-label">{{ uiText("返回体检解读") }}</span></button><label class="city-mode-select"><GlobalOutlined/><select v-model="mode" :aria-label='uiText("三维展示模式")'><option value="buildings">{{ uiText("建筑实景") }}</option><option value="terrain">{{ uiText("多尺度专题") }}</option></select></label></template>
    </CityTerrainPage>
  </section>
</template>
<style scoped>
.city-space-page{height:100%;min-height:0}
.city-mode-select{display:flex;align-items:center;gap:9px;min-height:44px;min-width:154px;padding:9px 12px;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--teal);font-size:15px;box-shadow:0 3px 14px #1b3c2610}
.city-mode-select select{width:100%;min-width:0;border:0;outline-offset:4px;background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer}
@media(max-width:767px){.city-mode-select{grid-column:span 3;min-width:0;min-height:40px;padding:7px 10px;font-size:13px;border-radius:12px}}
</style>


<style scoped>.scene-task-return{display:flex;align-items:center;gap:7px;padding:10px 12px;border:1px solid var(--line);border-radius:13px;background:var(--paper);color:var(--teal);font:inherit;font-size:13px;cursor:pointer}@media(max-width:767px){.scene-task-return{grid-column:span 3;justify-content:center;font-size:12px}}</style>
