<script setup lang="ts">
import {tr as uiText} from "../i18n"

import ModulePurpose from '../components/ModulePurpose.vue'
import LanguageSwitch from '../components/LanguageSwitch.vue'
import SiteFilingInfo from '../components/SiteFilingInfo.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRightOutlined, DownOutlined, SettingOutlined, LogoutOutlined, DashboardOutlined, CompassOutlined, RobotOutlined, EnvironmentOutlined, GlobalOutlined, AreaChartOutlined, ApartmentOutlined, ClockCircleOutlined, ExperimentOutlined, FireOutlined, BarChartOutlined, ShareAltOutlined, AppstoreOutlined } from '@ant-design/icons-vue'
import BrandMark from '../components/BrandMark.vue'
import { BRAND_NAME } from '../constants/brand'
import { useSessionStore } from '../stores/session'
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const menuOpen = ref(false)
const keyboardInset = ref(0)
const visibleHeight = ref(window.innerHeight)
let viewportFrame = 0
function updateViewport() {
  cancelAnimationFrame(viewportFrame)
  viewportFrame = requestAnimationFrame(() => {
    const viewport = window.visualViewport
    visibleHeight.value = viewport?.height || window.innerHeight
    const editing = document.activeElement?.matches('input,textarea,[contenteditable="true"]')
    keyboardInset.value = editing && viewport ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0
  })
}
onMounted(() => {
  window.visualViewport?.addEventListener('resize', updateViewport)
  window.visualViewport?.addEventListener('scroll', updateViewport)
  window.addEventListener('resize', updateViewport)
  document.addEventListener('focusin', updateViewport)
  document.addEventListener('focusout', updateViewport)
  updateViewport()
})
onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', updateViewport)
  window.visualViewport?.removeEventListener('scroll', updateViewport)
  window.removeEventListener('resize', updateViewport)
  document.removeEventListener('focusin', updateViewport)
  document.removeEventListener('focusout', updateViewport)
  cancelAnimationFrame(viewportFrame)
})
const quickLinks = [
 {key:'overview',label:'体检总览',icon:DashboardOutlined},
 {key:'checkup',label:'联合诊断',icon:AreaChartOutlined},
 {key:'island3d',label:'三维环境',icon:GlobalOutlined},
 {key:'evaluation',label:'复核成果',icon:ExperimentOutlined},
]
const moreActive = computed(() => !quickLinks.some(item => item.key === route.name))
watch(() => route.fullPath, () => { menuOpen.value = false })
const groups = [
 {key:'checkup',label:'体检与诊断',icon:AreaChartOutlined,children:[
  {key:'overview',label:'人居环境体检总览',icon:DashboardOutlined},
  {key:'checkup',label:'联合诊断工作台',icon:AreaChartOutlined},
  {key:'assistant',label:'GeoAI空间问图',icon:RobotOutlined},
  {key:'agent-lab',label:'城市探索 Agent',icon:RobotOutlined},
  {key:'zhihu',label:'知乎讨论',icon:ShareAltOutlined},
 ]},
 {key:'portrait',label:'空间环境画像',icon:GlobalOutlined,children:[
  {key:'island3d',label:'人居环境三维',icon:GlobalOutlined},
  {key:'map',label:'街道环境指标',icon:EnvironmentOutlined},
  {key:'region',label:'区域画像与框选',icon:AreaChartOutlined},
  {key:'heat',label:'气象环境背景',icon:FireOutlined},
 ]},
 {key:'action',label:'改善与复核',icon:ExperimentOutlined,children:[
  {key:'simulation',label:'环境改善情景',icon:ExperimentOutlined},
  {key:'route',label:'环境友好出行',icon:CompassOutlined},
  {key:'life-circle',label:'步行服务覆盖',icon:ClockCircleOutlined},
  {key:'equity',label:'人口与服务配置',icon:BarChartOutlined},
  {key:'poi',label:'服务地点核查',icon:ApartmentOutlined},
  {key:'evaluation',label:'独立复核与成果',icon:ExperimentOutlined},
  {key:'model',label:'评价依据',icon:ShareAltOutlined},
 ]},
]
const activeGroup = computed(() => groups.find(group => group.children.some(item => item.key === route.name)) || groups[0])
const isAdmin = computed(() => session.signedIn && session.role === 'admin')
function logout() { session.leave(); router.replace({ name: 'overview' }) }
</script>
<template>
  <div class="app-layout" :class="{ 'viewport-layout': route.meta.fitViewport, 'keyboard-open': keyboardInset > 120 }" :style="{ '--keyboard-inset': `${keyboardInset}px`, '--visual-viewport-height': `${visibleHeight}px` }">
    <header class="app-topbar">
      <router-link to="/overview" class="brand" :aria-label="uiText(`${BRAND_NAME}首页`)">
        <BrandMark />
        <span><b>{{ uiText(BRAND_NAME) }}</b><small>{{ uiText("城市智能体检") }}</small></span>
      </router-link>
      <nav class="primary-nav" :aria-label="uiText('主导航')">
        <a-dropdown v-for="group in groups" :key="group.key" :trigger="['click']" placement="bottomLeft" overlay-class-name="function-nav-dropdown">
          <button type="button" :class="{ active: activeGroup.key === group.key && route.name !== 'admin' }" :aria-label="uiText(group.label + '功能菜单')"><component :is="group.icon" />{{ uiText(group.label) }}<DownOutlined class="nav-chevron" /></button>
          <template #overlay>
            <a-menu class="function-nav-menu" :selected-keys="[String(route.name)]" @click="({key}:any) => router.push({name:String(key)})">
              <a-menu-item v-for="item in group.children" :key="item.key"><component :is="item.icon" /><span>{{ uiText(item.label) }}</span></a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
      </nav>
      <div class="header-actions">
        <button class="mobile-menu-button" type="button" :aria-label="uiText('打开全部功能')" @click="menuOpen = true"><AppstoreOutlined /></button>
        <span class="local-badge"><i></i>{{ uiText("AI 体检工作台") }}</span>
        <LanguageSwitch/>
        <a-dropdown v-if="isAdmin" :trigger="['click']">
          <button class="user-chip" :aria-label="uiText('用户菜单')"><span>{{ uiText(session.displayName.slice(0, 1)) }}</span><b>{{ uiText(session.displayName) }}</b></button>
          <template #overlay><a-menu><a-menu-item v-if="session.role === 'admin'" key="admin" @click="router.push('/admin')"><SettingOutlined />{{ uiText(" 系统后台") }}</a-menu-item><a-menu-item key="logout" @click="logout"><LogoutOutlined />{{ uiText(" 退出登录") }}</a-menu-item></a-menu></template>
        </a-dropdown>
      </div>
    </header>
    <div class="page-toolbar"><div><span class="page-eyebrow">{{ uiText(activeGroup.label) }} <span>/</span>{{ uiText(" 广州") }}</span><h1>{{ uiText(route.meta.title) }}</h1></div><ModulePurpose /></div>
    <main class="app-content"><router-view /></main>
    <footer v-if="!route.meta.fitViewport" class="site-footer"><SiteFilingInfo /></footer>
    <nav class="mobile-bottom-nav" :aria-label="uiText('移动端主导航')">
      <router-link v-for="item in quickLinks" :key="item.key" :to="{ name: item.key }" :class="{ active: route.name === item.key }" :aria-current="route.name === item.key ? 'page' : undefined"><component :is="item.icon" /><span>{{ uiText(item.label) }}</span></router-link>
      <button type="button" :class="{ active: moreActive || menuOpen }" :aria-expanded="menuOpen" @click="menuOpen = true"><AppstoreOutlined /><span>{{ uiText("更多") }}</span></button>
    </nav>
    <a-drawer v-model:open="menuOpen" :title="uiText('城市体检 · 全部功能')" placement="bottom" height="auto" root-class-name="mobile-menu-drawer">
      <section v-for="group in groups" :key="group.key" class="mobile-menu-group">
        <h2>{{ uiText(group.label) }}</h2>
        <div><router-link v-for="item in group.children" :key="item.key" :to="{ name: item.key }" :class="{ active: route.name === item.key }"><component :is="item.icon" /><span>{{ uiText(item.label) }}</span></router-link></div>
      </section>
      <router-link v-if="isAdmin" class="mobile-admin-link" to="/admin"><SettingOutlined />{{ uiText(" 系统后台") }}</router-link>
    </a-drawer>
  </div>
</template>
<style scoped>
.mobile-bottom-nav .active{background:var(--soft);color:var(--teal)}
</style>
