import {ref,watch} from 'vue'
import english from './en.json'
import urbanpulse from './urbanpulse'

export type Locale='zh'|'en'
// Deliberately not persisted: every fresh page opens in Chinese.
export const locale=ref<Locale>('zh')
export function setLocale(value:Locale){locale.value=value}
const dictionary:Record<string,string>={...english,...urbanpulse}
const escapeRegex=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const fragments=Object.keys(dictionary).filter(k=>k.length>=2).sort((a,b)=>b.length-a.length)
const pattern=new RegExp(fragments.map(escapeRegex).join('|'),'g')
const cache=new Map<string,string>()
/** Presentation only: never changes API identifiers, coordinates or form values. */
export function tr<T>(value:T):T{
 if(locale.value!=='en'||typeof value!=='string'||!/[\u3400-\u9fff]/.test(value)||/ICP备|公网安备/.test(value))return value
 const key=value.replace(/\s+/g,' ').trim()
 let translated=dictionary[key]||cache.get(key)
 if(!translated){
  // Retain source names when no established English name is available.
  if(key.length<45&&/^[\u3400-\u9fff\d·（）()\s-]+(?:路|街|巷|街道|村|大厦|小区|广场|大桥|公园|地铁站)$/.test(key))return value
  translated=key.replace(pattern,word=>` ${dictionary[word]} `)
   .replace(/([\d.,]+)\s*条/g,'$1 segments').replace(/([\d.,]+)\s*栋/g,'$1 buildings')
   .replace(/([\d.,]+)\s*个/g,'$1').replace(/([\d.,]+)\s*处/g,'$1 locations').replace(/([\d.,]+)\s*人/g,'$1 people')
   .replace(/([\d.,]+)\s*秒/g,'$1 s').replace(/([\d.,]+)\s*米/g,'$1 m')
   .replace(/([\d.,]+)\s*分/g,'$1 pts')
   .replace(/，/g,', ').replace(/；/g,'; ').replace(/。/g,'. ').replace(/：/g,': ')
   .replace(/（/g,' (').replace(/）/g,') ').replace(/\s+/g,' ').trim()
  if(cache.size>=3000)cache.clear()
  cache.set(key,translated)
 }
 return ((value.match(/^\s*/)?.[0]||'')+translated+(value.match(/\s*$/)?.[0]||'')) as T
}
export function localizeOptions<T>(items:T):T{
 if(locale.value!=='en'||!Array.isArray(items))return items
 return items.map(item=>{
  if(!item||typeof item!=='object')return typeof item==='string'?tr(item):item
  const copy={...item}
  for(const key of ['label','title','description','name','help'])if(typeof copy[key]==='string')copy[key]=tr(copy[key])
  if(Array.isArray(copy.children))copy.children=localizeOptions(copy.children)
  return copy
 }) as T
}
export function trHtml(value:string){
 if(locale.value!=='en')return value
 if(/^\s*(?:<!doctype|<html)/i.test(value)){
  const doc=new DOMParser().parseFromString(value,'text/html')
  const walker=document.createTreeWalker(doc,NodeFilter.SHOW_TEXT)
  while(walker.nextNode()){const node=walker.currentNode;if(!node.parentElement?.closest('style,script'))node.textContent=tr(node.textContent||'')}
  return '<!doctype html>\n'+doc.documentElement.outerHTML
 }
 const template=document.createElement('template');template.innerHTML=value
 const walker=document.createTreeWalker(template.content,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){const node=walker.currentNode;node.textContent=tr(node.textContent||'')}
 return template.innerHTML
}
watch(locale,value=>{document.documentElement.lang=value==='en'?'en':'zh-CN'},{immediate:true})
