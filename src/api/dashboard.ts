import request from '@/utils/request'

export function getDashboardOverview() {
  return request.get('/dashboard/overview')
}

export function getDashboardTrend(days = 30) {
  return request.get('/dashboard/trend', { params: { days } })
}

export function getDashboardStockByCategory() {
  return request.get('/dashboard/stock-by-category')
}

export function getDashboardTopSuppliers(limit = 10) {
  return request.get('/dashboard/top-suppliers', { params: { limit } })
}

export function getDashboardTopCustomers(limit = 10) {
  return request.get('/dashboard/top-customers', { params: { limit } })
}

export function getDashboardReceivablePayable(months = 6) {
  return request.get('/dashboard/receivable-payable', { params: { months } })
}

/** 数据大屏：一次请求取回全部大屏数据 */
export function getDashboardScreen(days = 30, months = 6) {
  return request.get('/dashboard/screen', { params: { days, months } })
}
