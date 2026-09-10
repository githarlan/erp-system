/** 用户表单态（新增/编辑弹窗共用，前端视图模型） */
export type UserFormState = {
  /** 用户ID（编辑时有值） */
  id?: number
  /** 登录账号 */
  username: string
  /** 初始密码（新增必填，编辑可选） */
  password?: string
  /** 真实姓名 */
  real_name: string
  /** 手机号 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 关联角色ID（单选，提交时会包装成 role_ids） */
  role_id: number | null
  /** 状态：1 启用 / 0 禁用 */
  status: number
}

/** 用户列表项（前端视图模型） */
export type UserItem = {
  /** 用户ID */
  id?: number
  /** 登录账号 */
  username: string
  /** 真实姓名 */
  real_name: string
  /** 关联角色ID，无角色时为 null */
  role_id: number | null
  /** 状态：1 启用 / 0 禁用 */
  status: number
}

/** 角色下拉选项（role-all 接口返回） */
export type RoleOption = {
  /** 角色ID */
  id: number
  /** 角色名称 */
  name: string
}

/** 用户列表查询参数 */
export type UserListParams = {
  /** 登录账号（模糊匹配） */
  username?: string
  /** 真实姓名（模糊匹配） */
  real_name?: string
  /** 状态筛选 */
  status?: number
  /** 页码 */
  page?: number
  /** 每页条数 */
  page_size?: number
}

/** 新增用户请求参数 */
export type UserCreateParams = {
  /** 登录账号（唯一） */
  username: string
  /** 初始密码 */
  password: string
  /** 真实姓名 */
  real_name: string
  /** 手机号 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 分配的角色ID数组 */
  role_ids: number[]
}

/** 编辑用户请求参数 */
export type UserUpdateParams = {
  /** 用户ID（必填） */
  id: number
  /** 新密码，不传则不修改密码 */
  password?: string
  /** 真实姓名 */
  real_name: string
  /** 手机号 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 分配的角色ID数组 */
  role_ids: number[]
}
