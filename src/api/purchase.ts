import request from '@/utils/request'

// ========== 采购订单 ==========

export function getOrderList(params: any) {
  return request.get('/purchase/order/list', { params })
}

export function getOrderShow(id: number, extraParams?: Record<string, any>) {
  return request.get('/purchase/order/show', { params: { id, ...extraParams } })
}

export function createOrder(data: any) {
  return request.post('/purchase/order/create', data)
}

export function updateOrder(data: any) {
  return request.post('/purchase/order/update', data)
}

export function deleteOrder(id: number) {
  return request.post('/purchase/order/delete', { id })
}

export function batchDeleteOrder(ids: number[]) {
  return request.post('/purchase/order/batch-delete', { ids })
}

export function confirmOrder(id: number) {
  return request.post('/purchase/order/confirm', { id })
}

export function cancelOrder(id: number) {
  return request.post('/purchase/order/cancel', { id })
}

// ========== 采购入库 ==========

export function getReceiptList(params: any) {
  return request.get('/purchase/receipt/list', { params })
}

export function getReceiptShow(id: number) {
  return request.get('/purchase/receipt/show', { params: { id } })
}

export function createReceipt(data: any) {
  return request.post('/purchase/receipt/create', data)
}

export function updateReceipt(data: any) {
  return request.post('/purchase/receipt/update', data)
}

export function deleteReceipt(id: number) {
  return request.post('/purchase/receipt/delete', { id })
}

export function batchDeleteReceipt(ids: number[]) {
  return request.post('/purchase/receipt/batch-delete', { ids })
}

export function confirmReceipt(id: number) {
  return request.post('/purchase/receipt/confirm', { id })
}
