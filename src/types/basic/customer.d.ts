/** 客户表单态（新增/编辑弹窗共用） */
export type CustomerFormState = {
  /** 客户ID（编辑时有值） */
  id?: number
  /** 客户编码 */
  code: string
  /** 客户名称 */
  name: string
  /** 联系人 */
  contact?: string
  /** 联系电话 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 地址 */
  address?: string
  /** 客户等级 */
  level?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 客户档案列表项 */
export type CustomerItem = {
  /** 客户ID */
  id?: number
  /** 客户编码 */
  code: string
  /** 客户名称 */
  name: string
  /** 联系人 */
  contact?: string
  /** 联系电话 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 地址 */
  address?: string
  /** 客户等级 */
  level?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 客户查询参数 */
export type CustomerListParams = {
  /** 关键词（编码/名称模糊匹配） */
  keyword?: string
  /** 客户编码 */
  code?: string
  /** 客户名称 */
  name?: string
  /** 客户等级 */
  level?: string
  /** 状态 */
  status?: number
  /** 页码 */
  page?: number
  /** 每页条数 */
  page_size?: number
}

/** 新增客户请求参数 */
export type CustomerCreateParams = {
  /** 客户编码 */
  code: string
  /** 客户名称 */
  name: string
  /** 联系人 */
  contact?: string
  /** 联系电话 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 地址 */
  address?: string
  /** 客户等级 */
  level?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 编辑客户请求参数 */
export type CustomerUpdateParams = CustomerCreateParams & {
  /** 客户ID（必填） */
  id: number
}
