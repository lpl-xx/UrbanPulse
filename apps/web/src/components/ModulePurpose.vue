<script setup lang="ts">
import {tr as uiText} from "../i18n"

import {computed,ref,watch} from 'vue'
import {Popover} from 'ant-design-vue'
import {useRoute,useRouter} from 'vue-router'
import {ArrowRightOutlined,InfoCircleOutlined} from '@ant-design/icons-vue'
const route=useRoute(),router=useRouter()
const open=ref(false)
watch(()=>route.fullPath,()=>{open.value=false})
const modules:Record<string,{role:string,input:string,action:string,output:string,scene:string}>= {
checkup:{role:'人居环境联合诊断',input:'同范围街道品质、空气评价与周边人口服务背景',action:'选择问题单元、读取同域证据、AI联合解读并比较方案',output:'二维网格、三维关注标记、方案响应与独立复核记录',scene:'joint'},
map:{role:'公共空间问题初筛',input:'街段单项评分、数据来源与行政边界',action:'切换指标、点击道路，区分原始评价与邻近估算',output:'在诊断任务中按网格汇总，形成可复核的问题单元',scene:'space'},
island3d:{role:'人居环境体检的三维空间底座',input:'广州建筑轮廓、高度、道路与地面要素',action:'查看建筑、街道、绿地与体检结果的空间关系，点选对象查看指标',output:'帮助理解公共空间与环境短板，继续区域诊断；不据此判定建筑结构安全',scene:'space'},
region:{role:'固定诊断边界',input:'行政区、自绘或导入范围',action:'汇总街段指标与来源，在结果区建立诊断任务',output:'将同一范围传入任务、GeoAI与改善情景，避免跨范围比较',scene:'space'},
route:{role:'环境友好出行应用',input:'出发点、目的地与环境评价指标',action:'计算并对照路线距离和沿线环境表现',output:'把环境诊断应用到出行选择；结果不代表个体医疗建议',scene:'space'},
poi:{role:'服务设施现场复核准备',input:'搜索中心、地点类别和范围',action:'检索本地地点并核对名称、位置与类型',output:'为供给低值单元补充设施复核线索，容量需另外核实',scene:'services'},
'life-circle':{role:'步行可达性补充分析',input:'中心位置、步行时长与道路网络',action:'计算步行等时范围并查看服务覆盖',output:'核对供给低值单元周边的可达范围，不将直线邻近视为实际可达',scene:'services'},
equity:{role:'人口与地点供给筛查',input:'栅格人口、本地地点与空间观察单元',action:'比较人口需求与地点供给，定位需复核单元',output:'在服务供给任务中保留基线，比较增配假设与导出候选清单',scene:'services'},
heat:{role:'环境诊断的气象背景参考',input:'当前气象服务返回的天气与温度',action:'查看气象背景，为环境评价补充解释条件',output:'气象温度不替代遥感地表温度，也不直接认定热岛强度',scene:'air'},
assistant:{role:'基于空间事实的AI解释',input:'自然语言问题、地图范围与受控空间工具返回值',action:'先查询再解读，核对位置、数值及数据限制',output:'任务页的AI复核会绑定已保存的诊断事实，解释可随报告输出',scene:'space'},
simulation:{role:'指标响应的改善情景',input:'固定范围、指标增量与原评分基线',action:'比较假设前后的评分变化，定位响应街段',output:'任务页将A/B情景绑定同一基线；不是工程成效或成本预测',scene:'space'},
model:{role:'评价口径与可解释性',input:'原综合权重、数据来源分级、单项完整度与敏感性',action:'核对分数怎样形成，以及哪些结论依赖估算',output:'场景任务另用场景权重，不能与原综合评分混用',scene:'space'},
}
const item=computed(()=>modules[String(route.name)])
</script>
<template>
  <Popover v-if="item" v-model:open="open" placement="bottomRight" trigger="click" overlay-class-name="module-purpose-popover">
    <button type="button" class="module-purpose" :aria-expanded="open" @keydown.esc="open=false"><InfoCircleOutlined />{{ uiText("本模块的体检用途") }}</button>
    <template #content>
      <section class="module-purpose-content" :aria-label="uiText(item.role)" @keydown.esc="open=false">
        <h3>{{ uiText(item.role) }}</h3>
        <dl><dt>{{ uiText("依据") }}</dt><dd>{{ uiText(item.input) }}</dd><dt>{{ uiText("操作") }}</dt><dd>{{ uiText(item.action) }}</dd><dt>{{ uiText("输出与用途") }}</dt><dd>{{ uiText(item.output) }}</dd></dl>
        <a-button type="primary" @click="open=false;router.push({name:'checkup',query:{scene:item.scene}})">{{ uiText("进入对应诊断任务 ") }}<ArrowRightOutlined /></a-button>
      </section>
    </template>
  </Popover>
</template>
<style scoped>.module-purpose{border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--muted);padding:8px 11px;font-size:12px;cursor:pointer;white-space:nowrap;display:flex;align-items:center;gap:7px}.module-purpose-content{width:min(350px,calc(100vw - 60px));max-height:calc(100dvh - 160px);overflow-y:auto;overscroll-behavior:contain;color:var(--ink);font-size:14px;line-height:1.8}.module-purpose-content h3{font-size:19px;color:var(--ink);margin:0 0 14px}.module-purpose-content dl{margin:0 0 17px}.module-purpose-content dt{font-size:12px;color:var(--gold);margin-top:10px}.module-purpose-content dd{margin:2px 0;color:var(--muted)}@media(max-width:600px){.module-purpose{font-size:11px;padding:7px 8px}}</style>
