<script setup lang="ts">
import {tr as uiText} from "../i18n"

import {CheckCircleOutlined,InfoCircleOutlined,ExclamationCircleOutlined,CloseOutlined} from '@ant-design/icons-vue'
import {notices,dismissNotice} from '../services/uiFeedback'
</script>
<template>
 <Teleport to="body"><TransitionGroup name="notice" tag="div" class="interaction-notices" :aria-label="uiText('操作反馈')">
  <div v-for="notice in notices" :key="notice.id" class="interaction-notice" :class="notice.kind" :role="notice.kind==='error'?'alert':'status'">
   <component :is="notice.kind==='success'?CheckCircleOutlined:notice.kind==='info'?InfoCircleOutlined:ExclamationCircleOutlined"/>
   <span>{{ uiText(notice.text) }}</span><button type="button" :aria-label="uiText('关闭提示')" @click="dismissNotice(notice.id)"><CloseOutlined/></button>
  </div>
 </TransitionGroup></Teleport>
</template>
<style scoped>
.interaction-notices{position:fixed;z-index:2200;top:calc(84px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 28px);display:grid;gap:9px;pointer-events:none}.interaction-notice{display:flex;align-items:center;gap:10px;padding:12px 13px 12px 16px;border:1px solid var(--line);border-radius:15px;background:var(--paper);color:var(--ink);box-shadow:0 10px 35px #0004;pointer-events:auto;font-size:14px;line-height:1.65}.interaction-notice>.anticon{font-size:18px;color:var(--teal)}.interaction-notice.warning>.anticon{color:var(--gold)}.interaction-notice.error>.anticon{color:var(--color-error)}.interaction-notice>span{flex:1;min-width:0;overflow-wrap:anywhere}.interaction-notice button{display:grid;place-items:center;flex-shrink:0;width:29px;height:29px;border:0;border-radius:9px;background:var(--soft);color:var(--muted);cursor:pointer}.notice-enter-active,.notice-leave-active{transition:opacity .2s,transform .2s}.notice-enter-from,.notice-leave-to{opacity:0;transform:translateY(-8px)}@media(max-width:767px){.interaction-notices{top:calc(70px + env(safe-area-inset-top));max-width:calc(100vw - 24px)}.interaction-notice{font-size:13px;padding:11px 12px}}@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
