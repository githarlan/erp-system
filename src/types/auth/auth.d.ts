/** 登录请求参数 */
export type LoginParams = {
  /** 登录账号 */
  username: string
  /** 登录密码 */
  password: string
  /** 验证码 ID（连续输错密码后触发，由 /auth/captcha 返回） */
  captcha_id?: string
  /** 验证码（连续输错密码后触发） */
  captcha_code?: string
}

/** 登录接口返回数据 */
export type LoginResult = {
  /** 访问令牌（有效期较短，约 2 小时） */
  access_token: string
  /** 刷新令牌（有效期较长，约 7 天） */
  refresh_token: string
  /** 当前登录用户信息 */
  user: UserInfo
}

/** 刷新令牌请求参数 */
export type RefreshParams = {
  /** 从登录接口获取的 refresh_token */
  refresh_token: string
}

/** 刷新令牌返回数据 */
export type RefreshResult = {
  /** 新的访问令牌 */
  access_token: string
  /** 新的刷新令牌 */
  refresh_token: string
}

/** 当前登录用户基础信息 */
export type UserInfo = {
  /** 用户ID */
  id: number
  /** 登录账号 */
  username: string
  /** 真实姓名 */
  real_name: string
  /** 头像 URL */
  avatar: string
  /** 所属角色ID */
  role_id: number
  /** 所属角色编码（super_admin / operator） */
  role_code: string
}

/** 菜单树节点（带层级关系） */
export type UserMenu = {
  /** 菜单ID */
  id: number
  /** 父级菜单ID，0 为顶级 */
  parent_id: number
  /** 菜单名称 */
  menu_name: string
  /** 路由路径 */
  route_path: string
  /** 前端组件路径 */
  component: string
  /** Element Plus 图标名称 */
  icon: string
  /** 菜单类型：directory 目录 / menu 菜单 / button 按钮 */
  menu_type: 'directory' | 'menu' | 'button'
  /** 权限标识 */
  permission: string
  /** 排序值（越小越靠前） */
  sort: number
  /** 子级菜单 */
  children?: UserMenu[]
}

/** 用户信息接口完整返回（含菜单和按钮权限） */
export type UserInfoResult = UserInfo & {
  /** 当前用户可见的菜单树 */
  menus: UserMenu[]
  /** 当前用户拥有的按钮权限标识数组 */
  permissions: string[]
}
