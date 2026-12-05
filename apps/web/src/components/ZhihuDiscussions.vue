<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { api, type ZhihuSearch } from '../services/api'

const props = defineProps<{ district?: string }>()
const place = computed(() => props.district && props.district !== 'auto' ? props.district : '广州')
const suggestions = computed(() => [
  `${place.value} 散步 骑楼 树荫`,
  `${place.value} 公园 步行`,
])
const query = ref('')
const submitted = ref('')
const result = ref<ZhihuSearch>()
const error = ref('')
const busy = ref(false)
let request: AbortController | undefined

function clear() {
  request?.abort()
  request = undefined
  busy.value = false
  result.value = undefined
  error.value = ''
  submitted.value = ''
}

watch(place, () => { clear(); query.value = '' })
onBeforeUnmount(clear)

async function search(text = query.value) {
  const value = text.trim()
  if (!value || value.length > 200) return
  clear()
  query.value = value
  submitted.value = value
  const controller = new AbortController()
  request = controller
  busy.value = true
  try {
    const response = await api.zhihuSearch(value, controller.signal)
    if (request !== controller) return
    result.value = response
    if (!response.available) {
      error.value = response.reason === 'not_configured'
        ? '知乎检索尚未配置。'
        : '知乎检索暂不可用，请稍后重试。'
    }
  } catch {
    if (request === controller) error.value = '搜索失败，请稍后重试。'
  } finally {
    if (request === controller) {
      request = undefined
      busy.value = false
    }
  }
}
</script>

<template>
  <section class="zhihu-panel" aria-label="知乎讨论" :aria-busy="busy">
    <header>
      <h2>搜索社区经验</h2>
      <p>找一找 {{ place }} 的步行经验。搜索词会发送给知乎。</p>
    </header>
    <form class="zhihu-form" @submit.prevent="search()">
      <input v-model="query" type="search" aria-label="知乎搜索关键词" maxlength="200" placeholder="输入地名、街道或感兴趣的话题">
      <button type="submit" :disabled="!query.trim() || busy">搜索知乎</button>
    </form>
    <div class="zhihu-suggestions" aria-label="推荐搜索">
      <button v-for="item in suggestions" :key="item" type="button" @click="search(item)">{{ item }}</button>
    </div>
    <p v-if="busy" class="zhihu-status" role="status">正在搜索「{{ submitted }}」…</p>
    <p v-else-if="error" class="zhihu-status" role="alert">{{ error }}</p>
    <template v-else-if="result?.available">
      <p class="zhihu-status" role="status">{{ result.items.length ? `「${submitted}」返回 ${result.items.length} 条讨论。请在原文中核对地点与语境。` : `「${submitted}」暂无结果，可以试试街道名或片区别称。` }}</p>
      <ul v-if="result.items.length" class="zhihu-results">
        <li v-for="item in result.items" :key="item.url">
          <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.title || '查看知乎原文' }} ↗</a>
          <small v-if="item.author">{{ item.author }}</small>
          <p v-if="item.summary">{{ item.summary }}</p>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.zhihu-panel { min-width: 0; padding: clamp(16px, 2.4vw, 26px); border: 1px solid var(--line); border-top-color: var(--gold); border-radius: 16px; background: var(--paper); color: var(--ink); color-scheme: dark; }
header h2 { margin: 0; font-size: 20px; color: var(--ink); }
header p, .zhihu-status { margin: 7px 0 0; font-size: 13px; color: var(--muted); }
.zhihu-status[role="alert"] { color: var(--teal); }
.zhihu-form { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 10px; }
.zhihu-form input { flex: 1 1 160px; min-width: 0; padding: 9px 11px; font: inherit; background: var(--canvas); color: var(--ink); border: 1px solid var(--line); border-radius: 8px; }
.zhihu-form input::placeholder { color: var(--muted); }
.zhihu-panel button { padding: 8px 12px; border-radius: 8px; font: inherit; cursor: pointer; }
.zhihu-form button { border: 1px solid var(--teal); background: var(--teal); color: var(--canvas); font-weight: 650; }
.zhihu-form button:not(:disabled):hover { border-color: var(--gold); background: var(--gold); }
.zhihu-form button:disabled { border-color: var(--line); background: var(--soft); color: var(--muted); cursor: default; }
.zhihu-suggestions { display: flex; flex-wrap: wrap; gap: 6px; }
.zhihu-suggestions button { padding: 5px 9px; border: 1px solid var(--line); background: var(--soft); color: var(--gold); font-size: 12px; }
.zhihu-suggestions button:hover { border-color: var(--gold); color: var(--ink); }
.zhihu-panel :is(input, button, a):focus-visible { outline: 2px solid var(--teal); outline-offset: 3px; }
.zhihu-results { display: grid; gap: 12px; list-style: none; margin: 13px 0 0; padding: 0; }
.zhihu-results li { min-width: 0; border-top: 1px solid var(--line); padding-top: 11px; overflow-wrap: anywhere; }
.zhihu-results a { color: var(--teal); font-weight: 650; text-underline-offset: 3px; }
.zhihu-results a:hover { color: var(--gold); text-decoration: underline; }
.zhihu-results small { display: block; margin-top: 3px; color: var(--gold); }
.zhihu-results p { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; margin: 5px 0 0; font-size: 13px; line-height: 1.65; }
</style>
