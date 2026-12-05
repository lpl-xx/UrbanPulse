<script setup lang="ts">
import {tr as uiText} from "../i18n"

import MapContextBar from '../components/map/MapContextBar.vue'
import ResponsiveWorkspace from '../components/ResponsiveWorkspace.vue'
import { computed, ref } from 'vue'
import HealthMap from '../components/map/HybridHealthMap.vue'
import { api } from '../services/api'
import { gcjToWgs, reverseAmap, searchAmap } from '../services/amap'

const center = ref<{ lon: number; lat: number }>({ lon: 113.264, lat: 23.129 })
const centerName = ref('选择搜索中心')
const hasCenter=ref(false)
const focus=ref<{lon:number;lat:number;zoom:number}>()
const radius = ref(1000)
const loading = ref(false)
const collection = ref<any>({ type: 'FeatureCollection', features: [] })
const keyword = ref('')
const placeResults = ref<any[]>([])
const error = ref('')
const markers = computed(() => hasCenter.value?[{ ...center.value, label: centerName.value, color: '#cda36e' }]:[])

async function search(point?: { lon: number; lat: number }) {
  if (point) {
    hasCenter.value=true;center.value = point; centerName.value = '正在解析位置…'
    void reverseAmap(point.lon,point.lat).then(name=>{if(center.value.lon===point.lon && center.value.lat===point.lat)centerName.value=name}).catch(()=>{if(center.value.lon===point.lon && center.value.lat===point.lat)centerName.value='地图选点 · 名称暂不可用'})
  }
  if(!hasCenter.value){error.value='请先搜索地点或在地图选点';return}
  loading.value = true; error.value = ''
  try { collection.value = await api.nearbyPois(center.value.lon, center.value.lat, radius.value) }
  catch (reason: any) { error.value = reason.message || '附近地点查询暂时不可用' }
  finally { loading.value = false }
}
async function searchPlace() {
  error.value = ''
  try { placeResults.value = keyword.value.trim() ? await searchAmap(keyword.value.trim()) : [] }
  catch (reason: any) { error.value = reason.message || '地点名称检索暂时不可用' }
}
async function choosePlace(place: any) {
  const point = gcjToWgs(Number(place.location.lng), Number(place.location.lat))
  center.value = { lon: point.lng, lat: point.lat }
  hasCenter.value=true;focus.value={...center.value,zoom:16}
  centerName.value = place.name
  placeResults.value = []
  await search()
}
</script>

<template>
  <ResponsiveWorkspace :title="uiText('地点筛选与结果')">
    <div class="map-card"><HealthMap selectable :focus="focus" poi-style="arrow" :markers="markers" :pois="collection" @click="search" /><MapContextBar :title="uiText(centerName)" detail="单击地图更换搜索中心" /></div>
    <template #panel>
    <a-card class="panel-card" :title="uiText('附近生活服务地点')">
      <a-input-search v-model:value="keyword" :placeholder="uiText('搜索地点，如中山大学')" style="margin-top:0" :enter-button="uiText('搜索')" @search="searchPlace" />
      <a-alert v-if="error" style="margin-top:10px" type="error" show-icon :message="uiText('地点查询未完成')" :description="uiText(error)" />
      <div v-if="placeResults.length" class="result-list" style="max-height:210px;border:1px solid var(--line);border-radius:var(--radius-sm);padding:0 12px;margin-top:8px">
        <button v-for="item in placeResults" :key="item.id" class="result-item" style="display:block;width:100%;border-width:0 0 1px;background:none;text-align:left;cursor:pointer" @click="choosePlace(item)"><b>{{ uiText(item.name) }}</b><small>{{ uiText(item.address || item.district) }}</small></button>
      </div>
      <a-radio-group v-model:value="radius" button-style="solid" style="margin:14px 0" @change="search()">
        <a-radio-button :value="500">{{ uiText("500 米") }}</a-radio-button><a-radio-button :value="1000">{{ uiText("1 公里") }}</a-radio-button><a-radio-button :value="2000">{{ uiText("2 公里") }}</a-radio-button><a-radio-button :value="3000">{{ uiText("3 公里") }}</a-radio-button>
      </a-radio-group>
      <a-divider>{{ uiText("查询结果 · ") }}{{ uiText(collection.features.length) }}</a-divider>
      <a-spin :spinning="loading">
        <div class="result-list">
          <div v-for="feature in collection.features" :key="feature.properties.poi_id" class="result-item">
            <b>{{ uiText(feature.properties.poi_name || '未命名地点') }}</b>
            <small>{{ uiText(feature.properties.class3 || feature.properties.class2 || feature.properties.poi_class || '其他') }} · {{ uiText(feature.properties.distance_m ?? '—') }}{{ uiText(" 米") }}</small>
          </div>
          <a-empty v-if="!collection.features.length" :description="uiText('在地图选择位置后查询附近地点')" />
        </div>
      </a-spin>
    </a-card>
    </template>
  </ResponsiveWorkspace>
</template>
