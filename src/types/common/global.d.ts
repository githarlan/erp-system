/**
 * 统一 API 响应结构
 * @template T 业务数据类型
 */
export type ApiResponse<T = unknown> = {
  /** 状态码：0 或 200 表示成功，401 未登录，403 无权限，500 服务器错误 */
  code: number
  /** 响应消息 */
  message: string
  /** 业务数据 */
  data: T
}

/**
 * 分页查询结果
 * @template T 列表项类型
 */
export type PageResult<T> = {
  /** 列表数据 */
  list: T[]
  /** 总条数 */
  total: number
  /** 当前页码 */
  page: number
  /** 每页条数 */
  page_size: number
}

/**
 * 分页查询参数
 */
export type PageParams = {
  /** 页码，默认 1 */
  page?: number
  /** 每页条数，默认 10 */
  page_size?: number
}

/** 启用/禁用状态 */
export type Status = 'enabled' | 'disabled'

/** 单据状态 */
export type FormStatus = 'draft' | 'confirmed' | 'cancelled'

/** 通用下拉选项 */
export type SelectOption = {
  /** 选项值 */
  value: string | number
  /** 选项标签 */
  label: string
}
