/**
 * el-table-v2 全局列宽拖拽
 * el-table-v2 原生不支持列宽拖拽，这里通过监听表头单元格边缘的 mousedown 实现。
 * fixed: 'right' 的列贴表格右边界，右边缘没空间拖 → 手柄改在左边缘，
 * 且拖拽方向反转（向右拉 = 变窄，向左推 = 变宽）。
 * 原理：<script setup> 暴露在 setupState 上的 ref 会被 Vue 自动解包，
 * 直接修改列数组中元素的 width（对象本身是响应式的）即可触发表格重渲染。
 */

const RESIZE_ZONE = 6 // 表头边缘多少 px 内算拖拽区域

let isResizing = false
let startX = 0
let startWidth = 0
let columnKey = ''
let columns: any[] | null = null
let hoverCell: HTMLElement | null = null

const COLUMN_REF_NAMES = [
  'tableColumns',
  'apColumns',
  'arColumns',
  'accColumns'
]

// 全局缓存所有页面的 columns，isFixedRight 需要随时能查到
const columns_cache: Record<string, any[]> = {}

/** 从组件实例向上查找包含指定列 key 的列数组（兼容同页面多个表格） */
function findColumnsForKey(instance: any, key: string): any[] | null {
  let cur = instance
  while (cur) {
    const state = cur.setupState
    if (state) {
      for (const name of COLUMN_REF_NAMES) {
        const cols = state[name]
        if (
          Array.isArray(cols) &&
          cols.some((c) => (c.key ?? c.dataKey) === key)
        ) {
          columns_cache[name] = cols // 顺便缓存
          return cols
        }
      }
    }
    cur = cur.parent
  }
  return null
}

/**
 * 判断某列是否 fixed: 'right'。
 * 优先用传入的 cols 查，没传就从全局缓存找，都没有返回 false（按普通列处理）。
 */
function isFixedRight(key: string, cols?: any[] | null): boolean {
  if (cols) {
    const col = cols.find((c: any) => (c.key ?? c.dataKey) === key)
    return !!col?.fixed && col.fixed !== 'left' && col.fixed !== true
  }
  const allCols = Object.values(columns_cache).flat()
  const col = allCols.find((c: any) => (c.key ?? c.dataKey) === key)
  return !!col?.fixed && col.fixed !== 'left' && col.fixed !== true
}

function clearHoverCursor() {
  if (hoverCell) {
    hoverCell.style.cursor = ''
    hoverCell = null
  }
}

document.addEventListener('mousemove', (e: MouseEvent) => {
  // 拖拽中：实时更新列宽
  if (isResizing && columns) {
    const fixedRight = isFixedRight(columnKey, columns)
    const delta = e.clientX - startX
    // fixed right 拖左边缘，方向反转：向右拉 → 列变窄
    const actualDelta = fixedRight ? -delta : delta
    const newWidth = Math.max(60, Math.round(startWidth + actualDelta))
    const col = columns.find((c) => (c.key ?? c.dataKey) === columnKey)
    if (col) col.width = newWidth
    return
  }

  // 非拖拽：鼠标靠近表头边缘时显示 col-resize 光标
  const target = e.target as HTMLElement
  const headerCell = target.closest?.(
    '.el-table-v2__header-cell'
  ) as HTMLElement | null
  if (headerCell) {
    const rect = headerCell.getBoundingClientRect()
    const key = headerCell.dataset.key || ''
    // 主动预填缓存：鼠标一移到表头就尝试找列定义，避免首次 mousedown 才能识别 fixed
    if (key) {
      const tableEl = headerCell.closest('.el-table-v2') as HTMLElement | null
      if (tableEl) {
        const instance = (tableEl as any).__vueParentComponent
        if (instance) findColumnsForKey(instance, key)
      }
    }
    const fixedRight = isFixedRight(key)
    // fixed right 列 → 左边缘；其他列 → 右边缘
    const hit = fixedRight
      ? e.clientX <= rect.left + RESIZE_ZONE
      : e.clientX >= rect.right - RESIZE_ZONE
    if (hit) {
      if (hoverCell !== headerCell) {
        clearHoverCursor()
        hoverCell = headerCell
        headerCell.style.cursor = 'col-resize'
      }
      return
    }
  }
  clearHoverCursor()
})

document.addEventListener('mousedown', (e: MouseEvent) => {
  const target = e.target as HTMLElement
  const headerCell = target.closest?.(
    '.el-table-v2__header-cell'
  ) as HTMLElement | null
  if (!headerCell) return

  columnKey = headerCell.dataset.key || ''
  if (!columnKey) return

  // fixed right 列拖左边缘，其他列拖右边缘
  const rect = headerCell.getBoundingClientRect()
  const fixedRight = isFixedRight(columnKey)
  const inZone = fixedRight
    ? e.clientX <= rect.left + RESIZE_ZONE
    : e.clientX >= rect.right - RESIZE_ZONE
  if (!inZone) return

  const tableEl = headerCell.closest('.el-table-v2') as HTMLElement | null
  if (!tableEl) return

  const instance = (tableEl as any).__vueParentComponent
  columns = findColumnsForKey(instance, columnKey)
  if (!columns) return

  const col = columns.find((c) => (c.key ?? c.dataKey) === columnKey)
  if (!col) return

  // 固化弹性列：把 flexGrow>0 的列当前实际像素宽度写回 width，
  // 之后所有列等宽固定，拖拽任何列都只会改变该列，其他列不动
  columns.forEach((c) => {
    if (c.flexGrow) {
      const key = String(c.key ?? c.dataKey)
      const cell = tableEl.querySelector(
        `.el-table-v2__header-cell[data-key="${CSS.escape(key)}"]`
      ) as HTMLElement | null
      if (cell) {
        c.width = Math.round(cell.getBoundingClientRect().width)
      }
      c.flexGrow = 0
    }
  })

  e.preventDefault()
  e.stopPropagation()

  isResizing = true
  startX = e.clientX
  startWidth = col.width
  document.body.classList.add('col-resizing')
})

document.addEventListener('mouseup', () => {
  if (!isResizing) return
  isResizing = false
  columns = null
  document.body.classList.remove('col-resizing')
})
