<script setup lang="ts">
import {tr as uiText,locale} from "../i18n"

import { Chart } from '@antv/g2'
import { computed, nextTick, onBeforeUnmount, onMounted, ref,watch } from 'vue'
import { api } from '../services/api'

const node = ref<HTMLElement>()
const sensitivityNode = ref<HTMLElement>()
let chart: Chart | undefined
let sensitivityChart: Chart | undefined
const evidence = ref<Record<string, any>>()
const sensitivity = ref<Record<string, any>>()
const loading = ref(false)
const error = ref('')
const scope = ref('')
const districts = ref<string[]>([])
const weights = [
  { metric:'街道围合度',weight:12},{metric:'天空可视',weight:12},{metric:'绿视率',weight:12},{metric:'可视距离',weight:12},
  {metric:'CO',weight:7},{metric:'NO₂',weight:7},{metric:'O₃',weight:12},{metric:'PM2.5',weight:12},{metric:'PM10',weight:7},{metric:'SO₂',weight:7},
]
const evidenceTiers = computed(() => evidence.value?.tiers || [])
const metricCompleteness = computed(() => evidence.value?.metric_completeness || [])
const sensitivityRows = computed(() => sensitivity.value?.metrics || [])
const evidenceColor: Record<string,string> = { direct:'#E7A17F', nearby:'#CDB48C', low:'#8B7766' }
async function loadEvidence(){
  loading.value = true
  try {
    evidence.value = await api.modelEvidence(scope.value)
  }
  catch (reason:any) { error.value = reason.message || '体检评价依据暂不可用' }
  finally { loading.value = false }
}
onMounted(async () => {
  loading.value = true
  try {
    const [boundaries,sensitivityResult] = await Promise.all([api.districtBoundaries(),api.modelSensitivity()])
    districts.value = (boundaries.features || []).map((feature:any)=>feature.properties?.name).filter(Boolean).sort()
    sensitivity.value = sensitivityResult
    await loadEvidence()
  }
  catch (reason:any) { error.value = reason.message || '体检评价依据暂不可用' }
  finally { loading.value = false }
  await nextTick(); chart = new Chart({ container: node.value!, autoFit: true, theme: 'classicDark' })
  sensitivityChart = new Chart({ container: sensitivityNode.value!, autoFit: true, theme: 'classicDark' })
  await renderCharts()
})
async function renderCharts(){
 if(!chart||!sensitivityChart)return
 chart.options({ type:'interval', data:weights.map(row=>({...row,metric:uiText(row.metric)})), coordinate:{transform:[{type:'transpose'}]}, encode:{x:'metric',y:'weight',color:'weight'}, scale:{color:{range:['#80614B','#E7A17F']}}, legend:false, axis:{x:{title:false,labelFontSize:13},y:{title:uiText('权重（%）'),labelFontSize:13,titleFontSize:14}}, style:{radius:4}, tooltip:{items:[{channel:'y',name:uiText('权重')}]} })
 sensitivityChart.options({ type:'interval', data:sensitivityRows.value.map((row:any)=>({...row,name:uiText(row.name)})), coordinate:{transform:[{type:'transpose'}]}, encode:{x:'name',y:'sensitivity_span',color:'sensitivity_span'}, scale:{color:{range:['#80614B','#CDB48C']}}, legend:false, axis:{x:{title:false,labelFontSize:13},y:{title:uiText('评分响应跨度'),labelFontSize:13,titleFontSize:14}}, style:{radius:4}, tooltip:{items:[{field:'sensitivity_span',name:uiText('±50%权重响应跨度')},{field:'available_percent',name:uiText('可用数据占比')}]} })
 await Promise.all([chart.render(),sensitivityChart.render()])
}
watch(locale,()=>{void renderCharts()})
onBeforeUnmount(() => { chart?.destroy(); sensitivityChart?.destroy() })
</script>

<template>
  <div class="page-grid module-readable">
    <a-card class="panel-card" :title="uiText('任务场景值与原综合评分分别解释')">
      <p class="muted">{{ uiText("原综合评分沿用下方十项权重；诊断任务按治理问题使用固定场景权重，仅对可用单项重新归一化。关注线由任务配置，不是官方达标线。") }}</p>
      <div class="scenario-methods"><article><b>{{ uiText("人居环境联合体检") }}</b><p>{{ uiText("公共空间与空气环境各占50%的规则评价；人口、服务、绿地和建筑作为同域交叉证据，不直接相加为健康风险。") }}</p></article><article><b>{{ uiText("公共空间品质") }}</b><p>{{ uiText("绿视率35% · 天空可视25% · 可视距离25% · 围合度15%") }}</p></article><article><b>{{ uiText("区域环境表现") }}</b><p>CO 10% · NO₂ 15% · O₃ 20% · PM2.5 25% · PM10 15% · SO₂ 15%</p></article><article><b>{{ uiText("生活服务供给") }}</b><p>{{ uiText("地点数 ÷ 估计人口 × 10000；按2公里观察单元中心归属范围，比较每万人供给。") }}</p></article></div>
      <p class="muted">{{ uiText("任务按街段中心归属网格；少于设定样本数的格子不进入优先级比较。指标“距满分加权差距”为单项短板参考，缺项重归一化时不能简单相加当作总体得分损失。建筑样本、绿地面、人口和地点另外进行同域空间汇总。") }}</p>
      <router-link to="/checkup">{{ uiText("配置诊断任务 →") }}</router-link>
    </a-card>

    <section class="stat-grid">
      <div class="stat-card"><small>{{ uiText("指标维度") }}</small><strong>10</strong><span>{{ uiText("形态、视觉与污染因子") }}</span></div>
      <div class="stat-card"><small>{{ uiText("评分范围") }}</small><strong>0–5</strong><span>{{ uiText("用于相对比较，不是医学等级") }}</span></div>
      <div class="stat-card"><small>{{ uiText("解释字段") }}</small><strong>{{ uiText("4 类") }}</strong><span>{{ uiText("单项分、权重、贡献、完整度") }}</span></div>
      <div class="stat-card"><small>{{ uiText("原始评价占比") }}</small><strong>{{ uiText(evidence?.direct_observation_percent ?? '—') }}%</strong><span>{{ uiText("原始评价与邻近估算分开标识") }}</span></div>
    </section>
    <section class="page-grid two">
      <a-card class="panel-card" :title="uiText('城市体检评价基线')"><div ref="node" class="chart-box"></div></a-card>
      <a-card class="panel-card" :title="uiText('可信解释原则')">
        <a-timeline>
          <a-timeline-item color="green"><b>{{ uiText("先给出空间事实") }}</b><p class="muted">{{ uiText("所有数值均由受控数据库查询返回。") }}</p></a-timeline-item>
          <a-timeline-item color="green"><b>{{ uiText("显示指标贡献") }}</b><p class="muted">{{ uiText("说明综合分由哪些单项指标构成。") }}</p></a-timeline-item>
          <a-timeline-item color="orange"><b>{{ uiText("标记估算与缺失") }}</b><p class="muted">{{ uiText("补充道路不伪装成原始环境观测。") }}</p></a-timeline-item>
          <a-timeline-item color="blue"><b>{{ uiText("开展敏感性分析") }}</b><p class="muted">{{ uiText("已比较单项权重上下扰动对全库平均评分的响应。") }}</p></a-timeline-item>
        </a-timeline>
      </a-card>
    </section>
    <a-card class="panel-card">
      <template #title><span>{{ uiText(evidence?.scope_name || '广州市') }}{{ uiText("证据等级") }}</span></template>
      <template #extra>
        <a-select v-model:value="scope" style="width:150px" @change="loadEvidence">
          <a-select-option value="">{{ uiText("广州市") }}</a-select-option>
          <a-select-option v-for="name in districts" :key="name" :value="name">{{ uiText(name) }}</a-select-option>
        </a-select>
      </template>
      <a-spin :spinning="loading">
        <a-alert v-if="error" type="error" show-icon :message="uiText('证据统计读取失败')" :description="uiText(error)" />
        <div v-else class="evidence-grid">
          <div v-for="item in evidenceTiers" :key="item.code" class="evidence-tier">
            <div class="evidence-heading"><span><i :style="{background:evidenceColor[item.code]}" />{{ uiText(item.name) }}</span><b>{{ uiText(item.percent) }}%</b></div>
            <div class="evidence-track"><i :style="{width:`${item.percent}%`,background:evidenceColor[item.code]}" /></div>
            <small>{{ uiText(Number(item.count).toLocaleString()) }}{{ uiText(" 条街段 · ") }}{{ uiText(item.description) }}</small>
          </div>
        </div>
        <a-alert v-if="evidence" style="margin-top:14px" type="info" show-icon :message="uiText('证据等级边界')" :description="uiText(evidence.methodology)" />
      </a-spin>
    </a-card>
    <a-card class="panel-card" :title="uiText(`${evidence?.scope_name || '广州市'}指标完整率`)">
      <div class="completeness-grid">
        <div v-for="item in metricCompleteness" :key="item.code" class="completeness-item">
          <span><b>{{ uiText(item.name) }}</b><small>{{ uiText(Number(item.available_count).toLocaleString()) }}{{ uiText(" 条可用") }}</small></span>
          <a-progress :percent="Number(item.available_percent)" :stroke-color="Number(item.available_percent)>=80?'#E7A17F':Number(item.available_percent)>=50?'#CDB48C':'#8B7766'" />
        </div>
      </div>
    </a-card>
    <section class="page-grid two">
      <a-card class="panel-card" :title="uiText('权重敏感性')"><div ref="sensitivityNode" class="chart-box"></div></a-card>
      <a-card class="panel-card" :title="uiText('敏感性解释')">
        <a-spin :spinning="loading">
          <div v-if="sensitivity" class="sensitivity-summary">
            <div class="coordinate-box"><b>{{ uiText("现有综合均值") }}</b>{{ uiText(sensitivity.observed_mean) }}<b>{{ uiText("重算参考均值") }}</b>{{ uiText(sensitivity.recalculated_mean) }}</div>
            <div v-for="item in sensitivity.most_sensitive" :key="item.code" class="sensitivity-item">
              <span><b>{{ uiText(item.name) }}</b><small>{{ uiText("数据可用 ") }}{{ uiText(item.available_percent) }}%</small></span>
              <span>{{ uiText("响应跨度 ") }}<b>{{ uiText(item.sensitivity_span) }}</b><small>{{ uiText("权重 +50%：") }}{{ uiText(item.delta_if_higher > 0 ? '+' : '') }}{{ uiText(item.delta_if_higher) }}</small></span>
            </div>
            <p class="analysis-note">{{ uiText(sensitivity.methodology) }}</p>
            <a-alert type="warning" show-icon :message="uiText('如何理解')" :description="uiText(sensitivity.limitation)" />
          </div>
        </a-spin>
      </a-card>
    </section>
  </div>
</template>

<style scoped>
.scenario-methods{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px;margin:18px 0}.scenario-methods article{padding:16px;background:var(--soft);border:1px solid var(--line);border-radius:12px}.scenario-methods b{font-size:16px;color:var(--teal)}.scenario-methods p{font-size:14px;color:var(--muted);line-height:1.8;margin:8px 0 0}@media(max-width:800px){.scenario-methods{grid-template-columns:1fr}}

.evidence-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.evidence-tier{padding:14px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:var(--paper)}.evidence-heading{display:flex;align-items:center;justify-content:space-between;color:var(--ink)}.evidence-heading span{display:flex;align-items:center;gap:7px;font-weight:650}.evidence-heading span i{width:8px;height:8px;border-radius:50%}.evidence-heading b{font-size:23px}.evidence-track{height:6px;margin:12px 0 9px;overflow:hidden;border-radius:var(--radius-sm);background:var(--soft)}.evidence-track i{display:block;height:100%;border-radius:var(--radius-sm)}.evidence-tier small,.completeness-item small{color:var(--muted);line-height:1.6}.completeness-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 20px}.completeness-item{display:grid;grid-template-columns:135px 1fr;gap:12px;align-items:center;padding:10px 12px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:var(--paper)}.completeness-item span small{display:block}.sensitivity-summary{display:grid;gap:9px}.sensitivity-item{display:flex;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid var(--soft);border-radius:var(--radius-sm);background:var(--paper)}.sensitivity-item span:last-child{text-align:right}.sensitivity-item small{display:block;margin-top:3px;color:var(--muted)}@media(max-width:1050px){.evidence-grid,.completeness-grid{grid-template-columns:1fr}}
</style>
