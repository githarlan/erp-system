/** 角色列表查询参数 */
export type RoleListParams = {
  /** 关键词（名称/编码模糊匹配） */
  keyword?: string
  /** 角色名称（模糊匹配） */
  name?: string
  /** 角色编码（模糊匹配） */
  code?: string
  /** 状态筛选：1 启用 / 0 禁用 */
  status?: number
  /** 页码 */
  page?: number
  /** 每页条数 */
  page_size?: number
}

/** 角色列表项 */
export type RoleItem = {
  /** 角色ID */
  id?: number
  /** 角色名称 */
  name: string
  /** 角色编码（唯一） */
  code: string
  /** 角色描述 */
  description?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
}

/** 角色表单态（新增/编辑弹窗共用） */
export type RoleFormState = {
  /** 角色ID（编辑时有值，新增时 undefined） */
  id?: number
  /** 角色名称 */
  name: string
  /** 角色编码 */
  code: string
  /** 角色描述 */
  description: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
}

/** 新增角色请求参数 */
export type RoleCreateParams = {
  /** 角色名称 */
  name: string
  /** 角色编码 */
  code: string
  /** 角色描述 */
  description?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
}

/** 编辑角色请求参数 */
export type RoleUpdateParams = RoleCreateParams & {
  /** 角色ID（必填） */
  id: number
}

/** 角色分配菜单权限请求参数 */
export type RoleMenuParams = {
  /** 角色ID */
  role_id: number
  /** 勾选的菜单ID数组 */
  menu_ids: number[]
}

/** 角色菜单权限分配用的简化菜单树节点（el-tree 用） */
export type RoleMenuNode = {
  /** 菜单ID */
  id: number
  /** 菜单名称 */
  name: string
  /** 子级节点 */
  children?: RoleMenuNode[]
}
