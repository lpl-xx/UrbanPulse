<script setup lang="ts">
import {tr as uiText} from "../../i18n"

import type {ScreenResultBeacon} from '../../services/resultMapEffects'
withDefaults(defineProps<{items:ScreenResultBeacon[];revision:string;captions?:boolean}>(),{captions:true})
</script>
<template>
 <div class="result-focus-effects" aria-hidden="true">
  <div v-for="(point,index) in items" :key="revision+'-'+point.id" class="result-focus-target" :style="{left:point.x+'px',top:point.y+'px','--result-color':point.color,'--result-delay':Math.min(index*110,220)+'ms'}">
   <i class="result-wave wave-one"/><i class="result-wave wave-two"/>
   <svg class="result-reticle" viewBox="0 0 64 64"><path d="M5 23V11a6 6 0 0 1 6-6h12M41 5h12a6 6 0 0 1 6 6v12M59 41v12a6 6 0 0 1-6 6H41M23 59H11a6 6 0 0 1-6-6V41"/><circle cx="32" cy="32" r="3"/></svg>
   <span v-if="captions" class="result-focus-label">{{uiText(point.label)}}</span>
  </div>
 </div>
</template>
<style scoped>
.result-focus-effects{position:absolute;inset:0;z-index:690;overflow:hidden;pointer-events:none;border-radius:inherit}
.result-focus-target{position:absolute;width:64px;height:64px;transform:translate(-50%,-50%);color:var(--result-color)}
.result-reticle{position:absolute;inset:0;width:64px;height:64px;fill:none;stroke:currentColor;stroke-width:1.8;filter:drop-shadow(0 1px 4px #1c1916a0);animation:result-reticle-reveal 3.8s both;animation-delay:var(--result-delay)}
.result-reticle circle{fill:currentColor;stroke:#fff;stroke-width:1}
.result-wave{position:absolute;inset:6px;border:1.5px solid currentColor;border-radius:50%;box-shadow:inset 0 0 14px #e7a17f18;opacity:0;animation:result-wave 1.35s ease-out 2 both;animation-delay:var(--result-delay)}
.wave-two{animation-delay:calc(var(--result-delay) + .35s)}
.result-focus-label{position:absolute;left:50%;top:72px;transform:translateX(-50%);max-width:220px;padding:7px 11px;border:1px solid #cdb48c70;border-radius:10px;background:#29241feb;box-shadow:0 4px 16px #0002;color:#f3eadf;font-size:12px;font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;animation:result-label-reveal 4.3s both;animation-delay:var(--result-delay)}
:global(.workspace-map[inert] .result-focus-target *){animation-play-state:paused!important}
@keyframes result-wave{0%{transform:scale(.5);opacity:.9}100%{transform:scale(2.7);opacity:0}}
@keyframes result-reticle-reveal{0%{opacity:0;transform:scale(1.35) rotate(-12deg)}12%,75%{opacity:1;transform:scale(1) rotate(0)}100%{opacity:0;transform:scale(.9)}}
@keyframes result-label-reveal{0%{opacity:0;translate:0 5px}12%,80%{opacity:1;translate:0 0}100%{opacity:0;translate:0 -3px}}
@media(prefers-reduced-motion:reduce){.result-wave{display:none}.result-reticle,.result-focus-label{animation:none;opacity:0}}
</style>
