import { createApp } from 'vue'
import { createPinia } from 'pinia'
import {
  Alert, Button, Card, Checkbox, Divider, Drawer, Dropdown, Empty, Form, Input, Layout,
  List, Menu, Progress, Radio, Segmented, Select, Skeleton, Slider, Space, Spin, Table, Tag, Timeline,
} from 'ant-design-vue'
import 'ant-design-vue/dist/reset.css'
import 'leaflet/dist/leaflet.css'
import './styles/theme.css'
import './styles/english.css'
import App from './App.vue'
import router from './router'

function mount() {
  const app = createApp(App).use(createPinia()).use(router)
  ;[Alert, Button, Card, Checkbox, Divider, Drawer, Dropdown, Empty, Form, Input, Layout, List, Menu, Progress, Radio, Segmented, Select, Skeleton, Slider, Space, Spin, Table, Tag, Timeline].forEach((plugin) => app.use(plugin))
  app.mount('#app')
}

const runtimeConfig = document.createElement('script')
runtimeConfig.src = `${import.meta.env.BASE_URL}runtime-config.local.js`
runtimeConfig.onload = mount
runtimeConfig.onerror = mount
document.head.appendChild(runtimeConfig)
