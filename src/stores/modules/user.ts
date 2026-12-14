import { defineStore } from 'pinia'
import request from '@/utils/request'
import { menuTree as fetchMenuTree } from '@/api/system'
import type { UserInfo, UserMenu } from '@/types/auth/auth'
import type { MenuItem } from '@/types/system/menu'
import type { UserState } from '@/types/store/user'

/** 从 localStorage 恢复的初始状态 */
function loadFromStorage() {
  const access_token = localStorage.getItem('access_token') || ''
  const refresh_token = localStorage.getItem('refresh_token') || ''
  let user: UserInfo | null = null
  const userStr = localStorage.getItem('user')
  if (userStr) {
    try {
      user = JSON.parse(userStr) as UserInfo
    } catch {
      user = null
    }
  }
  return { access_token, refresh_token, user }
}

const initial = loadFromStorage()

/** 菜单树缓存键（sessionStorage，按标签页隔离） */
const MENU_CACHE_KEY = 'erp_menu_tree'

/** 读取菜单树缓存，命中时首屏可直接渲染侧边栏 */
function readMenuCache(): MenuItem[] {
  try {
    const raw = sessionStorage.getItem(MENU_CACHE_KEY)
    return raw ? (JSON.parse(raw) as MenuItem[]) : []
  } catch {
    return []
  }
}

/** 用户 Store */
export const useUserStore = defineStore('user', {
  state: (): UserState => ({
    access_token: initial.access_token,
    refresh_token: initial.refresh_token,
    user: initial.user,
    menus: [],
    permissions: [],
    loaded: false,
    menuTreeData: readMenuCache()
  }),
  getters: {
    /** 是否已登录 */
    isLoggedIn: (state) => !!state.access_token,
    /** 当前角色编码 */
    roleCode: (state) => state.user?.role_code || '',
    /** 是否观察者角色（只读，不可修改任何业务数据） */
    isViewer: (state) => state.user?.role_code === 'viewer',
    /** 是否超管 */
    isSuperAdmin: (state) => state.user?.role_code === 'super_admin'
  },
  actions: {
    /** 登录 */
    async login(payload: { username: string; password: string; captcha_id?: string; captcha_code?: string }) {
      const oldRefreshToken = this.refresh_token || localStorage.getItem('refresh_token') || ''
      const payloadWithOld = oldRefreshToken ? { ...payload, old_refresh_token: oldRefreshToken } : payload
      const data: any = await request.post('/auth/login', payloadWithOld)
      this.access_token = data.access_token || data.token
      this.refresh_token = data.refresh_token
      localStorage.setItem('access_token', this.access_token)
      if (this.refresh_token) {
        localStorage.setItem('refresh_token', this.refresh_token)
      }
      // 换账号后菜单可能不同，清掉旧缓存
      sessionStorage.removeItem(MENU_CACHE_KEY)
      this.menuTreeData = []
      return data
    },
    /** 退出登录 */
    async logout() {
      try {
        await request.post('/auth/logout', {
          refresh_token: this.refresh_token
        })
      } catch {
        // ignore
      }
      this.resetStore()
    },
    /** 重置所有状态（登录/退出时调用） */
    resetStore() {
      this.access_token = ''
      this.refresh_token = ''
      this.user = null
      this.menus = []
      this.permissions = []
      this.loaded = false
      this.menuTreeData = []
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('user')
      sessionStorage.removeItem(MENU_CACHE_KEY)
    },
    /** 获取当前登录用户信息及菜单权限 */
    async getInfo() {
      const data: any = await request.get('/auth/userinfo')
      if (data.user) {
        this.user = data.user
      } else {
        this.user = {
          id: data.id,
          username: data.username,
          real_name: data.real_name || data.username,
          avatar: data.avatar,
          role_id: data.role_id,
          role_code: data.role_code || data.role
        }
      }
      this.menus = data.menus || []
      this.permissions = data.permissions || []
      this.loaded = true
      localStorage.setItem('user', JSON.stringify(this.user))
      return data
    },
    /** 用 refresh_token 换新 access_token */
    async refreshToken() {
      const data: any = await request.post('/auth/refresh', {
        refresh_token: this.refresh_token
      })
      this.access_token = data.access_token || data.token
      if (data.refresh_token) {
        this.refresh_token = data.refresh_token
        localStorage.setItem('refresh_token', this.refresh_token)
      }
      localStorage.setItem('access_token', this.access_token)
      return data
    },
    /** 刷新系统菜单树（侧边栏和菜单管理页共用） */
    async refreshMenuTree() {
      // 缓存命中时先用缓存渲染，接口在后台刷新，首屏不必等网络
      if (!this.menuTreeData.length) {
        const cached = readMenuCache()
        if (cached.length) this.menuTreeData = cached
      }
      try {
        const tree = await fetchMenuTree()
        this.menuTreeData = tree
        sessionStorage.setItem(MENU_CACHE_KEY, JSON.stringify(tree))
      } catch {
        // 请求失败时保留已有缓存，不清空侧边栏
        if (!this.menuTreeData.length) this.menuTreeData = []
      }
      return this.menuTreeData
    }
  }
})
