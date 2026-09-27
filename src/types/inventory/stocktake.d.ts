/** 库存盘点单明细行 */
export type StocktakeItem = {
  /** 明细ID（编辑时存在） */
  id?: number
  /** 物料ID */
  material_id: number
  /** 物料名称（快照，回显用） */
  material_name?: string
  /** 系统账面数量 */
  system_qty: number
  /** 实际盘点数量 */
  actual_qty: number
  /** 差异数量（actual_qty - system_qty） */
  diff_qty?: number
  /** 单价（用于计算差异金额） */
  unit_price: number
  /** 差异金额 */
  diff_amount?: number
}
