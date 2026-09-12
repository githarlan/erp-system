import request from '@/utils/request'

// ========== 库存台账 ==========

export function getStockList(params: any) {
  return request.get('/inventory/stock/list', { params })
}

export function adjustStock(data: any) {
  return request.post('/inventory/stock/adjust', data)
}

// ========== 库存流水 ==========

export function getFlowList(params: any) {
  return request.get('/inventory/flow/list', { params })
}

// ========== 库存盘点 ==========

export function getStocktakeList(params: any) {
  return request.get('/inventory/stocktake/list', { params })
}

export function getStocktakeShow(id: number) {
  return request.get('/inventory/stocktake/show', { params: { id } })
}

export function createStocktake(data: any) {
  return request.post('/inventory/stocktake/create', data)
}

export function updateStocktake(data: any) {
  return request.post('/inventory/stocktake/update', data)
}

export function deleteStocktake(id: number) {
  return request.post('/inventory/stocktake/delete', { id })
}

export function confirmStocktake(id: number) {
  return request.post('/inventory/stocktake/confirm', { id })
}

export function cancelStocktake(id: number) {
  return request.post('/inventory/stocktake/cancel', { id })
}
