<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue'
const props=withDefaults(defineProps<{mode?:string;paused?:boolean}>(),{mode:'joint',paused:false})
const illustration=ref<SVGSVGElement>(),inView=ref(false),pageVisible=ref(true)
let visibilityObserver:IntersectionObserver|undefined
const updateVisibility=()=>{pageVisible.value=!document.hidden}
onMounted(()=>{
 updateVisibility()
 document.addEventListener('visibilitychange',updateVisibility)
 visibilityObserver=new IntersectionObserver(([entry])=>{inView.value=Boolean(entry?.isIntersecting)},{threshold:.05})
 if(illustration.value)visibilityObserver.observe(illustration.value)
})
onBeforeUnmount(()=>{visibilityObserver?.disconnect();document.removeEventListener('visibilitychange',updateVisibility)})
// A deliberately schematic neighbourhood, not measured city geometry.
const project=(x:number,y:number,z=0)=>[484+(x-y)*.88,66+(x+y)*.43-z]
const points=(p:number[][])=>p.map(v=>project(v[0]!,v[1]!,v[2]||0).join(',')).join(' ')
const block=(x:number,y:number,w:number,d:number,h:number)=>({
 top:points([[x,y,h],[x+w,y,h],[x+w,y+d,h],[x,y+d,h]]),
 front:points([[x,y+d,0],[x+w,y+d,0],[x+w,y+d,h],[x,y+d,h]]),
 side:points([[x+w,y,0],[x+w,y+d,0],[x+w,y+d,h],[x+w,y,h]])
})
const plots=[
 [28,25,43,34,37],[88,25,40,39,60],[30,83,35,29,31],[87,86,46,25,44],
 [188,24,46,35,83],[254,26,50,42,43],[190,85,39,29,48],[252,91,55,26,65],
 [366,23,33,40,40],[417,30,40,34,94],[471,29,40,36,59],[368,87,42,29,54],[430,88,30,28,34],[480,91,35,25,36],
 [187,162,44,38,46],[254,159,48,38,103],[188,223,41,48,71],[250,220,55,33,52],
 [370,164,45,40,67],[438,163,63,29,35],[374,227,34,42,50],[435,220,32,44,85],[482,230,30,35,42],
 [28,329,40,39,33],[88,330,44,37,53],[191,327,45,48,61],[251,331,51,29,35],
 [370,328,51,35,46],[442,330,63,45,58]
].map((v,i)=>({id:i,x:v[0]!,y:v[1]!,w:v[2]!,d:v[3]!,h:v[4]!,...block(v[0]!,v[1]!,v[2]!,v[3]!,v[4]!)})).sort((a,b)=>(a.x+a.y)-(b.x+b.y))
const park=points([[22,155],[142,155],[142,278],[22,278]])
const ground=block(-14,-13,559,425,14)
const roadLines=[[[159,0],[159,400]],[[335,0],[335,400]],[[0,135],[530,135]],[[0,300],[530,300]]]
const road=(p:number[][])=>points(p)
const routePath=`M ${project(0,300)} L ${project(159,300)} L ${project(159,135)} L ${project(530,135)}`
const trees=Array.from({length:18},(_,i)=>{const x=36+(i%4)*28,y=170+Math.floor(i/4)*23;const p=project(x,y,15);return{x:p[0],y:p[1],r:7+(i%3)*1.6}})
// Stable illustration groups express each topic; they are not diagnostic results.
const topicBuildings={space:[14,16,24],environment:[4,15,21],services:[7,19,26]}
const focus=computed(()=>props.mode==='joint'?[16,15,19]:topicBuildings[props.mode as keyof typeof topicBuildings]||[])
const spaceActive=computed(()=>props.mode==='joint'||props.mode==='space')
const airActive=computed(()=>props.mode==='joint'||props.mode==='environment')
const pin=(x:number,y:number)=>{const p=project(x,y,0);return`translate(${p[0]},${p[1]})`}
</script>

<template>
 <svg ref="illustration" viewBox="0 0 1000 580" class="city-illustration" :class="{'motion-paused':paused||!inView||!pageVisible}" aria-hidden="true">
  <defs>
   <filter id="health-ground-shadow" x="-40%" y="-70%" width="180%" height="250%"><feGaussianBlur stdDeviation="19"/></filter>
   <linearGradient id="health-roof" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e3d7c8"/><stop offset="1" stop-color="#c5b6a3"/></linearGradient>
   <linearGradient id="health-selected-roof" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#efb08b"/><stop offset="1" stop-color="#d48d67"/></linearGradient>
   <pattern id="health-grid" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#74604c"/></pattern>
  </defs>
  <rect width="1000" height="580" fill="url(#health-grid)" opacity=".6"/>
  <ellipse class="island-shadow" cx="530" cy="397" rx="325" ry="104" fill="#000000" opacity=".12" filter="url(#health-ground-shadow)"/>
  <g class="island-arrival"><g class="island">
   <polygon :points="ground.front" fill="#594a3c" transform="translate(0,24)"/><polygon :points="ground.side" fill="#3a3027" transform="translate(0,24)"/>
   <polygon :points="points([[-14,-13],[545,-13],[545,412],[-14,412]])" fill="#4b4034" stroke="#675442" stroke-width="2"/>
   <polygon :points="points([[520,-13],[545,-13],[545,412],[520,412]])" fill="#77756e"/>
   <path :d="`M ${project(532,-13)} L ${project(532,412)}`" stroke="#a39b8b" stroke-width="2" fill="none"/>
   <polygon :points="park" :fill="spaceActive?'#898464':'#68664d'" class="park"/>
   <polygon :points="points([[49,181],[112,181],[112,245],[49,245]])" fill="#767255" stroke="#9a8e6b" stroke-width="3"/>
   <path v-for="(r,i) in roadLines" :key="i" :d="`M ${road(r).split(' ').join(' L ')}`" stroke="#91816b" stroke-width="18" fill="none"/>
   <path v-for="(r,i) in roadLines" :key="`center-${i}`" :d="`M ${road(r).split(' ').join(' L ')}`" stroke="#c1ac8e" stroke-width="1" stroke-dasharray="4 6" fill="none"/>
   <path :d="routePath" stroke="#e7a17f" :opacity="spaceActive ? .9 : .25" stroke-width="5" fill="none" class="health-route"/>
   <g class="street-flow" fill="none" stroke-linecap="round">
    <path v-for="(r,i) in roadLines" :key="`flow-${i}`" :d="`M ${road(r).split(' ').join(' L ')}`" pathLength="100" stroke="#f6ddbc" stroke-width="3" stroke-dasharray="1 49" :style="{'--flow-delay':`${-i*2.7}s`,'--flow-direction':i%2?'reverse':'normal'}"/>
    <path :d="routePath" pathLength="100" class="route-light" stroke="#fff0db" stroke-width="4" stroke-dasharray="5 95" :opacity="spaceActive?1:.25"/>
   </g>
   <g v-for="b in plots" :key="b.id" class="building" :class="{highlight:focus.includes(b.id)}">
    <polygon v-if="focus.includes(b.id)" class="building-halo" :points="points([[b.x-5,b.y-5],[b.x+b.w+5,b.y-5],[b.x+b.w+5,b.y+b.d+5],[b.x-5,b.y+b.d+5]])" fill="#e7a17f" fill-opacity=".16" stroke="#e7a17f" stroke-width="1.5"/>
    <polygon :points="b.front" :fill="focus.includes(b.id)?'#d2946c':'#b4a491'"/>
    <polygon :points="b.side" :fill="focus.includes(b.id)?'#a76b48':'#877764'"/>
    <polygon :points="b.top" :fill="focus.includes(b.id)?'url(#health-selected-roof)':'url(#health-roof)'" stroke="#f5e4ce60" stroke-width=".7"/>
    <polygon :points="points([[b.x+5,b.y+5,b.h+.5],[b.x+b.w-5,b.y+5,b.h+.5],[b.x+b.w-5,b.y+b.d-5,b.h+.5],[b.x+5,b.y+b.d-5,b.h+.5]])" fill="none" stroke="#7a6854" stroke-opacity=".18" stroke-width="1"/>
    <polygon v-if="focus.includes(b.id)" class="roof-light" :points="b.top" pathLength="100" fill="none" stroke="#ffe4bf" stroke-width="2" stroke-linejoin="round" stroke-dasharray="18 82" :style="{'animation-delay':`${-b.id*.4}s`}"/>
    <path v-for="floor in Math.min(4,Math.floor(b.h/17))" :key="floor" :d="`M ${project(b.x+b.w,b.y+4,floor*13)} L ${project(b.x+b.w,b.y+b.d-4,floor*13)}`" stroke="#d4c3aa" stroke-opacity=".45" stroke-width="1.2"/>
   </g>
   <g v-for="(t,i) in trees" :key="`tree-${i}`"><ellipse :cx="t.x!+5" :cy="t.y!+17" :rx="t.r" ry="4" fill="#1c1916" opacity=".12"/><path :d="`M ${t.x} ${t.y} v 17`" stroke="#8d805d" stroke-width="2"/><circle :cx="t.x" :cy="t.y" :r="t.r" fill="#8a8764"/><circle :cx="t.x!-2" :cy="t.y!-3" :r="t.r*.72" fill="#a79b73"/></g>
   <g class="air-lines" fill="none" stroke="#cdb48c" :stroke-width="airActive?2.3:1" stroke-linecap="round" :opacity="airActive?.8:.15"><path pathLength="100" d="M455 142q60-38 135-6t130-16"/><path pathLength="100" d="M465 151q50-26 111-2t115-6"/><path pathLength="100" d="M503 122q39-20 80-2"/></g>
   <g v-for="(position,i) in [[159,135],[335,300],[335,135]]" :key="`pin-${i}`" :transform="pin(position[0]!,position[1]!)" class="map-node" :class="{service:mode==='services'}" :style="{'--node-delay':`${-i*1.2}s`}"><ellipse rx="18" ry="8" fill="#d3956c" opacity=".13"/><ellipse class="node-ring" rx="18" ry="8" fill="none" stroke="#e7a17f" stroke-width="1"/><path d="M0 0v-40" stroke="#dca27a" stroke-width="1.5"/><g class="node-head"><circle cy="-43" r="12" fill="#e7a17f" opacity=".12"/><circle cy="-43" r="7" fill="#e7a17f" stroke="#eed5bb" stroke-width="3"/></g></g>
  </g></g>
 </svg>
</template>

<style scoped>
.city-illustration{display:block;width:100%;height:100%;overflow:visible}.building polygon,.park,.health-route{transition:fill .5s,opacity .5s}.building-halo{animation:health-halo 3s ease-in-out infinite}.node-ring{transform-box:fill-box;transform-origin:center;animation:health-ring 3s ease-out infinite;animation-delay:var(--node-delay)}.air-lines{animation:health-air 6s ease-in-out infinite}.island-arrival{animation:health-arrive .9s cubic-bezier(.16,1,.3,1) both}.island{animation:health-float 7s ease-in-out infinite}.island-shadow{transform-box:fill-box;transform-origin:center;animation:health-shadow 7s ease-in-out infinite}.street-flow path{animation:health-flow 12s linear infinite;animation-delay:var(--flow-delay,0s);animation-direction:var(--flow-direction,normal)}.street-flow .route-light{animation-duration:5.5s}.roof-light{animation:health-flow 7s linear infinite}.node-head{animation:health-node 3.8s ease-in-out infinite;animation-delay:var(--node-delay)}.air-lines path{stroke-dasharray:65 35;animation:health-flow 8s linear infinite}.air-lines path:nth-child(2){animation-delay:-3s}.air-lines path:nth-child(3){animation-delay:-5s}.service circle{fill:#e7a17f}.service .node-ring{stroke-width:2}.motion-paused,.motion-paused *{animation-play-state:paused!important}
@keyframes health-float{0%,100%{transform:translateY(2px)}50%{transform:translateY(-8px)}}
@keyframes health-shadow{50%{transform:scale(.96);opacity:.08}}
@keyframes health-flow{to{stroke-dashoffset:-100}}
@keyframes health-node{50%{transform:translateY(-5px)}}
@keyframes health-halo{50%{stroke-opacity:.4;fill-opacity:.07}}
@keyframes health-ring{0%{transform:scale(.7);opacity:.8}85%,100%{transform:scale(1.7);opacity:0}}@keyframes health-air{50%{transform:translate(12px,-3px);opacity:.25}}@keyframes health-arrive{from{opacity:0;transform:translateY(13px)}to{opacity:1;transform:translateY(0)}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
