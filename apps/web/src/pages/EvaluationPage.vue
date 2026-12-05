<script setup lang="ts">
import {tr as uiText} from "../i18n"

import { computed, onMounted, ref,watch,onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRightOutlined, DownloadOutlined, SaveOutlined, ExperimentOutlined, CheckCircleOutlined,FileSearchOutlined,DownOutlined,LeftOutlined,RightOutlined } from '@ant-design/icons-vue'
import { checkupApi, date, download, exportTask, format, number } from '../services/checkupTasks'
import {notify,readSession,writeSession} from '../services/uiFeedback'
import {useMediaQuery} from '../composables/useMediaQuery'
const router=useRouter(),route=useRoute(),run=ref<any>(),runs=ref<any[]>([]),busy=ref(false),error=ref(''),saved=ref(false)
const blank=()=>({manual_minutes:null as number|null,system_minutes:null as number|null,repetitions:null as number|null,hourly_cost:null as number|null,comparison_note:'',reference_note:'',labels:{} as Record<string,string>,saved_at:''})
const record=ref(blank()),storageKey='urbanpulse-validation-records-v1'
let recordToken=0,hydrating=false,disposed=false
watch(record,()=>{if(run.value&&!hydrating){saved.value=false;writeSession('urbanpulse-evaluation-draft-'+run.value.id,record.value)}},{deep:true,flush:'sync'})
onBeforeUnmount(()=>{disposed=true;recordToken++})
const candidates=computed(()=>run.value?.validation_candidates||[])
const compact=useMediaQuery('(max-width:700px)'),samplePage=ref(1),samplePageSize=4
const compactMethods=useMediaQuery('(max-width:1100px)')
const samplePages=computed(()=>Math.max(1,Math.ceil(candidates.value.length/samplePageSize)))
const mobileCandidates=computed(()=>candidates.value.slice((samplePage.value-1)*samplePageSize,samplePage.value*samplePageSize))
watch([()=>run.value?.id,compact],()=>samplePage.value=1)
const validTimes=computed(()=>Number(record.value.manual_minutes)>0&&Number(record.value.system_minutes)>0&&Number(record.value.repetitions)>0&&Number.isInteger(Number(record.value.repetitions))&&Boolean(record.value.comparison_note.trim()))
const reduction=computed(()=>validTimes.value?(1-Number(record.value.system_minutes)/Number(record.value.manual_minutes))*100:null)
const hours=computed(()=>validTimes.value?(Number(record.value.manual_minutes)-Number(record.value.system_minutes))*Number(record.value.repetitions)/60:null)
const cost=computed(()=>hours.value!=null&&record.value.hourly_cost!=null&&Number(record.value.hourly_cost)>=0?hours.value*Number(record.value.hourly_cost):null)
const matrix=computed(()=>{let tp=0,tn=0,fp=0,fn=0;for(const row of candidates.value){const label=record.value.labels[row.id];if(!['issue','clear'].includes(label))continue;const actual=label==='issue',predicted=row.predicted_issue;if(predicted&&actual)tp++;else if(!predicted&&!actual)tn++;else if(predicted&&!actual)fp++;else fn++}const n=tp+tn+fp+fn;const permitted=n>0&&Boolean(record.value.reference_note.trim());const precision=permitted&&tp+fp?tp/(tp+fp):null,recall=permitted&&tp+fn?tp/(tp+fn):null;return {tp,tn,fp,fn,n,accuracy:permitted?(tp+tn)/n:null,precision,recall,f1:precision!=null&&recall!=null?(precision+recall?2*precision*recall/(precision+recall):0):null}})
const evaluation=computed(()=>({task_id:run.value?.id,task_name:run.value?.name,scene:run.value?.scene_name,scope:run.value?.scope_name,manual_record:record.value,time_reduction_percent:reduction.value,matched_repetitions_hours_difference:hours.value,assumed_labor_cost_difference:cost.value,sample_agreement:matrix.value,sampling:run.value?.validation_sampling,interpretation:'用时由用户按相同任务口径录入；一致性依赖独立参考及当前分层样本，不等于总体诊断精度。'}))
const requirements=[
 {number:'01',title:'问题是否明确',detail:'针对公共空间、空气评价和服务供给定位街区短板，联合体检分开解释两个环境维度。',action:'查看体检任务',path:'/checkup'},
 {number:'02',title:'证据是否同域',detail:'所选单元关联街道、绿地、人口、服务和建筑背景，保留AI解读与评价依据。',action:'核对空间证据',path:'/checkup'},
 {number:'03',title:'方案是否可对照',detail:'同范围、同场景权重生成A/B假设，在二维网格与三维关注标记中切换。',action:'继续方案比较',path:'/checkup',tab:'plans'},
 {number:'04',title:'结果是否有独立依据',detail:'相同任务的人工与系统工时、独立参考判定均由真实记录计算，未填写时保持空白。',action:'填写下方实证',path:''},
 {number:'05',title:'是否进入具体应用',detail:'环境友好出行、步行覆盖与服务配置是后续应用，不将评分情景当作已完成工程成效。',action:'继续应用核查',path:'/checkup',tab:'ai'},
]

async function choose(id:string){
 const token=++recordToken;busy.value=true;error.value='';saved.value=false
 try{
  const data=await checkupApi.get(id);if(disposed||token!==recordToken)return
  let stored:any
  try{stored=JSON.parse(localStorage.getItem(storageKey)||'{}')[id]}catch{}
  const draft=readSession<any>('urbanpulse-evaluation-draft-'+id,null)
  hydrating=true;run.value=data;record.value={...blank(),...(draft||stored||{})};saved.value=Boolean(stored)&&JSON.stringify(record.value)===JSON.stringify({...blank(),...stored});hydrating=false
  await router.replace({name:'evaluation',query:{id}})
 }catch(e:any){if(token===recordToken)error.value=e.message}
 finally{hydrating=false;if(token===recordToken&&!disposed)busy.value=false}
}
function save(){
 if(!run.value)return;error.value=''
 try{
  const all=JSON.parse(localStorage.getItem(storageKey)||'{}');hydrating=true;record.value.saved_at=new Date().toISOString();all[run.value.id]=record.value
  localStorage.setItem(storageKey,JSON.stringify(all));writeSession('urbanpulse-evaluation-draft-'+run.value.id,record.value);saved.value=true;notify('实证记录已保存到当前浏览器')
 }catch{error.value='本机记录未保存，请先导出JSON以免丢失。';notify('记录未能保存，可先导出备份','error')}
 finally{hydrating=false}
}
function exportEvaluation(){download('遥知脉象_实证对照记录.json',JSON.stringify(evaluation.value,null,2),'application/json')}
function exportCsv(){const rows=[['任务','单元','系统规则判定','独立参考判定','场景值','样本数量','独立参考说明'],...candidates.value.map((cell:any)=>[run.value.name,cell.id,cell.predicted_issue?'关注':'非关注',record.value.labels[cell.id]==='issue'?'关注':record.value.labels[cell.id]==='clear'?'非关注':'未核验',cell.score,cell.sample_count,record.value.reference_note])];const text='\ufeff'+rows.map(row=>row.map((v:any)=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');download('遥知脉象_样本复核.csv',text,'text/csv;charset=utf-8')}
onMounted(async()=>{busy.value=true;try{runs.value=(await checkupApi.recent()).runs||[];const id=typeof route.query.id==='string'?route.query.id:runs.value[0]?.id;if(id)await choose(id)}catch(e:any){error.value=e.message}finally{busy.value=false}})
</script>

<template>
 <div class="evaluation-page">
  <header class="evaluation-header"><div><span class="evaluation-label">{{ uiText("EVIDENCE / 实证与价值论证") }}</span><h2>{{ uiText("让每一项成效，都有对应记录。") }}</h2><p>{{ uiText("先固定任务与对照口径，再计算效率、工时差和样本一致性。") }}</p></div><a-button @click="router.push({name:'checkup',query:run?{id:run.id}:{}})">{{ uiText("诊断任务 ") }}<ArrowRightOutlined /></a-button></header>
  <details class="evaluation-methods" :open="!compactMethods"><summary><FileSearchOutlined/><b>{{ uiText("复核流程与依据") }}</b><small>{{ uiText("5 项核对要点") }}</small><DownOutlined/></summary><section class="requirement-map"><article v-for="item in requirements" :key="item.number"><span>{{ uiText(item.number) }} / {{ uiText(item.title) }}</span><p>{{ uiText(item.detail) }}</p><button v-if="item.path" @click="router.push({path:item.path,query:run?{id:run.id,...(item.tab?{tab:item.tab}:{})}:{}})">{{ uiText(item.action) }} <ArrowRightOutlined /></button><small v-else>{{ uiText(item.action) }}</small></article></section></details>
  <nav class="evaluation-jumps" :aria-label="uiText('复核内容导航')"><a href="#evaluation-task">{{ uiText("选择任务") }}</a><a href="#evaluation-time">{{ uiText("用时对照") }}</a><a href="#evaluation-samples">{{ uiText("样本复核") }}</a><a href="#evaluation-export">{{ uiText("保存导出") }}</a></nav>
  <a-alert v-if="error" type="error" show-icon :message="uiText(error)" /><a-alert v-if="saved" type="success" show-icon :message="uiText('实证记录已保存在当前浏览器，可导出随报告提交。')" />
  <section id="evaluation-task" class="evaluation-card"><div class="evaluation-card-head"><div><h3>{{ uiText("选择一项真实诊断任务") }}</h3><p>{{ uiText("记录与任务范围、参数和结果绑定；不预填效果数字。") }}</p></div><a-select v-if="runs.length" :value="run?.id" :disabled="busy" :aria-label="uiText('实证任务')" class="evaluation-task-select" @change="(id:any)=>choose(String(id))"><a-select-option v-for="item in runs" :key="item.id" :value="item.id">{{ uiText(item.name) }}</a-select-option></a-select></div><a-skeleton v-if="busy" active /><div v-else-if="!run" class="evaluation-empty"><ExperimentOutlined /><h3>{{ uiText("先运行一次城市体检任务") }}</h3><p>{{ uiText("任务保存后，可在这里建立同口径对照与样本核验。") }}</p><a-button type="primary" @click="router.push('/checkup')">{{ uiText("创建任务 ") }}<ArrowRightOutlined /></a-button></div><div v-else class="task-binding"><span><small>{{ uiText("场景 / 区域") }}</small><b>{{ uiText(run.scene_name) }} / {{ uiText(run.scope_name) }}</b></span><span><small>{{ uiText("关注线 / 网格") }}</small><b>{{ uiText(run.config.threshold) }} / {{ uiText(run.config.cell_size_m) }}{{ uiText("米") }}</b></span><span><small>{{ uiText("任务生成") }}</small><b>{{ uiText(date(run.created_at)) }}</b></span><span><small>{{ uiText("引擎计算耗时") }}</small><b>{{ uiText(format(run.elapsed_ms/1000,2)) }}{{ uiText("秒") }}</b></span></div></section>
  <template v-if="run">
   <section id="evaluation-time" class="evaluation-card"><div class="evaluation-card-head"><div><span class="evaluation-label">{{ uiText("01 / 效率与人工成本对照") }}</span><h3>{{ uiText("相同区域、相同任务、完整流程") }}</h3><p>{{ uiText("用时应包含定位、分析、复核和报告输出；接口耗时不能直接用作系统完整工时。") }}</p></div></div><div class="time-inputs"><label>{{ uiText("人工平均用时 / 分钟") }}<input v-model.number="record.manual_minutes" type="number" min="0.01" step="0.1" /></label><label>{{ uiText("系统平均用时 / 分钟") }}<input v-model.number="record.system_minutes" type="number" min="0.01" step="0.1" /></label><label>{{ uiText("匹配对照次数") }}<input v-model.number="record.repetitions" type="number" min="1" step="1" /></label><label>{{ uiText("人工单价假设 / 元每小时") }}<input v-model.number="record.hourly_cost" type="number" min="0" step="1" /></label></div><label class="record-note">{{ uiText("对照口径与记录依据") }}<textarea v-model="record.comparison_note" rows="2" :placeholder="uiText('例如：相同范围、同样的指标与输出要求；记录日期、操作人员与计时方法。')" /></label><div class="evidence-values"><div><small>{{ uiText("时间减少比例") }}</small><b>{{ uiText(reduction==null?'—':format(reduction,1)+'%') }}</b></div><div><small>{{ uiText(record.repetitions||'N') }}{{ uiText(" 次任务的工时差") }}</small><b>{{ uiText(hours==null?'—':format(hours,2)+'小时') }}</b></div><div><small>{{ uiText("按人工单价假设折算") }}</small><b>{{ uiText(cost==null?'—':format(cost,2)+'元') }}</b></div></div><p class="evaluation-note">{{ uiText("未提供正数用时、整数对照次数和口径说明时，不计算效益。负值如实表示系统流程耗时更多。费用是人工单价假设下的折算，不是已实现利润。") }}</p></section>
   <section id="evaluation-samples" class="evaluation-card"><div class="evaluation-card-head"><div><span class="evaluation-label">{{ uiText("02 / 独立样本复核") }}</span><h3>{{ uiText("把规则判定与独立参考逐项对照") }}</h3><p>{{ uiText(run.validation_sampling) }}</p></div><a-button @click="exportCsv"><DownloadOutlined />{{ uiText("核验表 CSV") }}</a-button></div><label class="record-note">{{ uiText("独立参考依据") }}<textarea v-model="record.reference_note" rows="2" :placeholder="uiText('填写现场核验、独立标注或参考成果的判定依据；不能仅以系统自己的评分作为真值。')" /></label><div v-if="compact" class="sample-card-list"><article v-for="cell in mobileCandidates" :key="cell.id" class="sample-card"><header><router-link :to="{name:'checkup',query:{id:run.id,cell:cell.id}}">{{uiText(cell.name)}} <ArrowRightOutlined/></router-link><b>{{uiText(format(cell.score))}}<small>{{ uiText("场景值") }}</small></b></header><div class="sample-rule"><span>{{ uiText("系统规则判定") }}</span><strong :class="{flag:cell.predicted_issue}">{{uiText(cell.predicted_issue?'需关注':'非关注')}}</strong></div><label>{{ uiText("独立参考判定") }}<select v-model="record.labels[cell.id]" :aria-label="uiText(`${cell.name}独立参考判定`)"><option :value="undefined">{{ uiText("未核验") }}</option><option value="issue">{{ uiText("参考：需关注") }}</option><option value="clear">{{ uiText("参考：非关注") }}</option></select></label></article><p v-if="!candidates.length" class="evaluation-note">{{ uiText("当前任务没有可复核样本。") }}</p><nav v-if="candidates.length" class="sample-pagination" :aria-label="uiText('样本复核翻页')"><button type="button" :disabled="samplePage<=1" :aria-label="uiText('上一组样本')" @click="samplePage--"><LeftOutlined/></button><span>{{uiText(samplePage)}} / {{uiText(samplePages)}}<small>{{ uiText("共 ") }}{{uiText(candidates.length)}}{{ uiText(" 个样本 · 已核验 ") }}{{uiText(matrix.n)}}</small></span><button type="button" :disabled="samplePage>=samplePages" :aria-label="uiText('下一组样本')" @click="samplePage++"><RightOutlined/></button></nav></div><div v-else class="validation-table-wrap"><table class="validation-table"><thead><tr><th>{{ uiText("空间单元") }}</th><th>{{ uiText("场景值") }}</th><th>{{ uiText("系统规则判定") }}</th><th>{{ uiText("独立参考判定") }}</th></tr></thead><tbody><tr v-for="cell in candidates" :key="cell.id"><td><router-link :to="{name:'checkup',query:{id:run.id,cell:cell.id}}">{{ uiText(cell.name) }} ↗</router-link></td><td>{{ uiText(format(cell.score)) }}</td><td><span :class="{flag:cell.predicted_issue}">{{ uiText(cell.predicted_issue?'需关注':'非关注') }}</span></td><td><select v-model="record.labels[cell.id]" :aria-label="uiText(`${cell.name}独立参考判定`)"><option :value="undefined">{{ uiText("未核验") }}</option><option value="issue">{{ uiText("参考：需关注") }}</option><option value="clear">{{ uiText("参考：非关注") }}</option></select></td></tr></tbody></table></div><div class="matrix-grid"><div><small>{{ uiText("已核验样本") }}</small><b>{{ uiText(matrix.n) }}</b></div><div><small>{{ uiText("样本一致率") }}</small><b>{{ uiText(matrix.accuracy==null?'—':format(matrix.accuracy*100,1)+'%') }}</b></div><div><small>Precision</small><b>{{ uiText(matrix.precision==null?'—':format(matrix.precision*100,1)+'%') }}</b></div><div><small>Recall</small><b>{{ uiText(matrix.recall==null?'—':format(matrix.recall*100,1)+'%') }}</b></div><div><small>F1</small><b>{{ uiText(matrix.f1==null?'—':format(matrix.f1,3)) }}</b></div></div><div class="confusion-caption"><span>TP {{ uiText(matrix.tp) }}</span><span>FP {{ uiText(matrix.fp) }}</span><span>FN {{ uiText(matrix.fn) }}</span><span>TN {{ uiText(matrix.tn) }}</span></div><p class="evaluation-note">{{ uiText("未写独立参考依据时不计算一致性；零分母显示“—”。当前样本是评分两端分层抽取，不能把样本一致率宣称为全市总体诊断精度。") }}</p></section>
   <section id="evaluation-export" class="evaluation-card evidence-export"><div><CheckCircleOutlined /><h3>{{ uiText("把实证记录附入任务成果") }}</h3><p>{{ uiText("记录保存在当前浏览器；可导出为独立记录或合并进完整任务报告。") }}</p></div><div><a-button type="primary" @click="save"><SaveOutlined />{{ uiText("保存实证记录") }}</a-button><a-button @click="exportEvaluation">{{ uiText("导出对照 JSON") }}</a-button><a-button @click="exportTask(run,'html',evaluation)">{{ uiText("可打印成果报告") }}</a-button><a-button @click="exportTask(run,'json',evaluation)">{{ uiText("完整任务 JSON") }}</a-button></div></section>
  </template>
 </div>
</template>

<style scoped>
.evaluation-page{display:grid;gap:22px;max-width:1480px;margin:auto;color:var(--ink);font-size:15px}.evaluation-header{display:flex;justify-content:space-between;gap:20px;align-items:center}.evaluation-label{font-size:12px;letter-spacing:.05em;color:var(--gold)}.evaluation-header h2{margin:8px 0;font-size:28px}.evaluation-header p{margin:0;color:var(--muted);font-size:14px}.requirement-map{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}.requirement-map article{display:flex;flex-direction:column;padding:17px;border:1px solid var(--line);border-radius:16px;background:var(--paper)}.requirement-map article>span{color:var(--gold);font-size:14px;font-weight:600}.requirement-map p{font-size:12px;color:var(--muted);line-height:1.8;margin:10px 0 15px}.requirement-map button,.requirement-map article>small{border:0;background:none;color:var(--teal);font-size:12px;margin-top:auto;text-align:left;padding:0;line-height:1.6}.requirement-map button{cursor:pointer;display:flex;justify-content:space-between;gap:8px}.evaluation-card{padding:24px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--paper)}.evaluation-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:20px}.evaluation-card h3{margin:5px 0;font-size:21px}.evaluation-card-head p{font-size:13px;line-height:1.8;color:var(--muted);margin:6px 0 0;max-width:880px}.evaluation-empty{display:grid;justify-items:center;gap:12px;padding:35px;text-align:center}.evaluation-empty>.anticon{font-size:32px;color:var(--gold)}.evaluation-empty p{font-size:14px;color:var(--muted);margin:0}.task-binding{display:grid;grid-template-columns:1.3fr 1fr 1.2fr .8fr;gap:18px}.task-binding small{display:block;font-size:12px;color:var(--muted)}.task-binding b{display:block;font-size:14px;margin-top:5px}.time-inputs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.time-inputs label,.record-note{display:grid;gap:9px;font-size:13px;color:var(--muted)}.time-inputs input,.record-note textarea,.validation-table select{width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:10px;min-height:42px;font-size:15px;color:var(--ink);background:var(--canvas)}.record-note{margin-top:18px}.record-note textarea{resize:vertical;line-height:1.7}.evidence-values{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:20px}.evidence-values>div,.matrix-grid>div{padding:17px;border-radius:12px;background:var(--soft)}.evidence-values small,.matrix-grid small{font-size:12px;color:var(--muted)}.evidence-values b,.matrix-grid b{display:block;font-size:28px;font-weight:500;color:var(--teal);line-height:1.5;font-variant-numeric:tabular-nums}.evaluation-note{font-size:12px;color:var(--muted);line-height:1.8;margin:16px 0 0}.validation-table-wrap{overflow:auto;max-height:480px;margin-top:20px;border:1px solid var(--line);border-radius:12px}.validation-table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:13px}.validation-table td,.validation-table th{text-align:left;padding:11px 14px;border-bottom:1px solid var(--line)}.validation-table th{position:sticky;top:0;background:var(--soft);font-size:12px;color:var(--muted);font-weight:500}.validation-table select{font-size:13px;min-width:140px}.validation-table .flag{color:var(--teal)}.matrix-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:18px}.matrix-grid b{font-size:25px}.confusion-caption{display:flex;gap:20px;flex-wrap:wrap;margin-top:12px;font-size:12px;color:var(--muted)}.evidence-export{display:flex;align-items:center;justify-content:space-between;gap:24px}.evidence-export>div:first-child>.anticon{font-size:22px;color:var(--gold)}.evidence-export p{font-size:13px;color:var(--muted);margin:7px 0 0}.evidence-export>div:last-child{display:flex;flex-wrap:wrap;gap:10px;max-width:490px}
@media(max-width:1100px){.requirement-map{grid-template-columns:repeat(3,minmax(0,1fr))}.task-binding{grid-template-columns:1fr 1fr}.time-inputs{grid-template-columns:1fr 1fr}.evidence-export{align-items:flex-start;flex-direction:column}}
@media(max-width:700px){.evaluation-header,.evaluation-card-head{flex-direction:column;align-items:flex-start}.evaluation-header h2{font-size:24px}.requirement-map{grid-template-columns:1fr 1fr}.requirement-map article{padding:14px}.evaluation-card{padding:18px}.evaluation-card h3{font-size:19px}.evidence-values{grid-template-columns:1fr}.matrix-grid{grid-template-columns:1fr 1fr}.evidence-values b{font-size:26px}.task-binding{gap:15px}.time-inputs{gap:12px}.time-inputs label{font-size:12px}.record-note textarea{font-size:14px}.validation-table td,.validation-table th{padding:9px 11px}}
@media(max-width:380px){.requirement-map{grid-template-columns:1fr}.time-inputs{grid-template-columns:1fr}}

.evaluation-page{width:100%;min-width:0;grid-template-columns:minmax(0,1fr)}
.evaluation-page>*,.evaluation-card>*,.evaluation-card-head>*,.task-binding>*,.time-inputs>*,.evidence-export>div{min-width:0}
.evaluation-header>div{min-width:0}.evaluation-header>.ant-btn{flex-shrink:0}
.evaluation-page h2,.evaluation-page h3,.evaluation-page p,.task-binding b{overflow-wrap:anywhere}
.evaluation-methods{min-width:0;border:1px solid var(--line);border-radius:18px;background:var(--paper)}
.evaluation-methods>summary{display:flex;align-items:center;gap:10px;min-height:52px;padding:14px 18px;list-style:none;cursor:pointer;color:var(--gold);font-size:14px}
.evaluation-methods>summary::-webkit-details-marker{display:none}
.evaluation-methods>summary b{font-weight:550}.evaluation-methods>summary small{margin-left:auto;font-size:12px;color:var(--muted)}
.evaluation-methods>summary>.anticon:last-child{transition:transform .2s;font-size:11px}
.evaluation-methods[open]>summary>.anticon:last-child{transform:rotate(180deg)}
.evaluation-methods .requirement-map{padding:0 14px 14px}
.evaluation-methods .requirement-map article{background:var(--canvas)}
.evaluation-jumps{display:flex;gap:7px;flex-wrap:wrap}
.evaluation-jumps a{display:flex;align-items:center;justify-content:center;min-height:40px;padding:9px 15px;border:1px solid var(--line);border-radius:12px;background:var(--paper);color:var(--teal);font-size:13px;text-decoration:none}
.evaluation-card{min-width:0;max-width:100%;scroll-margin-top:90px}
.evaluation-task-select{width:min(360px,100%);max-width:100%;flex-shrink:0}
.task-binding{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1.2fr) minmax(0,.8fr)}
.time-inputs{grid-template-columns:repeat(4,minmax(0,1fr))}
.time-inputs input,.record-note textarea,.validation-table select{min-width:0;max-width:100%;font:inherit;font-size:15px;min-height:44px}
.evidence-values{grid-template-columns:repeat(3,minmax(0,1fr))}
.evidence-values>div,.matrix-grid>div{min-width:0}
.evidence-values b,.matrix-grid b{overflow-wrap:anywhere}
.validation-table-wrap{min-width:0;max-width:100%;scrollbar-width:thin}
.validation-table{table-layout:fixed;white-space:normal}
.validation-table th:nth-child(1){width:36%}.validation-table th:nth-child(2){width:12%}.validation-table th:nth-child(3){width:20%}.validation-table th:nth-child(4){width:32%}
.validation-table td{overflow-wrap:anywhere;vertical-align:middle}
.validation-table a,.validation-table a:visited{color:var(--teal);text-decoration:none;line-height:1.6}
.validation-table a:hover,.sample-card header>a:hover{text-decoration:underline}
.validation-table select{min-width:0;padding:9px 6px;min-height:44px}
.matrix-grid{grid-template-columns:repeat(5,minmax(0,1fr))}
.evidence-export>div:last-child{width:100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.evidence-export .ant-btn{min-width:0;min-height:44px;white-space:normal;height:auto}
.sample-card-list{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:18px}
.sample-card{min-width:0;padding:14px;border:1px solid var(--line);border-radius:15px;background:var(--canvas)}
.sample-card header{display:flex;align-items:flex-start;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--line)}
.sample-card header>a{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.6;font-size:14px;color:var(--ink)}
.sample-card header>a{text-decoration:none}
.sample-card header>a>.anticon{font-size:11px;color:var(--gold)}
.sample-card header>b{flex-shrink:0;color:var(--teal);font-size:24px;font-weight:550;line-height:1.2;text-align:right}
.sample-card header small{display:block;margin-top:5px;font-size:10px;font-weight:400;color:var(--muted)}
.sample-rule{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;color:var(--muted);font-size:12px}
.sample-rule strong{font-weight:500;color:var(--muted);padding:4px 8px;border-radius:7px;background:var(--soft)}
.sample-rule .flag{color:var(--teal)}
.sample-card label{display:grid;grid-template-columns:90px minmax(0,1fr);align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.sample-card select{width:100%;min-width:0;min-height:44px;border:1px solid var(--line);border-radius:10px;padding:8px;color:var(--ink);background:var(--paper);font-size:16px}
.sample-pagination{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0}
.sample-pagination button{display:grid;place-items:center;min-width:44px;min-height:44px;border:1px solid var(--line);border-radius:12px;color:var(--teal);background:var(--soft);cursor:pointer}
.sample-pagination button:disabled{opacity:.35;cursor:not-allowed}
.sample-pagination>span{text-align:center;font-size:14px;color:var(--ink)}
.sample-pagination small{display:block;margin-top:5px;font-size:11px;color:var(--muted)}
@media(max-width:1100px){.task-binding,.time-inputs{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:701px) and (max-width:1100px){.evaluation-card-head{flex-wrap:wrap}.evaluation-task-select{width:min(340px,100%)}.validation-table td,.validation-table th{padding:10px 9px}}
@media(max-width:700px){
 .evaluation-page{gap:16px}.evaluation-header{gap:13px}.evaluation-header h2{font-size:23px;line-height:1.4}.evaluation-header p{line-height:1.7;font-size:13px}
 .evaluation-methods>summary{gap:7px;padding:13px 14px;font-size:13px}.evaluation-methods>summary small{font-size:10px}
 .evaluation-jumps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}.evaluation-jumps a{padding:9px 3px;font-size:12px;border-radius:10px;min-height:44px}
 .evaluation-card{padding:16px;border-radius:19px}.evaluation-card-head{gap:13px;margin-bottom:16px;width:100%;align-items:stretch}.evaluation-card-head h3{line-height:1.5;font-size:19px}.evaluation-card-head p{line-height:1.75;font-size:13px}
 .evaluation-task-select{width:100%}.task-binding{gap:15px 10px}.task-binding b{line-height:1.6;font-size:13px}.task-binding small{font-size:11px}
 .time-inputs{gap:14px 10px}.time-inputs label{line-height:1.6}.time-inputs input,.record-note textarea{font-size:16px;min-height:46px}
 .evidence-values{grid-template-columns:minmax(0,1fr);gap:8px;margin-top:16px}.evidence-values>div{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px}.evidence-values small{font-size:12px}.evidence-values b{font-size:23px;flex-shrink:0}
 .matrix-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.matrix-grid>div{padding:12px}.matrix-grid>div:last-child{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between}.matrix-grid b{font-size:24px}
 .evidence-export{gap:17px}.evidence-export>div:last-child{max-width:none;gap:8px}.evidence-export .ant-btn{font-size:13px;padding:10px 6px}.evidence-export p{line-height:1.8}
 .evaluation-note{font-size:12px;line-height:1.8}.record-note{line-height:1.6}
}
@media(max-width:380px){.time-inputs{grid-template-columns:minmax(0,1fr)}.requirement-map{grid-template-columns:minmax(0,1fr)}}
</style>
