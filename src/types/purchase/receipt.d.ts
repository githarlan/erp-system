/** 采购入库单明细行（表单与列表通用） */
export type ReceiptItem = {
  /** 明细ID（编辑时存在） */
  id?: number
  /** 关联采购订单明细ID */
  order_item_id?: number
  /** 物料ID */
  material_id: number
  /** 物料名称（快照，回显用） */
  material_name?: string
  /** 入库数量 */
  quantity: number
  /** 单价 */
  unit_price: number
  /** 金额（quantity * unit_price，前端可算） */
  amount?: number
  /** 订单剩余可入库数量（仅关联订单明细的行存在，用于输入上限与校验） */
  remaining_qty?: number
}
