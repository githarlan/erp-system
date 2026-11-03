import { computed, type Ref } from 'vue'

/**
 * 根据每行实际按钮数，取最大值动态算操作列 width。
 * el-table-v2 的列必须有显式 width，但按钮数可能随行状态变化（如 pending 才有审核按钮），
 * 用这个 composable 每次 list 刷新后自动重算，保证不挤也不空。
 *
 * @param list 表格数据源 ref
 * @param getCount 每行能显示几个按钮（disabled 也算）
 * @returns computed 宽度值
 */
export function useActionColWidth(list: Ref<any[]>, getCount: (row: any) => number) {
  const BTN_W = 50 // el-button link 模式下一个中文字按钮实际渲染约 48px
  const BTN_GAP = 4 // .table-actions 的 gap
  const PADDING = 24 // 列内左右 padding
  const EXTRA = 5 // 用户要求的额外留白
  const MIN_WIDTH = 120 // 兜底最小值

  return computed(() => {
    if (list.value.length === 0) return MIN_WIDTH
    const max = Math.max(...list.value.map(getCount))
    return max * BTN_W + (max - 1) * BTN_GAP + PADDING + EXTRA
  })
}
