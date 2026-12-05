<script setup lang="ts">
import badge from '../assets/public-security-filing-badge.png'
</script>
<template>
  <div class="site-filing-info" aria-label="网站备案信息">
    <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">粤ICP备2026152558号-1</a>
    <a href="https://beian.mps.gov.cn/#/query/webSearch?code=44010502004464" target="_blank" rel="noopener noreferrer"><img :src="badge" alt="公安备案标识" width="20" height="22"/>粤公网安备44010502004464号</a>
  </div>
</template>

<style scoped>
.site-filing-info{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:12px 24px;color:var(--muted);font-size:12px;line-height:1.6}.site-filing-info a{display:inline-flex;align-items:center;justify-content:center;gap:7px;max-width:100%;color:inherit;text-decoration:none}.site-filing-info a:hover{color:var(--teal);text-decoration:underline;text-underline-offset:4px}.site-filing-info img{flex-shrink:0;object-fit:contain}.site-filing-info.login-filing-info{font-size:16px}@media(max-width:767px){.site-filing-info{gap:10px;flex-direction:column}.site-filing-info.login-filing-info{font-size:14px}}

.site-filing-info.map-filing-info{position:absolute;z-index:720;left:12px;bottom:12px;justify-content:flex-start;gap:5px 14px;max-width:calc(100% - 24px);padding:7px 10px;border:1px solid rgba(210,214,218,.7);border-radius:9px;background:rgba(245,246,247,.82);color:#60666B;font-size:9px;line-height:1.5;backdrop-filter:blur(8px);box-shadow:0 2px 8px rgba(0,0,0,.05)}
.map-filing-info a{gap:4px}.map-filing-info a:hover{color:#33383C}.map-filing-info img{width:12px;height:13px}
@media(max-width:767px){.site-filing-info.map-filing-info{bottom:8px;flex-direction:row;flex-wrap:wrap;gap:4px 10px;font-size:9px;padding:6px 8px}}
</style>
