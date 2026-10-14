import { computed, reactive, unref, type Ref } from 'vue'

/**
 * el-table-v2 在 fixed 模式下会忽略列的 flexGrow / minWidth
 * （element-plus calcColumnStyle 源码：fixed 时强制 flexGrow: 0），
 * 因此用动态计算宽度的方式实现"最后一个非固定列占满剩余宽度"：
 * 容器宽度大于所有列宽之和时，末列宽度撑满为（容器宽 - 其余列宽之和），
 * 否则保持原始 width（此时表格出横向滚动条，列不被压缩）。
 *
 * 出口包 reactive：列宽拖拽（utils/table-v2-resize.ts）通过
 * setupState 直接改列对象的 width，reactive 代理保证：
 * 1. 修改能触发表格重渲染（拖拽实时生效）
 * 2. 写入穿透回原始列定义（拖拽结果在 computed 重算后仍保留）
 *
 * @param tableWidth useTableWidth() 返回的容器宽度
 * @param columns 原始列定义（静态数组或 ref/computed）
 */
export function useAutoFillColumns(tableWidth: Ref<number>, columns: any) {
  return computed(() => {
    const cols: any[] = unref(columns) || []
    if (!cols.length) return cols
    // 最后一个非 fixed 列（操作列 fixed: 'right' 不参与撑满）
    let idx = -1
    for (let i = cols.length - 1; i >= 0; i--) {
      if (!cols[i].fixed) {
        idx = i
        break
      }
    }
    const fill =
      idx < 0
        ? 0
        : Math.max(
            Number(cols[idx].width) || 0,
            tableWidth.value -
              cols.reduce(
                (sum, c, i) => (i === idx ? sum : sum + (Number(c.width) || 0)),
                0
              )
          )
    return reactive(
      cols.map((c, i) => (idx >= 0 && i === idx ? { ...c, width: fill } : c))
    )
  })
}
