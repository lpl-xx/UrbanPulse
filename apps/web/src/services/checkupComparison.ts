export function signedChange(value:unknown,digits=3){
 if(value==null||!Number.isFinite(Number(value)))return '—'
 const n=Number(value);return `${n>0?'+':''}${n.toFixed(digits)}`
}
export function comparisonScale(plans:any[]=[]){
 const values=plans.flatMap(p=>[p.delta,...(p.map_features?.features||[]).map((f:any)=>f.properties?.score_delta)])
 const peak=Math.max(0,...values.filter(v=>v!=null&&Number.isFinite(Number(v))).map(v=>Math.abs(Number(v))))
 const step=peak<=.5?.05:peak<=2?.25:1
 return Math.max(.1,Math.ceil((peak-1e-9)/step)*step)
}
export function gainColor(value:unknown,scale:number){
 if(value==null||!Number.isFinite(Number(value)))return '#777269'
 const n=Number(value),ratio=Math.max(0,Math.min(1,Math.abs(n)/Math.max(.001,scale)))
 const stops=n<0?[[109,107,97],[151,160,166],[112,140,163]]:[[109,107,97],[209,169,110],[225,129,88]]
 const index=ratio<.5?0:1,t=ratio<.5?ratio*2:(ratio-.5)*2
 return '#'+stops[index]!.map((v,i)=>Math.round(v+(stops[index+1]![i]!-v)*t).toString(16).padStart(2,'0')).join('')
}
