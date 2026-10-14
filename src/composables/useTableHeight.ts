import {
  computed,
  nextTick,
  onActivated,
  onMounted,
  ref,
  watch,
  type Ref
} from 'vue'

/**
 * 根据数据行数动态计算 el-table-v2 高度：
 * 数据少时表格收缩，滚动条紧贴最后一行；数据多时封顶 maxHeight。
 *
 * 无数据时按 el-empty 实际渲染高度撑开表格，
 * 保证“暂无数据”图标完整落在横向滚动条上方，不被滚动条压住，
 * 同时滚动条保留可拖动（超长表头仍可横向查看）。
 *
 * 用法：
 *   const tableWrapperRef = ref<HTMLElement>()
 *   const tableHeight = useTableHeight(list, tableWrapperRef)
 *   模板：<div ref="tableWrapperRef" class="table-wrapper"><el-table-v2 :height="tableHeight" /></div>
 */
export function useTableHeight(
  list: Ref<any[]>,
  wrapperRef?: Ref<HTMLElement | undefined>,
  maxHeight = 500
) {
  const headerHeight = 50
  const rowHeight = 50
  const hScrollbarSize = 6
  const emptyFallback = 200 // 测量完成前/失败时的空态区域高度
  const emptyExtra = 28 // 横向滚动条占位(6) + 图标与滚动条之间的安全间距(22)

  const emptyBlockHeight = ref(emptyFallback)

  async function measureEmptyBlock() {
    if (list.value.length !== 0) return
    await nextTick()
    const el = wrapperRef?.value?.querySelector(
      '.el-table-v2__empty .el-empty'
    ) as HTMLElement | null
    // 缓存页 display:none 时 offsetHeight 为 0，保持上次测量结果
    if (el?.offsetHeight) {
      emptyBlockHeight.value = el.offsetHeight + emptyExtra
    }
  }

  watch(list, () => measureEmptyBlock(), { flush: 'post' })
  onMounted(measureEmptyBlock)
  onActivated(measureEmptyBlock)

  return computed(() => {
    const count = list.value.length
    if (count === 0) {
      return Math.min(maxHeight, headerHeight + emptyBlockHeight.value)
    }
    return Math.min(
      maxHeight,
      headerHeight + count * rowHeight + hScrollbarSize
    )
  })
}
