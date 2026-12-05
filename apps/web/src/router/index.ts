import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { BRAND_NAME } from '../constants/brand'
import {watch} from 'vue'
import {locale,tr} from '../i18n'

const routes: RouteRecordRaw[] = [
  { path: '/agent-lab', name: 'agent-lab', component: () => import('../pages/AgentLabPage.vue'), meta: { title: '城市探索 Agent' } },
  { path: '/login', name: 'legacy-login', redirect: to => {
    const target = to.query.redirect
    if (typeof target === 'string' && /^\/(?![\/\\])/.test(target) && !target.includes('\\')) {
      const destination = router.resolve(target)
      if (destination.name !== 'legacy-login' && !destination.meta.admin) {
        return { path: destination.path, query: destination.query, hash: destination.hash }
      }
    }
    return { name: 'overview', query: {} }
  } },
  {
    path: '/',
    component: () => import('../layouts/AppShell.vue'),
    children: [
      { path: '', redirect: '/overview' },
      { path: 'overview', name: 'overview', component: () => import('../pages/HealthOverviewPage.vue'), meta: { title: '城市体检总览' } },
      { path: 'zhihu', name: 'zhihu', component: () => import('../pages/ZhihuDiscussionsPage.vue'), meta: { title: '知乎讨论' } },
      { path: 'checkup', name: 'checkup', component: () => import('../pages/HealthTaskPage.vue'), meta: { title: '人居环境体检工作台', fitViewport:true } },
      { path: 'evaluation', name: 'evaluation', component: () => import('../pages/EvaluationPage.vue'), meta: { title: '实证评估与成果' } },
      { path: 'map', name: 'map', component: () => import('../pages/HealthMapPage.vue'), meta: { title: '街道人居环境画像', fitViewport: true } },
      { path: 'route', name: 'route', component: () => import('../pages/RoutePage.vue'), meta: { title: '环境友好出行', fitViewport: true } },
      { path: 'region', name: 'region', component: () => import('../pages/RegionPage.vue'), meta: { title: '区域环境诊断', fitViewport: true } },
      { path: 'poi', name: 'poi', component: () => import('../pages/PoiPage.vue'), meta: { title: '生活服务地点', fitViewport: true } },
      { path: 'assistant', name: 'assistant', component: () => import('../pages/AssistantPage.vue'), meta: { title: 'GeoAI 体检解读', fitViewport: true } },
      { path: 'model', name: 'model', component: () => import('../pages/ModelPage.vue'), meta: { title: '评价依据与可解释性' } },
      { path: 'simulation', name: 'simulation', component: () => import('../pages/SimulationPage.vue'), meta: { title: '改善情景与方案对比', fitViewport: true } },
      { path: 'life-circle', name: 'life-circle', component: () => import('../pages/LifeCirclePage.vue'), meta: { title: '步行生活圈分析', fitViewport: true } },
      { path: 'heat', name: 'heat', component: () => import('../pages/HeatPage.vue'), meta: { title: '气象与热环境参考', fitViewport: true } },
      { path: 'equity', name: 'equity', component: () => import('../pages/EquityPage.vue'), meta: { title: '人口与服务供给诊断', fitViewport: true } },
      { path: 'island3d', name: 'island3d', component: () => import('../pages/Island3DPage.vue'), meta: { title: '人居环境三维', fitViewport: true } },
      { path: 'admin', name: 'admin', component: () => import('../pages/AdminPage.vue'), meta: { title: '系统后台', admin: true } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/overview' },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => {
  const session = useSessionStore()
  if (to.meta.admin && (!session.signedIn || session.role !== 'admin')) return { name: 'overview' }
  document.title = `${tr(String(to.meta.title || BRAND_NAME))} · ${tr(BRAND_NAME)}`
})

watch(locale,()=>{document.title=`${tr(String(router.currentRoute.value.meta.title||BRAND_NAME))} · ${tr(BRAND_NAME)}`})

export default router
