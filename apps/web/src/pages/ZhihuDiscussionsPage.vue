<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ZhihuDiscussions from '../components/ZhihuDiscussions.vue'
import { api } from '../services/api'

const route = useRoute()
const router = useRouter()
const districts = ref<string[]>([])
const district = computed(() => {
  const value = route.query.district
  return typeof value === 'string' && value.length <= 20 && value.endsWith('区') ? value : ''
})
const options = computed(() => Array.from(new Set([...districts.value, district.value].filter(Boolean))))
const mapLink = computed(() => ({
  name: 'map',
  query: { metric: 'veg', ...(district.value ? { district: district.value } : {}) },
}))

function selectDistrict(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  router.replace({ name: 'zhihu', query: value ? { district: value } : {} })
}

onMounted(async () => {
  try {
    const data = await api.districtBoundaries()
    districts.value = (data.features ?? [])
      .map(feature => feature.properties.name)
      .filter((name): name is string => typeof name === 'string' && Boolean(name))
  } catch {
    // Search remains available by entering a district name in the query.
  }
})
</script>

<template>
  <div class="discussion-page">
    <div class="discussion-controls">
      <p>想找一段适合散步的街道？先查当地人的路线经验，再到地图上看同一区域的街道绿视率。</p>
      <label>
        地区
        <select :value="district" @change="selectDistrict">
          <option value="">广州全市</option>
          <option v-for="item in options" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>
    </div>
    <ZhihuDiscussions :district="district" />
    <section class="discussion-map">
      <div>
        <h2>回到地图看街道</h2>
        <p>知乎原文提供散步线索。地图评分衡量街景里可见的绿色，遮阴、过街和实际通行还要结合地点核对。</p>
      </div>
      <router-link :to="mapLink">查看{{ district || '广州' }}绿视率 ↗</router-link>
    </section>
  </div>
</template>

<style scoped>
.discussion-page { max-width: 960px; margin: 0 auto; padding: 10px 0 32px; }
.discussion-controls { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px 24px; margin-bottom: 18px; color: var(--muted); }
.discussion-controls p { margin: 0; }
.discussion-controls label { display: flex; align-items: center; gap: 8px; }
.discussion-controls select { padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); color: var(--ink); color-scheme: dark; font: inherit; }
.discussion-controls select:focus-visible { outline: 2px solid var(--teal); outline-offset: 3px; }
.discussion-map { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px 20px; margin-top: 16px; padding: 14px 18px; border: 1px solid var(--line); border-radius: 12px; }
.discussion-map h2 { margin: 0 0 4px; color: var(--ink); font-size: 15px; }
.discussion-map p { margin: 0; color: var(--muted); font-size: 13px; }
.discussion-map a { color: var(--teal); font-weight: 650; text-underline-offset: 3px; }
</style>
