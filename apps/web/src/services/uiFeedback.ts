import {ref} from 'vue'

export type NoticeKind='success'|'info'|'warning'|'error'
export const notices=ref<Array<{id:number;text:string;kind:NoticeKind}>>([])
let serial=0
const timers=new Map<number,ReturnType<typeof setTimeout>>()
export function dismissNotice(id:number){
 clearTimeout(timers.get(id));timers.delete(id)
 notices.value=notices.value.filter(n=>n.id!==id)
}
export function notify(text:string,kind:NoticeKind='success'){
 const duplicate=notices.value.find(n=>n.text===text&&n.kind===kind)
 if(duplicate)dismissNotice(duplicate.id)
 const id=++serial
 notices.value.push({id,text,kind})
 if(notices.value.length>3)dismissNotice(notices.value[0]!.id)
 timers.set(id,setTimeout(()=>dismissNotice(id),kind==='error'?7000:3800))
}
export function readSession<T>(key:string,fallback:T):T{
 try{return JSON.parse(sessionStorage.getItem(key)||'null')??fallback}catch{return fallback}
}
export function writeSession(key:string,value:unknown){
 try{sessionStorage.setItem(key,JSON.stringify(value))}catch{/* UI preferences must not block analysis. */}
}
