import { defineStore } from 'pinia'
import request from '@/utils/request'
import { menuTree as fetchMenuTree } from '@/api/system'
import type { UserInfo, UserMenu } from '@/types/auth/auth'
import type { MenuItem } from '@/types/system/menu'

/** 用户状态 */
interface UserState {
  /** 访问令牌 */
  access_token: string
  /** 刷新令牌 */
  refresh_token: string
  /** 当前登录用户信息 */
  user: UserInfo | null
  /** 当前用户可见的菜单树 */
  menus: UserMenu[]
  /** 当前用户拥有的按钮权限标识数组 */
  permissions: string[]
  /** 是否已加载过用户信息（用于路由守卫判断是否需拉取用户信息） */
  loaded: boolean
  /** 系统完整菜单树（侧边栏和菜单管理页共用） */
  menuTreeData: MenuItem[]
}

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

/** 用户 Store */
export const useUserStore = defineStore('user', {
  state: (): UserState => ({
    access_token: initial.access_token,
    refresh_token: initial.refresh_token,
    user: initial.user,
    menus: [],
    permissions: [],
    loaded: false,
    menuTreeData: []
  }),
  getters: {
    /** 是否已登录 */
    isLoggedIn: (state) => !!state.access_token,
    /** 当前角色编码 */
    roleCode: (state) => state.user?.role_code || ''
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
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('user')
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
      try {
        this.menuTreeData = await fetchMenuTree()
      } catch {
        this.menuTreeData = []
      }
      return this.menuTreeData
    }
  }
})
