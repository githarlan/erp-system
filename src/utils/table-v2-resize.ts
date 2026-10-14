/**
 * el-table-v2 全局列宽拖拽
 * el-table-v2 原生不支持列宽拖拽，这里通过监听表头单元格右边缘的 mousedown 实现。
 * 原理：<script setup> 暴露在 setupState 上的 ref 会被 Vue 自动解包，
 * 直接修改列数组中元素的 width（对象本身是响应式的）即可触发表格重渲染。
 */

const RESIZE_ZONE = 6 // 表头右边缘多少 px 内算拖拽区域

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
          return cols
        }
      }
    }
    cur = cur.parent
  }
  return null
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
    const delta = e.clientX - startX
    const newWidth = Math.max(60, Math.round(startWidth + delta))
    const col = columns.find((c) => (c.key ?? c.dataKey) === columnKey)
    if (col) col.width = newWidth
    return
  }

  // 非拖拽：鼠标靠近表头右边缘时显示 col-resize 光标
  const target = e.target as HTMLElement
  const headerCell = target.closest?.(
    '.el-table-v2__header-cell'
  ) as HTMLElement | null
  if (headerCell) {
    const rect = headerCell.getBoundingClientRect()
    if (e.clientX >= rect.right - RESIZE_ZONE) {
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

  // 只有鼠标在右边缘 RESIZE_ZONE 内才触发拖拽
  const rect = headerCell.getBoundingClientRect()
  if (e.clientX < rect.right - RESIZE_ZONE) return

  columnKey = headerCell.dataset.key || ''
  if (!columnKey) return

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
