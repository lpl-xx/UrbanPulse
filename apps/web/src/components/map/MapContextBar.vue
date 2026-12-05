<script setup lang="ts">
import {tr as uiText} from "../../i18n"

import { EnvironmentOutlined } from '@ant-design/icons-vue'
defineProps<{ title: string; detail?: string }>()
</script>
<template><div class="map-context-bar" role="status"><EnvironmentOutlined/><div><b :title="uiText(title)">{{ uiText(title) }}</b><small v-if="detail" :title="uiText(detail)">{{ uiText(detail) }}</small></div><slot/></div></template>

<style scoped>
.map-context-bar{position:absolute;z-index:710;left:14px;top:14px;display:flex;align-items:center;gap:9px;width:max-content;max-width:calc(100% - 76px);padding:9px 12px;border:1px solid #394b4c;border-radius:14px;background:#212b2cf5;color:#daac95;box-shadow:0 3px 14px #28343512;backdrop-filter:blur(12px)}.map-context-bar>.anticon{flex-shrink:0;font-size:18px;color:#daac95}.map-context-bar>div{min-width:0}.map-context-bar b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;font-weight:600;max-width:360px}.map-context-bar small{display:block;margin-top:3px;max-width:360px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#adc2be;font-size:13px}@media(max-width:767px){.map-context-bar{left:10px;top:10px;max-width:calc(100% - 64px)}.map-context-bar b,.map-context-bar small{max-width:250px}}
</style>
