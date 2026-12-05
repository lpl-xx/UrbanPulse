import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '../..', 'VITE_')
  const allowedHosts = (env.VITE_ALLOWED_HOSTS ?? '').split(',').map((host) => host.trim()).filter(Boolean)
  return {
    base: env.VITE_PUBLIC_BASE || '/apps/web/',
    envDir: '../..',
    plugins: [vue()],
    server: {
      host: '0.0.0.0',
      port: Number(env.VITE_WEB_PORT || 5173),
      strictPort: true,
      allowedHosts,
      proxy: {
        '/health': env.VITE_API_PROXY || 'http://127.0.0.1:8787',
        '/api': env.VITE_API_PROXY || 'http://127.0.0.1:8787',
      },
    },
    build: {
      sourcemap: true,
    },
  }
})
