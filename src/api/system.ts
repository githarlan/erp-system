import request from '@/utils/request'
import type { PageResult } from '@/types/common/global'
import type {
  UserItem,
  UserListParams,
  UserCreateParams,
  UserUpdateParams,
  RoleOption
} from '@/types/system/user'
import type {
  RoleItem,
  RoleCreateParams,
  RoleUpdateParams,
  RoleMenuParams
} from '@/types/system/role'
import type {
  MenuItem,
  MenuCreateParams,
  MenuUpdateParams
} from '@/types/system/menu'
import type { LogItem, LogListParams } from '@/types/system/log'

// ========== 用户管理 ==========

/** 用户分页列表 */
export function userList(
  params: UserListParams
): Promise<PageResult<UserItem>> {
  return request.get<any>('/system/user/list', { params })
}

/** 新增用户 */
export function userCreate(data: UserCreateParams): Promise<null> {
  return request.post<any>('/system/user/create', data)
}

/** 编辑用户 */
export function userUpdate(data: UserUpdateParams): Promise<null> {
  return request.post<any>('/system/user/update', data)
}

/** 删除用户（软删除） */
export function userDelete(id: number): Promise<null> {
  return request.post<any>('/system/user/delete', { id })
}

/** 重置用户密码 */
export function userResetPassword(
  id: number,
  data: { password: string }
): Promise<null> {
  return request.post<any>('/system/user/reset-password', { id, ...data })
}

// ========== 角色管理 ==========

/** 角色分页列表 */
export function roleList(
  params: Record<string, unknown>
): Promise<PageResult<RoleItem>> {
  return request.get<any>('/system/role/list', { params })
}

/** 全部角色（下拉选择用） */
export function roleGetAll(): Promise<RoleOption[]> {
  return request.get<any>('/system/role/all')
}

/** 新增角色 */
export function roleCreate(data: RoleCreateParams): Promise<null> {
  return request.post<any>('/system/role/create', data)
}

/** 编辑角色 */
export function roleUpdate(data: RoleUpdateParams): Promise<null> {
  return request.post<any>('/system/role/update', data)
}

/** 删除角色 */
export function roleDelete(id: number): Promise<null> {
  return request.post<any>('/system/role/delete', { id })
}

/** 获取角色已分配的菜单ID数组 */
export function roleMenuGet(role_id: number): Promise<number[]> {
  return request.get<any>('/system/role/menu', { params: { role_id } })
}

/** 保存角色菜单权限 */
export function roleMenuSave(data: RoleMenuParams): Promise<null> {
  return request.post<any>('/system/role/menu-save', data)
}

// ========== 菜单管理 ==========

/** 完整菜单树 */
export function menuTree(): Promise<MenuItem[]> {
  return request.get<any>('/system/menu/tree')
}

/** 新增菜单 */
export function menuCreate(data: MenuCreateParams): Promise<null> {
  return request.post<any>('/system/menu/create', data)
}

/** 编辑菜单 */
export function menuUpdate(data: MenuUpdateParams): Promise<null> {
  return request.post<any>('/system/menu/update', data)
}

/** 删除菜单 */
export function menuDelete(id: number): Promise<null> {
  return request.post<any>('/system/menu/delete', { id })
}

// ========== 操作日志 ==========

/** 操作日志分页列表 */
export function logList(params: LogListParams): Promise<PageResult<LogItem>> {
  return request.get<any>('/system/log/list', { params })
}
