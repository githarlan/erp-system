/** 供应商表单态（新增/编辑弹窗共用） */
export type SupplierFormState = {
  /** 供应商ID（编辑时有值） */
  id?: number
  /** 供应商编码 */
  code: string
  /** 供应商名称 */
  name: string
  /** 联系人 */
  contact?: string
  /** 联系电话 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 地址 */
  address?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 供应商档案列表项 */
export type SupplierItem = {
  /** 供应商ID */
  id?: number
  /** 供应商编码 */
  code: string
  /** 供应商名称 */
  name: string
  /** 联系人 */
  contact?: string
  /** 联系电话 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 地址 */
  address?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 供应商查询参数 */
export type SupplierListParams = {
  /** 关键词（编码/名称模糊匹配） */
  keyword?: string
  /** 供应商编码 */
  code?: string
  /** 供应商名称 */
  name?: string
  /** 状态 */
  status?: number
  /** 页码 */
  page?: number
  /** 每页条数 */
  page_size?: number
}

/** 新增供应商请求参数 */
export type SupplierCreateParams = {
  /** 供应商编码 */
  code: string
  /** 供应商名称 */
  name: string
  /** 联系人 */
  contact?: string
  /** 联系电话 */
  phone?: string
  /** 邮箱 */
  email?: string
  /** 地址 */
  address?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 编辑供应商请求参数 */
export type SupplierUpdateParams = SupplierCreateParams & {
  /** 供应商ID（必填） */
  id: number
}
