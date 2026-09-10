/** 菜单表单态（新增/编辑弹窗共用） */
export type MenuFormState = {
  /** 菜单ID（编辑时有值，新增时 undefined） */
  id?: number
  /** 父级菜单ID，0 为顶级 */
  parent_id: number
  /** 菜单名称 */
  name: string
  /** 菜单类型：dir / menu / btn */
  type: 'dir' | 'menu' | 'btn'
  /** 路由路径 */
  path?: string
  /** 前端组件路径 */
  component?: string
  /** 图标名称 */
  icon?: string
  /** 权限标识 */
  permission?: string
  /** 排序值 */
  sort: number
  /** 是否显示：1 显示 / 0 隐藏 */
  visible: number
  /** 状态：1 启用 / 0 禁用 */
  status: number
}

/** 完整菜单节点（树形表格用） */
export type MenuItem = {
  /** 菜单ID */
  id?: number
  /** 父级菜单ID，0 为顶级 */
  parent_id: number
  /** 菜单名称 */
  name: string
  /** 路由路径 */
  path?: string
  /** 前端组件路径 */
  component?: string
  /** Element Plus 图标名称 */
  icon?: string
  /** 菜单类型：dir 目录 / menu 菜单 / btn 按钮 */
  type: 'dir' | 'menu' | 'btn'
  /** 权限标识（按钮权限用） */
  permission?: string
  /** 排序值（越小越靠前） */
  sort: number
  /** 是否显示在侧边栏：1 显示 / 0 隐藏 */
  visible: number
  /** 子级菜单 */
  children?: MenuItem[]
}

/** 新增菜单请求参数 */
export type MenuCreateParams = {
  /** 父级菜单ID */
  parent_id: number
  /** 菜单名称 */
  name: string
  /** 菜单类型：dir / menu / btn */
  type: string
  /** 路由路径 */
  path?: string
  /** 组件路径 */
  component?: string
  /** 图标 */
  icon?: string
  /** 权限标识 */
  permission?: string
  /** 排序值 */
  sort?: number
  /** 是否显示 */
  visible?: number
  /** 状态：1 启用 / 0 禁用 */
  status: number
}

/** 编辑菜单请求参数 */
export type MenuUpdateParams = MenuCreateParams & {
  /** 菜单ID（必填） */
  id: number
}
