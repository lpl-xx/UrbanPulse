<script setup lang="ts">
import {tr as uiText} from "../i18n"

import SiteFilingInfo from './SiteFilingInfo.vue'
import { nextTick, ref, useId, watch } from 'vue'
import { CloseOutlined, SlidersOutlined, UpOutlined } from '@ant-design/icons-vue'
import { useMediaQuery } from '../composables/useMediaQuery'

withDefaults(defineProps<{ title?: string; variant?: 'standard' | 'floating' }>(), {
  title: '筛选与分析', variant: 'standard',
})
const compact = useMediaQuery('(max-width: 767px), (min-width: 768px) and (max-width: 1199px) and (orientation: portrait), (max-width: 1199px) and (max-height: 500px)')
const open = ref(false)
const panel = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const closeButton = ref<HTMLButtonElement>()
const panelId = useId()
const expanded=ref(false),dragging=ref(false),dragOffset=ref(0)
let startY=0,deltaY=0,suppressClick=false
function closePanel(){open.value=false;dragging.value=false;dragOffset.value=0}
function startDrag(event:PointerEvent){
 if(event.button!==0)return
 startY=event.clientY;deltaY=0;suppressClick=false;dragging.value=true
 ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function moveDrag(event:PointerEvent){
 if(!dragging.value)return
 deltaY=event.clientY-startY;dragOffset.value=Math.max(0,deltaY)
 if(Math.abs(deltaY)>8)suppressClick=true
}
function finishDrag(){
 if(!dragging.value)return
 if(deltaY>95)closePanel()
 else if(deltaY< -50)expanded.value=true
 else if(deltaY>45)expanded.value=false
 dragging.value=false;dragOffset.value=0
}
function toggleExpanded(){if(suppressClick){suppressClick=false;return}expanded.value=!expanded.value}
watch([open, compact], async ([isOpen, isCompact], previous) => {
  await nextTick()
  if (isOpen && isCompact) closeButton.value?.focus()
  else if (previous?.[0] && isCompact) trigger.value?.focus()
})
function panelKeydown(event: KeyboardEvent) {
  if (!compact.value || !open.value) return
  if (event.key === 'Escape') { open.value = false; event.stopPropagation(); return }
  if (event.key !== 'Tab') return
  const items = Array.from(panel.value?.querySelectorAll<HTMLElement>(
    'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]',
  ) || []).filter(item => item.getClientRects().length && !item.closest('[inert]'))
  const first = items[0], last = items[items.length - 1]
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
}
defineExpose({ openPanel: () => { if (compact.value) open.value = true }, closePanel, isCompact:()=>compact.value })
</script>

<template>
  <div class="responsive-workspace" :class="[{ 'compact-workspace': compact, 'sheet-open': compact && open }, `workspace-${variant}`]">
    <div class="workspace-map" :inert="compact && open"><slot /><SiteFilingInfo class="map-filing-info" /></div>
    <button v-if="compact" ref="trigger" class="workspace-panel-trigger" type="button" :aria-controls="panelId" :aria-expanded="open" @click="open = true"><SlidersOutlined /><span>{{ uiText(title) }}</span><UpOutlined /></button>
    <Teleport to="body"><div v-if="compact && open" class="workspace-backdrop" @click="open = false" /></Teleport>
    <section v-show="!compact || open" :id="panelId" ref="panel" class="workspace-panel" :class="{'sheet-expanded':expanded,'sheet-dragging':dragging}" :style="compact?{'--sheet-offset':`${dragOffset}px`}:undefined" :role="compact ? 'dialog' : 'region'" :aria-modal="compact && open ? true : undefined" :aria-label="uiText(title)" @keydown="panelKeydown">
      <header v-if="compact" class="workspace-sheet-header"><button type="button" class="workspace-sheet-grip" :aria-label="uiText(expanded?'缩小分析面板':'展开分析面板')" :aria-expanded="expanded" @click="toggleExpanded" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="finishDrag" @pointercancel="dragging=false;dragOffset=0"><i/><b>{{ uiText(title) }}</b><small>{{ uiText(expanded?'下拉缩小':'上拉展开') }}</small></button><button ref="closeButton" type="button" :aria-label="uiText('收起面板，返回地图')" @click="closePanel"><CloseOutlined /></button></header>
      <div class="workspace-panel-content"><slot name="panel" /></div>
    </section>
  </div>
</template>

<style scoped>
.responsive-workspace{position:relative;display:grid;grid-template-columns:minmax(0,1fr) var(--workspace-panel-width,352px);gap:20px;min-width:0;min-height:0;height:100%}
.workspace-map,.workspace-panel,.workspace-panel-content{min-width:0;min-height:0;height:100%}
.workspace-map{position:relative}.workspace-map :deep(>.map-card),.workspace-map :deep(>.island-stage-wrap){height:100%;min-height:0}
.workspace-panel-content :deep(>.panel-card){height:100%;display:flex;flex-direction:column}.workspace-panel-content :deep(.ant-card-body){flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
.workspace-floating{display:block}.workspace-floating .workspace-panel{position:absolute;z-index:700;left:20px;top:20px;width:292px;height:auto}.workspace-floating .workspace-panel-content :deep(.map-floating){position:static;width:auto}
.compact-workspace{display:block}.compact-workspace .workspace-panel{position:fixed;z-index:1410;inset:auto max(12px,calc((100vw - 620px)/2)) var(--mobile-nav-height,0px);height:min(68dvh,620px);display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--line);border-radius:24px 24px 0 0;background:var(--paper);box-shadow:0 -12px 48px #28343524;padding-bottom:env(safe-area-inset-bottom)}
.compact-workspace .workspace-panel{width:auto;bottom:max(var(--mobile-nav-height,0px),var(--keyboard-inset,0px));height:min(68dvh,calc(var(--visual-viewport-height,100dvh) - 72px),620px)}
.compact-workspace .workspace-panel{transform:translateY(var(--sheet-offset,0px));transition:height .22s,transform .18s}
.compact-workspace .workspace-panel.sheet-expanded{height:min(86dvh,calc(var(--visual-viewport-height,100dvh) - var(--mobile-nav-height,0px) - 60px))}
.compact-workspace .workspace-panel.sheet-dragging{transition:none}
.workspace-sheet-header>.workspace-sheet-grip{position:relative;display:flex;align-items:center;justify-content:flex-start;gap:10px;flex:1;width:auto;height:auto;min-width:0;min-height:44px;border-radius:10px;background:none;color:var(--ink);text-align:left;touch-action:none;padding:9px 6px 0;cursor:ns-resize}
.workspace-sheet-grip i{position:absolute;top:0;left:6px;width:32px;height:3px;border-radius:4px;background:var(--line)}.workspace-sheet-grip b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.workspace-sheet-grip small{font-size:10px;color:var(--muted);font-weight:400;white-space:nowrap;margin-left:auto;margin-right:8px}
.compact-workspace .workspace-panel-content{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
.compact-workspace .workspace-panel-content :deep(>.panel-card){border:0!important;border-radius:0!important;box-shadow:none;height:auto;min-height:100%}
.compact-workspace .workspace-panel-content :deep(.ant-card-body){max-height:none;overflow:visible}
.compact-workspace .workspace-panel-content :deep(.island-side){padding:18px 20px;border:0;height:auto;overflow:visible}
.compact-workspace .workspace-panel-content :deep(.map-floating){position:static;width:auto;border:0;border-radius:0;box-shadow:none;background:var(--paper)}
.workspace-panel-trigger{position:absolute;z-index:800;bottom:16px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;min-height:44px;padding:10px 18px;border:1px solid var(--line);border-radius:999px;color:var(--teal);background:var(--paper);box-shadow:0 5px 20px #2834351a;white-space:nowrap;cursor:pointer}.workspace-panel-trigger>span:not(.anticon){font-size:15px;font-weight:600}.workspace-panel-trigger>.anticon:last-child{font-size:13px;color:var(--gold)}
.workspace-sheet-header{display:flex;justify-content:space-between;align-items:center;flex:0 0 auto;min-height:62px;padding:12px 18px;border-bottom:1px solid var(--line)}.workspace-sheet-header>div{display:grid;gap:7px}.workspace-sheet-header i{width:30px;height:4px;border-radius:4px;background:#1e2727}.workspace-sheet-header b{font-size:16px}.workspace-sheet-header button{width:44px;height:44px;border:0;border-radius:50%;color:var(--teal);background:var(--soft);cursor:pointer}
@media(min-width:768px) and (max-width:1199px){.responsive-workspace{grid-template-columns:minmax(0,1fr) 300px;gap:14px}.compact-workspace{display:block}}
@media(max-width:767px){.compact-workspace .workspace-panel{inset-inline:0}.workspace-panel-trigger{bottom:14px}}

.workspace-map{position:relative}
.workspace-map :deep(.map-status){bottom:62px}
.workspace-map :deep(.island-tooltip){bottom:76px}
@media(max-width:767px){.workspace-map :deep(.map-status){bottom:125px}.workspace-map :deep(.island-tooltip){bottom:130px}}

/* Keep the compact panel entry above the filing strip, inside the map. */
.compact-workspace .workspace-panel-trigger{bottom:64px}
.compact-workspace .workspace-map :deep(.map-filing-info){bottom:8px;max-width:calc(100% - 24px);flex-direction:row;flex-wrap:wrap}
.compact-workspace .workspace-map :deep(.map-status){bottom:118px}
</style>
