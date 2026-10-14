/** 采购订单明细行（表单与列表通用） */
export type OrderItem = {
  /** 明细ID（编辑时存在） */
  id?: number
  /** 物料ID */
  material_id?: number
  /** 物料名称（快照，回显用） */
  material_name?: string
  /** 订单数量 */
  quantity: number
  /** 单价 */
  unit_price: number
  /** 金额（quantity * unit_price，前端可算） */
  amount?: number
  /** 已被入库单引用，单价锁定（编辑时存在） */
  price_locked?: boolean
}
