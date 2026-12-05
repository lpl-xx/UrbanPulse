import { defineStore } from 'pinia'

type Role = 'visitor' | 'admin'

export const useSessionStore = defineStore('session', {
  state: () => ({
    signedIn: sessionStorage.getItem('lingmou-session') === 'active',
    role: (sessionStorage.getItem('lingmou-role') || 'visitor') as Role,
    displayName: sessionStorage.getItem('lingmou-name') === '演示用户' ? '访客用户' : (sessionStorage.getItem('lingmou-name') || '访客用户'),
  }),
  actions: {
    enter(role: Role, displayName = role === 'admin' ? '系统管理员' : '访客用户') {
      this.signedIn = true
      this.role = role
      this.displayName = displayName
      sessionStorage.setItem('lingmou-session', 'active')
      sessionStorage.setItem('lingmou-role', role)
      sessionStorage.setItem('lingmou-name', displayName)
    },
    leave() {
      this.signedIn = false
      this.role = 'visitor'
      sessionStorage.removeItem('lingmou-session')
      sessionStorage.removeItem('lingmou-role')
      sessionStorage.removeItem('lingmou-name')
    },
  },
})
