/** 物料表单态（新增/编辑弹窗共用） */
export type MaterialFormState = {
  /** 物料ID（编辑时有值） */
  id?: number
  /** 物料编码 */
  code: string
  /** 物料名称 */
  name: string
  /** 物料分类 */
  category?: string
  /** 规格型号 */
  spec?: string
  /** 基本单位 */
  unit?: string
  /** 采购价 */
  price?: number
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 物料档案列表项（前端视图模型，后端用 AS 别名返回） */
export type MaterialItem = {
  /** 物料ID */
  id?: number
  /** 物料编码 */
  code: string
  /** 物料名称 */
  name: string
  /** 物料分类 */
  category: string
  /** 规格型号 */
  spec?: string
  /** 基本单位 */
  unit: string
  /** 采购价 */
  price?: number
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 物料档案查询参数 */
export type MaterialListParams = {
  /** 关键词（编码/名称模糊匹配） */
  keyword?: string
  /** 物料编码（模糊匹配） */
  code?: string
  /** 物料名称（模糊匹配） */
  name?: string
  /** 物料分类 */
  category?: string
  /** 状态筛选 */
  status?: number
  /** 页码 */
  page?: number
  /** 每页条数 */
  page_size?: number
}

/** 新增物料请求参数 */
export type MaterialCreateParams = {
  /** 物料编码 */
  code: string
  /** 物料名称 */
  name: string
  /** 物料分类 */
  category?: string
  /** 规格型号 */
  spec?: string
  /** 基本单位 */
  unit?: string
  /** 采购价 */
  price?: number
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 编辑物料请求参数 */
export type MaterialUpdateParams = MaterialCreateParams & {
  /** 物料ID（必填） */
  id: number
}
