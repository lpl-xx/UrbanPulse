<script setup lang="ts">
import {tr as uiText,localizeOptions as uiOptions} from "../i18n"

import { onMounted, ref } from 'vue'
import { api } from '../services/api'

const health = ref<Record<string, any>>()
const modules = [
  { name:'PostGIS 地图数据', status:'已接入', note:'正式道路与空间数据链路' },
  { name:'PostgreSQL / PostGIS', status:'已接入', note:'评分、POI、区域分析与路线事实' },
  { name:'智能模型', status:'已接入', note:'自然语言解析与答案组织' },
  { name:'知识检索', status:'已接入', note:'本地知识库检索、事实引用与受控回答' },
  { name:'人口空间分析', status:'已接入', note:'人口栅格、服务缺口与设施候选分析' },
  { name:'WebGIS 应用', status:'已接入', note:'健康地图、路线、区域与多尺度可视化' },
]
const columns = [{title:'模块',dataIndex:'name'},{title:'状态',dataIndex:'status'},{title:'说明',dataIndex:'note'}]
onMounted(async () => { try { health.value = await api.health() } catch (error: any) { health.value = { error:error.message } } })
</script>

<template>
  <div class="page-grid module-readable">
    <section class="stat-grid">
      <div class="stat-card"><small>{{ uiText("业务 API") }}</small><strong style="font-size:22px">{{ uiText(health?.status === 'ok' ? '在线' : '离线') }}</strong><span>{{ uiText("区域、路线、POI 与智能问图") }}</span></div>
      <div class="stat-card"><small>{{ uiText("空间数据库") }}</small><strong style="font-size:22px">PostGIS</strong><span>{{ uiText(health?.database || '等待状态') }}</span></div>
      <div class="stat-card"><small>{{ uiText("智能模型") }}</small><strong style="font-size:22px">{{ uiText(health?.modelReady ? '已就绪' : '规则降级') }}</strong><span>{{ uiText(health?.model || '等待状态') }}</span></div>
      <div class="stat-card"><small>{{ uiText("前端架构") }}</small><strong style="font-size:22px">Vue 3</strong><span>Vite · Router · Pinia · Ant Design · AntV</span></div>
    </section>
    <a-card class="panel-card" :title="uiText('系统模块状态')"><a-table :columns="uiOptions(columns)" :data-source="modules" row-key="name" :pagination="false"><template #bodyCell="{column,record}"><template v-if="column.dataIndex==='status'"><a-tag :color="record.status==='已接入'?'success':'warning'">{{ uiText(record.status) }}</a-tag></template><template v-else>{{ uiText(record[column.dataIndex]) }}</template></template></a-table></a-card>
  </div>
</template>
