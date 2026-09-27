import * as XLSX from 'xlsx'

export interface ExportColumn {
  /** 列数据字段名 */
  prop: string
  /** Excel 表头名 */
  label: string
  /** 自定义格式化函数 */
  formatter?: (row: any, value: any) => any
}

/**
 * 通用前端导出 Excel
 * @param columns 列配置
 * @param rows 数据行
 * @param filename 文件名（不含扩展名）
 */
export function exportToExcel(
  columns: ExportColumn[],
  rows: any[],
  filename = '导出数据'
) {
  const header = columns.map((c) => c.label)
  const data = rows.map((row) =>
    columns.map((c) => {
      const value = row[c.prop]
      return c.formatter ? c.formatter(row, value) : value
    })
  )
  const aoa = [header, ...data]
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  // 设置列宽
  ws['!cols'] = columns.map((c) => ({
    wch: Math.max(c.label.length * 2, 12)
  }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  XLSX.writeFile(wb, `${filename}.xlsx`)
}
