import type { UserInfo, UserMenu } from '@/types/auth/auth'
import type { MenuItem } from '@/types/system/menu'

/** 用户 Store 状态 */
export type UserState = {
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
