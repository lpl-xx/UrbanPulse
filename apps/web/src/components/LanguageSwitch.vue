<script setup lang="ts">
import {locale,setLocale} from '../i18n'
</script>
<template>
 <div class="language-switch" role="group" :aria-label="locale==='zh'?'界面语言':'Interface language'">
  <button type="button" :aria-pressed="locale==='zh'" aria-label="中文" @click="setLocale('zh')">中</button>
  <button type="button" :aria-pressed="locale==='en'" aria-label="English" @click="setLocale('en')">EN</button>
 </div>
</template>
<style scoped>
.language-switch{display:inline-flex;flex-shrink:0;gap:2px;padding:3px;border:1px solid var(--line,#4e4035);border-radius:999px;background:var(--soft,#3b3128)}
.language-switch button{position:relative;min-width:31px;height:31px;padding:0 7px;border:0;border-radius:999px;background:transparent;color:var(--muted,#bcab9a);font:600 12px/1 system-ui;cursor:pointer;transition:background .18s,color .18s}
.language-switch button[aria-pressed=true]{background:var(--teal,#e7a17f);color:#2c211a;box-shadow:0 2px 8px #0002}.language-switch button:focus-visible{outline:2px solid var(--gold,#cdb48c);outline-offset:3px}
@media(max-width:767px){.language-switch{padding:2px}.language-switch button{min-width:26px;height:30px;padding-inline:5px;font-size:11px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
