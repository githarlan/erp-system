import { useUserStore } from '@/stores'

/** 权限工具 composable */
export function usePermission() {
  const userStore = useUserStore()

  /**
   * 判断当前用户是否拥有指定权限标识
   * 超级管理员默认拥有所有权限
   */
  function hasPerm(perm: string): boolean {
    if (userStore.roleCode === 'super_admin') return true
    return userStore.permissions.includes(perm)
  }

  /**
   * 判断当前用户是否拥有任意一个权限标识
   */
  function hasAnyPerm(perms: string[]): boolean {
    if (userStore.roleCode === 'super_admin') return true
    return perms.some((p) => userStore.permissions.includes(p))
  }

  /**
   * 判断当前用户是否拥有全部权限标识
   */
  function hasAllPerms(perms: string[]): boolean {
    if (userStore.roleCode === 'super_admin') return true
    return perms.every((p) => userStore.permissions.includes(p))
  }

  /**
   * 判断当前用户角色是否为指定角色
   */
  function hasRole(role: string | string[]): boolean {
    const roles = Array.isArray(role) ? role : [role]
    return roles.includes(userStore.roleCode)
  }

  /**
   * 判断是否超级管理员
   */
  function isSuperAdmin(): boolean {
    return userStore.roleCode === 'super_admin'
  }

  return { hasPerm, hasAnyPerm, hasAllPerms, hasRole, isSuperAdmin }
}
