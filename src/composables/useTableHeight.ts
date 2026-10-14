import { computed, type Ref } from 'vue'

/**
 * 根据数据行数动态计算 el-table-v2 高度：
 * 数据少时表格收缩，滚动条紧贴最后一行；数据多时封顶 maxHeight。
 * 用法：const tableHeight = useTableHeight(list)，模板 :height="tableHeight"
 */
export function useTableHeight(list: Ref<any[]>, maxHeight = 500) {
  const headerHeight = 50
  const rowHeight = 50
  const hScrollbarSize = 6
  const emptyHeight = 200 // 无数据时空态区域高度

  return computed(() => {
    const count = list.value.length
    if (count === 0) return Math.min(maxHeight, emptyHeight)
    return Math.min(maxHeight, headerHeight + count * rowHeight + hScrollbarSize)
  })
}
