import { BUSINESS_API } from './api'
import {locale,tr,trHtml} from '../i18n'
import {notify} from './uiFeedback'
async function request(path: string, body?: unknown) {
  let response:Response
  try{response = await fetch(`${BUSINESS_API}/api/checkup/${path}`, body === undefined ? undefined : {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body),
  })}catch{throw new Error('暂时无法连接分析服务，请稍后重试')}
  let data:any
  try{data=await response.json()}catch{throw new Error('分析服务未返回完整结果，请稍后重试')}
  if (!response.ok || !data || data.error) throw new Error(data?.error || '本次分析请求未完成，请重试')
  return data
}
export const checkupApi = {
  catalog: () => request('catalog'), recent: () => request('runs'),
  get: (id: string) => request(`run?id=${encodeURIComponent(id)}`),
  run: (body: unknown) => request('run', body),
  compare: (id: string, alternatives: unknown[]) => request('compare', {id, alternatives}),
  explain: (id: string,cell?:string) => request('explain', {id,cell}),
  unit: (id:string,cell:string)=>request(`unit?id=${encodeURIComponent(id)}&cell=${encodeURIComponent(cell)}`),
}
export const format = (value: unknown, digits = 2) => value != null && Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : '—'
export const number = (value: unknown) => value == null ? '—' : Number(value).toLocaleString(locale.value==='en'?'en-US':'zh-CN')
export const date = (value: string) => new Date(value).toLocaleString(locale.value==='en'?'en-GB':'zh-CN',{timeZone:'Asia/Shanghai',hour12:false})
export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content],{type}))
  const link = document.createElement('a'); link.href = url; link.download = tr(name); link.click()
  notify(`已发起下载：${name}`)
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
const escape = (value: unknown) => String(value ?? '—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
export function exportTask(run: any, type: 'json'|'html', evaluation?: unknown) {
  const body = {...run, evaluation: evaluation || null, report_exported_at: new Date().toISOString()}
  if (type === 'json') return download('遥知脉象_体检任务报告.json',JSON.stringify(body,null,2),'application/json')
  const gridRows = (run.priorities || []).map((row:any)=>`<tr><td>${escape(row.name)}</td><td>${escape(row.score)}</td><td>${escape(row.sample_count)}</td><td>${row.review?'需优先复核':'样本满足规则'}</td></tr>`).join('')
  const metrics = (run.metrics || []).map((row:any)=>`<tr><td>${escape(row.name)}</td><td>${format(row.weight*100,0)}%</td><td>${format(row.score)}</td><td>${format(row.weighted_deficit,3)}</td><td>${format(row.available_percent,1)}%</td></tr>`).join('')
  const plans = (run.comparisons || []).map((row:any)=>`<tr><td>${escape(row.name)}</td><td>${format(row.avg_before,3)}</td><td>${format(row.avg_after,3)}</td><td>${format(row.delta,3)}</td><td>${escape(row.issue_reduction)}</td></tr>`).join('')
  const unitEvidence = Object.values(run.unit_evidence || {}).map((u:any)=>`<h3>${escape(u.name)}</h3><p>公共空间 ${format(u.statistics.space_score)} / 5；空气环境 ${format(u.statistics.air_score)} / 5；估计人口 ${number(u.context.population)}；服务地点 ${number(u.context.pois)}；绿地面 ${format(u.context.green_km2,3)} km²。</p><p>${escape(u.flags.map((f:any)=>f.title+'：'+f.detail).join('；'))}</p><p>${escape(run.unit_ai?.[u.id]?.answer || '尚未请求该单元的AI解读')}</p>`).join('')
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(run.name)} · 遥知脉象</title><style>body{max-width:1000px;margin:40px auto;padding:0 24px;font:15px/1.8 system-ui;color:#30251f}h1{font-size:30px}h2{margin-top:32px;color:#974a2b}p{white-space:pre-wrap}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:9px;text-align:left}small{color:#756859}.kpis{display:flex;gap:28px;padding:18px;background:#f5eee6}.kpis b{font-size:25px}pre{white-space:pre-wrap;font-size:12px}@media print{body{margin:0;max-width:none}h2{break-after:avoid}tr{break-inside:avoid}}</style><header><small>遥知脉象 / 空天地协同城市智能体检</small><h1>${escape(run.name)}</h1><p>${escape(run.scene_name)} · ${escape(run.scope_name)}<br>任务生成：${escape(date(run.created_at))}</p></header><div class="kpis"><span>场景值 <b>${format(run.summary.average)}</b></span><span>关注网格 <b>${number(run.summary.issue_cells)}</b></span><span>范围 <b>${format(run.summary.area_km2)}</b> km²</span></div><h2>一、诊断结论</h2><p>${escape(run.rule_answer)}</p><p>${escape(run.ai_explanation?.answer || '')}</p><h2>二、诊断方法与指标贡献</h2><p>关注线 ${escape(run.config.threshold)}；网格尺度 ${escape(run.config.cell_size_m)}米；最少街段样本 ${escape(run.config.min_samples)}。${escape(run.summary.basis)}</p><table><tr><th>指标</th><th>权重</th><th>均分</th><th>距满分加权差距</th><th>可用比例</th></tr>${metrics}</table><h2>三、复核优先单元</h2><table><tr><th>观察单元</th><th>场景值</th><th>样本</th><th>复核提示</th></tr>${gridRows}</table><h2>四、同域方案比较</h2><table><tr><th>方案</th><th>基线</th><th>情景</th><th>变化</th><th>低值减少</th></tr>${plans}</table><p>服务供给方案的低值数是观察单元数；其他场景是街段数。方案差值属于规则情景，不是工程成效。</p><h2>五、所选单元联合证据与AI解读</h2>${unitEvidence || '<p>尚未选取单元读取联合证据。</p>'}<h2>六、实证对照与限制</h2><pre>${escape(evaluation ? JSON.stringify(evaluation,null,2) : '尚未附加人工对照与独立样本核验，不能报告效率节省或诊断准确率。')}</pre><p>${escape(run.limitations.join('\n'))}</p><p>${escape(run.context?.note || '')}</p><small>任务耗时 ${escape(run.elapsed_ms)} ms（后端计算，不代表完整人工诊断工时）；引擎 ${escape(run.engine)}。可用浏览器打印功能保存为 PDF。报告中的完整任务配置与空间范围见配套 JSON。</small></html>`
  download('遥知脉象_体检任务报告.html',trHtml(html).replace('lang="zh-CN"',`lang="${locale.value==='en'?'en':'zh-CN'}"`),'text/html;charset=utf-8')
}
