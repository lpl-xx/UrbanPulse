<script setup lang="ts">
import {tr as uiText} from "../i18n"

import {BorderOutlined,UndoOutlined,CloseOutlined} from '@ant-design/icons-vue'
defineProps<{hasStart:boolean}>()
defineEmits<{undo:[];cancel:[]}>()
</script>
<template><div class="rectangle-interaction" role="status" @pointerdown.stop @click.stop><BorderOutlined/><div><b>{{ uiText(hasStart?'选择对角，完成范围':'在地图选择矩形起点') }}</b><small>{{ uiText("拖动或两次点选 · Esc 取消") }}</small></div><button :disabled="!hasStart" :aria-label="uiText('撤回框选起点')" :title="uiText('撤回起点')" @click="$emit('undo')"><UndoOutlined/></button><button :aria-label="uiText('取消框选')" :title="uiText('取消框选')" @click="$emit('cancel')"><CloseOutlined/></button></div></template>
<style scoped>
.rectangle-interaction{position:absolute;z-index:790;top:67px;left:16px;display:flex;align-items:center;gap:11px;max-width:calc(100% - 32px);padding:12px 13px;border:1px solid var(--line);border-radius:15px;background:var(--paper);color:var(--gold);box-shadow:0 7px 24px #0003}.rectangle-interaction>.anticon{font-size:22px}.rectangle-interaction>div{min-width:0;flex:1}.rectangle-interaction b{display:block;font-size:13px;font-weight:500}.rectangle-interaction small{display:block;font-size:10px;color:var(--muted);margin-top:5px}.rectangle-interaction button{display:grid;place-items:center;width:34px;height:34px;flex-shrink:0;border:0;border-radius:10px;background:var(--soft);color:var(--teal);cursor:pointer}.rectangle-interaction button:disabled{opacity:.35;cursor:default}@media(max-width:767px){.rectangle-interaction{top:59px;left:10px;max-width:calc(100% - 20px);gap:8px;padding:10px}.rectangle-interaction b{font-size:12px}.rectangle-interaction small{font-size:10px}}
</style>
