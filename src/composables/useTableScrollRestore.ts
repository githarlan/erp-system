import { onActivated, onDeactivated, nextTick, type Ref } from 'vue'

/**
 * keep-alive 切回 tab 时 el-table-v2 表头表体可能错位、横向滚动位置丢失。
 * 策略：onDeactivated 时缓存所有可横向滚动元素的 scrollLeft，
 * onActivated 时恢复。el-table-v2 内部虚拟滚动状态在 keep-alive 恢复后
 * 会跟 DOM 不同步，手动恢复 scrollLeft 可触发内部重排使其对齐。
 *
 * @param tableRef el-table-v2 的 ref
 */
export function useTableScrollRestore(tableRef: Ref<any>) {
  const savedScrollLefts = new Map<HTMLElement, number>()

  function getScrollables(): HTMLElement[] {
    const el = tableRef.value?.$el as HTMLElement | undefined
    if (!el) return []
    return Array.from(el.querySelectorAll<HTMLElement>('*')).filter(
      (n) => n.scrollWidth > n.clientWidth + 2
    )
  }

  onDeactivated(() => {
    savedScrollLefts.clear()
    getScrollables().forEach((n) => {
      savedScrollLefts.set(n, n.scrollLeft)
    })
  })

  onActivated(() => {
    nextTick(() => {
      getScrollables().forEach((n) => {
        const saved = savedScrollLefts.get(n)
        if (saved !== undefined) {
          n.scrollLeft = saved
        }
      })
    })
  })
}
