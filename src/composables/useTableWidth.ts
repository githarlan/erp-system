import { ref, onMounted, onBeforeUnmount } from 'vue'

/**
 * 动态获取表格容器宽度，用于 el-table-v2（width 必须是数字）
 * 用法：const tableWidth = useTableWidth()，模板 :width="tableWidth"
 */
export function useTableWidth(selector = '.table-wrapper') {
  const width = ref(1200)
  let ro: ResizeObserver | null = null

  onMounted(() => {
    const el = document.querySelector(selector) as HTMLElement | null
    if (el) {
      width.value = el.clientWidth
      ro = new ResizeObserver(() => {
        width.value = el.clientWidth
      })
      ro.observe(el)
    }
  })

  onBeforeUnmount(() => {
    ro?.disconnect()
  })

  return width
}
