/** 操作日志列表项 */
export type LogItem = {
  /** 日志ID */
  id?: number
  /** 操作用户ID */
  user_id?: number
  /** 操作账号（快照） */
  username?: string
  /** 功能模块 */
  module?: string
  /** 操作动作 */
  action?: string
  /** 请求方法 */
  method?: string
  /** 请求 URL */
  url?: string
  /** 操作 IP 地址 */
  ip?: string
  /** 操作结果：1 成功 / 0 失败 */
  status?: number
  /** 接口耗时（毫秒） */
  duration?: number
  /** 操作时间 */
  created_at?: string
}

/** 操作日志查询参数 */
export type LogListParams = {
  /** 用户ID筛选 */
  user_id?: number
  /** 模块筛选 */
  module?: string
  /** 操作动作筛选 */
  action?: string
  /** 操作结果筛选 */
  status?: number
  /** 开始日期 */
  date_start?: string
  /** 结束日期 */
  date_end?: string
  /** 页码 */
  page?: number
  /** 每页条数 */
  page_size?: number
}
