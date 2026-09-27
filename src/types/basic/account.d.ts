/** 结算账户表单态（新增/编辑弹窗共用） */
export type AccountFormState = {
  /** 账户ID（编辑时有值） */
  id?: number
  /** 账户编码 */
  code: string
  /** 账户名称 */
  name: string
  /** 账户类型 */
  type: AccountType
  /** 开户行 */
  bank_name?: string
  /** 银行账号 */
  bank_account?: string
  /** 开户人 */
  holder?: string
  /** 期初余额 */
  opening_balance: number
  /** 币种 */
  currency?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 账户类型（结算账户的分类枚举） */
export type AccountType = 'bank' | 'cash' | 'other'

/** 结算账户列表项 */
export type AccountItem = {
  /** 账户ID */
  id?: number
  /** 账户编码 */
  code: string
  /** 账户名称 */
  name: string
  /** 账户类型 */
  type: AccountType
  /** 开户行 */
  bank_name?: string
  /** 银行账号 */
  bank_account?: string
  /** 开户人/持卡人 */
  holder?: string
  /** 期初余额 */
  opening_balance: number
  /** 当前余额 */
  balance?: number
  /** 币种，默认 CNY */
  currency?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 结算账户查询参数 */
export type AccountListParams = {
  /** 关键词（编码/名称模糊匹配） */
  keyword?: string
  /** 账户编码 */
  code?: string
  /** 账户名称 */
  name?: string
  /** 账户类型 */
  type?: AccountType
  /** 状态 */
  status?: number
  /** 页码 */
  page?: number
  /** 每页条数 */
  page_size?: number
}

/** 新增结算账户请求参数 */
export type AccountCreateParams = {
  /** 账户编码 */
  code: string
  /** 账户名称 */
  name: string
  /** 账户类型 */
  type: AccountType
  /** 开户行 */
  bank_name?: string
  /** 银行账号 */
  bank_account?: string
  /** 开户人 */
  holder?: string
  /** 期初余额 */
  opening_balance?: number
  /** 币种 */
  currency?: string
  /** 状态：1 启用 / 0 禁用 */
  status: number
  /** 备注说明 */
  remark?: string
}

/** 编辑结算账户请求参数 */
export type AccountUpdateParams = AccountCreateParams & {
  /** 账户ID（必填） */
  id: number
}
