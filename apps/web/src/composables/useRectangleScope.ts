import {computed,ref,onMounted,onBeforeUnmount} from 'vue'
import {notify} from '../services/uiFeedback'
type Point={lon:number;lat:number}
export function useRectangleScope(done?:()=>void){
 const drawing=ref(false),corners=ref<Point[]>([]),cursor=ref<Point>()
 let previous:Point[]=[]
 const geometry=computed(()=>{
  const a=corners.value[0],b=corners.value[1]||(drawing.value?cursor.value:undefined)
  if(!a||!b||Math.abs(a.lon-b.lon)<.00002||Math.abs(a.lat-b.lat)<.00002)return undefined
  const w=Math.min(a.lon,b.lon),e=Math.max(a.lon,b.lon),s=Math.min(a.lat,b.lat),n=Math.max(a.lat,b.lat)
  return {type:'Polygon',coordinates:[[[w,s],[e,s],[e,n],[w,n],[w,s]]]}
 })
 function clear(){drawing.value=false;corners.value=[];cursor.value=undefined}
 function begin(){previous=corners.value.length===2?corners.value.map(p=>({...p})):[];clear();drawing.value=true}
 function cancel(){if(!drawing.value)return;drawing.value=false;corners.value=previous;cursor.value=undefined;previous=[]}
 function undo(){if(drawing.value){corners.value=[];cursor.value=undefined}}
 function keydown(event:KeyboardEvent){
  if(!drawing.value||event.defaultPrevented||(event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]'))return
  if(event.key==='Escape'){event.preventDefault();cancel();notify('已取消当前框选','info')}
  else if(event.key==='Backspace'||((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z')){event.preventDefault();undo();notify('已撤回起点，请重新选取','info')}
 }
 onMounted(()=>window.addEventListener('keydown',keydown))
 onBeforeUnmount(()=>window.removeEventListener('keydown',keydown))
 function pick(p:Point){
  if(!drawing.value)return
  if(!corners.value.length){corners.value=[p];cursor.value=p;return}
  const a=corners.value[0]
  if(Math.abs(a.lon-p.lon)<.00002||Math.abs(a.lat-p.lat)<.00002)return
  corners.value=[a,p];drawing.value=false;cursor.value=undefined;done?.()
 }
 function move(p:Point){if(drawing.value)cursor.value=p}
 return {drawing,corners,geometry,begin,clear,cancel,undo,pick,move}
}
